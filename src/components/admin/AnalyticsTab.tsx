import React, { useMemo, useState } from 'react';
import { Download, BarChart3, Search, AlertTriangle, Save } from 'lucide-react';
import type {
  ChannelItem,
  DailyAnalytics,
  NaverSearchReport,
  NaverSearchRow,
} from '../../types/domain';
import { PROVIDERS } from '../../data/seed';

interface Props {
  analytics: DailyAnalytics[];
  channels: ChannelItem[];
  days: number;
  onChangeDays: (days: 7 | 30 | 90) => void;
  naverReport?: NaverSearchReport | null;
  onSaveNaverReport?: (report: NaverSearchReport) => Promise<void>;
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
  days,
  onChangeDays,
  naverReport,
  onSaveNaverReport,
}: Props) {
  const [naverBaseDate, setNaverBaseDate] = useState(
    naverReport?.baseDate || new Date().toISOString().slice(0, 10)
  );
  const [naverRangeDays, setNaverRangeDays] = useState(naverReport?.rangeDays || 30);
  const [naverQueriesText, setNaverQueriesText] = useState('');
  const [naverPagesText, setNaverPagesText] = useState('');
  const [savingNaver, setSavingNaver] = useState(false);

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

  const maxPv = Math.max(1, ...analytics.map((d) => d.pageViews));
  const maxProvider = Math.max(1, ...agg.providerRows.map((p) => p.count));
  const channelNameMap = new Map(channels.map((c) => [c.slug, c.name]));

  const exportCsv = () => {
    const header = '날짜,페이지뷰(PV),순방문자(UV),번호표인쇄,번호표PNG저장,큰글씨모드전환';
    const rows = analytics.map(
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
    a.download = `홈쇼핑채널북_통계_${days}일.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-sky-200 bg-sky-50/70 p-4 text-xs text-slate-700 leading-relaxed">
        <strong className="text-sky-900">Cloudflare Workers 일일 한도 보호 모드 적용 중:</strong>{' '}
        다른 운영 사이트의 Workers 한도를 보호하기 위해 일반 방문자 페이지뷰의 자체 Worker 호출을 중단했습니다.
        실시간 방문자·클릭 통계는 <strong>[콘텐츠·수익화·설정]</strong> 탭에서{' '}
        <strong>GA4 측정 ID</strong> 또는 <strong>Cloudflare Web Analytics 토큰</strong>을 입력해{' '}
        <strong>Workers 요청 0회</strong>로 무제한 무료 집계하세요.
      </div>

      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-5 w-5 text-rose-600" />
          <h2 className="text-base font-extrabold text-slate-900">자체 수집 상세 통계 분석</h2>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex rounded-xl bg-slate-100 p-1">
            {([7, 30, 90] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => onChangeDays(d)}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer ${
                  days === d ? 'bg-slate-900 text-white' : 'text-slate-600'
                }`}
              >
                최근 {d}일
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            CSV 내보내기
          </button>
        </div>
      </div>

      {/* Summary KPIs */}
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

      {/* Daily Trend Bars */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <h3 className="text-sm font-extrabold text-slate-900 mb-3">
          최근 {days}일 페이지뷰(PV) 추이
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
                {days <= 30 && (
                  <span className="text-[9px] text-slate-400 tabular-nums">{d.date.slice(8)}</span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Naver Search Advisor Paste Analyzer (Reference Pattern) */}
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
              <option value={7}>최근 7일</option>
              <option value={30}>최근 30일</option>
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

      {/* Channel Conversion Table */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <h3 className="text-sm font-extrabold text-slate-900 mb-3">
          채널별 조회수 · 앱 다운로드 · 아웃바운드 전환 통계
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
                    아직 집계된 채널 이벤트가 없습니다.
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

      {/* Provider Share & Search Queries */}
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
