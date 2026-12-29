import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  Database,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  LayoutDashboard,
  Lock,
  LogOut,
  Settings,
  ShieldCheck,
  Tv,
  X,
  ExternalLink,
} from 'lucide-react';
import type {
  AnalyticsPeriod,
  ChannelItem,
  DailyAnalytics,
  GuideData,
  NaverSearchReport,
  ScheduleItem,
  SeoData,
  SiteSettings,
} from '../../types/domain';
import DashboardTab from './DashboardTab';
import SeoAuditPanel from './SeoAuditPanel';
import IndexingTab from './IndexingTab';
import AnalyticsTab from './AnalyticsTab';
import ChannelsTab from './ChannelsTab';
import GuidesSettingsTab from './GuidesSettingsTab';

type TabId = 'dashboard' | 'seo-audit' | 'indexing' | 'analytics' | 'channels' | 'settings';

const EXTERNAL_CONSOLES = [
  { label: 'Google Search Console', href: 'https://search.google.com/search-console', badge: '구글 색인' },
  { label: '네이버 서치어드바이저', href: 'https://searchadvisor.naver.com/console/board', badge: '네이버 색인' },
  { label: '네이버 애널리틱스', href: 'https://analytics.naver.com/', badge: 'WCS 통계' },
  { label: 'Bing 웹마스터', href: 'https://www.bing.com/webmasters', badge: 'Bing/AI' },
  { label: 'Google AdSense', href: 'https://adsense.google.com/adsense/u/0/pub-8901961241982505/myads/sites', badge: '애드센스' },
  { label: 'Cloudflare Pages', href: 'https://dash.cloudflare.com/8ac8d1b4396d8c842a2d661469c790c2/pages/view/homeshopping-channelbook', badge: '배포·도메인' },
  { label: 'GitHub 저장소', href: 'https://github.com/daonjoyful/homeshopping-channelbook', badge: '자동편성' },
];

interface OverviewPayload {
  kvConnected: boolean;
  username?: string;
  channels: ChannelItem[];
  schedules: ScheduleItem[];
  guides: GuideData;
  seo: SeoData;
  settings: SiteSettings;
  indexableUrls: string[];
  analytics: DailyAnalytics[];
  naverReport?: NaverSearchReport | null;
}

