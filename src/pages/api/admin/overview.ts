import type { APIRoute } from 'astro';
export const prerender = false;
import { verifyAdminSession } from '../../../lib/auth';
import {
  getAllIndexableUrls,
  getAnalyticsRange,
  getChannels,
  getGuides,
  getNaverSearchReport,
  getSchedules,
  getSeoData,
  getSiteSettings,
  isKvConnected,
} from '../../../lib/storage';

export const GET: APIRoute = async ({ request, locals, url }) => {
  const kv = locals.runtime?.env?.HOMESHOPPING_KV;
  if (!(await verifyAdminSession(request, kv))) {
    return new Response(JSON.stringify({ ok: false, error: 'Unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const daysParam = Number(url.searchParams.get('days') || '30');
  const days = daysParam === 7 || daysParam === 90 ? daysParam : 30;

  const [channels, schedules, guides, seo, settings, indexableUrls, analytics, naverReport] =
    await Promise.all([
      getChannels(kv),
      getSchedules(kv),
      getGuides(kv),
      getSeoData(kv),
      getSiteSettings(kv),
      getAllIndexableUrls(kv),
      getAnalyticsRange(kv, days),
      getNaverSearchReport(kv),
    ]);

  // Mask password hash before returning to browser
  const safeSettings = { ...settings, adminPasswordHash: undefined };

  return new Response(
    JSON.stringify({
      ok: true,
      kvConnected: isKvConnected(kv),
      username: settings.adminUsername || 'admin',
      channels,
      schedules,
      guides,
      seo,
      settings: safeSettings,
      indexableUrls,
      analytics,
      naverReport,
    }),
    {
      headers: { 'Content-Type': 'application/json' },
    }
  );
};
