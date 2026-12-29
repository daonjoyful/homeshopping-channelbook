import type { APIRoute } from 'astro';
export const prerender = false;
import { verifyAdminSession } from '../../../lib/auth';
import { saveSchedules } from '../../../lib/storage';
import type { ScheduleItem } from '../../../types/domain';

export const PUT: APIRoute = async ({ request, locals }) => {
  const kv = locals.runtime?.env?.HOMESHOPPING_KV;
  if (!(await verifyAdminSession(request, kv))) {
    return new Response(JSON.stringify({ ok: false, error: 'Unauthorized' }), { status: 401 });
  }
  const body = (await request.json()) as { schedules?: ScheduleItem[] };
  if (!Array.isArray(body.schedules)) {
    return new Response(JSON.stringify({ ok: false, error: 'Invalid schedules array' }), {
      status: 400,
    });
  }
  await saveSchedules(kv, body.schedules);
  return new Response(JSON.stringify({ ok: true, count: body.schedules.length }), {
    headers: { 'Content-Type': 'application/json' },
  });
};