export default function AdminApp() {
  const [authChecked, setAuthChecked] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [showLoginPw, setShowLoginPw] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [tab, setTab] = useState<TabId>('dashboard');
  const [period, setPeriod] = useState<AnalyticsPeriod>('30');
  const [data, setData] = useState<OverviewPayload | null>(null);
  const [toast, setToast] = useState<string>('');
  const [submittingIndex, setSubmittingIndex] = useState(false);

  // Password Change Modal state
  const [pwModalOpen, setPwModalOpen] = useState(false);
  const [pwCurrent, setPwCurrent] = useState('');
  const [pwNext, setPwNext] = useState('');
  const [pwConfirm, setPwConfirm] = useState('');
  const [pwShow, setPwShow] = useState(false);
  const [pwError, setPwError] = useState('');
  const [pwBusy, setPwBusy] = useState(false);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  const fetchOverview = useCallback(async (rangePeriod: AnalyticsPeriod) => {
    const res = await fetch(`/api/admin/overview?period=${encodeURIComponent(rangePeriod)}`);
    if (res.status === 401) {
      setAuthenticated(false);
      return;
    }
    const json = (await res.json()) as { ok?: boolean } & OverviewPayload;
    if (json.ok) {
      setData(json);
    }
  }, []);

  useEffect(() => {
    fetch('/api/admin/auth')
      .then((r) => r.json() as Promise<{ authenticated?: boolean }>)
      .then((j) => {
        setAuthenticated(Boolean(j.authenticated));
        setAuthChecked(true);
      })
      .catch(() => setAuthChecked(true));
  }, []);

  useEffect(() => {
    if (authenticated) {
      fetchOverview(period);
    }
  }, [authenticated, period, fetchOverview]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    const res = await fetch('/api/admin/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: username.trim() || 'admin', password }),
    });
    const json = (await res.json()) as { ok?: boolean; error?: string; username?: string };
    if (!res.ok || !json.ok) {
      setLoginError(json.error || '로그인에 실패했습니다.');
      return;
    }
    if (json.username) setUsername(json.username);
    setPassword('');
    setAuthenticated(true);
  };

  const handleLogout = async () => {
    await fetch('/api/admin/auth', { method: 'DELETE' });
    setAuthenticated(false);
    setData(null);
  };

  const saveChannels = async (channels: ChannelItem[]) => {
    const res = await fetch('/api/admin/channels', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ channels }),
    });
    if (res.ok) {
      showToast('채널 정보가 저장되었습니다.');
      fetchOverview(period);
    }
  };

  const saveSchedules = async (schedules: ScheduleItem[]) => {
    const res = await fetch('/api/admin/schedules', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ schedules }),
    });
    if (res.ok) {
      showToast('편성표가 저장되었습니다.');
      fetchOverview(period);
    }
  };

  const saveGuides = async (guides: GuideData) => {
    const res = await fetch('/api/admin/guides', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ guides }),
    });
    if (res.ok) {
      showToast('가이드·공지 콘텐츠가 저장되었습니다.');
      fetchOverview(period);
    }
  };

  const saveSeo = async (seo: SeoData) => {
    const res = await fetch('/api/admin/seo', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ seo }),
    });
    if (res.ok) {
      showToast('색인 및 SEO 설정이 저장되었습니다.');
      fetchOverview(period);
    }
  };

  const saveSettings = async (settings: SiteSettings) => {
    const res = await fetch('/api/admin/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ settings }),
    });
    if (res.ok) {
      showToast('사이트 및 수익화 설정이 저장되었습니다.');
      fetchOverview(period);
    }
  };

  const submitIndexNow = async (urls?: string[]) => {
    setSubmittingIndex(true);
    try {
      const res = await fetch('/api/admin/seo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ urls }),
      });
      const json = (await res.json()) as { message?: string };
      showToast(json.message || 'IndexNow 제출 요청이 처리되었습니다.');
      fetchOverview(period);
    } finally {
      setSubmittingIndex(false);
    }
  };

  const saveNaverReport = async (report: NaverSearchReport) => {
    const res = await fetch('/api/admin/naver-report', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ report }),
    });
    if (res.ok) {
      showToast('네이버 서치어드바이저 검색 리포트가 저장되었습니다.');
      fetchOverview(period);
    }
  };

  const changePassword = async (
    newPassword: string,
    currentPassword?: string
  ): Promise<{ ok: boolean; error?: string }> => {
    const res = await fetch('/api/admin/auth', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    const json = (await res.json()) as { ok?: boolean; error?: string };
    if (res.ok && json.ok) {
      showToast('관리자 비밀번호가 안전하게 변경되었습니다.');
      return { ok: true };
    }
    const errMsg = json.error || '비밀번호 변경에 실패했습니다.';
    showToast(errMsg);
    return { ok: false, error: errMsg };
  };

  const handleModalPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError('');
    if (!pwCurrent.trim()) {
      setPwError('현재 비밀번호를 입력해 주세요.');
      return;
    }
    if (pwNext.trim().length < 6) {
      setPwError('새 비밀번호는 6자 이상 입력해 주세요.');
      return;
    }
    if (pwNext !== pwConfirm) {
      setPwError('새 비밀번호와 확인 비밀번호가 일치하지 않습니다.');
      return;
    }
    setPwBusy(true);
    try {
      const result = await changePassword(pwNext.trim(), pwCurrent.trim());
      if (result.ok) {
        setPwCurrent('');
        setPwNext('');
        setPwConfirm('');
        setPwModalOpen(false);
      } else {
        setPwError(result.error || '비밀번호 변경에 실패했습니다.');
      }
    } finally {
      setPwBusy(false);
    }
  };

  if (!authChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 text-slate-300 text-sm">
        관리자 세션을 확인 중입니다...
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 px-4">
        <form
          onSubmit={handleLogin}
          className="w-full max-w-md rounded-3xl border border-slate-800 bg-slate-900 p-8 text-white shadow-2xl space-y-5"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-rose-600">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold">홈쇼핑채널북 관리자</h1>
              <p className="text-xs text-slate-400">대시보드 · 색인 · 통계 · 상세정보 콘솔</p>
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <label htmlFor="admin-username" className="block text-xs font-bold text-slate-300 mb-1.5">
                관리자 아이디
              </label>
              <input
                id="admin-username"
                name="username"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="admin"
                required
                className="w-full rounded-xl border border-slate-700 bg-slate-800 px-4 py-3 text-sm text-white focus:border-rose-500 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="admin-password" className="block text-xs font-bold text-slate-300 mb-1.5">
                비밀번호
              </label>
              <div className="relative">
                <input
                  id="admin-password"
                  name="password"
                  type={showLoginPw ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="비밀번호를 입력하세요"
                  autoFocus
                  required
                  className="w-full rounded-xl border border-slate-700 bg-slate-800 px-4 py-3 pr-16 text-sm text-white focus:border-rose-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowLoginPw((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg bg-slate-700 px-2.5 py-1 text-[11px] font-bold text-slate-200 hover:bg-slate-600 cursor-pointer"
                >
                  {showLoginPw ? '숨김' : '보기'}
                </button>
              </div>
            </div>
            {loginError && <p className="text-xs font-semibold text-rose-400">{loginError}</p>}
          </div>

          <button
            type="submit"
            className="w-full rounded-xl bg-rose-600 py-3 text-sm font-extrabold text-white hover:bg-rose-500 transition cursor-pointer"
          >
            로그인
          </button>

          <p className="text-[11px] text-slate-500 leading-relaxed">
            ※ 자체 아이디·비밀번호 인증(PBKDF2-SHA256 + 서명 세션 쿠키)으로 보호됩니다. 기본 아이디는{' '}
            <code>admin</code>입니다.
          </p>
          <a href="/" className="block text-center text-xs text-slate-400 hover:text-white">
            ← 사용자 사이트로 돌아가기
          </a>
        </form>
      </div>
    );
  }

  const navItems: { id: TabId; label: string; icon: React.ReactNode }[] = [
    { id: 'dashboard', label: '대시보드 · 품질', icon: <LayoutDashboard className="h-4 w-4" /> },
    { id: 'seo-audit', label: 'SEO 정밀진단 (14항목)', icon: <ShieldCheck className="h-4 w-4" /> },
    { id: 'indexing', label: '색인관리 (IndexNow)', icon: <Globe className="h-4 w-4" /> },
    { id: 'analytics', label: '통계관리', icon: <BarChart3 className="h-4 w-4" /> },
    { id: 'channels', label: '채널·편성표 CMS', icon: <Tv className="h-4 w-4" /> },
    { id: 'settings', label: '콘텐츠·애드센스·설정', icon: <Settings className="h-4 w-4" /> },
  ];

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col lg:flex-row">
      {/* Dark Sidebar */}
      <aside className="w-full lg:w-64 bg-slate-950 text-slate-200 flex flex-col justify-between shrink-0">
        <div className="p-5 space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-base font-black text-white">관리자 콘솔</span>
              <span className="block text-[11px] text-slate-400">
                {data?.settings.siteName || '홈쇼핑채널북'}
              </span>
            </div>
            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-lg bg-slate-800 p-2 text-slate-300 hover:text-white"
              title="사용자 사이트 열기"
            >
              <ExternalLink className="h-4 w-4" />
            </a>
          </div>

          {/* KV Connection Badge */}
          <div
            className={`rounded-xl px-3 py-2 text-[11px] font-bold flex items-center gap-2 ${
              data?.kvConnected
                ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
            }`}
          >
            <Database className="h-3.5 w-3.5 shrink-0" />
            <span>
              {data?.kvConnected
                ? 'Cloudflare KV 실시간 연결됨'
                : '로컬 메모리 모드 (KV 바인딩 대기)'}
            </span>
          </div>

          <nav className="space-y-1">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`w-full flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-bold transition cursor-pointer ${
                  tab === item.id
                    ? 'bg-rose-600 text-white'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                {item.icon}
                {item.label}
              </button>
            ))}
          </nav>
        </div>

        <div className="p-5 border-t border-slate-800 space-y-4">
          <div className="space-y-1">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 px-1">
              외부 운영 콘솔 바로가기
            </p>
            {EXTERNAL_CONSOLES.map((c) => (
              <a
                key={c.label}
                href={c.href}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-slate-300 hover:bg-slate-800 hover:text-white transition"
              >
                <span className="truncate">{c.label}</span>
                <span className="shrink-0 rounded bg-slate-800 px-1.5 py-0.5 text-[9px] text-slate-400">
                  {c.badge}
                </span>
              </a>
            ))}
          </div>

          <div className="space-y-2">
            <button
              type="button"
              onClick={() => {
                setPwError('');
                setPwModalOpen(true);
              }}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-slate-900 border border-slate-700 py-2.5 text-xs font-bold text-amber-300 hover:bg-slate-800 hover:text-amber-200 cursor-pointer"
            >
              <KeyRound className="h-3.5 w-3.5" />
              비밀번호 변경
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-slate-800 py-2.5 text-xs font-bold text-slate-300 hover:bg-slate-700 hover:text-white cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              로그아웃
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-5 sm:p-8 max-w-7xl w-full mx-auto">
        {/* Top Utility Bar */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xs">
          <div className="flex items-center gap-2 text-xs">
            <span className="font-extrabold text-slate-900">
              {data?.settings.siteName || '홈쇼핑채널북'} 통합 운영 콘솔
            </span>
            <span className="hidden sm:inline text-slate-300">|</span>
            <span className="hidden sm:inline text-slate-500 font-mono">
              {data?.settings.siteUrl || 'https://homeshopping.dailylife137.com'}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden sm:inline-flex items-center rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-700">
              ID: {data?.username || username || 'admin'}
            </span>
            <button
              type="button"
              onClick={() => {
                setPwError('');
                setPwModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-800 hover:bg-slate-100 cursor-pointer"
            >
              <KeyRound className="h-3.5 w-3.5 text-amber-600" />
              비밀번호 변경
            </button>
            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-800"
            >
              공개 사이트 ↗
            </a>
          </div>
        </div>

        {/* Password Change Modal */}
        {pwModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
            <form
              onSubmit={handleModalPasswordSubmit}
              className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <KeyRound className="h-5 w-5 text-rose-600" />
                  <h2 className="text-base font-extrabold text-slate-900">관리자 비밀번호 변경</h2>
                </div>
                <button
                  type="button"
                  onClick={() => setPwModalOpen(false)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                  aria-label="닫기"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <p className="text-xs text-slate-500 leading-relaxed">
                변경된 비밀번호는 PBKDF2-SHA256으로 암호화되어 Cloudflare KV에 즉시 저장됩니다.
              </p>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">현재 비밀번호</label>
                  <input
                    type={pwShow ? 'text' : 'password'}
                    value={pwCurrent}
                    onChange={(e) => setPwCurrent(e.target.value)}
                    placeholder="현재 비밀번호 입력"
                    required
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-rose-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    새 비밀번호 (6자 이상)
                  </label>
                  <input
                    type={pwShow ? 'text' : 'password'}
                    value={pwNext}
                    onChange={(e) => setPwNext(e.target.value)}
                    placeholder="영문·숫자·특수문자 조합 권장"
                    required
                    minLength={6}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-rose-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">새 비밀번호 확인</label>
                  <input
                    type={pwShow ? 'text' : 'password'}
                    value={pwConfirm}
                    onChange={(e) => setPwConfirm(e.target.value)}
                    placeholder="새 비밀번호를 한 번 더 입력"
                    required
                    minLength={6}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-rose-500 focus:outline-none"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => setPwShow((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  {pwShow ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  {pwShow ? '비밀번호 숨기기' : '비밀번호 표시'}
                </button>
              </div>

              {pwError && (
                <p className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-bold text-rose-700">
                  {pwError}
                </p>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPwModalOpen(false)}
                  className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  취소
                </button>
                <button
                  type="submit"
                  disabled={pwBusy}
                  className="rounded-xl bg-rose-600 px-5 py-2.5 text-xs font-extrabold text-white hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
                >
                  {pwBusy ? '변경 중...' : '비밀번호 변경 저장'}
                </button>
              </div>
            </form>
          </div>
        )}
        {toast && (
          <div className="fixed bottom-5 right-5 z-50 rounded-2xl bg-slate-900 px-5 py-3 text-xs font-bold text-white shadow-xl border border-slate-700">
            {toast}
          </div>
        )}

        {!data ? (
          <div className="rounded-2xl bg-white p-12 text-center text-sm text-slate-500">
            관리자 데이터를 불러오는 중입니다...
          </div>
        ) : (
          <>
            {tab === 'dashboard' && (
              <DashboardTab
                channels={data.channels}
                schedules={data.schedules}
                seo={data.seo}
                analytics={data.analytics}
                indexableUrls={data.indexableUrls}
                onNavigateTab={setTab}
                onQuickIndexNow={() => submitIndexNow(data.indexableUrls)}
                submittingIndex={submittingIndex}
              />
            )}
            {tab === 'seo-audit' && (
              <SeoAuditPanel settings={data.settings} onNotify={showToast} />
            )}
            {tab === 'indexing' && (
              <IndexingTab
                seo={data.seo}
                indexableUrls={data.indexableUrls}
                siteUrl={data.settings.siteUrl}
                onSaveSeo={saveSeo}
                onSubmitIndexNow={submitIndexNow}
                submitting={submittingIndex}
              />
            )}
            {tab === 'analytics' && (
              <AnalyticsTab
                analytics={data.analytics}
                channels={data.channels}
                period={period}
                onChangePeriod={setPeriod}
                settings={data.settings}
                onSaveSettings={saveSettings}
                naverReport={data.naverReport || null}
                onSaveNaverReport={saveNaverReport}
              />
            )}
            {tab === 'channels' && (
              <ChannelsTab
                channels={data.channels}
                schedules={data.schedules}
                onSaveChannels={saveChannels}
                onSaveSchedules={saveSchedules}
              />
            )}
            {tab === 'settings' && (
              <GuidesSettingsTab
                guides={data.guides}
                settings={data.settings}
                onSaveGuides={saveGuides}
                onSaveSettings={saveSettings}
                onChangePassword={changePassword}
              />
            )}
          </>
        )}
      </main>
    </div>
  );
}
