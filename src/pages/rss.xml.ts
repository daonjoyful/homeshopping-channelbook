import type { APIRoute } from 'astro';
import { getChannels, getGuides, getSiteSettings } from '../lib/storage';

function escXml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function toRfc822(dateStr?: string): string {
  const d = dateStr ? new Date(dateStr) : new Date();
  return Number.isNaN(d.getTime()) ? new Date().toUTCString() : d.toUTCString();
}

export const GET: APIRoute = async ({ locals }) => {
  const kv = locals.runtime?.env?.HOMESHOPPING_KV;
  const [settings, channels, guides] = await Promise.all([
    getSiteSettings(kv),
    getChannels(kv),
    getGuides(kv),
  ]);

  const base = (settings.siteUrl || 'https://homeshopping.dailylife137.com').replace(/\/$/, '');
  const nowRfc = new Date().toUTCString();

  const items: string[] = [];

  for (const n of guides.notices) {
    items.push(`    <item>
      <title>${escXml(`[공지] ${n.title}`)}</title>
      <link>${escXml(`${base}/`)}</link>
      <guid isPermaLink="false">${escXml(`notice-${n.id}`)}</guid>
      <category>공지사항</category>
      <description>${escXml(n.content)}</description>
      <pubDate>${toRfc822(n.date)}</pubDate>
    </item>`);
  }

  items.push(`    <item>
      <title>${escXml('T커머스와 일반 TV홈쇼핑 차이점 완벽 비교 (채널 수·리모컨 주문·할인)')}</title>
      <link>${escXml(`${base}/guide/tcommerce-vs-homeshopping`)}</link>
      <guid isPermaLink="true">${escXml(`${base}/guide/tcommerce-vs-homeshopping`)}</guid>
      <category>가이드</category>
      <description>${escXml('국내 TV홈쇼핑 7개사와 T커머스 10개사의 방송 방식, 리모컨 주문, 모바일 앱 할인 혜택 차이를 비교 정리했습니다.')}</description>
      <pubDate>${nowRfc}</pubDate>
    </item>`);

  for (const ch of channels.filter((c) => c.active)) {
    const kt = ch.numbers.find((n) => n.provider === 'kt')?.number || '-';
    const sk = ch.numbers.find((n) => n.provider === 'sk')?.number || '-';
    const lg = ch.numbers.find((n) => n.provider === 'lg')?.number || '-';
    const link = `${base}/channel/${ch.slug}`;
    items.push(`    <item>
      <title>${escXml(`${ch.name} 채널번호(KT ${kt}·SK ${sk}·LG ${lg}번) · 편성표 · 앱 설치 가이드`)}</title>
      <link>${escXml(link)}</link>
      <guid isPermaLink="true">${escXml(link)}</guid>
      <category>${escXml(ch.type === 'tv' ? 'TV홈쇼핑' : 'T커머스')}</category>
      <description>${escXml(`${ch.summary} 고객센터 ${ch.support.customerCenter} · ${ch.app.appBenefit}`)}</description>
      <pubDate>${toRfc822(ch.updatedAt)}</pubDate>
    </item>`);
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escXml(settings.siteName)} — ${escXml(settings.tagline)}</title>
    <link>${escXml(base)}</link>
    <atom:link href="${escXml(`${base}/rss.xml`)}" rel="self" type="application/rss+xml" />
    <description>${escXml(settings.tagline)}</description>
    <language>ko</language>
    <lastBuildDate>${nowRfc}</lastBuildDate>
${items.join('\n')}
  </channel>
</rss>`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': 'public, max-age=1800',
    },
  });
};
