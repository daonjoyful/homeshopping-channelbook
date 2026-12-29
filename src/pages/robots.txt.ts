import type { APIRoute } from 'astro';
import { getSeoData } from '../lib/storage';

export const GET: APIRoute = async ({ locals }) => {
  const kv = locals.runtime?.env?.HOMESHOPPING_KV;
  const seo = await getSeoData(kv);

  return new Response(seo.robotsTxt, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=300',
    },
  });
};
