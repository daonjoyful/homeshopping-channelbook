import type { APIRoute } from 'astro';
import { verifyAdminSession } from '../../../lib/auth';
import { saveNaverSearchReport } from '../../../lib/storage';
import type { NaverSearchReport } from '../../../types/domain';

export const prerender = false;

export const POST: APIRoute = async ({ request, locals }) => {
  const kv = locals.runtime?.env?.HOMESHOPPING_KV;
  if (!(await verifyAdminSession(request, kv))) {
    return new Response(JSON.stringify({ ok: false, error: 'Unauthorized' }), { status: 401 });
  }
  const body = (await request.json().catch(() => ({}))) as { report?: NaverSearchReport };
  if (!body.report) {
    return new Response(JSON.stringify({ ok: false, error: 'Invalid report payload' }), {
      status: 400,
    });
  }
  const saved = await saveNaverSearchReport(kv, body.report);
  return new Response(JSON.stringify({ ok: true, report: saved }), {
    headers: { 'Content-Type': 'application/json' },
  });
};
