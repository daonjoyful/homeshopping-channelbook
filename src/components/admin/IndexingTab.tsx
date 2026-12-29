import React, { useState } from 'react';
import { Globe, Plus, Save, Send, Trash2, CheckCircle2, AlertCircle, ExternalLink } from 'lucide-react';
import type { SeoData, SeoPageConfig } from '../../types/domain';

interface Props {
  seo: SeoData;
  indexableUrls: string[];
  siteUrl: string;
  onSaveSeo: (next: SeoData) => Promise<void>;
  onSubmitIndexNow: (urls?: string[]) => Promise<void>;
  submitting: boolean;
}

export default function IndexingTab({
  seo,
  indexableUrls,
  siteUrl,
  onSaveSeo,
  onSubmitIndexNow,
  submitting,
}: Props) {
  const [draft, setDraft] = useState<SeoData>(seo);
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSaveSeo(draft);
    } finally {
      setSaving(false);
    }
  };

  const updatePage = (idx: number, patch: Partial<SeoPageConfig>) => {
    setDraft((prev) => ({
      ...prev,
      pages: prev.pages.map((p, i) => (i === idx ? { ...p, ...patch } : p)),
    }));
  };

  const addPage = () => {
    setDraft((prev) => ({
      ...prev,
      pages: [
        ...prev.pages,
        {
          path: '/channel/gs-shop',
          title: '새 페이지 SEO 제목',
          description: '페이지 설명을 입력하세요.',
          robots: 'index,follow',
          indexStatus: 'pending',
        },
      ],
    }));
  };

  const removePage = (idx: number) => {
    setDraft((prev) => ({
      ...prev,
      pages: prev.pages.filter((_, i) => i !== idx),
    }));
  };

  const cleanBase = siteUrl.replace(/\/$/, '');

  return (
    <div className="space-y-6">
      {/* 1. IndexNow Instant Indexing Panel */}
      <section className="rounded-2xl border border-sky-200 bg-sky-50/70 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <span className="inline-flex rounded-full bg-sky-600 px-2.5 py-0.5 text-[11px] font-bold text-white">
              네이버 · Bing · IndexNow 즉시 색인
            </span>
            <h2 className="mt-1 text-lg font-extrabold text-slate-900">
              검색엔진 색인 제출 &amp; Sitemap 상태
            </h2>
            <p className="text-xs text-slate-600">
              키 파일 자동 제공 주소:{' '}
              <a
                href={`/${draft.indexNowKey}.txt`}
                target="_blank"
                rel="noopener noreferrer"
                className="font-mono text-sky-700 underline"
              >
                {cleanBase}/{draft.indexNowKey}.txt
              </a>
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <a
              href="/sitemap.xml"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              sitemap.xml ({indexableUrls.length}개)
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <button
              type="button"
              disabled={submitting}
              onClick={() => onSubmitIndexNow(indexableUrls)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-xs font-bold text-white hover:bg-sky-700 disabled:opacity-50 cursor-pointer"
            >
              <Send className="h-3.5 w-3.5" />
              {submitting ? '제출 중...' : `전체 ${indexableUrls.length}개 URL 즉시 제출`}
            </button>
          </div>
        </div>

        {/* Search Console Verification Codes */}
        <div className="grid gap-3 md:grid-cols-4">
          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">IndexNow Key</label>
            <input
              type="text"
              value={draft.indexNowKey}
              onChange={(e) => setDraft({ ...draft, indexNowKey: e.target.value })}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-mono"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">
              Google Search Console 인증코드
            </label>
            <input
              type="text"
              value={draft.googleVerification}
              onChange={(e) => setDraft({ ...draft, googleVerification: e.target.value })}
              placeholder="meta content 값만 입력"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">
              네이버 서치어드바이저 인증코드
            </label>
            <input
              type="text"
              value={draft.naverVerification}
              onChange={(e) => setDraft({ ...draft, naverVerification: e.target.value })}
              placeholder="naver-site-verification 값"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">
              Bing 웹마스터 인증코드
            </label>
            <input
              type="text"
              value={draft.bingVerification}
              onChange={(e) => setDraft({ ...draft, bingVerification: e.target.value })}
              placeholder="msvalidate.01 값"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
            />
          </div>
        </div>
      </section>

      {/* 2. Per-Page SEO Meta & Indexing Status Manager */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-extrabold text-slate-900">페이지별 SEO 메타 &amp; 색인 상태 관리</h3>
            <p className="text-xs text-slate-500">
              각 경로의 Title, Description, Robots(`index`/`noindex`) 및 색인 진행 상태를 관리합니다.
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={addPage}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              경로 추가
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? '저장 중...' : '색인·SEO 설정 저장'}
            </button>
          </div>
        </div>

        <div className="space-y-3">
          {draft.pages.map((page, idx) => (
            <div key={idx} className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2.5">
              <div className="grid gap-2.5 md:grid-cols-4">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">경로 (Path)</label>
                  <input
                    type="text"
                    value={page.path}
                    onChange={(e) => updatePage(idx, { path: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Robots 정책</label>
                  <select
                    value={page.robots}
                    onChange={(e) =>
                      updatePage(idx, { robots: e.target.value as SeoPageConfig['robots'] })
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold"
                  >
                    <option value="index,follow">index,follow (색인 허용)</option>
                    <option value="noindex,follow">noindex,follow (색인 제외)</option>
                    <option value="noindex,nofollow">noindex,nofollow (완전 차단)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">색인 상태</label>
                  <select
                    value={page.indexStatus}
                    onChange={(e) =>
                      updatePage(idx, {
                        indexStatus: e.target.value as SeoPageConfig['indexStatus'],
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold"
                  >
                    <option value="pending">미제출 (Pending)</option>
                    <option value="submitted">제출됨 (Submitted)</option>
                    <option value="indexed">색인완료 (Indexed)</option>
                    <option value="error">오류 점검 필요 (Error)</option>
                  </select>
                </div>
                <div className="flex items-end justify-end gap-1.5">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() =>
                      onSubmitIndexNow([`${cleanBase}${page.path === '/' ? '' : page.path}`])
                    }
                    className="rounded-lg bg-sky-600 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-sky-700 cursor-pointer"
                  >
                    단건 제출
                  </button>
                  <button
                    type="button"
                    onClick={() => removePage(idx)}
                    className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100 cursor-pointer"
                    title="삭제"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid gap-2.5 md:grid-cols-2">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">SEO Title</label>
                  <input
                    type="text"
                    value={page.title}
                    onChange={(e) => updatePage(idx, { title: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Meta Description
                  </label>
                  <input
                    type="text"
                    value={page.description}
                    onChange={(e) => updatePage(idx, { description: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 3. Robots.txt & Sitemap Preview + Submission History */}
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-slate-900">robots.txt 직접 편집</h3>
            <a
              href="/robots.txt"
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-bold text-sky-600 hover:underline"
            >
              실제 robots.txt 보기 →
            </a>
          </div>
          <textarea
            rows={7}
            value={draft.robotsTxt}
            onChange={(e) => setDraft({ ...draft, robotsTxt: e.target.value })}
            className="w-full rounded-xl border border-slate-300 bg-slate-50 p-3 text-xs font-mono"
          />
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 cursor-pointer"
          >
            robots.txt 저장
          </button>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
          <div className="flex items-center gap-1.5">
            <Globe className="h-4 w-4 text-sky-600" />
            <h3 className="text-sm font-extrabold text-slate-900">최근 색인 제출 이력 로그</h3>
          </div>
          {seo.logs.length === 0 ? (
            <p className="text-xs text-slate-400 py-8 text-center">
              아직 색인 제출 이력이 없습니다. 상단 [전체 URL 즉시 제출] 버튼을 눌러 IndexNow를 실행해 보세요.
            </p>
          ) : (
            <div className="max-h-60 overflow-y-auto space-y-2">
              {seo.logs.map((log) => (
                <div
                  key={log.id}
                  className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs flex items-start gap-2"
                >
                  {log.status === 'success' ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900">
                        {log.engine} ({log.urls.length} URL)
                      </span>
                      <span className="text-[10px] text-slate-400 tabular-nums">
                        {log.timestamp.slice(0, 16).replace('T', ' ')}
                      </span>
                    </div>
                    <p className="mt-0.5 text-slate-600 break-all">{log.message}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
