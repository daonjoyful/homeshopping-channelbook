import type { APIRoute } from 'astro';
import { SEED_SEO } from '../data/seed';

export function getStaticPaths() {
  return [{ params: { indexnowKey: SEED_SEO.indexNowKey } }];
}

export const GET: APIRoute = async () => {
  return new Response(SEED_SEO.indexNowKey, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
    },
  });
};
