import type { APIRoute } from 'astro';
import { getSeoData } from '../lib/storage';

export const GET: APIRoute = async ({ params, locals }) => {
  const kv = locals.runtime?.env?.HOMESHOPPING_KV;
  const seo = await getSeoData(kv);
  const requested = params.indexnowKey;

  if (!requested || !seo.indexNowKey || requested !== seo.indexNowKey) {
    return new Response('Not Found', { status: 404 });
  }

  return new Response(seo.indexNowKey, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
    },
  });
};
