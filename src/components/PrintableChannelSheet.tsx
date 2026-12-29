import React, { useEffect, useState } from 'react';
import { Download, Printer, Share2, Check } from 'lucide-react';
import type { ChannelItem, ProviderInfo, ProviderSlug } from '../types/domain';
import { getSavedProvider, saveSelectedProvider, shareTextOrCopy, trackEvent } from '../lib/clientTrack';

interface Props {
  channels: ChannelItem[];
  providers: ProviderInfo[];
  siteName: string;
}

export default function PrintableChannelSheet({ channels, providers, siteName }: Props) {
  const [provider, setProvider] = useState<ProviderSlug>('kt');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setProvider(getSavedProvider());
  }, []);

  const activeChannels = channels.filter((c) => c.active);
  const tvList = activeChannels.filter((c) => c.type === 'tv');
  const tcList = activeChannels.filter((c) => c.type === 'tcommerce');
  const providerInfo = providers.find((p) => p.slug === provider) || providers[0];

  const getNum = (ch: ChannelItem) => ch.numbers.find((n) => n.provider === provider)?.number || '-';

  const handlePrint = () => {
    trackEvent({ type: 'sheet_print', provider });
    window.print();
  };

  const handleDownloadPng = () => {
    trackEvent({ type: 'sheet_download', provider });
    const canvas = document.createElement('canvas');
    const width = 1080;
    const height = 1520;
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Background
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);

    // Outer border
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 10;
    ctx.strokeRect(24, 24, width - 48, height - 48);

    // Header bar
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(24, 24, width - 48, 150);

    ctx.fillStyle = '#FB7185';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText('냉장고·TV 옆 부착용 큰 글씨 번호표', 64, 78);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 52px sans-serif';
    ctx.fillText(`우리집 [${providerInfo.shortName}] 홈쇼핑 채널번호`, 64, 142);

    const drawSection = (title: string, items: ChannelItem[], startY: number, accent: string) => {
      ctx.fillStyle = accent;
      ctx.fillRect(60, startY, width - 120, 48);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 26px sans-serif';
      ctx.fillText(title, 80, startY + 33);

      let y = startY + 66;
      const colW = (width - 140) / 2;
      items.forEach((ch, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const x = 60 + col * (colW + 20);
        const cy = y + row * 92;

        ctx.fillStyle = '#F8FAFC';
        ctx.fillRect(x, cy, colW, 78);
        ctx.strokeStyle = '#CBD5E1';
        ctx.lineWidth = 2;
        ctx.strokeRect(x, cy, colW, 78);

        // Channel number pill
        ctx.fillStyle = accent;
        ctx.fillRect(x + 12, cy + 12, 118, 54);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 34px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${getNum(ch)}번`, x + 71, cy + 50);

        // Name & ARS
        ctx.textAlign = 'left';
        ctx.fillStyle = '#0F172A';
        ctx.font = 'bold 25px sans-serif';
        ctx.fillText(ch.name.replace(/ \(.*\)/, ''), x + 146, cy + 37);

        ctx.fillStyle = '#475569';
        ctx.font = '20px sans-serif';
        ctx.fillText(`고객센터 ${ch.support.customerCenter}`, x + 146, cy + 65);
      });
      return y + Math.ceil(items.length / 2) * 92 + 24;
    };

    const nextY = drawSection('LIVE TV홈쇼핑 (7개 채널)', tvList, 206, '#E11D48');
    drawSection('T커머스 데이터홈쇼핑 (10개 채널)', tcList, nextY + 10, '#2563EB');

    // Footer tip
    ctx.fillStyle = '#334155';
    ctx.font = '22px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(
      `통신사 고객센터: ${providerInfo.customerCenter}  |  출처: ${siteName} (지역·개편에 따라 일부 상이할 수 있음)`,
      60,
      height - 56
    );

    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `홈쇼핑_채널번호표_${providerInfo.shortName.replace(/\s+/g, '')}.png`;
    a.click();
  };

  const handleShare = async () => {
    const lines = [
      `[${providerInfo.shortName} 홈쇼핑 채널번호표]`,
      '',
      '📺 TV홈쇼핑 (7개)',
      ...tvList.map((c) => `• ${c.name}: ${getNum(c)}번 (고객센터 ${c.support.customerCenter})`),
      '',
      '🛒 T커머스 (10개)',
      ...tcList.map((c) => `• ${c.name}: ${getNum(c)}번`),
    ].join('\n');

    await shareTextOrCopy(`${providerInfo.shortName} 홈쇼핑 채널번호표`, lines, window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div id="print-sheet" className="space-y-4">
      {/* Controls (Hidden on Print) */}
      <div className="no-print rounded-2xl border border-rose-200 bg-rose-50/70 p-4 sm:p-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <span className="inline-flex rounded-full bg-rose-600 px-2.5 py-0.5 text-xs font-bold text-white">
              우리 사이트 특별 기능
            </span>
            <h2 className="mt-1.5 text-xl font-extrabold text-slate-900">
              냉장고 부착용 '나만의 큰 글씨 채널번호표' 만들기
            </h2>
            <p className="mt-0.5 text-sm text-slate-600">
              부모님 댁 TV 통신사를 선택하고 A4 인쇄 또는 스마트폰 이미지 저장·카톡 공유로 바로 보내드리세요.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-bold text-white hover:bg-slate-800 transition cursor-pointer"
            >
              <Printer className="h-4 w-4" />
              A4 바로 인쇄
            </button>
            <button
              type="button"
              onClick={handleDownloadPng}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-rose-700 transition cursor-pointer"
            >
              <Download className="h-4 w-4" />
              이미지(PNG) 저장
            </button>
            <button
              type="button"
              onClick={handleShare}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-slate-800 hover:bg-slate-50 transition cursor-pointer"
            >
              {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Share2 className="h-4 w-4" />}
              {copied ? '복사 완료!' : '가족에게 공유'}
            </button>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {providers.map((p) => (
            <button
              key={p.slug}
              type="button"
              onClick={() => {
                setProvider(p.slug);
                saveSelectedProvider(p.slug);
              }}
              className={`rounded-xl px-3.5 py-2 text-sm font-bold transition cursor-pointer ${
                provider === p.slug
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              {p.shortName}
            </button>
          ))}
        </div>
      </div>

      {/* Printable Preview Sheet */}
      <div className="print-sheet rounded-3xl border-2 border-slate-900 bg-white p-5 sm:p-8 shadow-md">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b-2 border-slate-900 pb-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-rose-600">
              TV 리모컨 가이드 · 큰 글씨 버전
            </p>
            <h3 className="text-2xl sm:text-3xl font-black text-slate-950">
              우리집 [{providerInfo.shortName}] 홈쇼핑 채널번호표
            </h3>
          </div>
          <p className="text-xs font-semibold text-slate-500">
            통신사 문의: {providerInfo.customerCenter}
          </p>
        </div>

        <div className="mt-6 space-y-6">
          <div>
            <h4 className="mb-3 inline-flex items-center rounded-lg bg-rose-600 px-3 py-1 text-sm font-extrabold text-white">
              LIVE TV홈쇼핑 (7개 채널)
            </h4>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {tvList.map((ch) => (
                <div
                  key={ch.id}
                  className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-3"
                >
                  <div>
                    <p className="text-base font-extrabold text-slate-900">{ch.name}</p>
                    <p className="text-xs font-medium text-slate-500 tabular-nums">
                      고객센터 {ch.support.customerCenter}
                    </p>
                  </div>
                  <span className="rounded-xl bg-rose-600 px-3.5 py-1.5 text-2xl font-black text-white tabular-nums">
                    {getNum(ch)}번
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h4 className="mb-3 inline-flex items-center rounded-lg bg-indigo-600 px-3 py-1 text-sm font-extrabold text-white">
              T커머스 데이터홈쇼핑 (10개 채널)
            </h4>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {tcList.map((ch) => (
                <div
                  key={ch.id}
                  className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-3"
                >
                  <div>
                    <p className="text-base font-extrabold text-slate-900">{ch.name}</p>
                    <p className="text-xs font-medium text-slate-500 tabular-nums">
                      고객센터 {ch.support.customerCenter}
                    </p>
                  </div>
                  <span className="rounded-xl bg-indigo-600 px-3.5 py-1.5 text-2xl font-black text-white tabular-nums">
                    {getNum(ch)}번
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <p className="mt-6 border-t border-slate-200 pt-3 text-xs text-slate-500">
          ※ {providerInfo.description} 방송사 개편이나 지역 권역에 따라 일부 번호가 변경될 수 있습니다. ({siteName})
        </p>
      </div>
    </div>
  );
}
