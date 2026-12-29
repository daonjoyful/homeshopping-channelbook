import React, { useEffect, useMemo, useState } from 'react';
import { Phone, Search, Smartphone, Tv, ExternalLink, Sparkles, Printer } from 'lucide-react';
import type { ChannelItem, ProviderInfo, ProviderSlug } from '../types/domain';
import { getSavedProvider, saveSelectedProvider, trackEvent } from '../lib/clientTrack';

interface Props {
  channels: ChannelItem[];
  providers: ProviderInfo[];
  initialProvider?: ProviderSlug;
}

export default function HomeFinder({ channels, providers, initialProvider }: Props) {
  const [provider, setProvider] = useState<ProviderSlug>(initialProvider || 'kt');
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'tv' | 'tcommerce'>('all');

  useEffect(() => {
    if (!initialProvider) {
      setProvider(getSavedProvider());
    }
    const handler = (e: Event) => {
      const custom = e as CustomEvent<ProviderSlug>;
      if (custom.detail) setProvider(custom.detail);
    };
    window.addEventListener('hscb:provider-change', handler);
    return () => window.removeEventListener('hscb:provider-change', handler);
  }, [initialProvider]);

  const handleSelectProvider = (slug: ProviderSlug) => {
    setProvider(slug);
    saveSelectedProvider(slug);
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return channels.filter((ch) => {
      if (!ch.active) return false;
      if (typeFilter !== 'all' && ch.type !== typeFilter) return false;
      if (!q) return true;
      const numMatch = ch.numbers.some((n) => n.number.toLowerCase().includes(q));
      const nameMatch =
        ch.name.toLowerCase().includes(q) ||
        ch.englishName.toLowerCase().includes(q) ||
        ch.parentGroup.toLowerCase().includes(q) ||
        ch.support.customerCenter.includes(q) ||
        ch.tags.some((t) => t.toLowerCase().includes(q));
      return numMatch || nameMatch;
    });
  }, [channels, query, typeFilter]);

  useEffect(() => {
    const q = query.trim();
    if (!q || q.length < 2) return;
    const timer = setTimeout(() => {
      trackEvent({ type: 'search', query: q, resultCount: filtered.length });
    }, 600);
    return () => clearTimeout(timer);
  }, [query, filtered.length]);

  const activeProviderInfo = providers.find((p) => p.slug === provider) || providers[0];

  return (
    <section className="space-y-5">
      {/* Provider Selector + Instant Search Card */}
      <div className="rounded-3xl bg-slate-900 p-5 sm:p-7 text-white shadow-xl">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/20 px-3 py-1 text-xs font-bold text-rose-300 border border-rose-500/30">
              <Sparkles className="h-3.5 w-3.5" />
              우리 집 TV 통신사 한 번만 선택하세요
            </div>
            <h1 className="mt-2.5 text-2xl sm:text-3xl font-extrabold tracking-tight">
              전국 17개 홈쇼핑·T커머스 채널번호 &amp; 편성표
            </h1>
            <p className="mt-1.5 text-sm sm:text-base text-slate-300">
              통신사를 고르면 17개 채널번호가 자동 맞춤화되며, 냉장고 부착용 큰 글씨 번호표도 바로 인쇄할 수 있습니다.
            </p>
          </div>
          <a
            href="/channels#print-sheet"
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-2xl bg-rose-600 px-5 py-3.5 text-sm font-bold text-white hover:bg-rose-500 transition shadow-lg shadow-rose-900/40"
          >
            <Printer className="h-4 w-4" />
            큰 글씨 번호표 인쇄·저장
          </a>
        </div>

        {/* Provider Pill Selector */}
        <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="TV 통신사 선택">
          {providers.map((p) => {
            const selected = provider === p.slug;
            return (
              <button
                key={p.slug}
                type="button"
                onClick={() => handleSelectProvider(p.slug)}
                className={`rounded-xl px-4 py-2.5 text-sm font-bold transition cursor-pointer ${
                  selected
                    ? 'bg-white text-slate-950 shadow-md ring-2 ring-rose-400'
                    : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                }`}
              >
                {p.shortName}
              </button>
            );
          })}
        </div>

        {/* 0.1s Instant Search */}
        <div className="mt-4 flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="채널명(예: 현대, 신세계, 공영), 채널번호(예: 10, 17), 고객센터 번호 검색..."
              className="w-full rounded-2xl border border-slate-700 bg-slate-800/90 py-3.5 pl-11 pr-4 text-sm sm:text-base text-white placeholder:text-slate-400 focus:border-rose-400 focus:outline-none focus:ring-2 focus:ring-rose-400/30"
            />
          </div>
          <div className="flex rounded-2xl bg-slate-800 p-1 shrink-0">
            {[
              { id: 'all', label: `전체 (${channels.filter((c) => c.active).length})` },
              { id: 'tv', label: 'TV홈쇼핑 (7)' },
              { id: 'tcommerce', label: 'T커머스 (10)' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setTypeFilter(tab.id as 'all' | 'tv' | 'tcommerce')}
                className={`rounded-xl px-3.5 py-2 text-xs sm:text-sm font-bold transition cursor-pointer ${
                  typeFilter === tab.id ? 'bg-rose-600 text-white' : 'text-slate-300 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
          <span>
            현재 기준: <strong className="text-white">{activeProviderInfo.name}</strong> ({activeProviderInfo.description})
          </span>
          <a href={`/provider/${provider}`} className="text-sky-300 hover:text-sky-200 underline underline-offset-2">
            {activeProviderInfo.shortName} 전용 채널 페이지 보기 →
          </a>
        </div>
      </div>

      {/* Results Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
          <p className="text-base font-bold text-slate-800">'{query}'에 해당하는 채널을 찾지 못했습니다.</p>
          <p className="mt-1 text-sm text-slate-500">채널명(예: GS샵, SK스토아) 또는 숫자만 입력해 다시 검색해 보세요.</p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setTypeFilter('all');
            }}
            className="mt-4 rounded-xl bg-slate-900 px-4 py-2 text-sm font-bold text-white cursor-pointer"
          >
            전체 17개 채널 보기
          </button>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((ch) => {
            const numEntry = ch.numbers.find((n) => n.provider === provider);
            const chNum = numEntry ? numEntry.number : '-';
            return (
              <article
                key={ch.id}
                className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs hover:border-slate-300 hover:shadow-md transition"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-bold ${
                            ch.type === 'tv'
                              ? 'bg-rose-50 text-rose-700 border border-rose-200'
                              : 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                          }`}
                        >
                          {ch.type === 'tv' ? 'LIVE TV홈쇼핑' : 'T커머스'}
                        </span>
                        <span className="text-xs text-slate-400">{ch.parentGroup}</span>
                      </div>
                      <h2 className="mt-1.5 text-lg font-extrabold text-slate-900 group-hover:text-rose-600 transition">
                        <a href={`/channel/${ch.slug}`}>{ch.name}</a>
                      </h2>
                    </div>

                    {/* Prominent Channel Number Badge */}
                    <div className="shrink-0 text-right">
                      <span className="block text-[10px] font-bold text-slate-400">
                        {activeProviderInfo.shortName}
                      </span>
                      <span
                        className="channel-num-badge inline-flex items-baseline gap-0.5 rounded-xl px-3 py-1 text-xl font-black text-white tabular-nums shadow-xs"
                        style={{ backgroundColor: ch.brandColor }}
                      >
                        {chNum}
                        <span className="text-xs font-bold opacity-90">번</span>
                      </span>
                    </div>
                  </div>

                  {numEntry?.note && (
                    <p className="mt-1.5 text-xs text-amber-700 bg-amber-50 rounded-lg px-2.5 py-1">
                      참고: {numEntry.note}
                    </p>
                  )}

                  <p className="mt-2.5 text-sm text-slate-600 line-clamp-2">{ch.summary}</p>

                  {/* Quick Highlight */}
                  <div className="mt-3 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-700 flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                      <Smartphone className="h-3.5 w-3.5 shrink-0" />
                      앱 {ch.app.discountRatePercent}%할인+{ch.app.pointRatePercent}%적립
                    </span>
                    <a
                      href={`tel:${ch.support.customerCenter.replace(/[^0-9]/g, '')}`}
                      onClick={() =>
                        trackEvent({ type: 'outbound_click', channelSlug: ch.slug, target: 'call' })
                      }
                      className="inline-flex items-center gap-1 font-bold text-slate-800 hover:text-rose-600 tabular-nums"
                    >
                      <Phone className="h-3 w-3" />
                      {ch.support.customerCenter}
                    </a>
                  </div>
                </div>

                {/* Action Footer */}
                <div className="mt-4 grid grid-cols-3 gap-2 pt-3 border-t border-slate-100">
                  <a
                    href={`/channel/${ch.slug}`}
                    className="inline-flex items-center justify-center rounded-xl bg-slate-900 px-2.5 py-2 text-xs font-bold text-white hover:bg-slate-800 transition"
                  >
                    상세·앱설치
                  </a>
                  <a
                    href={ch.scheduleUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() =>
                      trackEvent({ type: 'outbound_click', channelSlug: ch.slug, target: 'schedule' })
                    }
                    className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 transition"
                  >
                    <Tv className="h-3.5 w-3.5" />
                    편성표
                  </a>
                  <a
                    href={ch.app.androidUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() =>
                      trackEvent({ type: 'app_click', channelSlug: ch.slug, platform: 'android' })
                    }
                    className="inline-flex items-center justify-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-2.5 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100 transition"
                  >
                    앱 받기
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
