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
  const siteUrl = (settings.siteUrl || 'https://homeshopping.dailylife137.com').replace(/\/$/, '');
  const host = new URL(siteUrl).host;
  const key = seo.indexNowKey || 'hscb9a7f2e4c81d6b3a0e5f7c2d9a4b8';
  const keyLocation = `${siteUrl}/${key}.txt`;

  const endpoints = [
    { label: 'IndexNow 통합 (Bing·Yandex)', url: 'https://api.indexnow.org/indexnow' },
    { label: '네이버 서치어드바이저 IndexNow', url: 'https://searchadvisor.naver.com/indexnow' },
  ];

  const payload = JSON.stringify({
    host,
    key,
    keyLocation,
    urlList: targetUrls,
  });

  const engineResults = await Promise.all(
    endpoints.map(async (ep) => {
      try {
        const res = await fetch(ep.url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json; charset=utf-8' },
          body: payload,
        });
        return {
          label: ep.label,
          status: res.status,
          ok: res.status === 200 || res.status === 202,
        };
      } catch (err) {
        return {
          label: ep.label,
          status: 0,
          ok: false,
          error: err instanceof Error ? err.message : '네트워크 오류',
        };
      }
    })
  );

  const anyOk = engineResults.some((r) => r.ok);
  const status: 'success' | 'failed' = anyOk ? 'success' : 'failed';
  const statusCode = engineResults[0]?.status || 0;
  const message =
    `이중 엔진 제출 (${targetUrls.length}개 URL) — ` +
    engineResults
      .map((r) => `${r.label}: ${r.ok ? `성공(${r.status})` : `실패(${r.status || r.error})`}`)
      .join(' / ');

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
