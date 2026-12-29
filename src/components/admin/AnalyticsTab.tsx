import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Download,
  ExternalLink,
  RefreshCw,
  Save,
  Search,
  Settings2,
} from 'lucide-react';
import type {
  AnalyticsPeriod,
  ChannelItem,
  DailyAnalytics,
  Ga4AnalyticsResponse,
  NaverSearchReport,
  NaverSearchRow,
  SiteSettings,
} from '../../types/domain';
import { PROVIDERS } from '../../data/seed';

interface Props {
  analytics: DailyAnalytics[];
  channels: ChannelItem[];
  period: AnalyticsPeriod;
  onChangePeriod: (period: AnalyticsPeriod) => void;
  settings: SiteSettings;
  onSaveSettings: (next: SiteSettings) => Promise<void>;
  naverReport?: NaverSearchReport | null;
  onSaveNaverReport?: (report: NaverSearchReport) => Promise<void>;
}

const PERIOD_OPTIONS: Array<{ value: AnalyticsPeriod; label: string }> = [
  { value: 'today', label: '당일' },
  { value: 'yesterday', label: '전일' },
  { value: '7', label: '최근 7일' },
  { value: '14', label: '최근 14일' },
  { value: '30', label: '최근 30일' },
  { value: '60', label: '최근 60일' },
  { value: '90', label: '최근 90일' },
];

const EVENT_LABELS: Array<{ key: string; label: string }> = [
  { key: 'provider_select', label: '통신사 선택' },
  { key: 'channel_view', label: '채널 상세 조회' },
  { key: 'app_click', label: '앱 다운로드 클릭' },
  { key: 'outbound_click', label: '공식 편성표·ARS 클릭' },
  { key: 'sheet_print', label: '번호표 A4 인쇄' },
  { key: 'sheet_download', label: '번호표 PNG 저장' },
  { key: 'senior_mode', label: '큰 글씨 모드' },
  { key: 'search', label: '채널·편성 검색' },
];

const PLATFORM_STYLE: Record<string, string> = {
  naver: 'border-emerald-200 bg-emerald-50/70 text-emerald-900',
  google: 'border-sky-200 bg-sky-50/70 text-sky-900',
  daum: 'border-amber-200 bg-amber-50/70 text-amber-900',
  bing: 'border-cyan-200 bg-cyan-50/70 text-cyan-900',
  other: 'border-violet-200 bg-violet-50/70 text-violet-900',
  direct: 'border-slate-200 bg-slate-50 text-slate-900',
};

function getPeriodLabel(period: AnalyticsPeriod): string {
  return PERIOD_OPTIONS.find((p) => p.value === period)?.label || `최근 ${period}일`;
}

function fmtDuration(sec = 0): string {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  return m > 0 ? `${m}분 ${s % 60}초` : `${s}초`;
}

