import type { APIRoute } from 'astro';
export const prerender = false;
import { verifyAdminSession } from '../../../lib/auth';
import {
  appendIndexingLog,
  getAllIndexableUrls,
  getSeoData,
  getSiteSettings,
  saveSeoData,
} from '../../../lib/storage';
import type { SeoData } from '../../../types/domain';

export const PUT: APIRoute = async ({ request, locals }) => {
  const kv = locals.runtime?.env?.HOMESHOPPING_KV;
  if (!(await verifyAdminSession(request, kv))) {
    return new Response(JSON.stringify({ ok: false, error: 'Unauthorized' }), { status: 401 });
  }
  const body = (await request.json()) as { seo?: SeoData };
  if (!body.seo) {
    return new Response(JSON.stringify({ ok: false, error: 'Invalid seo payload' }), {
      status: 400,
    });
  }
  await saveSeoData(kv, body.seo);
  return new Response(JSON.stringify({ ok: true }), {
    headers: { 'Content-Type': 'application/json' },
  });
};

// POST: Execute real IndexNow submission (Naver / Bing / Yandex compatible)
export const POST: APIRoute = async ({ request, locals }) => {
  const kv = locals.runtime?.env?.HOMESHOPPING_KV;
  if (!(await verifyAdminSession(request, kv))) {
    return new Response(JSON.stringify({ ok: false, error: 'Unauthorized' }), { status: 401 });
  }

  const body = (await request.json().catch(() => ({}))) as { urls?: string[] };
  const [seo, settings, allUrls] = await Promise.all([
    getSeoData(kv),
    getSiteSettings(kv),
    getAllIndexableUrls(kv),
  ]);

  const targetUrls = body.urls && body.urls.length > 0 ? body.urls : allUrls;
  const siteUrl = (settings.siteUrl || 'https://homeshopping-channelbook.pages.dev').replace(
    /\/$/,
    ''
  );
  const host = new URL(siteUrl).host;
  const key = seo.indexNowKey || 'hscb9a7f2e4c81d6b3a0e5f7c2d9a4b8';
  const keyLocation = `${siteUrl}/${key}.txt`;

  let status: 'success' | 'failed' = 'failed';
  let statusCode = 0;
  let message = '';

  try {
    const res = await fetch('https://api.indexnow.org/indexnow', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({
        host,
        key,
        keyLocation,
        urlList: targetUrls,
      }),
    });
    statusCode = res.status;
    if (res.status === 200 || res.status === 202) {
      status = 'success';
      message = `IndexNow 제출 성공 (${targetUrls.length}개 URL, HTTP ${res.status})`;
    } else {
      const txt = await res.text().catch(() => '');
      message = `IndexNow 응답 HTTP ${res.status}: ${txt.slice(0, 120) || '도메인 키 파일 접근 가능 여부를 확인하세요.'}`;
    }
  } catch (err) {
    message = `요청 오류: ${err instanceof Error ? err.message : '네트워크 오류'}`;
  }

  const nowIso = new Date().toISOString();
  const updatedSeo = await appendIndexingLog(kv, {
    id: `idx-${Date.now()}`,
    timestamp: nowIso,
    engine: 'IndexNow',
    urls: targetUrls,
    status,
    statusCode,
    message,
  });

  if (status === 'success') {
    const submittedPathSet = new Set(
      targetUrls.map((u) => {
        try {
          return new URL(u).pathname;
        } catch {
          return u;
        }
      })
    );
    updatedSeo.pages = updatedSeo.pages.map((p) =>
      submittedPathSet.has(p.path)
        ? { ...p, indexStatus: 'submitted', lastSubmittedAt: nowIso }
        : p
    );
    await saveSeoData(kv, updatedSeo);
  }

  return new Response(JSON.stringify({ ok: status === 'success', statusCode, message, seo: updatedSeo }), {
    headers: { 'Content-Type': 'application/json' },
  });
};
