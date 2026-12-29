import type { APIRoute } from 'astro';
import { getKstDateString, recordAnalyticsEvent } from '../../../lib/storage';
import type { AnalyticsEventPayload } from '../../../types/domain';

async function hashVisitor(ip: string, ua: string): Promise<string> {
  const input = `${getKstDateString()}:${ip}:${ua.slice(0, 60)}`;
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return Array.from(new Uint8Array(buf).slice(0, 8))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export const POST: APIRoute = async ({ request, locals }) => {
  try {
    const kv = locals.runtime?.env?.HOMESHOPPING_KV;
    const body = (await request.json()) as AnalyticsEventPayload;
    if (!body || !body.type) {
      return new Response(JSON.stringify({ ok: false }), { status: 400 });
    }
    const ip =
      request.headers.get('cf-connecting-ip') ||
      request.headers.get('x-forwarded-for') ||
      '127.0.0.1';
    const ua = request.headers.get('user-agent') || 'unknown';
    const visitorHash = await hashVisitor(ip, ua);

    await recordAnalyticsEvent(kv, body, visitorHash);
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch {
    return new Response(JSON.stringify({ ok: false }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }
};
