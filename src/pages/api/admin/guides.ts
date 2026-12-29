import type { APIRoute } from 'astro';
export const prerender = false;
import { verifyAdminSession } from '../../../lib/auth';
import { saveGuides } from '../../../lib/storage';
import type { GuideData } from '../../../types/domain';

export const PUT: APIRoute = async ({ request, locals }) => {
  const kv = locals.runtime?.env?.HOMESHOPPING_KV;
  if (!(await verifyAdminSession(request, kv))) {
    return new Response(JSON.stringify({ ok: false, error: 'Unauthorized' }), { status: 401 });
  }
  const body = (await request.json()) as { guides?: GuideData };
  if (!body.guides) {
    return new Response(JSON.stringify({ ok: false, error: 'Invalid guides payload' }), {
      status: 400,
    });
  }
  await saveGuides(kv, body.guides);
  return new Response(JSON.stringify({ ok: true }), {
    headers: { 'Content-Type': 'application/json' },
  });
};
