import type { APIRoute } from 'astro';
export const prerender = false;
import { verifyAdminSession } from '../../../lib/auth';
import { saveChannels } from '../../../lib/storage';
import type { ChannelItem } from '../../../types/domain';

export const PUT: APIRoute = async ({ request, locals }) => {
  const kv = locals.runtime?.env?.HOMESHOPPING_KV;
  if (!(await verifyAdminSession(request, kv))) {
    return new Response(JSON.stringify({ ok: false, error: 'Unauthorized' }), { status: 401 });
  }
  const body = (await request.json()) as { channels?: ChannelItem[] };
  if (!Array.isArray(body.channels)) {
    return new Response(JSON.stringify({ ok: false, error: 'Invalid channels array' }), {
      status: 400,
    });
  }
  await saveChannels(kv, body.channels);
  return new Response(JSON.stringify({ ok: true, count: body.channels.length }), {
    headers: { 'Content-Type': 'application/json' },
  });
};
