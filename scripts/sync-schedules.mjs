#!/usr/bin/env node
/**
 * Daily Korean Home Shopping & T-Commerce Live Schedule Sync Script
 * Runs via GitHub Actions Cron (0 Cloudflare Workers requests, 0 KV writes).
 * Outputs static JSON files consumed by Astro static build & CDN.
 */

import fs from 'node:fs/promises';
import path from 'node:path';

const CHANNELS = [
  { slug: 'gs-shop', name: 'GS SHOP', query: 'GS SHOP 오늘 편성표', isLive: true },
  { slug: 'cj-onstyle', name: 'CJ온스타일', query: 'CJ온스타일 오늘 편성표', isLive: true },
  { slug: 'hyundai-homeshopping', name: '현대홈쇼핑', query: '현대홈쇼핑 오늘 편성표', isLive: true },
  { slug: 'lotte-homeshopping', name: '롯데홈쇼핑', query: '롯데홈쇼핑 오늘 편성표', isLive: true },
  { slug: 'ns-homeshopping', name: 'NS홈쇼핑', query: 'NS홈쇼핑 오늘 편성표', isLive: true },
  { slug: 'home-and-shopping', name: '홈앤쇼핑', query: '홈앤쇼핑 오늘 편성표', isLive: true },
  { slug: 'gongyoung-shopping', name: '공영쇼핑', query: '공영쇼핑 오늘 편성표', isLive: true },
  { slug: 'kt-alpha-shopping', name: 'KT알파 쇼핑', query: 'KT알파 쇼핑 오늘 편성표', isLive: false },
  { slug: 'sk-stoa', name: 'SK스토아', query: 'SK스토아 오늘 편성표', isLive: false },
  { slug: 'cj-onstyle-plus', name: 'CJ온스타일 플러스', query: 'CJ온스타일 플러스 오늘 편성표', isLive: false },
];

function getKstNow() {
  const now = new Date();
  const kst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  const date = kst.toISOString().slice(0, 10);
  const time = kst.toISOString().slice(11, 16);
  return { date, time, isoKst: `${date} ${time} KST` };
}

function decodeHtml(str) {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function inferCategory(title) {
  const t = title.toLowerCase();
  if (/(김치|갈비|전복|갈치|한우|사과|배추|고기|쌀|두유|커피|만두|떡|어묵|장어|명태|수산|농산|과일|식품|라면|국수|꿀|오징어|고등어|삼겹|치킨|돼지|소고기|새우|게장|된장|고추장|견과|참기름)/.test(t)) {
    return '식품';
  }
  if (/(홍삼|유산균|비타민|콜라겐|단백질|오메가|루테인|관절|다이어트|보스웰리아|마그네슘|건강|녹용|알부민|효소|흑염소|글루타치온|프로바이오틱스|혈당|면역)/.test(t)) {
    return '건강';
  }
  if (/(화장품|크림|세럼|쿠션|샴푸|염색|마스크팩|선크림|립|파운데이션|뷰티|미용|에센스|클렌저|토너|아이크림|탈모|기미|콜라겐팩|네일|향수)/.test(t)) {
    return '뷰티';
  }
  if (/(청소기|밥솥|에어프라이어|냉장고|세탁기|건조기|tv|노트북|가전|안마|드라이기|면도기|정수기|비데|히터|가습기|공기청정|전기요|매트|온수|로보락|다이슨|쿠쿠|삼성|lg|오븐|인덕션)/.test(t)) {
    return '가전';
  }
  if (/(코트|패딩|니트|팬츠|바지|재킷|자켓|가디건|셔츠|블라우스|원피스|부츠|방한화|운동화|구두|스니커즈|신발|가방|핸드백|지갑|모자|머플러|속옷|브라|란제리|패션|데님|청바지|다운|캐시미어|골프|아웃도어|트레이닝|티셔츠|양말|주얼리|목걸이|반지|선글라스|시계)/.test(t)) {
    return '패션';
  }
  if (/(침구|이불|베개|소파|매트리스|냄비|프라이팬|그릇|식기|수건|타월|세제|물티슈|화장지|커튼|러그|수납|리빙|주방|욕실|도마|칼|텀블러|보온병|건조대|행거)/.test(t)) {
    return '리빙';
  }
  if (/(여행|패키지|항공|크루즈|호텔|리조트|보험|상조|렌탈|렌트카|금융|대출|실손|치아|암보험|운전자)/.test(t)) {
    return '여행/보험';
  }
  return '기타';
}

function addMinutes(hhmm, mins) {
  const [h, m] = hhmm.split(':').map(Number);
  const total = Math.min(23 * 60 + 59, h * 60 + m + mins);
  const nh = String(Math.floor(total / 60)).padStart(2, '0');
  const nm = String(total % 60).padStart(2, '0');
  return `${nh}:${nm}`;
}

async function fetchChannelToday(channel, dateStr) {
  const url = `https://search.naver.com/search.naver?where=nexearch&query=${encodeURIComponent(
    channel.query
  )}`;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 12000);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        'Accept-Language': 'ko-KR,ko;q=0.9',
      },
    });
    if (!res.ok) return { ok: false, items: [], error: `HTTP ${res.status}` };
    const html = await res.text();
    const startIdx = html.indexOf('cs_tvtime');
    if (startIdx === -1) return { ok: false, items: [], error: 'EPG section not found' };
    const endIdx = html.indexOf('</section>', startIdx);
    const sec = html.slice(startIdx, endIdx > startIdx ? endIdx : undefined);

    const pages = [...sec.matchAll(/<div class="_timeline_page(\d+)"([^>]*)>/g)];
    const visible = pages.find((m) => !m[2].includes('display: none')) || pages[0];
    if (!visible) return { ok: false, items: [], error: 'Timeline page not found' };

    const nextPage = pages.find((m) => m.index > visible.index);
    const block = sec.slice(visible.index, nextPage ? nextPage.index : sec.length);
    const hourLis = [...block.matchAll(/<li class="item[^"]*">([\s\S]*?)<\/li>/g)];

    const rawEntries = [];
    for (const li of hourLis) {
      const hourMatch = li[1].match(/<span>(\d{1,2})시<\/span>/);
      if (!hourMatch) continue;
      const hh = hourMatch[1].padStart(2, '0');
      const progs = [
        ...li[1].matchAll(
          /<div class="inner">[\s\S]*?<div class="time_min">(\d{1,2})[\s\S]*?<span class="pr_title">([\s\S]*?)<\/span>/g
        ),
      ];
      for (const p of progs) {
        const mm = p[1].padStart(2, '0');
        const title = decodeHtml(p[2]);
        if (!title) continue;
        rawEntries.push({ startTime: `${hh}:${mm}`, title });
      }
    }

    // Compute endTime from next broadcast's startTime
    const items = rawEntries.map((entry, idx) => {
      const next = rawEntries[idx + 1];
      const endTime = next ? next.startTime : addMinutes(entry.startTime, 60);
      return {
        id: `live-${channel.slug}-${dateStr}-${idx + 1}`,
        channelSlug: channel.slug,
        date: dateStr,
        startTime: entry.startTime,
        endTime,
        title: entry.title,
        category: inferCategory(entry.title),
        badge: channel.isLive ? '생방송 EPG' : 'T커머스 EPG',
        isLive: channel.isLive,
      };
    });

    return { ok: items.length > 0, items };
  } catch (err) {
    return { ok: false, items: [], error: err instanceof Error ? err.message : String(err) };
  } finally {
    clearTimeout(timer);
  }
}

