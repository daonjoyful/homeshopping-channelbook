import React, { useState } from 'react';
import { Save, Plus, Trash2, KeyRound, DollarSign } from 'lucide-react';
import type { GuideData, SiteSettings } from '../../types/domain';

interface Props {
  guides: GuideData;
  settings: SiteSettings;
  onSaveGuides: (next: GuideData) => Promise<void>;
  onSaveSettings: (next: SiteSettings) => Promise<void>;
  onChangePassword: (
    newPw: string,
    currentPw?: string
  ) => Promise<{ ok: boolean; error?: string }>;
}

export default function GuidesSettingsTab({
  guides,
  settings,
  onSaveGuides,
  onSaveSettings,
  onChangePassword,
}: Props) {
  const [gDraft, setGDraft] = useState<GuideData>(guides);
  const [sDraft, setSDraft] = useState<SiteSettings>(settings);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwMsg, setPwMsg] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSaveAll = async () => {
    setSaving(true);
    try {
      await Promise.all([onSaveGuides(gDraft), onSaveSettings(sDraft)]);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900">
            콘텐츠 · 수익화(광고/제휴) · 사이트 전역 설정
          </h2>
          <p className="text-xs text-slate-500">
            T커머스 비교표, FAQ, 공지사항, 애드센스/제휴 슬롯 ON/OFF, 외부 통계 스크립트 및 비밀번호를 관리합니다.
          </p>
        </div>
        <button
          type="button"
          disabled={saving}
          onClick={handleSaveAll}
          className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
        >
          <Save className="h-4 w-4" />
          {saving ? '저장 중...' : '모든 설정 저장'}
        </button>
      </div>

      {/* 1. Site Identity & External Analytics */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
        <h3 className="text-sm font-extrabold text-slate-900">사이트 기본 정보 &amp; 외부 통계 연동</h3>
        <div className="grid gap-3 md:grid-cols-3">
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">사이트 브랜드명</label>
            <input
              type="text"
              value={sDraft.siteName}
              onChange={(e) => setSDraft({ ...sDraft, siteName: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">대표 도메인 URL</label>
            <input
              type="url"
              value={sDraft.siteUrl}
              onChange={(e) => setSDraft({ ...sDraft, siteUrl: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">운영자 이메일</label>
            <input
              type="email"
              value={sDraft.contactEmail}
              onChange={(e) => setSDraft({ ...sDraft, contactEmail: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">GA4 측정 ID (G-XXXX)</label>
            <input
              type="text"
              value={sDraft.analyticsIntegration.ga4MeasurementId}
              onChange={(e) =>
                setSDraft({
                  ...sDraft,
                  analyticsIntegration: {
                    ...sDraft.analyticsIntegration,
                    ga4MeasurementId: e.target.value,
                  },
                })
              }
              placeholder="G-XXXXXXXXXX"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              GA4 속성 ID (실시간 30분·당일·전일 통계 API용 숫자 ID)
            </label>
            <input
              type="text"
              value={sDraft.analyticsIntegration.ga4PropertyId || ''}
              onChange={(e) =>
                setSDraft({
                  ...sDraft,
                  analyticsIntegration: {
                    ...sDraft.analyticsIntegration,
                    ga4PropertyId: e.target.value,
                  },
                })
              }
              placeholder="예: 481234567"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-mono"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              Cloudflare Web Analytics 토큰
            </label>
            <input
              type="text"
              value={sDraft.analyticsIntegration.cloudflareBeaconToken}
              onChange={(e) =>
                setSDraft({
                  ...sDraft,
                  analyticsIntegration: {
                    ...sDraft.analyticsIntegration,
                    cloudflareBeaconToken: e.target.value,
                  },
                })
              }
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">네이버 애널리틱스 ID</label>
            <input
              type="text"
              value={sDraft.analyticsIntegration.naverAnalyticsId}
              onChange={(e) =>
                setSDraft({
                  ...sDraft,
                  analyticsIntegration: {
                    ...sDraft.analyticsIntegration,
                    naverAnalyticsId: e.target.value,
                  },
                })
              }
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
        </div>
      </section>

      {/* 2. Monetization (AdSense & Affiliate Slots ON/OFF) */}
      <section className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-5 space-y-4">
        <div className="flex items-center gap-2">
          <DollarSign className="h-4 w-4 text-emerald-700" />
          <h3 className="text-sm font-extrabold text-slate-900">
            수익화 슬롯 (Google AdSense · 제휴 배너 ON/OFF)
          </h3>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          <div className="rounded-xl bg-white p-4 border border-emerald-200 space-y-3">
            <label className="flex items-center gap-2 text-xs font-extrabold text-slate-900 cursor-pointer">
              <input
                type="checkbox"
                checked={sDraft.monetization.adsEnabled}
                onChange={(e) =>
                  setSDraft({
                    ...sDraft,
                    monetization: { ...sDraft.monetization, adsEnabled: e.target.checked },
                  })
                }
                className="h-4 w-4 accent-emerald-600"
              />
              Google AdSense 전체 활성화
            </label>
            <input
              type="text"
              value={sDraft.monetization.adsenseClientId}
              onChange={(e) =>
                setSDraft({
                  ...sDraft,
                  monetization: { ...sDraft.monetization, adsenseClientId: e.target.value },
                })
              }
              placeholder="ca-pub-0000000000000000"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <div className="grid grid-cols-3 gap-2 text-xs">
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={sDraft.monetization.headerSlotEnabled}
                  onChange={(e) =>
                    setSDraft({
                      ...sDraft,
                      monetization: {
                        ...sDraft.monetization,
                        headerSlotEnabled: e.target.checked,
                      },
                    })
                  }
                />
                상단 슬롯
              </label>
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={sDraft.monetization.inContentSlotEnabled}
                  onChange={(e) =>
                    setSDraft({
                      ...sDraft,
                      monetization: {
                        ...sDraft.monetization,
                        inContentSlotEnabled: e.target.checked,
                      },
                    })
                  }
                />
                본문 슬롯
              </label>
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={sDraft.monetization.footerSlotEnabled}
                  onChange={(e) =>
                    setSDraft({
                      ...sDraft,
                      monetization: {
                        ...sDraft.monetization,
                        footerSlotEnabled: e.target.checked,
                      },
                    })
                  }
                />
                하단 슬롯
              </label>
            </div>
          </div>

          <div className="rounded-xl bg-white p-4 border border-emerald-200 space-y-2.5">
            <label className="flex items-center gap-2 text-xs font-extrabold text-slate-900 cursor-pointer">
              <input
                type="checkbox"
                checked={sDraft.monetization.affiliateBannerEnabled}
                onChange={(e) =>
                  setSDraft({
                    ...sDraft,
                    monetization: {
                      ...sDraft.monetization,
                      affiliateBannerEnabled: e.target.checked,
                    },
                  })
                }
                className="h-4 w-4 accent-emerald-600"
              />
              제휴/프로모션 안내 배너 노출
            </label>
            <input
              type="text"
              value={sDraft.monetization.affiliateBannerTitle}
              onChange={(e) =>
                setSDraft({
                  ...sDraft,
                  monetization: { ...sDraft.monetization, affiliateBannerTitle: e.target.value },
                })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
              placeholder="배너 제목"
            />
            <input
              type="text"
              value={sDraft.monetization.affiliateBannerUrl}
              onChange={(e) =>
                setSDraft({
                  ...sDraft,
                  monetization: { ...sDraft.monetization, affiliateBannerUrl: e.target.value },
                })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
              placeholder="이동 URL (/apps 또는 제휴 링크)"
            />
          </div>
        </div>
      </section>

      {/* 3. T-Commerce Comparison Table & Notices CMS */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-extrabold text-slate-900">
            T커머스 vs TV홈쇼핑 비교 항목 관리 ({gDraft.comparisonRows.length})
          </h3>
          <button
            type="button"
            onClick={() =>
              setGDraft({
                ...gDraft,
                comparisonRows: [
                  ...gDraft.comparisonRows,
                  {
                    id: `cmp-${Date.now()}`,
                    criterion: '새 항목',
                    tvHomeShopping: '',
                    tCommerce: '',
                    highlight: '',
                  },
                ],
              })
            }
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-bold cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />행 추가
          </button>
        </div>

        <div className="space-y-2">
          {gDraft.comparisonRows.map((row, idx) => (
            <div key={row.id} className="grid gap-2 md:grid-cols-[130px_1fr_1fr_36px] items-center">
              <input
                type="text"
                value={row.criterion}
                onChange={(e) =>
                  setGDraft({
                    ...gDraft,
                    comparisonRows: gDraft.comparisonRows.map((r, i) =>
                      i === idx ? { ...r, criterion: e.target.value } : r
                    ),
                  })
                }
                className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-bold"
              />
              <input
                type="text"
                value={row.tvHomeShopping}
                onChange={(e) =>
                  setGDraft({
                    ...gDraft,
                    comparisonRows: gDraft.comparisonRows.map((r, i) =>
                      i === idx ? { ...r, tvHomeShopping: e.target.value } : r
                    ),
                  })
                }
                className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
              />
              <input
                type="text"
                value={row.tCommerce}
                onChange={(e) =>
                  setGDraft({
                    ...gDraft,
                    comparisonRows: gDraft.comparisonRows.map((r, i) =>
                      i === idx ? { ...r, tCommerce: e.target.value } : r
                    ),
                  })
                }
                className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
              />
              <button
                type="button"
                onClick={() =>
                  setGDraft({
                    ...gDraft,
                    comparisonRows: gDraft.comparisonRows.filter((_, i) => i !== idx),
                  })
                }
                className="rounded-lg bg-rose-50 p-1.5 text-rose-600 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* 4. Notices CMS */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-extrabold text-slate-900">공지사항 관리</h3>
          <button
            type="button"
            onClick={() =>
              setGDraft({
                ...gDraft,
                notices: [
                  {
                    id: `notice-${Date.now()}`,
                    title: '새 공지사항 제목',
                    content: '공지 내용을 입력하세요.',
                    date: new Date().toISOString().slice(0, 10),
                    pinned: false,
                  },
                  ...gDraft.notices,
                ],
              })
            }
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-bold cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            공지 추가
          </button>
        </div>

        <div className="space-y-2.5">
          {gDraft.notices.map((n, idx) => (
            <div key={n.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={n.title}
                  onChange={(e) =>
                    setGDraft({
                      ...gDraft,
                      notices: gDraft.notices.map((x, i) =>
                        i === idx ? { ...x, title: e.target.value } : x
                      ),
                    })
                  }
                  className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold"
                />
                <input
                  type="text"
                  value={n.date}
                  onChange={(e) =>
                    setGDraft({
                      ...gDraft,
                      notices: gDraft.notices.map((x, i) =>
                        i === idx ? { ...x, date: e.target.value } : x
                      ),
                    })
                  }
                  className="w-28 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={() =>
                    setGDraft({
                      ...gDraft,
                      notices: gDraft.notices.filter((_, i) => i !== idx),
                    })
                  }
                  className="rounded-lg bg-rose-50 p-1.5 text-rose-600 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <textarea
                rows={2}
                value={n.content}
                onChange={(e) =>
                  setGDraft({
                    ...gDraft,
                    notices: gDraft.notices.map((x, i) =>
                      i === idx ? { ...x, content: e.target.value } : x
                    ),
                  })
                }
                className="w-full rounded-lg border border-slate-300 bg-white p-2 text-xs"
              />
            </div>
          ))}
        </div>
      </section>

      {/* 5. Admin Password Change */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
        <div className="flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-rose-600" />
          <h3 className="text-sm font-extrabold text-slate-900">관리자 비밀번호 변경</h3>
        </div>
        <p className="text-xs text-slate-500">
          현재 비밀번호 확인 후 새 비밀번호(6자 이상)로 변경합니다. PBKDF2-SHA256으로 암호화되어 Cloudflare KV에 저장됩니다.
        </p>
        <div className="grid gap-2.5 sm:grid-cols-4">
          <input
            type="password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            placeholder="현재 비밀번호"
            className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
          />
          <input
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="새 비밀번호 (6자 이상)"
            className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
          />
          <input
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="새 비밀번호 확인"
            className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
          />
          <button
            type="button"
            onClick={async () => {
              setPwMsg('');
              if (!currentPassword.trim()) {
                setPwMsg('현재 비밀번호를 입력해 주세요.');
                return;
              }
              if (newPassword.trim().length < 6) {
                setPwMsg('새 비밀번호는 6자 이상이어야 합니다.');
                return;
              }
              if (newPassword !== confirmPassword) {
                setPwMsg('새 비밀번호와 확인 비밀번호가 일치하지 않습니다.');
                return;
              }
              const res = await onChangePassword(newPassword.trim(), currentPassword.trim());
              if (res.ok) {
                setCurrentPassword('');
                setNewPassword('');
                setConfirmPassword('');
                setPwMsg('비밀번호가 변경되었습니다.');
              } else {
                setPwMsg(res.error || '변경 실패');
              }
            }}
            className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 cursor-pointer"
          >
            비밀번호 변경
          </button>
        </div>
        {pwMsg && <p className="text-xs font-bold text-rose-600">{pwMsg}</p>}
      </section>
    </div>
  );
}
