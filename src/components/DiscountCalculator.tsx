import React, { useMemo, useState } from 'react';
import { Calculator, Smartphone, PhoneCall, Sparkles } from 'lucide-react';
import type { ChannelItem } from '../types/domain';

interface Props {
  channels: ChannelItem[];
  defaultSlug?: string;
}

export default function DiscountCalculator({ channels, defaultSlug }: Props) {
  const activeChannels = channels.filter((c) => c.active);
  const [slug, setSlug] = useState(defaultSlug || activeChannels[0]?.slug || 'home-and-shopping');
  const [price, setPrice] = useState(100000);
  const [isFirstOrder, setIsFirstOrder] = useState(false);

  const selected = useMemo(
    () => activeChannels.find((c) => c.slug === slug) || activeChannels[0],
    [activeChannels, slug]
  );

  if (!selected) return null;

  const arsDiscount = Math.min(1000, price);
  const arsFinal = Math.max(0, price - arsDiscount);

  const appDiscount = Math.round(price * (selected.app.discountRatePercent / 100));
  const firstCoupon = isFirstOrder ? Math.min(selected.app.firstOrderCoupon, Math.round(price * 0.3)) : 0;
  const appFinal = Math.max(0, price - appDiscount - firstCoupon);
  const appPoints = Math.round(appFinal * (selected.app.pointRatePercent / 100));
  const netBenefitDiff = arsFinal - (appFinal - appPoints);

  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-7 shadow-xs">
      <div className="flex items-center gap-2 text-emerald-700">
        <Calculator className="h-5 w-5" />
        <span className="text-xs font-extrabold uppercase tracking-wider">실질 혜택 시뮬레이터</span>
      </div>
      <h3 className="mt-1 text-xl font-extrabold text-slate-900">
        전화주문(ARS) vs 모바일 앱 주문, 얼마나 아낄까?
      </h3>
      <p className="mt-1 text-sm text-slate-600">
        방송 상품 가격을 입력해 전화주문과 공식 앱 주문의 체감 가격 차이를 바로 비교해 보세요.
      </p>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1.5">홈쇼핑 채널 선택</label>
          <select
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:border-emerald-500 focus:outline-none"
          >
            {activeChannels.map((ch) => (
              <option key={ch.slug} value={ch.slug}>
                {ch.name} (앱 {ch.app.discountRatePercent}%할인 + {ch.app.pointRatePercent}%적립)
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1.5">
            방송 상품 가격: <span className="text-rose-600 tabular-nums">{price.toLocaleString()}원</span>
          </label>
          <input
            type="range"
            min={30000}
            max={500000}
            step={10000}
            value={price}
            onChange={(e) => setPrice(Number(e.target.value))}
            className="w-full accent-rose-600 cursor-pointer"
          />
          <div className="mt-1 flex justify-between text-[11px] text-slate-400 tabular-nums">
            <span>3만원</span>
            <span>10만원</span>
            <span>30만원</span>
            <span>50만원</span>
          </div>
        </div>
      </div>

      <label className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-slate-700 cursor-pointer">
        <input
          type="checkbox"
          checked={isFirstOrder}
          onChange={(e) => setIsFirstOrder(e.target.checked)}
          className="h-4 w-4 rounded accent-emerald-600"
        />
        모바일 앱 신규 첫 구매 쿠폰 적용 (최대 {selected.app.firstOrderCoupon.toLocaleString()}원)
      </label>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <div className="flex items-center gap-2 text-slate-700 font-bold text-sm">
            <PhoneCall className="h-4 w-4" />
            전화주문 (ARS 자동주문)
          </div>
          <p className="mt-2 text-2xl font-black text-slate-900 tabular-nums">
            {arsFinal.toLocaleString()}원
          </p>
          <p className="mt-1 text-xs text-slate-500">ARS 기본 할인 -{arsDiscount.toLocaleString()}원 적용</p>
        </div>

        <div className="rounded-2xl border-2 border-emerald-500 bg-emerald-50/70 p-4">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-emerald-800 font-bold text-sm">
              <Smartphone className="h-4 w-4" />
              공식 모바일 앱 주문 (추천)
            </span>
            <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[11px] font-bold text-white">
              최대 혜택
            </span>
          </div>
          <p className="mt-2 text-2xl font-black text-emerald-900 tabular-nums">
            {appFinal.toLocaleString()}원
            <span className="ml-2 text-xs font-bold text-emerald-700">
              + 적립 {appPoints.toLocaleString()}원
            </span>
          </p>
          <p className="mt-1 text-xs text-emerald-800">
            앱 즉시할인 -{appDiscount.toLocaleString()}원
            {firstCoupon > 0 ? ` · 신규쿠폰 -${firstCoupon.toLocaleString()}원` : ''}
          </p>
        </div>
      </div>

      <div className="mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl bg-slate-900 px-4 py-3.5 text-white">
        <div className="flex items-center gap-2 text-sm">
          <Sparkles className="h-4 w-4 text-amber-400 shrink-0" />
          <span>
            <strong>{selected.name}</strong> 앱으로 주문하면 전화주문보다 체감{' '}
            <strong className="text-emerald-300 tabular-nums">약 {netBenefitDiff.toLocaleString()}원</strong>{' '}
            더 유리합니다!
          </span>
        </div>
        <a
          href={`/channel/${selected.slug}#app-install`}
          className="shrink-0 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400 transition text-center"
        >
          앱 설치 방법 보기 →
        </a>
      </div>
    </div>
  );
}
