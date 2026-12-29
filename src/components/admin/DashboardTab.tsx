import React, { useMemo } from 'react';
import {
  Activity,
  BarChart3,
  Globe,
  Printer,
  Search,
  Send,
  Smartphone,
  Tv,
  ExternalLink,
} from 'lucide-react';
import type { ChannelItem, DailyAnalytics, ScheduleItem, SeoData } from '../../types/domain';
import { LIVE_SCHEDULE_FEED } from '../../data/seed';
import DataQualityPanel from './DataQualityPanel';

interface Props {
  channels: ChannelItem[];
  schedules: ScheduleItem[];
  seo: SeoData;
  analytics: DailyAnalytics[];
  indexableUrls: string[];
  onNavigateTab: (
    tab: 'dashboard' | 'seo-audit' | 'indexing' | 'analytics' | 'channels' | 'settings'
  ) => void;
  onQuickIndexNow: () => void;
  submittingIndex: boolean;
}

export default function DashboardTab({
  channels,
  schedules,
  seo,
  analytics,
  indexableUrls,
  onNavigateTab,
  onQuickIndexNow,
  submittingIndex,
}: Props) {
  const summary = useMemo(() => {
    const today = analytics[analytics.length - 1];
    let totalPv = 0;
    let totalUv = 0;
    let totalAppClicks = 0;
    let totalPrints = 0;
    const channelTotals: Record<string, number> = {};
    const searchTotals: Record<string, number> = {};

    for (const day of analytics) {
      totalPv += day.pageViews;
      totalUv += day.uniqueVisitors;
      totalPrints += day.sheetPrints + day.sheetDownloads;
      for (const [slug, clicks] of Object.entries(day.appClicks || {})) {
        totalAppClicks += (clicks.android || 0) + (clicks.ios || 0) + (clicks.qr || 0);
        channelTotals[slug] = (channelTotals[slug] || 0) + 0;
      }
      for (const [slug, v] of Object.entries(day.channelViews || {})) {
        channelTotals[slug] = (channelTotals[slug] || 0) + v;
      }
      for (const [q, cnt] of Object.entries(day.searches || {})) {
        searchTotals[q] = (searchTotals[q] || 0) + cnt;
      }
    }

    const topChannels = Object.entries(channelTotals)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
    const topSearches = Object.entries(searchTotals)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);

    const indexedCount = seo.pages.filter(
      (p) => p.indexStatus === 'indexed' || p.indexStatus === 'submitted'
    ).length;

    return {
      todayPv: today?.pageViews || 0,
      todayUv: today?.uniqueVisitors || 0,
      totalPv,
      totalUv,
      totalAppClicks,
      totalPrints,
      topChannels,
      topSearches,
      indexedCount,
    };
  }, [analytics, seo.pages]);

  const last14 = analytics.slice(-14);
  const maxPv = Math.max(1, ...last14.map((d) => d.pageViews));
  const channelNameMap = new Map(channels.map((c) => [c.slug, c.name]));

  return (
    <div className="space-y-6">
      {/* Zero-Worker Quota Shield & Daily Schedule Sync Banner */}
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50/80 p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <span className="inline-flex rounded-full bg-emerald-600 px-2.5 py-0.5 text-[11px] font-bold text-white">
            Workers 0회 절약 모드 활성
          </span>
          <p className="mt-1 text-sm font-extrabold text-slate-900">
            사용자 28개 전 페이지 정적 CDN 서빙 · 편성표 GitHub Actions 매일 자동 동기화
          </p>
          <p className="text-xs text-slate-600">
            최신 편성 동기화: <strong>{LIVE_SCHEDULE_FEED.syncedAt}</strong> (
            {LIVE_SCHEDULE_FEED.successChannels}/{LIVE_SCHEDULE_FEED.totalTrackedChannels}개 핵심 채널 · 총{' '}
            {LIVE_SCHEDULE_FEED.totalItems}건) — 일반 방문자·검색봇 Workers 요청 0회
          </p>
        </div>
        <a
          href="/schedule"
          target="_blank"
          rel="noopener noreferrer"
          className="shrink-0 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-800 text-center"
        >
          최신 편성표 확인 →
        </a>
      </div>

      {/* KPI Grid */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-bold">오늘 페이지뷰 / 순방문자</span>
            <Activity className="h-4 w-4 text-rose-600" />
          </div>
          <p className="mt-2 text-2xl font-black text-slate-900 tabular-nums">
            {summary.todayPv.toLocaleString()}
            <span className="ml-1.5 text-sm font-bold text-slate-400">
              / {summary.todayUv.toLocaleString()}명
            </span>
          </p>
          <p className="mt-1 text-xs text-slate-500">
            최근 기간 누적 PV: {summary.totalPv.toLocaleString()}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-bold">앱 다운로드·QR 클릭</span>
            <Smartphone className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-black text-slate-900 tabular-nums">
            {summary.totalAppClicks.toLocaleString()}
            <span className="ml-1 text-sm font-bold text-slate-400">회</span>
          </p>
          <p className="mt-1 text-xs text-emerald-700 font-semibold">Android · iOS · QR 합산</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-bold">번호표 인쇄·PNG 저장</span>
            <Printer className="h-4 w-4 text-indigo-600" />
          </div>
          <p className="mt-2 text-2xl font-black text-slate-900 tabular-nums">
            {summary.totalPrints.toLocaleString()}
            <span className="ml-1 text-sm font-bold text-slate-400">회</span>
          </p>
          <p className="mt-1 text-xs text-slate-500">
            활성 채널 {channels.filter((c) => c.active).length}개 · 편성 {schedules.length}건
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-bold">SEO 색인 대상 URL</span>
            <Globe className="h-4 w-4 text-sky-600" />
          </div>
          <p className="mt-2 text-2xl font-black text-slate-900 tabular-nums">
            {indexableUrls.length}
            <span className="ml-1 text-sm font-bold text-slate-400">개</span>
          </p>
          <p className="mt-1 text-xs text-slate-500">
            제출/색인 페이지 {summary.indexedCount}/{seo.pages.length} · 로그 {seo.logs.length}건
          </p>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-extrabold text-slate-900">빠른 운영 작업</h3>
          <p className="text-xs text-slate-500">
            신규 편성 등록, 채널번호 수정, 검색엔진 즉시 색인 제출을 한 번에 실행합니다.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={submittingIndex}
            onClick={onQuickIndexNow}
            className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-sky-700 disabled:opacity-50 cursor-pointer"
          >
            <Send className="h-3.5 w-3.5" />
            {submittingIndex ? '제출 중...' : 'IndexNow 전체 색인 제출'}
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('channels')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-800 cursor-pointer"
          >
            <Tv className="h-3.5 w-3.5" />
            채널·편성표 관리
          </button>
          <a
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            사용자 사이트 열기
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>

      {/* Data Quality & EPG Sync Matrix (Reference Pattern) */}
      <DataQualityPanel
        channels={channels}
        onGoChannels={() => onNavigateTab('channels')}
      />

      {/* Ops & Automation Status Panel (Reference Pattern) */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">운영 · 자동화 · 애드센스 엔드포인트 현황</h3>
            <p className="text-xs text-slate-500">
              GitHub Actions 매일 2회(06:30 / 15:30 KST) 자동 EPG 수집·배포 및 공개 엔드포인트 빠른 확인
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('seo-audit')}
            className="rounded-xl bg-sky-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-sky-700 cursor-pointer"
          >
            ⚡ 14항목 라이브 점검 →
          </button>
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          {[
            { label: 'ads.txt (애드센스)', href: '/ads.txt' },
            { label: 'sitemap.xml (30 URL)', href: '/sitemap.xml' },
            { label: 'rss.xml (네이버 RSS)', href: '/rss.xml' },
            { label: 'robots.txt', href: '/robots.txt' },
            { label: '정적 EPG JSON (252건)', href: '/data/schedules.json' },
            { label: '서비스 소개 (/about)', href: '/about' },
            { label: '개인정보처리방침 (/privacy)', href: '/privacy' },
          ].map((item) => (
            <a
              key={item.href}
              href={item.href}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 font-bold text-slate-700 hover:border-rose-300 hover:text-rose-700 transition"
            >
              {item.label} ↗
            </a>
          ))}
        </div>
      </div>

      {/* 14-day Trend Bar Chart */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-rose-600" />
            <h3 className="text-sm font-extrabold text-slate-900">최근 14일 일별 페이지뷰 추이</h3>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('analytics')}
            className="text-xs font-bold text-rose-600 hover:underline cursor-pointer"
          >
            상세 통계 보기 →
          </button>
        </div>

        <div className="flex items-end gap-1.5 h-44 pt-4">
          {last14.map((d) => {
            const pct = Math.max(4, Math.round((d.pageViews / maxPv) * 100));
            return (
              <div key={d.date} className="flex-1 flex flex-col items-center gap-1 group">
                <span className="text-[10px] font-bold text-slate-500 opacity-0 group-hover:opacity-100 tabular-nums">
                  {d.pageViews}
                </span>
                <div className="w-full flex items-end justify-center h-32 bg-slate-50 rounded-t-lg overflow-hidden">
                  <div
                    className="w-full max-w-[28px] rounded-t-md bg-rose-500 group-hover:bg-rose-600 transition-all"
                    style={{ height: `${pct}%` }}
                    title={`${d.date}: PV ${d.pageViews} / UV ${d.uniqueVisitors}`}
                  />
                </div>
                <span className="text-[10px] text-slate-400 tabular-nums">{d.date.slice(5)}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom 2-column insights */}
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <h3 className="text-sm font-extrabold text-slate-900 mb-3">인기 조회 채널 TOP 5</h3>
          {summary.topChannels.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">
              아직 집계된 채널 조회 데이터가 없습니다. 사용자 사이트를 탐색하면 실시간 집계됩니다.
            </p>
          ) : (
            <ul className="space-y-2.5">
              {summary.topChannels.map(([slug, count], idx) => (
                <li
                  key={slug}
                  className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5 text-sm"
                >
                  <span className="font-bold text-slate-800">
                    <span className="mr-2 text-rose-600">{idx + 1}.</span>
                    {channelNameMap.get(slug) || slug}
                  </span>
                  <span className="font-black text-slate-900 tabular-nums">{count}회</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-1.5 mb-3">
            <Search className="h-4 w-4 text-slate-500" />
            <h3 className="text-sm font-extrabold text-slate-900">최근 인기 검색어</h3>
          </div>
          {summary.topSearches.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">
              아직 수집된 검색어가 없습니다. 메인 채널 파인더 검색 시 자동 기록됩니다.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {summary.topSearches.map(([term, count]) => (
                <span
                  key={term}
                  className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-800"
                >
                  {term}
                  <span className="rounded-full bg-slate-900 px-1.5 py-0.5 text-[10px] text-white tabular-nums">
                    {count}
                  </span>
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
