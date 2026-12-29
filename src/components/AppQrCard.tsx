import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Smartphone, QrCode, Share2, Check, ExternalLink } from 'lucide-react';
import type { ChannelItem } from '../types/domain';
import { shareTextOrCopy, trackEvent } from '../lib/clientTrack';

interface Props {
  channel: ChannelItem;
  compact?: boolean;
}

export default function AppQrCard({ channel, compact = false }: Props) {
  const [qrTab, setQrTab] = useState<'android' | 'ios'>('android');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [shared, setShared] = useState(false);

  const activeUrl = qrTab === 'android' ? channel.app.androidUrl : channel.app.iosUrl;

  useEffect(() => {
    let mounted = true;
    QRCode.toDataURL(activeUrl, {
      width: 180,
      margin: 1,
      color: { dark: '#0F172A', light: '#FFFFFF' },
    })
      .then((url) => {
        if (mounted) setQrDataUrl(url);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [activeUrl]);

  const handleShareInstall = async () => {
    const text = `[${channel.name} 공식 앱 설치 안내]\n• 앱 이름: ${channel.app.appName}\n• 안드로이드: ${channel.app.androidUrl}\n• 아이폰: ${channel.app.iosUrl}\n• 혜택: ${channel.app.appBenefit}`;
    await shareTextOrCopy(`${channel.name} 앱 설치 가이드`, text, window.location.href);
    setShared(true);
    setTimeout(() => setShared(false), 2500);
  };

  return (
    <div id="app-install" className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-emerald-700">
            <Smartphone className="h-4 w-4" />
            공식 모바일 앱 다운로드 &amp; QR 설치
          </div>
          <h3 className="mt-1 text-xl font-extrabold text-slate-900">
            {channel.app.appName} 앱 설치하기
          </h3>
          {channel.app.sharedWithParent && (
            <p className="mt-0.5 text-xs font-semibold text-indigo-700">
              ※ {channel.app.sharedWithParent}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={handleShareInstall}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 transition cursor-pointer shrink-0"
        >
          {shared ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Share2 className="h-3.5 w-3.5" />}
          {shared ? '설치 링크 복사됨!' : '부모님께 설치링크 보내기'}
        </button>
      </div>

      <div className="mt-4 grid gap-5 md:grid-cols-[1fr_210px] items-start">
        <div className="space-y-4">
          {/* App Benefit Highlight */}
          <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4">
            <p className="text-xs font-extrabold text-emerald-800">모바일 앱 주문 시 주요 혜택</p>
            <p className="mt-1 text-sm font-bold text-slate-900">{channel.app.appBenefit}</p>
            <p className="mt-1 text-xs text-slate-600">전화주문 비교: {channel.app.arsBenefit}</p>
          </div>

          {/* Download Buttons */}
          <div className="grid gap-2.5 sm:grid-cols-2">
            <a
              href={channel.app.androidUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() =>
                trackEvent({ type: 'app_click', channelSlug: channel.slug, platform: 'android' })
              }
              className="flex items-center justify-between rounded-2xl bg-slate-900 px-4 py-3.5 text-white hover:bg-slate-800 transition"
            >
              <div>
                <span className="block text-[11px] text-slate-300">삼성 갤럭시 · 안드로이드</span>
                <span className="text-sm font-extrabold">Google Play 다운로드</span>
              </div>
              <ExternalLink className="h-4 w-4 text-emerald-400" />
            </a>

            <a
              href={channel.app.iosUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() =>
                trackEvent({ type: 'app_click', channelSlug: channel.slug, platform: 'ios' })
              }
              className="flex items-center justify-between rounded-2xl bg-indigo-600 px-4 py-3.5 text-white hover:bg-indigo-700 transition"
            >
              <div>
                <span className="block text-[11px] text-indigo-100">아이폰 · 아이패드</span>
                <span className="text-sm font-extrabold">App Store 다운로드</span>
              </div>
              <ExternalLink className="h-4 w-4 text-white" />
            </a>
          </div>

          {/* Step-by-step Install Guide */}
          {!compact && (
            <div className="pt-2">
              <h4 className="text-sm font-extrabold text-slate-900 mb-2.5">
                초보자·어르신도 쉽게 따라 하는 4단계 설치 방법
              </h4>
              <ol className="space-y-2">
                {channel.app.installSteps.map((step, i) => (
                  <li key={i} className="flex items-start gap-2.5 text-sm text-slate-700">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-900 text-[11px] font-bold text-white">
                      {i + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>

        {/* Scannable QR Box for PC Users */}
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-center">
          <div className="inline-flex items-center gap-1 text-xs font-bold text-slate-700">
            <QrCode className="h-3.5 w-3.5" />
            PC에서 휴대폰 카메라로 스캔
          </div>
          <div className="mt-2.5 flex justify-center gap-1 rounded-xl bg-white p-1 border border-slate-200">
            <button
              type="button"
              onClick={() => {
                setQrTab('android');
                trackEvent({ type: 'app_click', channelSlug: channel.slug, platform: 'qr' });
              }}
              className={`flex-1 rounded-lg py-1 text-xs font-bold cursor-pointer ${
                qrTab === 'android' ? 'bg-slate-900 text-white' : 'text-slate-600'
              }`}
            >
              갤럭시
            </button>
            <button
              type="button"
              onClick={() => {
                setQrTab('ios');
                trackEvent({ type: 'app_click', channelSlug: channel.slug, platform: 'qr' });
              }}
              className={`flex-1 rounded-lg py-1 text-xs font-bold cursor-pointer ${
                qrTab === 'ios' ? 'bg-indigo-600 text-white' : 'text-slate-600'
              }`}
            >
              아이폰
            </button>
          </div>
          <div className="mt-3 flex justify-center">
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt={`${channel.app.appName} ${qrTab} 설치 QR코드`}
                className="h-40 w-40 rounded-xl border border-slate-200 bg-white p-1.5"
              />
            ) : (
              <div className="flex h-40 w-40 items-center justify-center rounded-xl bg-white text-xs text-slate-400">
                QR 생성 중...
              </div>
            )}
          </div>
          <p className="mt-2 text-[11px] text-slate-500">
            카메라를 비추면 공식 스토어로 바로 이동합니다
          </p>
        </div>
      </div>
    </div>
  );
}
