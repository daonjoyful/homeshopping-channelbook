import type { APIRoute } from 'astro';
import { getAllIndexableUrls, getChannels } from '../lib/storage';

export const GET: APIRoute = async ({ locals }) => {
  const kv = locals.runtime?.env?.HOMESHOPPING_KV;
  const [urls, channels] = await Promise.all([getAllIndexableUrls(kv), getChannels(kv)]);
  const today = new Date().toISOString().slice(0, 10);

  const channelDateMap = new Map(channels.map((c) => [`/channel/${c.slug}`, c.updatedAt || today]));

  const urlNodes = urls
    .map((u) => {
      const path = new URL(u).pathname;
      const lastmod = channelDateMap.get(path) || today;
      const priority =
        path === '/' ? '1.0' : path === '/channels' || path === '/schedule' ? '0.9' : '0.8';
      const changefreq = path === '/schedule' || path === '/' ? 'daily' : 'weekly';
      return `  <url>
    <loc>${u}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>${changefreq}</changefreq>
    <priority>${priority}</priority>
  </url>`;
    })
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urlNodes}
</urlset>`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=300',
    },
  });
};
