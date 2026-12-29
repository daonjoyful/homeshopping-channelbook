import React, { useEffect, useMemo, useState } from 'react';
import { Bell, CalendarPlus, ExternalLink, Radio, Search, Tv } from 'lucide-react';
import type { ChannelItem, ScheduleItem } from '../types/domain';
import { downloadCalendarIcs, trackEvent } from '../lib/clientTrack';

interface Props {
  schedules: ScheduleItem[];
  channels: ChannelItem[];
  fixedChannelSlug?: string;
  syncedAt?: string;
  scheduleDate?: string;
}

const CATEGORIES = ['전체', '패션', '뷰티', '식품', '건강', '가전', '리빙', '여행/보험', '기타'] as const;

function getCurrentKstHHMM(): string {
  const now = new Date();
  const kst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  return kst.toISOString().slice(11, 16);
}

export default function ScheduleExplorer({
  schedules,
  channels,
  fixedChannelSlug,
  syncedAt,
  scheduleDate,
}: Props) {
  const [channelType, setChannelType] = useState<'all' | 'tv' | 'tcommerce'>('all');
  const [category, setCategory] = useState<string>('전체');
  const [selectedChannel, setSelectedChannel] = useState<string>(fixedChannelSlug || 'all');
  const [keyword, setKeyword] = useState('');
  const [onlyOnAir, setOnlyOnAir] = useState(false);
  const [notifiedIds, setNotifiedIds] = useState<string[]>([]);
  const [nowHHMM, setNowHHMM] = useState<string>('');

  useEffect(() => {
    setNowHHMM(getCurrentKstHHMM());
    const id = setInterval(() => setNowHHMM(getCurrentKstHHMM()), 60000);
    return () => clearInterval(id);
  }, []);

  const channelMap = useMemo(() => new Map(channels.map((c) => [c.slug, c])), [channels]);

  const isOnAir = (item: ScheduleItem) => {
    if (!nowHHMM) return false;
    return item.startTime <= nowHHMM && nowHHMM < item.endTime;
  };

  const filtered = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    return schedules.filter((item) => {
      const ch = channelMap.get(item.channelSlug);
      if (!ch) return false;
      if (fixedChannelSlug && item.channelSlug !== fixedChannelSlug) return false;
      if (!fixedChannelSlug && selectedChannel !== 'all' && item.channelSlug !== selectedChannel)
        return false;
      if (!fixedChannelSlug && channelType !== 'all' && ch.type !== channelType) return false;
      if (category !== '전체' && item.category !== category) return false;
      if (onlyOnAir && nowHHMM && !(item.startTime <= nowHHMM && nowHHMM < item.endTime)) {
        return false;
      }
      if (q && !item.title.toLowerCase().includes(q) && !ch.name.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [
    schedules,
    channelMap,
    fixedChannelSlug,
    selectedChannel,
    channelType,
    category,
    onlyOnAir,
    nowHHMM,
    keyword,
  ]);

  const handleBrowserNotify = async (item: ScheduleItem, chName: string) => {
    setNotifiedIds((prev) => (prev.includes(item.id) ? prev : [...prev, item.id]));
    if (typeof window !== 'undefined' && 'Notification' in window) {
      if (Notification.permission === 'default') {
        await Notification.requestPermission();
      }
      if (Notification.permission === 'granted') {
        new Notification(`[방송 알림 등록 완료] ${chName}`, {
          body: `${item.startTime} ${item.title}`,
        });
      }
    }
  };

  return (
    <div className="space-y-4">
      {syncedAt && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/80 px-4 py-2.5 text-xs">
          <span className="font-bold text-emerald-900">
            실제 방송 EPG 매일 자동 동기화 · 기준일 {scheduleDate || '오늘'} (최종 갱신: {syncedAt})
          </span>
          <span className="font-semibold text-emerald-700 tabular-nums">
            현재 표시 {filtered.length}건 / 전체 {schedules.length}건
          </span>
        </div>
      )}

      {!fixedChannelSlug && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-xs space-y-3">
          <div className="flex flex-col md:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder="방송 상품명 또는 채널 검색 (예: 김치, 유산균, 코트, GS샵)..."
                className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-4 text-sm focus:border-rose-500 focus:outline-none"
              />
            </div>

            <select
              value={selectedChannel}
              onChange={(e) => setSelectedChannel(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-800"
            >
              <option value="all">전체 채널</option>
              {channels
                .filter((c) => c.active)
                .map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.name} ({c.type === 'tv' ? 'TV' : 'T커머스'})
                  </option>
                ))}
            </select>

            <div className="flex rounded-xl bg-slate-100 p-1">
              {[
                { id: 'all', label: '전체' },
                { id: 'tv', label: '라이브 TV' },
                { id: 'tcommerce', label: 'T커머스' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setChannelType(t.id as 'all' | 'tv' | 'tcommerce')}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer ${
                    channelType === t.id ? 'bg-slate-900 text-white' : 'text-slate-600'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`rounded-full px-3 py-1 text-xs font-bold transition cursor-pointer ${
                    category === cat
                      ? 'bg-rose-600 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setOnlyOnAir((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-extrabold transition cursor-pointer ${
                onlyOnAir
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
              }`}
            >
              <Radio className="h-3.5 w-3.5" />
              지금 방송 중만 보기 {nowHHMM ? `(${nowHHMM})` : ''}
            </button>
          </div>
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          조건에 맞는 편성표 항목이 없습니다. 필터를 해제하거나 공식 실시간 편성표 링크를 확인해 보세요.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((item) => {
            const ch = channelMap.get(item.channelSlug);
            if (!ch) return null;
            const isNotified = notifiedIds.includes(item.id);
            const liveNow = isOnAir(item);
            return (
              <div
                key={item.id}
                className={`flex flex-col md:flex-row md:items-center justify-between gap-4 rounded-2xl border p-4 sm:p-5 transition ${
                  liveNow
                    ? 'border-rose-400 bg-rose-50/40 shadow-sm'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-start gap-4">
                  <div
                    className={`shrink-0 rounded-xl px-3 py-2 text-center text-white min-w-[84px] tabular-nums ${
                      liveNow ? 'bg-rose-600' : 'bg-slate-900'
                    }`}
                  >
                    <span className="block text-sm font-black">{item.startTime}</span>
                    <span className="block text-[11px] opacity-80">~ {item.endTime}</span>
                  </div>

                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {liveNow && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-rose-600 px-2 py-0.5 text-[11px] font-black text-white">
                          <Radio className="h-3 w-3" />
                          ON AIR
                        </span>
                      )}
                      <a
                        href={`/channel/${ch.slug}`}
                        className="inline-flex items-center rounded-md px-2 py-0.5 text-xs font-bold text-white"
                        style={{ backgroundColor: ch.brandColor }}
                      >
                        {ch.name}
                      </a>
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600">
                        {item.category}
                      </span>
                      {item.badge && (
                        <span className="rounded-md bg-slate-50 px-2 py-0.5 text-[11px] font-bold text-slate-600 border border-slate-200">
                          {item.badge}
                        </span>
                      )}
                    </div>
                    <h4 className="mt-1.5 text-base font-extrabold text-slate-900">{item.title}</h4>
                    <div className="mt-1.5 flex flex-wrap items-baseline gap-2 tabular-nums">
                      {item.price && item.price > 0 ? (
                        <>
                          <span className="text-sm text-slate-500 line-through">
                            {item.price.toLocaleString()}원
                          </span>
                          <span className="text-base font-black text-rose-600">
                            앱 예상가 {(item.appPrice || item.price).toLocaleString()}원
                          </span>
                        </>
                      ) : (
                        <span className="text-xs font-bold text-emerald-700">
                          공식 앱 주문 시 최대 {ch.app.discountRatePercent}% 할인 +{' '}
                          {ch.app.pointRatePercent}% 적립 적용
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      downloadCalendarIcs({
                        title: item.title,
                        channelName: ch.name,
                        startTime: item.startTime,
                        endTime: item.endTime,
                        description: `${ch.name} 방송 편성 알림 - 공식 편성표: ${ch.scheduleUrl}`,
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
                    title="스마트폰·PC 캘린더(.ics)에 10분 전 알림 추가"
                  >
                    <CalendarPlus className="h-3.5 w-3.5" />
                    캘린더 알림
                  </button>

                  <button
                    type="button"
                    onClick={() => handleBrowserNotify(item, ch.name)}
                    className={`inline-flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-bold cursor-pointer ${
                      isNotified
                        ? 'bg-emerald-600 text-white'
                        : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <Bell className="h-3.5 w-3.5" />
                    {isNotified ? '알림 등록됨' : '브라우저 알림'}
                  </button>

                  <a
                    href={item.productUrl || ch.scheduleUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() =>
                      trackEvent({ type: 'outbound_click', channelSlug: ch.slug, target: 'live' })
                    }
                    className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-800"
                  >
                    <Tv className="h-3.5 w-3.5" />
                    공식 방송 보기
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
