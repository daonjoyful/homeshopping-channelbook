import React, { useState } from 'react';
import { Plus, Save, Trash2, Upload, Download, Tv, CalendarClock } from 'lucide-react';
import type { ChannelItem, ProviderSlug, ScheduleItem } from '../../types/domain';
import { PROVIDERS } from '../../data/seed';

interface Props {
  channels: ChannelItem[];
  schedules: ScheduleItem[];
  onSaveChannels: (next: ChannelItem[]) => Promise<void>;
  onSaveSchedules: (next: ScheduleItem[]) => Promise<void>;
}

export default function ChannelsTab({
  channels,
  schedules,
  onSaveChannels,
  onSaveSchedules,
}: Props) {
  const [subTab, setSubTab] = useState<'channels' | 'schedules'>('channels');
  const [channelList, setChannelList] = useState<ChannelItem[]>(channels);
  const [selectedId, setSelectedId] = useState<string>(channels[0]?.id || '');
  const [scheduleList, setScheduleList] = useState<ScheduleItem[]>(schedules);
  const [csvText, setCsvText] = useState('');
  const [saving, setSaving] = useState(false);

  const activeChannel = channelList.find((c) => c.id === selectedId) || channelList[0];

  const updateChannel = (patch: Partial<ChannelItem>) => {
    if (!activeChannel) return;
    setChannelList((prev) =>
      prev.map((c) =>
        c.id === activeChannel.id
          ? { ...c, ...patch, updatedAt: new Date().toISOString().slice(0, 10) }
          : c
      )
    );
  };

  const updateProviderNumber = (provider: ProviderSlug, number: string, note?: string) => {
    if (!activeChannel) return;
    const today = new Date().toISOString().slice(0, 10);
    const exists = activeChannel.numbers.some((n) => n.provider === provider);
    const nextNumbers = exists
      ? activeChannel.numbers.map((n) =>
          n.provider === provider ? { ...n, number, note, verifiedAt: today } : n
        )
      : [...activeChannel.numbers, { provider, number, note, verifiedAt: today }];
    updateChannel({ numbers: nextNumbers });
  };

  const addNewChannel = () => {
    const id = `ch-${Date.now()}`;
    const today = new Date().toISOString().slice(0, 10);
    const item: ChannelItem = {
      id,
      slug: `new-channel-${channelList.length + 1}`,
      name: '신규 홈쇼핑 채널',
      englishName: 'New Channel',
      type: 'tcommerce',
      parentGroup: '운영사명',
      brandColor: '#2563EB',
      summary: '채널 소개를 입력하세요.',
      officialUrl: 'https://example.com',
      scheduleUrl: 'https://example.com',
      liveUrl: 'https://example.com',
      tags: ['T커머스'],
      featured: false,
      active: true,
      sortOrder: channelList.length + 1,
      numbers: PROVIDERS.map((p) => ({ provider: p.slug, number: '-', verifiedAt: today })),
      app: {
        appName: '신규 앱',
        androidUrl: 'https://play.google.com/store',
        iosUrl: 'https://apps.apple.com/kr',
        appBenefit: '모바일 앱 할인 혜택 안내',
        arsBenefit: 'ARS 주문 혜택 안내',
        discountRatePercent: 5,
        pointRatePercent: 5,
        firstOrderCoupon: 10000,
        installSteps: ['스토어에서 앱을 검색해 설치하세요.'],
      },
      support: {
        customerCenter: '1588-0000',
        operatingHours: '평일 09:00 ~ 18:00',
        returnPeriodDays: 15,
        returnPolicySummary: '수령 후 15일 이내 반품 가능',
        nonReturnableNote: '식품·개봉 상품은 반품 제한',
      },
      updatedAt: today,
    };
    setChannelList([...channelList, item]);
    setSelectedId(id);
  };

  const deleteChannel = (id: string) => {
    if (channelList.length <= 1) return;
    const next = channelList.filter((c) => c.id !== id);
    setChannelList(next);
    setSelectedId(next[0]?.id || '');
  };

  const handleBulkVerifyToday = async () => {
    const today = new Date().toISOString().slice(0, 10);
    const updated = channelList.map((ch) => ({
      ...ch,
      updatedAt: today,
      numbers: ch.numbers.map((n) => ({ ...n, verifiedAt: today })),
    }));
    setChannelList(updated);
    setSaving(true);
    try {
      await onSaveChannels(updated);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveAllChannels = async () => {
    setSaving(true);
    try {
      await onSaveChannels(channelList);
    } finally {
      setSaving(false);
    }
  };

  // === Schedule Helpers ===
  const addSchedule = () => {
    const newItem: ScheduleItem = {
      id: `sch-${Date.now()}`,
      channelSlug: channelList[0]?.slug || 'gs-shop',
      date: 'TODAY',
      startTime: '10:00',
      endTime: '11:00',
      title: '새 방송 상품명을 입력하세요',
      category: '패션',
      price: 99000,
      appPrice: 89100,
      badge: '추천',
      isLive: true,
    };
    setScheduleList([newItem, ...scheduleList]);
  };

  const updateSchedule = (id: string, patch: Partial<ScheduleItem>) => {
    setScheduleList((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  };

  const deleteSchedule = (id: string) => {
    setScheduleList((prev) => prev.filter((s) => s.id !== id));
  };

  const handleImportCsv = () => {
    const lines = csvText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return;

    const imported: ScheduleItem[] = [];
    for (let i = 0; i < lines.length; i++) {
      const cols = lines[i].split(',').map((c) => c.trim());
      if (i === 0 && cols[0].toLowerCase().includes('channel')) continue;
      if (cols.length < 5) continue;
      const [channelSlug, startTime, endTime, title, category, priceStr, appPriceStr, badge] = cols;
      imported.push({
        id: `sch-csv-${Date.now()}-${i}`,
        channelSlug,
        date: 'TODAY',
        startTime,
        endTime,
        title,
        category: (category as ScheduleItem['category']) || '기타',
        price: Number(priceStr) || 0,
        appPrice: Number(appPriceStr) || undefined,
        badge: badge || undefined,
      });
    }
    if (imported.length > 0) {
      setScheduleList([...imported, ...scheduleList]);
      setCsvText('');
    }
  };

  const downloadSampleCsv = () => {
    const sample = [
      'channelSlug,startTime,endTime,title,category,price,appPrice,badge',
      'gs-shop,10:00,11:00,겨울 캐시미어 코트 특집,패션,159000,147870,생방송',
      'sk-stoa,14:00,15:00,프리미엄 홍삼 스틱 세트,건강,89000,81880,T커머스',
    ].join('\n');
    const blob = new Blob(['\uFEFF' + sample], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = '편성표_업로드_샘플.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSaveAllSchedules = async () => {
    setSaving(true);
    try {
      await onSaveSchedules(scheduleList);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Sub-tab Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex rounded-xl bg-slate-200/70 p-1">
          <button
            type="button"
            onClick={() => setSubTab('channels')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold cursor-pointer ${
              subTab === 'channels' ? 'bg-slate-900 text-white' : 'text-slate-700'
            }`}
          >
            <Tv className="h-3.5 w-3.5" />
            채널 마스터 &amp; 번호·앱 관리 ({channelList.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('schedules')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold cursor-pointer ${
              subTab === 'schedules' ? 'bg-slate-900 text-white' : 'text-slate-700'
            }`}
          >
            <CalendarClock className="h-3.5 w-3.5" />
            편성표 관리 &amp; CSV 일괄등록 ({scheduleList.length})
          </button>
        </div>

        {subTab === 'channels' ? (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={handleBulkVerifyToday}
              className="inline-flex items-center gap-1 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
            >
              ✓ 전체 {channelList.length}개 당월 일괄 검수
            </button>
            <button
              type="button"
              onClick={addNewChannel}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              채널 추가
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveAllChannels}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? '저장 중...' : '전체 채널 변경사항 저장'}
            </button>
          </div>
        ) : (
          <div className="flex gap-2">
            <button
              type="button"
              onClick={addSchedule}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              편성 1건 추가
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveAllSchedules}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? '저장 중...' : '편성표 전체 저장'}
            </button>
          </div>
        )}
      </div>

      {/* === SUBTAB 1: CHANNELS === */}
      {subTab === 'channels' && activeChannel && (
        <div className="grid gap-5 lg:grid-cols-[260px_1fr]">
          {/* Left Channel List */}
          <div className="rounded-2xl border border-slate-200 bg-white p-3 space-y-1 max-h-[760px] overflow-y-auto">
            {channelList.map((ch) => (
              <button
                key={ch.id}
                type="button"
                onClick={() => setSelectedId(ch.id)}
                className={`w-full flex items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs font-bold transition cursor-pointer ${
                  ch.id === activeChannel.id
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <span className="truncate">
                  {ch.sortOrder}. {ch.name}
                </span>
                <span
                  className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] ${
                    ch.type === 'tv'
                      ? 'bg-rose-500/20 text-rose-500'
                      : 'bg-indigo-500/20 text-indigo-400'
                  }`}
                >
                  {ch.type === 'tv' ? 'TV' : 'T커머스'}
                </span>
              </button>
            ))}
          </div>

          {/* Right Detailed Editor */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900">{activeChannel.name} 상세 편집</h3>
                <p className="text-xs text-slate-500">
                  URL 경로: /channel/{activeChannel.slug} · 마지막 수정: {activeChannel.updatedAt}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={activeChannel.active}
                    onChange={(e) => updateChannel({ active: e.target.checked })}
                    className="h-4 w-4 accent-emerald-600"
                  />
                  사이트 노출 활성
                </label>
                <button
                  type="button"
                  onClick={() => deleteChannel(activeChannel.id)}
                  className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1.5 text-xs font-bold text-rose-600 hover:bg-rose-100 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  삭제
                </button>
              </div>
            </div>

            {/* Basic Info */}
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">채널명</label>
                <input
                  type="text"
                  value={activeChannel.name}
                  onChange={(e) => updateChannel({ name: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">슬러그 (URL)</label>
                <input
                  type="text"
                  value={activeChannel.slug}
                  onChange={(e) => updateChannel({ slug: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">채널 구분</label>
                <select
                  value={activeChannel.type}
                  onChange={(e) => updateChannel({ type: e.target.value as 'tv' | 'tcommerce' })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold"
                >
                  <option value="tv">TV홈쇼핑 (라이브)</option>
                  <option value="tcommerce">T커머스 (데이터홈쇼핑)</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">운영사/그룹</label>
                <input
                  type="text"
                  value={activeChannel.parentGroup}
                  onChange={(e) => updateChannel({ parentGroup: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">브랜드 색상</label>
                <input
                  type="color"
                  value={activeChannel.brandColor}
                  onChange={(e) => updateChannel({ brandColor: e.target.value })}
                  className="h-9 w-full rounded-xl border border-slate-300 p-1 cursor-pointer"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">정렬 순서</label>
                <input
                  type="number"
                  value={activeChannel.sortOrder}
                  onChange={(e) => updateChannel({ sortOrder: Number(e.target.value) })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">한 줄 설명</label>
              <input
                type="text"
                value={activeChannel.summary}
                onChange={(e) => updateChannel({ summary: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
            </div>

            {/* Channel Numbers per Provider */}
            <div className="space-y-2">
              <h4 className="text-xs font-extrabold text-slate-900">통신사별 채널번호</h4>
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
                {PROVIDERS.map((p) => {
                  const found = activeChannel.numbers.find((n) => n.provider === p.slug);
                  return (
                    <div key={p.slug} className="rounded-xl bg-slate-50 p-3 border border-slate-200 space-y-1.5">
                      <span className="block text-[11px] font-bold text-slate-700">{p.shortName}</span>
                      <input
                        type="text"
                        value={found?.number || ''}
                        onChange={(e) => updateProviderNumber(p.slug, e.target.value, found?.note)}
                        placeholder="예: 10"
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm font-black tabular-nums"
                      />
                      <input
                        type="text"
                        value={found?.note || ''}
                        onChange={(e) => updateProviderNumber(p.slug, found?.number || '', e.target.value)}
                        placeholder="비고 (지역별 상이 등)"
                        className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px]"
                      />
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Links & App Download Info */}
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">공식몰 URL</label>
                <input
                  type="url"
                  value={activeChannel.officialUrl}
                  onChange={(e) => updateChannel({ officialUrl: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">공식 편성표 URL</label>
                <input
                  type="url"
                  value={activeChannel.scheduleUrl}
                  onChange={(e) => updateChannel({ scheduleUrl: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">라이브 방송 URL</label>
                <input
                  type="url"
                  value={activeChannel.liveUrl}
                  onChange={(e) => updateChannel({ liveUrl: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Android 앱 URL</label>
                <input
                  type="url"
                  value={activeChannel.app.androidUrl}
                  onChange={(e) =>
                    updateChannel({ app: { ...activeChannel.app, androidUrl: e.target.value } })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">iOS 앱 URL</label>
                <input
                  type="url"
                  value={activeChannel.app.iosUrl}
                  onChange={(e) =>
                    updateChannel({ app: { ...activeChannel.app, iosUrl: e.target.value } })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  앱 할인율(%) / 적립률(%)
                </label>
                <div className="flex gap-2">
                  <input
                    type="number"
                    value={activeChannel.app.discountRatePercent}
                    onChange={(e) =>
                      updateChannel({
                        app: { ...activeChannel.app, discountRatePercent: Number(e.target.value) },
                      })
                    }
                    className="w-1/2 rounded-xl border border-slate-300 px-3 py-2 text-xs"
                  />
                  <input
                    type="number"
                    value={activeChannel.app.pointRatePercent}
                    onChange={(e) =>
                      updateChannel({
                        app: { ...activeChannel.app, pointRatePercent: Number(e.target.value) },
                      })
                    }
                    className="w-1/2 rounded-xl border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
              </div>
            </div>

            {/* Support & Return Policy */}
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">대표 고객센터</label>
                <input
                  type="text"
                  value={activeChannel.support.customerCenter}
                  onChange={(e) =>
                    updateChannel({
                      support: { ...activeChannel.support, customerCenter: e.target.value },
                    })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">ARS 자동주문 번호</label>
                <input
                  type="text"
                  value={activeChannel.support.arsOrderPhone || ''}
                  onChange={(e) =>
                    updateChannel({
                      support: { ...activeChannel.support, arsOrderPhone: e.target.value },
                    })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">반품 가능 기한(일)</label>
                <input
                  type="number"
                  value={activeChannel.support.returnPeriodDays}
                  onChange={(e) =>
                    updateChannel({
                      support: {
                        ...activeChannel.support,
                        returnPeriodDays: Number(e.target.value),
                      },
                    })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* === SUBTAB 2: SCHEDULES & CSV BULK IMPORT === */}
      {subTab === 'schedules' && (
        <div className="space-y-5">
          {/* CSV Import Box */}
          <div className="rounded-2xl border border-indigo-200 bg-indigo-50/60 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">CSV 일괄 편성 등록</h3>
                <p className="text-xs text-slate-600">
                  형식: <code>channelSlug,startTime,endTime,title,category,price,appPrice,badge</code>
                </p>
              </div>
              <button
                type="button"
                onClick={downloadSampleCsv}
                className="inline-flex items-center gap-1 rounded-lg border border-indigo-300 bg-white px-3 py-1.5 text-xs font-bold text-indigo-700 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                샘플 CSV 다운로드
              </button>
            </div>
            <textarea
              rows={3}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              placeholder="gs-shop,10:00,11:00,겨울 캐시미어 코트 특집,패션,159000,147870,생방송"
              className="w-full rounded-xl border border-indigo-200 bg-white p-3 text-xs font-mono"
            />
            <button
              type="button"
              onClick={handleImportCsv}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700 cursor-pointer"
            >
              <Upload className="h-3.5 w-3.5" />
              CSV 목록에 추가하기 (추가 후 상단 [편성표 전체 저장] 클릭)
            </button>
          </div>

          {/* Schedule Rows */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5">
            {scheduleList.map((item) => (
              <div
                key={item.id}
                className="grid gap-2 md:grid-cols-[150px_80px_80px_1fr_95px_95px_40px] items-center rounded-xl border border-slate-200 bg-slate-50 p-2.5"
              >
                <select
                  value={item.channelSlug}
                  onChange={(e) => updateSchedule(item.id, { channelSlug: e.target.value })}
                  className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs font-semibold"
                >
                  {channelList.map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={item.startTime}
                  onChange={(e) => updateSchedule(item.id, { startTime: e.target.value })}
                  className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs tabular-nums"
                  placeholder="10:00"
                />
                <input
                  type="text"
                  value={item.endTime}
                  onChange={(e) => updateSchedule(item.id, { endTime: e.target.value })}
                  className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs tabular-nums"
                  placeholder="11:00"
                />
                <input
                  type="text"
                  value={item.title}
                  onChange={(e) => updateSchedule(item.id, { title: e.target.value })}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold"
                />
                <select
                  value={item.category}
                  onChange={(e) =>
                    updateSchedule(item.id, {
                      category: e.target.value as ScheduleItem['category'],
                    })
                  }
                  className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs"
                >
                  {['패션', '뷰티', '식품', '건강', '가전', '리빙', '여행/보험', '기타'].map(
                    (cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    )
                  )}
                </select>
                <input
                  type="number"
                  value={item.price ?? 0}
                  onChange={(e) => updateSchedule(item.id, { price: Number(e.target.value) })}
                  className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs tabular-nums"
                />
                <button
                  type="button"
                  onClick={() => deleteSchedule(item.id)}
                  className="flex items-center justify-center rounded-lg bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
