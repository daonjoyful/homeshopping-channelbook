import type { APIRoute } from 'astro';
export const prerender = false;
import { verifyAdminSession } from '../../../lib/auth';
import { getSiteSettings, saveSiteSettings } from '../../../lib/storage';
import type { SiteSettings } from '../../../types/domain';

export const PUT: APIRoute = async ({ request, locals }) => {
  const kv = locals.runtime?.env?.HOMESHOPPING_KV;
  if (!(await verifyAdminSession(request, kv))) {
    return new Response(JSON.stringify({ ok: false, error: 'Unauthorized' }), { status: 401 });
  }
  const body = (await request.json()) as { settings?: SiteSettings };
  if (!body.settings) {
    return new Response(JSON.stringify({ ok: false, error: 'Invalid settings payload' }), {
      status: 400,
    });
  }
  const existing = await getSiteSettings(kv);
  await saveSiteSettings(kv, {
    ...body.settings,
    adminPasswordHash: existing.adminPasswordHash,
  });
  return new Response(JSON.stringify({ ok: true }), {
    headers: { 'Content-Type': 'application/json' },
  });
};
