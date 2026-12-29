import React, { useMemo } from 'react';
import type { ChannelItem } from '../../types/domain';
import { LIVE_SCHEDULE_FEED, PROVIDERS } from '../../data/seed';

interface Props {
  channels: ChannelItem[];
  onGoChannels: () => void;
}

export default function DataQualityPanel({ channels, onGoChannels }: Props) {
  const currentMonth = new Date().toISOString().slice(0, 7);

  const metrics = useMemo(() => {
    const active = channels.filter((c) => c.active);
    let verifiedThisMonth = 0;
    let missingNumbers = 0;
    let missingUrls = 0;
    let missingAppLinks = 0;

    for (const ch of active) {
      if ((ch.updatedAt || '').startsWith(currentMonth)) verifiedThisMonth++;
      for (const p of PROVIDERS) {
        const entry = ch.numbers.find((n) => n.provider === p.slug);
        if (!entry || !entry.number || entry.number === '-') missingNumbers++;
      }
      if (!ch.officialUrl.startsWith('http') || !ch.scheduleUrl.startsWith('http')) {
        missingUrls++;
      }
      if (!ch.app.androidUrl.startsWith('http') || !ch.app.iosUrl.startsWith('http')) {
        missingAppLinks++;
      }
    }

    const verifiedPct = active.length > 0 ? Math.round((verifiedThisMonth / active.length) * 100) : 0;

    return {
      totalActive: active.length,
      tvCount: active.filter((c) => c.type === 'tv').length,
      tcCount: active.filter((c) => c.type === 'tcommerce').length,
      verifiedThisMonth,
      unverifiedCount: active.length - verifiedThisMonth,
      verifiedPct,
      missingNumbers,
      missingUrls,
      missingAppLinks,
    };
  }, [channels, currentMonth]);

  const epgEntries = Object.entries(LIVE_SCHEDULE_FEED.channelStatus || {});

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-extrabold text-slate-900">
            홈쇼핑 데이터 품질 점검 ({metrics.totalActive}개 채널 · TV {metrics.tvCount} / T커머스 {metrics.tcCount})
          </h3>
          <p className="text-xs text-slate-500">
            당월({currentMonth}) 기준 채널번호 검수율, 링크·앱 누락 및 EPG 자동 수집 상태를 진단합니다.
          </p>
        </div>
        <button
          type="button"
          onClick={onGoChannels}
          className="text-xs font-bold text-rose-600 hover:underline cursor-pointer"
        >
          채널 검수·수정 →
        </button>
      </div>

      {/* Progress Bar */}
      <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-2.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-slate-800">{currentMonth} 당월 검수 완료율</span>
          <span className="font-extrabold text-emerald-700 tabular-nums">
            {metrics.verifiedThisMonth} / {metrics.totalActive} ({metrics.verifiedPct}%)
          </span>
        </div>
        <div className="h-2.5 rounded-full bg-slate-200 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-rose-500 to-emerald-500 rounded-full transition-all"
            style={{ width: `${metrics.verifiedPct}%` }}
          />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-xs">
          <div className="rounded-lg bg-white border border-slate-200 px-3 py-2">
            <span className="text-[11px] text-slate-500 block">당월 미검수</span>
            <strong className={metrics.unverifiedCount > 0 ? 'text-amber-700' : 'text-emerald-700'}>
              {metrics.unverifiedCount}개
            </strong>
          </div>
          <div className="rounded-lg bg-white border border-slate-200 px-3 py-2">
            <span className="text-[11px] text-slate-500 block">통신사 번호 누락</span>
            <strong className={metrics.missingNumbers > 0 ? 'text-rose-600' : 'text-emerald-700'}>
              {metrics.missingNumbers}건
            </strong>
          </div>
          <div className="rounded-lg bg-white border border-slate-200 px-3 py-2">
            <span className="text-[11px] text-slate-500 block">공식·편성표 URL 누락</span>
            <strong className={metrics.missingUrls > 0 ? 'text-rose-600' : 'text-emerald-700'}>
              {metrics.missingUrls}건
            </strong>
          </div>
          <div className="rounded-lg bg-white border border-slate-200 px-3 py-2">
            <span className="text-[11px] text-slate-500 block">앱 스토어 URL 누락</span>
            <strong className={metrics.missingAppLinks > 0 ? 'text-rose-600' : 'text-emerald-700'}>
              {metrics.missingAppLinks}건
            </strong>
          </div>
        </div>
      </div>

      {/* Live EPG Channel Sync Matrix */}
      <div>
        <div className="flex items-center justify-between text-xs mb-2">
          <span className="font-bold text-slate-700">
            실시간 EPG 자동 수집 채널 현황 ({LIVE_SCHEDULE_FEED.successChannels}/{LIVE_SCHEDULE_FEED.totalTrackedChannels}개 정상 · 총 {LIVE_SCHEDULE_FEED.totalItems}건)
          </span>
          <span className="text-[11px] text-slate-400 tabular-nums">{LIVE_SCHEDULE_FEED.syncedAt}</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
          {epgEntries.map(([slug, st]) => (
            <div
              key={slug}
              className={`rounded-xl border px-3 py-2 ${
                st.status === 'ok'
                  ? 'bg-emerald-50/50 border-emerald-200'
                  : 'bg-amber-50 border-amber-200'
              }`}
            >
              <span className="block font-bold text-slate-900 truncate">{st.name}</span>
              <span className="text-[11px] font-extrabold text-emerald-700 tabular-nums">
                {st.count}건 · {st.status === 'ok' ? '정상' : '대체유지'}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