function fmtKstTime(iso?: string): string {
  if (!iso) return '';
  try {
    return new Intl.DateTimeFormat('ko-KR', {
      timeZone: 'Asia/Seoul',
      dateStyle: 'short',
      timeStyle: 'medium',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function parseNaverTable(raw: string): NaverSearchRow[] {
  const rows: NaverSearchRow[] = [];
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const cols = trimmed.includes('\t') ? trimmed.split('\t') : trimmed.split(',');
    if (cols.length < 3) continue;
    const label = cols[0].trim();
    const clicks = Number(cols[1].replace(/[^0-9.]/g, '')) || 0;
    const impressions = Number(cols[2].replace(/[^0-9.]/g, '')) || 0;
    if (!label || (clicks === 0 && impressions === 0 && /검색어|페이지|클릭/.test(label))) continue;
    const ctr =
      cols[3] && /[0-9]/.test(cols[3])
        ? Number(cols[3].replace(/[^0-9.]/g, ''))
        : impressions > 0
          ? Number(((clicks / impressions) * 100).toFixed(2))
          : 0;
    const avgRank = cols[4] ? Number(cols[4].replace(/[^0-9.]/g, '')) || undefined : undefined;
    rows.push({ label, clicks, impressions, ctr, avgRank });
  }
  return rows.sort((a, b) => b.clicks - a.clicks || b.impressions - a.impressions);
}

export default function AnalyticsTab({
  analytics,
  channels,
  period,
  onChangePeriod,
  settings,
  onSaveSettings,
  naverReport,
  onSaveNaverReport,
}: Props) {
  // === GA4 Realtime (30m) & Period Report State ===
  const [gaData, setGaData] = useState<Ga4AnalyticsResponse | null>(null);
  const [gaLoading, setGaLoading] = useState(false);
  const [liveLoading, setLiveLoading] = useState(false);
  const [autoRefreshLive, setAutoRefreshLive] = useState(true);
  const [liveSearch, setLiveSearch] = useState('');
  const [pageSearch, setPageSearch] = useState('');

  // Quick GA4 API config panel
  const [showGaConfig, setShowGaConfig] = useState(false);
  const [gaMeasurementDraft, setGaMeasurementDraft] = useState(
    settings.analyticsIntegration?.ga4MeasurementId || ''
  );
  const [gaPropertyDraft, setGaPropertyDraft] = useState(
    settings.analyticsIntegration?.ga4PropertyId || ''
  );
  const [gaSaDraft, setGaSaDraft] = useState('');
  const [savingGaConfig, setSavingGaConfig] = useState(false);

  // Naver Search Advisor paste state
  const [naverBaseDate, setNaverBaseDate] = useState(
    naverReport?.baseDate || new Date().toISOString().slice(0, 10)
  );
  const [naverRangeDays, setNaverRangeDays] = useState(naverReport?.rangeDays || 30);
  const [naverQueriesText, setNaverQueriesText] = useState('');
  const [naverPagesText, setNaverPagesText] = useState('');
  const [savingNaver, setSavingNaver] = useState(false);

  const loadGaFull = useCallback(async (targetPeriod: AnalyticsPeriod) => {
    setGaLoading(true);
    try {
      const res = await fetch(`/api/admin/analytics?period=${encodeURIComponent(targetPeriod)}`);
      const json = (await res.json()) as Ga4AnalyticsResponse;
      setGaData(json);
    } catch (err) {
      setGaData({
        configured: false,
        error: err instanceof Error ? err.message : 'GA4 조회 실패',
      });
    } finally {
      setGaLoading(false);
    }
  }, []);

  const loadGaLive = useCallback(async () => {
    setLiveLoading(true);
    try {
      const res = await fetch('/api/admin/analytics?mode=live');
      const json = (await res.json()) as Ga4AnalyticsResponse;
      setGaData((prev) =>
        prev && prev.configured
          ? {
              ...prev,
              activeUsers30m: json.activeUsers30m ?? prev.activeUsers30m,
              topScreens: json.topScreens ?? prev.topScreens,
              checkedAt: json.checkedAt ?? prev.checkedAt,
              error: json.error,
            }
          : json
      );
    } catch {
      // ignore live polling error
    } finally {
      setLiveLoading(false);
    }
  }, []);

  useEffect(() => {
    loadGaFull(period);
  }, [period, loadGaFull]);

  useEffect(() => {
    if (!autoRefreshLive || !gaData?.configured) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) {
        loadGaLive();
      }
    }, 30000);
    return () => window.clearInterval(timer);
  }, [autoRefreshLive, gaData?.configured, loadGaLive]);

  const handleSaveGaConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingGaConfig(true);
    try {
      await onSaveSettings({
        ...settings,
        analyticsIntegration: {
          ...settings.analyticsIntegration,
          ga4MeasurementId: gaMeasurementDraft.trim(),
          ga4PropertyId: gaPropertyDraft.trim(),
          ga4ServiceAccountJson: gaSaDraft.trim() || undefined,
        },
      });
      setGaSaDraft('');
      setShowGaConfig(false);
      await loadGaFull(period);
    } finally {
      setSavingGaConfig(false);
    }
  };

  const handleSaveNaver = async () => {
    if (!onSaveNaverReport) return;
    setSavingNaver(true);
    try {
      const queries = naverQueriesText.trim()
        ? parseNaverTable(naverQueriesText)
        : naverReport?.queries || [];
      const pages = naverPagesText.trim()
        ? parseNaverTable(naverPagesText)
        : naverReport?.pages || [];
      await onSaveNaverReport({
        baseDate: naverBaseDate,
        rangeDays: naverRangeDays,
        queries,
        pages,
        updatedAt: new Date().toISOString(),
      });
      setNaverQueriesText('');
      setNaverPagesText('');
    } finally {
      setSavingNaver(false);
    }
  };

  const filteredLiveScreens = useMemo(() => {
    const list = gaData?.topScreens || [];
    const q = liveSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter((s) => s.title.toLowerCase().includes(q));
  }, [gaData?.topScreens, liveSearch]);

  const filteredTopPages = useMemo(() => {
    const list = gaData?.topPages || [];
    const q = pageSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (p) => p.title.toLowerCase().includes(q) || p.path.toLowerCase().includes(q)
    );
  }, [gaData?.topPages, pageSearch]);

  const deltaBadge = useMemo(() => {
    if (!gaData?.configured || gaData.error) return null;
    const cur = gaData.totalViews || 0;
    const prev = gaData.previousViews || 0;
    if (!prev) {
      return {
        text: cur > 0 ? '직전 동일 기간 대비 신규 유입 시작' : '직전 동일 기간 대비 0회',
        negative: false,
      };
    }
    const pct = ((cur - prev) / prev) * 100;
    return {
      text: `직전 동일 기간 대비 ${pct >= 0 ? '+' : ''}${pct.toFixed(1)}%`,
      negative: pct < 0,
    };
  }, [gaData]);

  // === Local KV Daily Aggregation ===
  const agg = useMemo(() => {
    let totalPv = 0;
    let totalUv = 0;
    let totalPrints = 0;
    let totalDownloads = 0;
    let totalSenior = 0;

    const channelStats: Record<
      string,
      { views: number; android: number; ios: number; qr: number; live: number; schedule: number; call: number }
    > = {};
    const providerTotals: Record<string, number> = {};
    const searches: Record<string, number> = {};
    const zeroSearches: Record<string, number> = {};

    const ensureCh = (slug: string) => {
      if (!channelStats[slug]) {
        channelStats[slug] = { views: 0, android: 0, ios: 0, qr: 0, live: 0, schedule: 0, call: 0 };
      }
      return channelStats[slug];
    };

    for (const d of analytics) {
      totalPv += d.pageViews;
      totalUv += d.uniqueVisitors;
      totalPrints += d.sheetPrints;
      totalDownloads += d.sheetDownloads;
      totalSenior += d.seniorModeToggles;

      for (const [slug, v] of Object.entries(d.channelViews || {})) ensureCh(slug).views += v;
      for (const [slug, c] of Object.entries(d.appClicks || {})) {
        const s = ensureCh(slug);
        s.android += c.android || 0;
        s.ios += c.ios || 0;
        s.qr += c.qr || 0;
      }
      for (const [slug, o] of Object.entries(d.outboundClicks || {})) {
        const s = ensureCh(slug);
        s.live += o.live || 0;
        s.schedule += o.schedule || 0;
        s.call += o.call || 0;
      }
      for (const [p, v] of Object.entries(d.providerSelections || {})) {
        providerTotals[p] = (providerTotals[p] || 0) + v;
      }
      for (const [q, v] of Object.entries(d.searches || {})) {
        searches[q] = (searches[q] || 0) + v;
      }
      for (const [q, v] of Object.entries(d.zeroResultSearches || {})) {
        zeroSearches[q] = (zeroSearches[q] || 0) + v;
      }
    }

    return {
      totalPv,
      totalUv,
      totalPrints,
      totalDownloads,
      totalSenior,
      channelRows: Object.entries(channelStats).sort(
        (a, b) =>
          b[1].views + b[1].android + b[1].ios - (a[1].views + a[1].android + a[1].ios)
      ),
      providerRows: PROVIDERS.map((p) => ({
        ...p,
        count: providerTotals[p.slug] || 0,
      })).sort((a, b) => b.count - a.count),
      topSearches: Object.entries(searches).sort((a, b) => b[1] - a[1]).slice(0, 15),
      topZeroSearches: Object.entries(zeroSearches).sort((a, b) => b[1] - a[1]).slice(0, 10),
    };
  }, [analytics]);

  const periodLabel = getPeriodLabel(period);
  const maxPv = Math.max(1, ...analytics.map((d) => d.pageViews));
  const maxGaPv = Math.max(1, ...(gaData?.daily || []).map((d) => d.views));
  const maxProvider = Math.max(1, ...agg.providerRows.map((p) => p.count));
  const channelNameMap = new Map(channels.map((c) => [c.slug, c.name]));

  const exportCsv = () => {
    const useGa = Boolean(gaData?.configured && gaData.daily && gaData.daily.length > 0);
    const header = useGa
      ? '날짜,GA4조회수,GA4활성사용자,GA4세션'
      : '날짜,페이지뷰(PV),순방문자(UV),번호표인쇄,번호표PNG저장,큰글씨모드전환';
    const rows = useGa
      ? (gaData?.daily || []).map((d) => `${d.date},${d.views},${d.users},${d.sessions}`)
      : analytics.map(
          (d) =>
            `${d.date},${d.pageViews},${d.uniqueVisitors},${d.sheetPrints},${d.sheetDownloads},${d.seniorModeToggles}`
        );
    const bom = '\uFEFF';
    const blob = new Blob([bom + [header, ...rows].join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `홈쇼핑채널북_통계_${periodLabel}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Zero-Worker Info Banner */}
      <div className="rounded-2xl border border-sky-200 bg-sky-50/70 p-4 text-xs text-slate-700 leading-relaxed flex flex-wrap items-center justify-between gap-3">
        <div>
          <strong className="text-sky-900">Workers 요청 0회 통계 모드:</strong>{' '}
          방문자 집계는 GA4·네이버·Cloudflare가 직접 처리해 Workers 일일 한도를 전혀 쓰지 않습니다.
          관리자가 이 화면을 열 때만 GA4 Data API로 <strong>최근 30분 실시간 · 당일 · 전일 · 기간별</strong> 데이터를 조회합니다.
        </div>
        <button
          type="button"
          onClick={() => setShowGaConfig((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-sky-300 bg-white px-3 py-1.5 text-xs font-bold text-sky-900 hover:bg-sky-100 cursor-pointer shrink-0"
        >
          <Settings2 className="h-3.5 w-3.5" />
          GA4 API 연결 설정 {gaData?.configured ? '(연결됨)' : '(미연결)'}
        </button>
      </div>

      {/* Collapsible GA4 Data API Quick Setup Panel */}
      {showGaConfig && (
        <form
          onSubmit={handleSaveGaConfig}
          className="rounded-2xl border border-indigo-200 bg-white p-5 space-y-4 shadow-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">
                GA4 실시간(최근 30분) &amp; 기간별 통계 API 연결
              </h3>
              <p className="text-xs text-slate-500">
                Cloudflare Pages 환경변수(<code>GA4_PROPERTY_ID</code>, <code>GA4_SERVICE_ACCOUNT_JSON</code>) 또는 아래 입력란(KV 암호화 저장) 중 편한 방식으로 연결하세요.
              </p>
            </div>
            {settings.analyticsIntegration?.ga4ServiceAccountConfigured && (
              <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-bold text-emerald-800">
                서비스 계정 JSON 저장됨
              </span>
            )}
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                GA4 측정 ID (방문자 추적 태그 · G-XXXXXXXXXX)
              </label>
              <input
                type="text"
                value={gaMeasurementDraft}
                onChange={(e) => setGaMeasurementDraft(e.target.value)}
                placeholder="G-XXXXXXXXXX"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                GA4 속성 ID (숫자 · GA4 관리 → 속성 세부정보)
              </label>
              <input
                type="text"
                value={gaPropertyDraft}
                onChange={(e) => setGaPropertyDraft(e.target.value)}
                placeholder="예: 481234567"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              Google 서비스 계정 JSON (뷰어 권한 부여된 서비스 계정 키 · 비워두면 기존 값 유지)
            </label>
            <textarea
              rows={4}
              value={gaSaDraft}
              onChange={(e) => setGaSaDraft(e.target.value)}
              placeholder='{"type":"service_account","client_email":"...","private_key":"-----BEGIN PRIVATE KEY-----\n..."}'
              className="w-full rounded-xl border border-slate-300 bg-slate-50 p-2.5 text-xs font-mono"
            />
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowGaConfig(false)}
              className="rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              닫기
            </button>
            <button
              type="submit"
              disabled={savingGaConfig}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
            >
              <Save className="h-3.5 w-3.5" />
              {savingGaConfig ? '저장 및 연동 확인 중...' : 'GA4 연결 저장'}
            </button>
          </div>
        </form>
      )}

      {/* 1. Realtime Panel (Last 30 Minutes + Search Filter) */}
      <section className="rounded-2xl border border-emerald-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-3 w-3 rounded-full bg-emerald-500 animate-pulse" />
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                실시간 접속 현황 (최근 30분)
              </h2>
              <p className="text-xs text-slate-500">
                {gaData?.configured
                  ? gaData.error
                    ? gaData.error
                    : `${fmtKstTime(gaData.checkedAt)} 기준 (한국 시간) · 속성 ${gaData.propertyId}`
                  : gaData?.message || 'GA4 속성 ID와 서비스 계정을 연결하면 최근 30분 활성 사용자가 실시간 집계됩니다.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={autoRefreshLive}
                onChange={(e) => setAutoRefreshLive(e.target.checked)}
                className="h-3.5 w-3.5 accent-emerald-600"
              />
              30초 자동 갱신
            </label>
            <button
              type="button"
              disabled={liveLoading}
              onClick={loadGaLive}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-800 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${liveLoading ? 'animate-spin' : ''}`} />
              최근 30분 지금 갱신
            </button>
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-[220px_1fr]">
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 flex flex-col justify-center">
            <span className="text-xs font-bold text-emerald-800 flex items-center gap-1.5">
              <Activity className="h-3.5 w-3.5" />
              최근 30분 활성 사용자
            </span>
            <p className="mt-2 text-3xl font-black text-emerald-900 tabular-nums">
              {gaData?.configured && !gaData.error
                ? `${(gaData.activeUsers30m || 0).toLocaleString()}명`
                : '미연결'}
            </p>
            <span className="mt-1 text-[11px] text-emerald-700">
              {gaData?.configured ? 'GA4 Realtime API' : '상단 [GA4 API 연결 설정] 클릭'}
            </span>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-slate-800">
                실시간 조회 중인 페이지 TOP 15 (최근 30분)
              </span>
              <div className="relative w-full sm:w-64">
                <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={liveSearch}
                  onChange={(e) => setLiveSearch(e.target.value)}
                  placeholder="최근 30분 페이지·채널 검색..."
                  className="w-full rounded-lg border border-slate-300 bg-white pl-8 pr-2.5 py-1 text-xs focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            {!gaData?.configured ? (
              <p className="text-xs text-slate-500 py-3">
                GA4 속성 ID와 서비스 계정 JSON을 연결하면 최근 30분 내 방문자가 보고 있는 홈쇼핑 채널·편성표 페이지가 실시간 표시되고 검색 필터로 바로 찾을 수 있습니다.
              </p>
            ) : filteredLiveScreens.length === 0 ? (
              <p className="text-xs text-slate-500 py-3">
                {liveSearch.trim()
                  ? `'${liveSearch}'와 일치하는 최근 30분 활성 페이지가 없습니다.`
                  : '최근 30분 내 활성 페이지가 아직 없습니다. 공개 사이트를 열면 바로 집계됩니다.'}
              </p>
            ) : (
              <ul className="space-y-1.5 max-h-44 overflow-y-auto">
                {filteredLiveScreens.map((s, idx) => (
                  <li
                    key={`${s.title}-${idx}`}
                    className="flex items-center justify-between gap-2 rounded-lg bg-white border border-slate-200/80 px-3 py-1.5 text-xs"
                  >
                    <span className="font-bold text-slate-800 truncate">{s.title}</span>
                    <span className="shrink-0 font-bold text-emerald-700 tabular-nums">
                      {s.users.toLocaleString()}명 · {s.views.toLocaleString()}회
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      {/* 2. Period Toolbar (당일 · 전일 · 7일 · 14일 · 30일 · 60일 · 90일) */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-rose-600" />
            <h2 className="text-base font-extrabold text-slate-900">
              기간별 방문 통계 ({periodLabel})
            </h2>
            {deltaBadge && (
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                  deltaBadge.negative
                    ? 'bg-rose-100 text-rose-700'
                    : 'bg-emerald-100 text-emerald-800'
                }`}
              >
                {deltaBadge.text}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={gaLoading}
              onClick={() => loadGaFull(period)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${gaLoading ? 'animate-spin' : ''}`} />
              조회
            </button>
            <button
              type="button"
              onClick={exportCsv}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              CSV 내보내기
            </button>
            <a
              href="https://analytics.google.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-xl border border-slate-300 px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              GA4 <ExternalLink className="h-3 w-3" />
            </a>
            <a
              href="https://search.google.com/search-console"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-xl border border-slate-300 px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              GSC <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5 rounded-xl bg-slate-100 p-1.5">
          {PERIOD_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => onChangePeriod(opt.value)}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                period === opt.value
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-white hover:text-slate-900'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* 3. GA4 Full Report Section (when GA4 Data API is connected) */}
      {gaData?.configured && !gaData.error && (
        <div className="space-y-5">
          {/* GA4 5 KPIs */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <span className="text-xs text-slate-500 font-bold">페이지 조회수 ({periodLabel})</span>
              <p className="mt-1 text-2xl font-black text-slate-900 tabular-nums">
                {(gaData.totalViews || 0).toLocaleString()}회
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <span className="text-xs text-slate-500 font-bold">활성 사용자</span>
              <p className="mt-1 text-2xl font-black text-indigo-700 tabular-nums">
                {(gaData.totalUsers || 0).toLocaleString()}명
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <span className="text-xs text-slate-500 font-bold">세션</span>
              <p className="mt-1 text-2xl font-black text-slate-900 tabular-nums">
                {(gaData.totalSessions || 0).toLocaleString()}회
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <span className="text-xs text-slate-500 font-bold">참여율</span>
              <p className="mt-1 text-2xl font-black text-emerald-700 tabular-nums">
                {gaData.engagementRate ?? 0}%
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <span className="text-xs text-slate-500 font-bold">평균 체류시간</span>
              <p className="mt-1 text-2xl font-black text-rose-600 tabular-nums">
                {fmtDuration(gaData.avgSessionDuration)}
              </p>
            </div>
          </div>

          {/* GA4 Daily Chart */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <h3 className="text-sm font-extrabold text-slate-900 mb-3">
              GA4 {periodLabel} 일별 조회수 추이
            </h3>
            {!gaData.daily || gaData.daily.length === 0 ? (
              <p className="text-xs text-slate-400 py-8 text-center">
                선택한 기간({periodLabel})의 GA4 방문 데이터가 아직 집계되지 않았습니다.
              </p>
            ) : (
              <div className="flex items-end gap-1 h-40 overflow-x-auto pb-2">
                {gaData.daily.map((d) => {
                  const pct = Math.max(5, Math.round((d.views / maxGaPv) * 100));
                  return (
                    <div
                      key={d.date}
                      className="min-w-[18px] flex-1 flex flex-col items-center gap-1"
                      title={`${d.date}: 조회 ${d.views.toLocaleString()}회 · 사용자 ${d.users.toLocaleString()}명 · 세션 ${d.sessions.toLocaleString()}`}
                    >
                      <div className="w-full h-32 bg-slate-50 rounded-t flex items-end justify-center">
                        <div
                          className="w-full max-w-[24px] bg-rose-500 hover:bg-rose-600 rounded-t"
                          style={{ height: `${pct}%` }}
                        />
                      </div>
                      <span className="text-[9px] text-slate-400 tabular-nums">
                        {d.date.slice(5)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Search Engine / Platform Cards */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
            <h3 className="text-sm font-extrabold text-slate-900">
              검색엔진 · 플랫폼별 유입 현황 (세션 · {periodLabel})
            </h3>
            <div className="grid gap-3 grid-cols-2 md:grid-cols-3 lg:grid-cols-6">
              {(() => {
                const platforms = gaData.platforms || [];
                const totalSess = platforms.reduce((acc, p) => acc + p.sessions, 0);
                return platforms.map((p) => {
                  const pct = totalSess ? ((p.sessions / totalSess) * 100).toFixed(1) : '0.0';
                  return (
                    <div
                      key={p.key}
                      className={`rounded-xl border p-3 ${PLATFORM_STYLE[p.key] || PLATFORM_STYLE.direct}`}
                    >
                      <div className="flex items-center justify-between text-[11px] font-bold">
                        <span>{p.label}</span>
                        <span className="opacity-75">{pct}%</span>
                      </div>
                      <p className="mt-1.5 text-lg font-black tabular-nums">
                        {p.sessions.toLocaleString()}회
                      </p>
                    </div>
                  );
                });
              })()}
            </div>
          </div>

          {/* Sources + Top Pages */}
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
              <h3 className="text-sm font-extrabold text-slate-900">
                세부 유입 경로 (Source / Medium) TOP 10
              </h3>
              {(gaData.topSources || []).length === 0 ? (
                <p className="text-xs text-slate-400 py-6 text-center">유입 경로 데이터 없음</p>
              ) : (
                <ul className="space-y-1.5 text-xs">
                  {(gaData.topSources || []).map((s, idx) => (
                    <li
                      key={`${s.label}-${idx}`}
                      className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2"
                    >
                      <span className="font-semibold text-slate-800 truncate">{s.label}</span>
                      <span className="shrink-0 font-black text-slate-900 tabular-nums">
                        {s.sessions.toLocaleString()}회
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-extrabold text-slate-900">인기 페이지 TOP 20</h3>
                <input
                  type="search"
                  value={pageSearch}
                  onChange={(e) => setPageSearch(e.target.value)}
                  placeholder="페이지 경로·제목 검색..."
                  className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs"
                />
              </div>
              <div className="max-h-72 overflow-y-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-1.5 text-left">페이지</th>
                      <th className="py-1.5 text-right">조회수</th>
                      <th className="py-1.5 text-right">사용자</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredTopPages.length === 0 ? (
                      <tr>
                        <td colSpan={3} className="py-6 text-center text-slate-400">
                          집계된 페이지가 없습니다.
                        </td>
                      </tr>
                    ) : (
                      filteredTopPages.map((p, idx) => (
                        <tr key={`${p.path}-${idx}`} className="hover:bg-slate-50">
                          <td className="py-2 pr-2">
                            <a
                              href={p.path}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="font-bold text-slate-900 hover:text-rose-600 block truncate max-w-[260px]"
                            >
                              {p.title || p.path}
                            </a>
                            <span className="font-mono text-[10px] text-slate-400">{p.path}</span>
                          </td>
                          <td className="py-2 text-right font-bold tabular-nums">
                            {p.views.toLocaleString()}
                          </td>
                          <td className="py-2 text-right text-slate-600 tabular-nums">
                            {p.users.toLocaleString()}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Devices + Cities + Custom Events */}
          <div className="grid gap-5 lg:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
              <h3 className="text-sm font-extrabold text-slate-900">기기별 방문 비중</h3>
              {(() => {
                const devs = gaData.devices || [];
                const tot = Math.max(1, devs.reduce((a, d) => a + d.sessions, 0));
                return devs.length === 0 ? (
                  <p className="text-xs text-slate-400 py-4 text-center">기기 데이터 없음</p>
                ) : (
                  <div className="space-y-2.5">
                    {devs.map((d) => {
                      const pct = Math.round((d.sessions / tot) * 100);
                      return (
                        <div key={d.key}>
                          <div className="flex justify-between text-xs font-bold mb-1">
                            <span className="text-slate-700">{d.label}</span>
                            <span className="tabular-nums text-slate-900">
                              {d.sessions.toLocaleString()} ({pct}%)
                            </span>
                          </div>
                          <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-indigo-500"
                              style={{ width: `${Math.max(4, pct)}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
              <h3 className="text-sm font-extrabold text-slate-900">방문 도시 TOP 8</h3>
              {(gaData.cities || []).length === 0 ? (
                <p className="text-xs text-slate-400 py-4 text-center">도시 데이터 없음</p>
              ) : (
                <ul className="space-y-1.5 text-xs">
                  {(gaData.cities || []).map((c, idx) => (
                    <li
                      key={`${c.city}-${idx}`}
                      className="flex justify-between rounded-lg bg-slate-50 px-3 py-1.5"
                    >
                      <span className="font-bold text-slate-800">{c.city}</span>
                      <span className="font-black text-slate-900 tabular-nums">
                        {c.users.toLocaleString()}명
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
              <h3 className="text-sm font-extrabold text-slate-900">핵심 기능 이벤트 (GA4)</h3>
              <dl className="grid grid-cols-2 gap-2 text-xs">
                {EVENT_LABELS.map((ev) => (
                  <div
                    key={ev.key}
                    className="rounded-lg bg-slate-50 px-2.5 py-2 flex flex-col justify-between"
                  >
                    <dt className="text-[11px] text-slate-500 font-semibold">{ev.label}</dt>
                    <dd className="mt-0.5 text-sm font-black text-slate-900 tabular-nums">
                      {(gaData.events?.[ev.key] || 0).toLocaleString()}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </div>
      )}

      {/* 4. Naver Search Advisor Paste Analyzer (Reference Pattern) */}
      <section className="rounded-2xl border border-emerald-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="inline-flex rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
              네이버 서치어드바이저 연동 분석기
            </span>
            <h3 className="mt-1 text-sm font-extrabold text-slate-900">
              네이버 검색어 · 인기 페이지 붙여넣기 리포트 (Workers 0회)
            </h3>
            <p className="text-xs text-slate-500">
              네이버 서치어드바이저 [리포트 → 검색어 / 인기 페이지] 표를 그대로 복사해 붙여넣으면 클릭·노출·CTR을 자동 집계해 KV에 저장합니다.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={naverBaseDate}
              onChange={(e) => setNaverBaseDate(e.target.value)}
              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
            />
            <select
              value={naverRangeDays}
              onChange={(e) => setNaverRangeDays(Number(e.target.value))}
              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold"
            >
              <option value={1}>당일 / 1일</option>
              <option value={7}>최근 7일</option>
              <option value={14}>최근 14일</option>
              <option value={30}>최근 30일</option>
              <option value={60}>최근 60일</option>
              <option value={90}>최근 90일</option>
            </select>
            <button
              type="button"
              disabled={savingNaver}
              onClick={handleSaveNaver}
              className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
            >
              <Save className="h-3.5 w-3.5" />
              {savingNaver ? '분석 저장 중...' : '리포트 분석·저장'}
            </button>
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              상위 검색어 표 붙여넣기 (형식: 검색어, 클릭수, 노출수, CTR)
            </label>
            <textarea
              rows={3}
              value={naverQueriesText}
              onChange={(e) => setNaverQueriesText(e.target.value)}
              placeholder="KT 현대홈쇼핑 채널번호, 42, 380, 11.05"
              className="w-full rounded-xl border border-slate-300 bg-slate-50 p-2.5 text-xs font-mono"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              인기 페이지 표 붙여넣기 (형식: URL/경로, 클릭수, 노출수, CTR)
            </label>
            <textarea
              rows={3}
              value={naverPagesText}
              onChange={(e) => setNaverPagesText(e.target.value)}
              placeholder="/channels, 85, 620, 13.71"
              className="w-full rounded-xl border border-slate-300 bg-slate-50 p-2.5 text-xs font-mono"
            />
          </div>
        </div>

        {naverReport && (naverReport.queries.length > 0 || naverReport.pages.length > 0) && (
          <div className="grid gap-4 md:grid-cols-2 pt-2 border-t border-slate-100">
            <div>
              <h4 className="text-xs font-extrabold text-slate-800 mb-2">
                저장된 네이버 상위 검색어 ({naverReport.baseDate} · {naverReport.rangeDays}일)
              </h4>
              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {naverReport.queries.slice(0, 12).map((q, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-1.5 text-xs"
                  >
                    <span className="font-bold text-slate-800 truncate">{q.label}</span>
                    <span className="shrink-0 tabular-nums text-slate-600">
                      클릭 <strong className="text-emerald-700">{q.clicks}</strong> · 노출{' '}
                      {q.impressions} · CTR {q.ctr}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <h4 className="text-xs font-extrabold text-slate-800 mb-2">저장된 네이버 인기 페이지</h4>
              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {naverReport.pages.slice(0, 12).map((p, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-1.5 text-xs"
                  >
                    <span className="font-mono text-slate-800 truncate">{p.label}</span>
                    <span className="shrink-0 tabular-nums text-slate-600">
                      클릭 <strong className="text-sky-700">{p.clicks}</strong> · 노출{' '}
                      {p.impressions} · CTR {p.ctr}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* 5. Local KV Summary KPIs & Daily Trend */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-extrabold text-slate-900">
            자체 KV 기록 요약 ({periodLabel} · {analytics.length}일 구간)
          </h3>
          <span className="text-[11px] text-slate-500">
            {analytics.length > 0
              ? analytics.length === 1
                ? analytics[0].date
                : `${analytics[0].date} ~ ${analytics[analytics.length - 1].date}`
              : ''}
          </span>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <span className="text-xs text-slate-500 font-bold">누적 페이지뷰</span>
            <p className="mt-1 text-2xl font-black text-slate-900 tabular-nums">
              {agg.totalPv.toLocaleString()}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <span className="text-xs text-slate-500 font-bold">누적 일별 순방문자</span>
            <p className="mt-1 text-2xl font-black text-slate-900 tabular-nums">
              {agg.totalUv.toLocaleString()}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <span className="text-xs text-slate-500 font-bold">번호표 A4 인쇄</span>
            <p className="mt-1 text-2xl font-black text-rose-600 tabular-nums">
              {agg.totalPrints.toLocaleString()}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <span className="text-xs text-slate-500 font-bold">번호표 PNG 저장</span>
            <p className="mt-1 text-2xl font-black text-indigo-600 tabular-nums">
              {agg.totalDownloads.toLocaleString()}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <span className="text-xs text-slate-500 font-bold">큰 글씨 모드 사용</span>
            <p className="mt-1 text-2xl font-black text-emerald-600 tabular-nums">
              {agg.totalSenior.toLocaleString()}
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <h3 className="text-sm font-extrabold text-slate-900 mb-3">
            {periodLabel} 페이지뷰(PV) 추이
          </h3>
          <div className="flex items-end gap-1 h-40 overflow-x-auto pb-2">
            {analytics.map((d) => {
              const pct = Math.max(3, Math.round((d.pageViews / maxPv) * 100));
              return (
                <div
                  key={d.date}
                  className="min-w-[14px] flex-1 flex flex-col items-center gap-1"
                  title={`${d.date}: PV ${d.pageViews}, UV ${d.uniqueVisitors}`}
                >
                  <div className="w-full h-32 bg-slate-50 rounded-t flex items-end justify-center">
                    <div
                      className="w-full max-w-[20px] bg-indigo-500 hover:bg-indigo-600 rounded-t"
                      style={{ height: `${pct}%` }}
                    />
                  </div>
                  {analytics.length <= 30 && (
                    <span className="text-[9px] text-slate-400 tabular-nums">
                      {analytics.length === 1 ? d.date.slice(5) : d.date.slice(8)}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* 6. Channel Conversion Table */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <h3 className="text-sm font-extrabold text-slate-900 mb-3">
          채널별 조회수 · 앱 다운로드 · 아웃바운드 전환 통계 ({periodLabel})
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-sm border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-extrabold text-slate-600">
                <th className="p-2.5 text-left">채널</th>
                <th className="p-2.5 text-right">상세 조회</th>
                <th className="p-2.5 text-right">Android 앱</th>
                <th className="p-2.5 text-right">iOS 앱</th>
                <th className="p-2.5 text-right">QR 스캔탭</th>
                <th className="p-2.5 text-right">편성표·라이브</th>
                <th className="p-2.5 text-right">고객센터 전화</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {agg.channelRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-xs text-slate-400">
                    아직 집계된 자체 채널 이벤트가 없습니다. (GA4 연동 시 상단 핵심 기능 이벤트 카드에 집계됩니다.)
                  </td>
                </tr>
              ) : (
                agg.channelRows.map(([slug, st]) => (
                  <tr key={slug} className="hover:bg-slate-50">
                    <td className="p-2.5 font-bold text-slate-900">
                      {channelNameMap.get(slug) || slug}
                    </td>
                    <td className="p-2.5 text-right font-bold tabular-nums">{st.views}</td>
                    <td className="p-2.5 text-right text-emerald-700 font-bold tabular-nums">
                      {st.android}
                    </td>
                    <td className="p-2.5 text-right text-indigo-700 font-bold tabular-nums">
                      {st.ios}
                    </td>
                    <td className="p-2.5 text-right text-slate-600 tabular-nums">{st.qr}</td>
                    <td className="p-2.5 text-right text-slate-700 tabular-nums">
                      {st.live + st.schedule}
                    </td>
                    <td className="p-2.5 text-right text-rose-600 font-bold tabular-nums">
                      {st.call}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 7. Provider Share & Search Queries */}
      <div className="grid gap-5 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
          <h3 className="text-sm font-extrabold text-slate-900">통신사 선택 비중</h3>
          <div className="space-y-2.5">
            {agg.providerRows.map((p) => (
              <div key={p.slug}>
                <div className="flex justify-between text-xs font-bold mb-1">
                  <span className="text-slate-700">{p.shortName}</span>
                  <span className="tabular-nums text-slate-900">{p.count}회</span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${Math.max(4, Math.round((p.count / maxProvider) * 100))}%`,
                      backgroundColor: p.badgeColor,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
          <div className="flex items-center gap-1.5">
            <Search className="h-4 w-4 text-slate-500" />
            <h3 className="text-sm font-extrabold text-slate-900">인기 검색어 TOP 15</h3>
          </div>
          {agg.topSearches.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">검색 데이터 없음</p>
          ) : (
            <ul className="space-y-1.5 text-xs">
              {agg.topSearches.map(([term, cnt]) => (
                <li key={term} className="flex justify-between rounded-lg bg-slate-50 px-3 py-2">
                  <span className="font-bold text-slate-800">{term}</span>
                  <span className="font-black text-slate-900 tabular-nums">{cnt}회</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-5 space-y-3">
          <div className="flex items-center gap-1.5">
            <AlertTriangle className="h-4 w-4 text-amber-600" />
            <h3 className="text-sm font-extrabold text-amber-950">검색 결과 0건 키워드</h3>
          </div>
          <p className="text-[11px] text-amber-800">
            방문자가 찾았지만 결과가 없던 검색어입니다. 신규 콘텐츠·FAQ 보강에 활용하세요.
          </p>
          {agg.topZeroSearches.length === 0 ? (
            <p className="text-xs text-amber-700/70 py-4 text-center">0건 검색어 없음</p>
          ) : (
            <ul className="space-y-1.5 text-xs">
              {agg.topZeroSearches.map(([term, cnt]) => (
                <li key={term} className="flex justify-between rounded-lg bg-white px-3 py-2">
                  <span className="font-bold text-slate-800">{term}</span>
                  <span className="font-black text-amber-700 tabular-nums">{cnt}회</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
