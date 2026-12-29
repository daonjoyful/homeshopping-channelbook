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

  const rawPeriod = (url.searchParams.get('period') || url.searchParams.get('days') || '30').trim();
  const validPeriods = new Set(['today', 'yesterday', '7', '14', '30', '60', '90']);
  const period = (validPeriods.has(rawPeriod) ? rawPeriod : '30') as
    | 'today'
    | 'yesterday'
    | '7'
    | '14'
    | '30'
    | '60'
    | '90';

  const [channels, schedules, guides, seo, settings, indexableUrls, analytics, naverReport] =
    await Promise.all([
      getChannels(kv),
      getSchedules(kv),
      getGuides(kv),
      getSeoData(kv),
      getSiteSettings(kv),
      getAllIndexableUrls(kv),
      getAnalyticsRange(kv, period),
      getNaverSearchReport(kv),
    ]);

  const env = locals.runtime?.env;
  const hasGa4ServiceAccount = Boolean(
    (env?.GA4_SERVICE_ACCOUNT_JSON || '').trim() ||
      (settings.analyticsIntegration?.ga4ServiceAccountJson || '').trim()
  );

  // Mask secrets before returning to browser
  const safeSettings = {
    ...settings,
    adminPasswordHash: undefined,
    analyticsIntegration: {
      ...settings.analyticsIntegration,
      ga4MeasurementId:
        settings.analyticsIntegration?.ga4MeasurementId || 'G-TH01VKXTNN',
      ga4PropertyId:
        settings.analyticsIntegration?.ga4PropertyId || (env?.GA4_PROPERTY_ID || '').trim() || '571874144',
      ga4ServiceAccountJson: undefined,
      ga4ServiceAccountConfigured: hasGa4ServiceAccount,
    },
  };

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
