import type { APIRoute } from 'astro';
import { verifyAdminSession } from '../../../lib/auth';
import { getSeoData, getSiteSettings } from '../../../lib/storage';

export const prerender = false;

function decodeEntities(str: string): string {
  return String(str || '')
    .replaceAll('&amp;', '&')
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'")
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .trim();
}

function getAttr(tag: string, name: string): string {
  const re = new RegExp(`(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i');
  const m = tag.match(re);
  return decodeEntities(m?.[1] ?? m?.[2] ?? m?.[3] ?? '');
}

function extractMeta(html: string, attrName: string, attrVal: string): string {
  const re = /<meta\b[^>]*>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    if (getAttr(m[0], attrName).toLowerCase() === attrVal.toLowerCase()) {
      return getAttr(m[0], 'content');
    }
  }
  return '';
}

function extractCanonical(html: string): string {
  const re = /<link\b[^>]*>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    if (getAttr(m[0], 'rel').toLowerCase().split(/\s+/).includes('canonical')) {
      return getAttr(m[0], 'href');
    }
  }
  return '';
}

function extractJsonLdTypes(html: string): string[] {
  const types: string[] = [];
  const re = /<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    try {
      const parsed = JSON.parse(m[1]);
      const list = Array.isArray(parsed) ? parsed : [parsed];
      for (const item of list) {
        if (item?.['@type']) types.push(String(item['@type']));
      }
    } catch {
      types.push('JSON-LD 파싱 오류');
    }
  }
  return types;
}

function isDisallowedByRobots(robotsTxt: string, path: string): string | null {
  let inStar = false;
  for (const rawLine of robotsTxt.split(/\r?\n/)) {
    const line = rawLine.split('#')[0].trim();
    if (!line) continue;
    const [k, ...rest] = line.split(':');
    const key = k.trim().toLowerCase();
    const val = rest.join(':').trim();
    if (key === 'user-agent') {
      inStar = val === '*';
    } else if (inStar && key === 'disallow' && val) {
      if (path.startsWith(val)) return val;
    }
  }
  return null;
}

interface AuditCheck {
  label: string;
  status: 'pass' | 'warn' | 'fail';
  detail: string;
}

async function safeFetch(url: string, accept = 'text/html') {
  const t0 = Date.now();
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    const res = await fetch(url, {
      redirect: 'follow',
      signal: controller.signal,
      headers: { Accept: accept, 'User-Agent': 'HomeShoppingChannelBookSEO/1.0' },
    });
    clearTimeout(timer);
    const text = await res.text();
    return {
      ok: res.ok,
      status: res.status,
      url: res.url,
      text,
      latencyMs: Date.now() - t0,
    };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      url,
      text: '',
      latencyMs: Date.now() - t0,
      error: err instanceof Error ? err.message : '요청 실패',
    };
  }
}

export const GET: APIRoute = async ({ request, locals }) => {
  const kv = locals.runtime?.env?.HOMESHOPPING_KV;
  if (!(await verifyAdminSession(request, kv))) {
    return new Response(JSON.stringify({ ok: false, error: 'Unauthorized' }), { status: 401 });
  }

  const reqUrl = new URL(request.url);
  const [settings, seo] = await Promise.all([getSiteSettings(kv), getSeoData(kv)]);
  // Always audit against current origin so preview/custom domain both work cleanly
  const base = reqUrl.origin.replace(/\/$/, '');
  const singlePathRaw = reqUrl.searchParams.get('path');

  // Mode 1: Single URL Deep SEO Inspection
  if (singlePathRaw) {
    const cleanPath = singlePathRaw.trim().startsWith('/')
      ? singlePathRaw.trim()
      : `/${singlePathRaw.trim()}`;
    if (cleanPath.includes('..') || cleanPath.length > 200) {
      return new Response(JSON.stringify({ ok: false, error: '유효하지 않은 경로입니다.' }), {
        status: 400,
      });
    }

    const targetUrl = `${base}${cleanPath}`;
    const [pageRes, robotsRes, sitemapRes] = await Promise.all([
      safeFetch(targetUrl),
      safeFetch(`${base}/robots.txt`, 'text/plain'),
      safeFetch(`${base}/sitemap.xml`, 'application/xml'),
    ]);

    const html = pageRes.text;
    const title = decodeEntities((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '');
    const description = extractMeta(html, 'name', 'description');
    const robotsMeta = extractMeta(html, 'name', 'robots');
    const canonical = extractCanonical(html);
    const ogTitle = extractMeta(html, 'property', 'og:title');
    const ogDesc = extractMeta(html, 'property', 'og:description');
    const ogUrl = extractMeta(html, 'property', 'og:url');
    const googleVerify = extractMeta(html, 'name', 'google-site-verification');
    const naverVerify = extractMeta(html, 'name', 'naver-site-verification');
    const h1s = [...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)].map((m) =>
      decodeEntities(m[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '))
    );
    const jsonLdTypes = extractJsonLdTypes(html);
    const hasAdsense = html.includes('googlesyndication.com/pagead/js/adsbygoogle.js');
    const hasWcs = html.includes('wcs.naver.net/wcslog.js');

    const disallowedRule = robotsRes.text ? isDisallowedByRobots(robotsRes.text, cleanPath) : null;
    const robotsHasSitemap = /sitemap:\s*https?:\/\//i.test(robotsRes.text);
    const sitemapUrlCount = (sitemapRes.text.match(/<url>/g) || []).length;
    const expectedCanonical = `${settings.siteUrl.replace(/\/$/, '')}${cleanPath === '/' ? '' : cleanPath}`;
    const inSitemap =
      sitemapRes.text.includes(`<loc>${expectedCanonical}</loc>`) ||
      sitemapRes.text.includes(`<loc>${targetUrl}</loc>`);

    const checks: AuditCheck[] = [
      {
        label: 'HTTP 응답 상태 및 속도',
        status: pageRes.status === 200 ? 'pass' : 'fail',
        detail: `HTTP ${pageRes.status} · 응답 ${pageRes.latencyMs}ms · ${pageRes.url}`,
      },
      {
        label: '제목 태그 (<title>)',
        status: title.length >= 12 && title.length <= 75 ? 'pass' : title.length > 0 ? 'warn' : 'fail',
        detail: title ? `${title.length}자 — ${title}` : '제목 태그가 비어 있습니다.',
      },
      {
        label: '메타 설명 (description)',
        status:
          description.length >= 40 && description.length <= 170
            ? 'pass'
            : description.length > 0
              ? 'warn'
              : 'fail',
        detail: description ? `${description.length}자 — ${description}` : '메타 설명이 없습니다.',
      },
      {
        label: 'Canonical 대표 주소',
        status:
          canonical === expectedCanonical || canonical === targetUrl
            ? 'pass'
            : canonical
              ? 'warn'
              : 'fail',
        detail: canonical ? `설정됨: ${canonical}` : 'canonical 태그 없음',
      },
      {
        label: '색인 허용 (meta robots)',
        status: /noindex/i.test(robotsMeta) ? 'fail' : 'pass',
        detail: robotsMeta || 'noindex 없음 (정상 색인 허용)',
      },
      {
        label: 'H1 제목 구조',
        status: h1s.length === 1 ? 'pass' : h1s.length > 1 ? 'warn' : 'fail',
        detail: h1s.length ? `${h1s.length}개 — ${h1s[0]}` : 'H1 태그 없음',
      },
      {
        label: 'Open Graph 미리보기',
        status: ogTitle && ogDesc && ogUrl ? 'pass' : 'warn',
        detail: `og:title(${ogTitle ? 'O' : 'X'}) · og:description(${ogDesc ? 'O' : 'X'}) · og:url(${ogUrl ? 'O' : 'X'})`,
      },
      {
        label: '구조화 데이터 (JSON-LD)',
        status:
          jsonLdTypes.length > 0 && !jsonLdTypes.includes('JSON-LD 파싱 오류') ? 'pass' : 'warn',
        detail: jsonLdTypes.length ? jsonLdTypes.join(', ') : 'JSON-LD 없음',
      },
      {
        label: 'robots.txt 수집 허용',
        status: robotsRes.status === 200 && !disallowedRule ? 'pass' : 'fail',
        detail: disallowedRule
          ? `Disallow: ${disallowedRule} 차단`
          : `HTTP ${robotsRes.status} · 허용됨 · Sitemap(${robotsHasSitemap ? 'O' : 'X'})`,
      },
      {
        label: 'sitemap.xml 등록 여부',
        status: sitemapRes.status === 200 && inSitemap ? 'pass' : sitemapRes.status === 200 ? 'warn' : 'fail',
        detail: inSitemap
          ? `포함 확인 (전체 ${sitemapUrlCount}개 URL)`
          : `미포함 (전체 ${sitemapUrlCount}개 URL)`,
      },
      {
        label: '검색엔진 소유 인증 태그',
        status: googleVerify && naverVerify ? 'pass' : 'warn',
        detail: `Google(${googleVerify ? '확인' : '미설정'}) · Naver(${naverVerify ? '확인' : '미설정'})`,
      },
      {
        label: '애드센스 · 네이버 애널리틱스 스크립트',
        status: hasAdsense ? (hasWcs ? 'pass' : 'warn') : 'warn',
        detail: `AdSense(${hasAdsense ? '탑재' : '없음'}) · Naver WCS(${hasWcs ? '탑재' : '미설정'})`,
      },
    ];

    const summary = {
      pass: checks.filter((c) => c.status === 'pass').length,
      warn: checks.filter((c) => c.status === 'warn').length,
      fail: checks.filter((c) => c.status === 'fail').length,
      total: checks.length,
    };

    return new Response(
      JSON.stringify({
        ok: true,
        mode: 'single',
        checkedAt: new Date().toISOString(),
        path: cleanPath,
        url: targetUrl,
        statusCode: pageRes.status,
        latencyMs: pageRes.latencyMs,
        summary,
        checks,
        meta: { title, description, canonical, ogTitle, ogDesc, h1s, jsonLdTypes },
      }),
      { headers: { 'Content-Type': 'application/json' } }
    );
  }

  // Mode 2: Full Site-Wide 14-Point Live Health Audit
  const [
    home,
    channelsPage,
    channelDetail,
    schedulePage,
    appsPage,
    guidePage,
    robots,
    sitemap,
    rss,
    adsTxt,
    indexNowRes,
    schedulesJson,
    favicon,
    notFound,
  ] = await Promise.all([
    safeFetch(`${base}/`),
    safeFetch(`${base}/channels/`),
    safeFetch(`${base}/channel/gs-shop/`),
    safeFetch(`${base}/schedule/`),
    safeFetch(`${base}/apps/`),
    safeFetch(`${base}/guide/tcommerce-vs-homeshopping/`),
    safeFetch(`${base}/robots.txt`, 'text/plain'),
    safeFetch(`${base}/sitemap.xml`, 'application/xml'),
    safeFetch(`${base}/rss.xml`, 'application/rss+xml'),
    safeFetch(`${base}/ads.txt`, 'text/plain'),
    safeFetch(`${base}/${seo.indexNowKey}.txt`, 'text/plain'),
    safeFetch(`${base}/data/schedules.json`, 'application/json'),
    safeFetch(`${base}/favicon.svg`, 'image/svg+xml'),
    safeFetch(`${base}/__seo_probe_404_check__`),
  ]);

  const smCount = (sitemap.text.match(/<loc>/g) || []).length;
  const rssCount = (rss.text.match(/<item>/g) || []).length;
  const robotsOk =
    robots.ok && /sitemap:/i.test(robots.text) && /disallow:\s*\/admin/i.test(robots.text);
  const pubId = (settings.monetization.adsenseClientId || 'ca-pub-8901961241982505').replace(
    /^ca-/,
    ''
  );
  const adsOk = adsTxt.ok && adsTxt.text.includes(pubId);
  const indexNowOk = indexNowRes.ok && indexNowRes.text.trim() === seo.indexNowKey;
  const homeTitle = decodeEntities((home.text.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '');
  const homeDesc = extractMeta(home.text, 'name', 'description');
  const googleVerify = extractMeta(home.text, 'name', 'google-site-verification');
  const naverVerify = extractMeta(home.text, 'name', 'naver-site-verification');
  const hasAdsense = home.text.includes('adsbygoogle.js') && home.text.includes(pubId);
  const hasWcs = home.text.includes('wcs.naver.net/wcslog.js');

  let liveScheduleCount = 0;
  let liveScheduleDate = '';
  try {
    const parsed = JSON.parse(schedulesJson.text) as { totalItems?: number; date?: string };
    liveScheduleCount = parsed.totalItems || 0;
    liveScheduleDate = parsed.date || '';
  } catch {}

  const checks: AuditCheck[] = [
    {
      label: '홈페이지 (/) 응답 및 메타',
      status: home.ok && homeTitle.length > 10 && homeDesc.length > 30 ? 'pass' : 'fail',
      detail: `HTTP ${home.status} (${home.latencyMs}ms) · 제목 ${homeTitle.length}자 · 설명 ${homeDesc.length}자`,
    },
    {
      label: '채널번호표 & 번호표 인쇄 (/channels)',
      status: channelsPage.ok ? 'pass' : 'fail',
      detail: `HTTP ${channelsPage.status} (${channelsPage.latencyMs}ms)`,
    },
    {
      label: '채널 상세 샘플 (/channel/gs-shop)',
      status: channelDetail.ok ? 'pass' : 'fail',
      detail: `HTTP ${channelDetail.status} (${channelDetail.latencyMs}ms)`,
    },
    {
      label: '오늘의 통합 편성표 & EPG JSON (/schedule)',
      status: schedulePage.ok && liveScheduleCount > 0 ? 'pass' : 'warn',
      detail: `HTTP ${schedulePage.status} · 정적 EPG ${liveScheduleCount}건 (${liveScheduleDate || '미확인'})`,
    },
    {
      label: '앱 설치 허브 & T커머스 비교 (/apps, /guide)',
      status: appsPage.ok && guidePage.ok ? 'pass' : 'fail',
      detail: `앱 허브 HTTP ${appsPage.status} · T커머스 비교 HTTP ${guidePage.status}`,
    },
    {
      label: 'robots.txt (/admin 차단 · Sitemap 선언)',
      status: robotsOk ? 'pass' : 'fail',
      detail: robotsOk ? '정상 (Sitemap 선언 및 /admin 차단 확인)' : `HTTP ${robots.status} 점검 필요`,
    },
    {
      label: 'sitemap.xml 전체 색인 목록',
      status: sitemap.ok && smCount >= 25 ? 'pass' : sitemap.ok ? 'warn' : 'fail',
      detail: sitemap.ok ? `총 ${smCount}개 URL 정상 생성` : `HTTP ${sitemap.status}`,
    },
    {
      label: 'RSS 피드 (/rss.xml — 네이버 서치어드바이저용)',
      status: rss.ok && rssCount > 0 ? 'pass' : 'warn',
      detail: rss.ok ? `항목 ${rssCount}건 정상 발행` : `HTTP ${rss.status}`,
    },
    {
      label: '애드센스 ads.txt 검증',
      status: adsOk ? 'pass' : 'fail',
      detail: adsOk ? `${pubId} 확인 완료` : `HTTP ${adsTxt.status} 또는 게시자 ID 미일치`,
    },
    {
      label: 'IndexNow 인증 키 파일',
      status: indexNowOk ? 'pass' : 'fail',
      detail: indexNowOk ? `/${seo.indexNowKey}.txt 키 일치 확인` : `HTTP ${indexNowRes.status}`,
    },
    {
      label: '검색엔진 소유 인증 (Google · Naver)',
      status: googleVerify && naverVerify ? 'pass' : 'warn',
      detail: `Google(${googleVerify ? '인증됨' : '미설정'}) · Naver(${naverVerify ? '인증됨' : '미설정'})`,
    },
    {
      label: '수익화 · 분석 스크립트 (AdSense · Naver WCS)',
      status: hasAdsense ? (hasWcs ? 'pass' : 'warn') : 'fail',
      detail: `AdSense(${hasAdsense ? '활성' : '미탑재'}) · Naver WCS(${hasWcs ? '활성' : '미설정'})`,
    },
    {
      label: '파비콘 (/favicon.svg)',
      status: favicon.ok ? 'pass' : 'warn',
      detail: favicon.ok ? 'SVG 파비콘 정상' : `HTTP ${favicon.status}`,
    },
    {
      label: '404 Soft-404 방지 (정적 CDN)',
      status: notFound.status === 404 ? 'pass' : 'warn',
      detail: `미존재 경로 응답 HTTP ${notFound.status} (Workers 0회)`,
    },
  ];

  const summary = {
    pass: checks.filter((c) => c.status === 'pass').length,
    warn: checks.filter((c) => c.status === 'warn').length,
    fail: checks.filter((c) => c.status === 'fail').length,
    total: checks.length,
  };

  return new Response(
    JSON.stringify({
      ok: true,
      mode: 'site',
      base,
      checkedAt: new Date().toISOString(),
      sitemapCount: smCount,
      rssCount,
      summary,
      checks,
    }),
    { headers: { 'Content-Type': 'application/json' } }
  );
};