async function main() {
  const { date, isoKst } = getKstNow();
  const outSrcPath = path.resolve('src/data/live-schedules.json');
  const outPubPath = path.resolve('public/data/schedules.json');

  // Load previous data as fail-safe backup per channel
  let prevData = { items: [], channelStatus: {} };
  try {
    prevData = JSON.parse(await fs.readFile(outSrcPath, 'utf8'));
  } catch {
    // first run
  }

  const allItems = [];
  const channelStatus = {};
  let successChannels = 0;

  for (const ch of CHANNELS) {
    const result = await fetchChannelToday(ch, date);
    if (result.ok && result.items.length > 0) {
      allItems.push(...result.items);
      channelStatus[ch.slug] = {
        name: ch.name,
        status: 'ok',
        count: result.items.length,
        updatedAt: isoKst,
      };
      successChannels++;
      console.log(`[OK] ${ch.name}: ${result.items.length}건 수집`);
    } else {
      // Fail-safe: keep previous items for this channel if available
      const prevForCh = (prevData.items || []).filter((i) => i.channelSlug === ch.slug);
      allItems.push(...prevForCh);
      channelStatus[ch.slug] = {
        name: ch.name,
        status: 'fallback',
        count: prevForCh.length,
        error: result.error || 'empty',
        updatedAt: isoKst,
      };
      console.warn(`[FALLBACK] ${ch.name}: ${result.error || 'empty'} (이전 ${prevForCh.length}건 유지)`);
    }
    // Gentle 250ms pacing
    await new Promise((r) => setTimeout(r, 250));
  }

  allItems.sort((a, b) => a.startTime.localeCompare(b.startTime));

  const payload = {
    date,
    syncedAt: isoKst,
    syncedAtIso: new Date().toISOString(),
    successChannels,
    totalTrackedChannels: CHANNELS.length,
    totalItems: allItems.length,
    channelStatus,
    items: allItems,
  };

  await fs.mkdir(path.dirname(outSrcPath), { recursive: true });
  await fs.mkdir(path.dirname(outPubPath), { recursive: true });
  const jsonText = JSON.stringify(payload, null, 2);
  await fs.writeFile(outSrcPath, jsonText, 'utf8');
  await fs.writeFile(outPubPath, jsonText, 'utf8');

  console.log(`\n완료: ${date} 기준 ${successChannels}/${CHANNELS.length}개 채널, 총 ${allItems.length}건 저장 (${isoKst})`);
}

main();
