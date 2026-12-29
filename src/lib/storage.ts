import type {
  AnalyticsEventPayload,
  ChannelItem,
  DailyAnalytics,
  GuideData,
  IndexingLog,
  NaverSearchReport,
  ScheduleItem,
  SeoData,
  SiteSettings,
} from '../types/domain';
import {
  LIVE_SCHEDULE_FEED,
  PROVIDERS,
  SEED_CHANNELS,
  SEED_GUIDES,
  SEED_SCHEDULES,
  SEED_SEO,
  SEED_SETTINGS,
} from '../data/seed';

const KV_KEYS = {
  CHANNELS: 'channels:data',
  SCHEDULES: 'schedules:data',
  GUIDES: 'guides:data',
  SEO: 'seo:data',
  SETTINGS: 'settings:data',
  NAVER_REPORT: 'analytics:naver_report',
  ANALYTICS_INDEX: 'analytics:index',
  ANALYTICS_DAY_PREFIX: 'analytics:daily:',
} as const;

// In-memory fallback store for dev/preview environments before KV is bound
const memoryStore = new Map<string, string>();

async function readJson<T>(kv: KVNamespace | undefined, key: string, fallback: T): Promise<T> {
  try {
    const raw = kv ? await kv.get(key) : memoryStore.get(key);
    if (!raw) return structuredClone(fallback);
    return JSON.parse(raw) as T;
  } catch {
    return structuredClone(fallback);
  }
}

async function writeJson<T>(kv: KVNamespace | undefined, key: string, value: T): Promise<void> {
  const serialized = JSON.stringify(value);
  if (kv) {
    await kv.put(key, serialized);
  } else {
    memoryStore.set(key, serialized);
  }
}

export function isKvConnected(kv?: KVNamespace): boolean {
  return Boolean(kv);
}

export function getKstDateString(date = new Date()): string {
  const kst = new Date(date.getTime() + 9 * 60 * 60 * 1000);
  return kst.toISOString().slice(0, 10);
}

// === Channels ===
export async function getChannels(kv?: KVNamespace): Promise<ChannelItem[]> {
  const list = await readJson<ChannelItem[]>(kv, KV_KEYS.CHANNELS, SEED_CHANNELS);
  return list.sort((a, b) => a.sortOrder - b.sortOrder);
}

export async function saveChannels(kv: KVNamespace | undefined, channels: ChannelItem[]): Promise<void> {
  await writeJson(kv, KV_KEYS.CHANNELS, channels);
}

export async function getChannelBySlug(
  kv: KVNamespace | undefined,
  slug: string
): Promise<ChannelItem | undefined> {
  const channels = await getChannels(kv);
  return channels.find((c) => c.slug === slug);
}

// === Schedules ===
export async function getSchedules(kv?: KVNamespace): Promise<ScheduleItem[]> {
  const defaultList =
    LIVE_SCHEDULE_FEED.items && LIVE_SCHEDULE_FEED.items.length > 0
      ? LIVE_SCHEDULE_FEED.items
      : SEED_SCHEDULES;
  const list = await readJson<ScheduleItem[]>(kv, KV_KEYS.SCHEDULES, defaultList);
  return list.sort((a, b) => a.startTime.localeCompare(b.startTime));
}

export async function saveSchedules(kv: KVNamespace | undefined, schedules: ScheduleItem[]): Promise<void> {
  await writeJson(kv, KV_KEYS.SCHEDULES, schedules);
}

// === Guides ===
export async function getGuides(kv?: KVNamespace): Promise<GuideData> {
  return readJson<GuideData>(kv, KV_KEYS.GUIDES, SEED_GUIDES);
}

export async function saveGuides(kv: KVNamespace | undefined, guides: GuideData): Promise<void> {
  await writeJson(kv, KV_KEYS.GUIDES, guides);
}

// === SEO & Indexing ===
export async function getSeoData(kv?: KVNamespace): Promise<SeoData> {
  return readJson<SeoData>(kv, KV_KEYS.SEO, SEED_SEO);
}

export async function saveSeoData(kv: KVNamespace | undefined, seo: SeoData): Promise<void> {
  await writeJson(kv, KV_KEYS.SEO, seo);
}

export async function appendIndexingLog(
  kv: KVNamespace | undefined,
  log: IndexingLog
): Promise<SeoData> {
  const seo = await getSeoData(kv);
  seo.logs = [log, ...(seo.logs || [])].slice(0, 100);
  await saveSeoData(kv, seo);
  return seo;
}

export async function getAllIndexableUrls(kv?: KVNamespace): Promise<string[]> {
  const [channels, settings, seo] = await Promise.all([
    getChannels(kv),
    getSiteSettings(kv),
    getSeoData(kv),
  ]);
  const base = (settings.siteUrl || 'https://homeshopping.dailylife137.com').replace(/\/$/, '');
  const noindexPaths = new Set(
    seo.pages.filter((p) => p.robots.startsWith('noindex')).map((p) => p.path)
  );

  const staticPaths = [
    '/',
    '/channels',
    '/schedule',
    '/guide/tcommerce-vs-homeshopping',
    '/apps',
    '/support',
    '/about',
    '/privacy',
  ];
  const providerPaths = PROVIDERS.map((p) => `/provider/${p.slug}`);
  const channelPaths = channels.filter((c) => c.active).map((c) => `/channel/${c.slug}`);

  const allPaths = [...staticPaths, ...providerPaths, ...channelPaths].filter(
    (p) => !noindexPaths.has(p)
  );

  return allPaths.map((p) => `${base}${p === '/' ? '' : p}`);
}

// === Site Settings ===
export async function getSiteSettings(kv?: KVNamespace): Promise<SiteSettings> {
  return readJson<SiteSettings>(kv, KV_KEYS.SETTINGS, SEED_SETTINGS);
}

export async function saveSiteSettings(
  kv: KVNamespace | undefined,
  settings: SiteSettings
): Promise<void> {
  await writeJson(kv, KV_KEYS.SETTINGS, {
    ...settings,
    updatedAt: new Date().toISOString(),
  });
}

// === Naver Search Advisor Report (Reference Paste Analyzer) ===
export async function getNaverSearchReport(
  kv?: KVNamespace
): Promise<NaverSearchReport | null> {
  return readJson<NaverSearchReport | null>(kv, KV_KEYS.NAVER_REPORT, null);
}

export async function saveNaverSearchReport(
  kv: KVNamespace | undefined,
  report: NaverSearchReport
): Promise<NaverSearchReport> {
  const saved: NaverSearchReport = {
    ...report,
    updatedAt: new Date().toISOString(),
  };
  await writeJson(kv, KV_KEYS.NAVER_REPORT, saved);
  return saved;
}

// === Analytics (Daily Aggregated KV Keys) ===
function createEmptyDaily(date: string): DailyAnalytics {
  return {
    date,
    pageViews: 0,
    uniqueVisitors: 0,
    visitorHashes: [],
    pageHits: {},
    channelViews: {},
    providerSelections: {},
    appClicks: {},
    outboundClicks: {},
    sheetPrints: 0,
    sheetDownloads: 0,
    seniorModeToggles: 0,
    searches: {},
    zeroResultSearches: {},
  };
}

export async function recordAnalyticsEvent(
  kv: KVNamespace | undefined,
  event: AnalyticsEventPayload,
  visitorHash: string
): Promise<void> {
  const today = getKstDateString();
  const dayKey = `${KV_KEYS.ANALYTICS_DAY_PREFIX}${today}`;
  const daily = await readJson<DailyAnalytics>(kv, dayKey, createEmptyDaily(today));

  if (visitorHash && !daily.visitorHashes.includes(visitorHash)) {
    daily.uniqueVisitors += 1;
    if (daily.visitorHashes.length < 500) {
      daily.visitorHashes.push(visitorHash);
    }
  }

  switch (event.type) {
    case 'pageview': {
      daily.pageViews += 1;
      const p = (event.path || '/').slice(0, 120);
      daily.pageHits[p] = (daily.pageHits[p] || 0) + 1;
      break;
    }
    case 'channel_view': {
      if (event.channelSlug) {
        daily.channelViews[event.channelSlug] = (daily.channelViews[event.channelSlug] || 0) + 1;
      }
      break;
    }
    case 'provider_select': {
      if (event.provider) {
        daily.providerSelections[event.provider] =
          (daily.providerSelections[event.provider] || 0) + 1;
      }
      break;
    }
    case 'app_click': {
      if (event.channelSlug && event.platform) {
        if (!daily.appClicks[event.channelSlug]) {
          daily.appClicks[event.channelSlug] = { android: 0, ios: 0, qr: 0 };
        }
        daily.appClicks[event.channelSlug][event.platform] += 1;
      }
      break;
    }
    case 'outbound_click': {
      if (event.channelSlug && event.target) {
        if (!daily.outboundClicks[event.channelSlug]) {
          daily.outboundClicks[event.channelSlug] = { live: 0, schedule: 0, call: 0 };
        }
        daily.outboundClicks[event.channelSlug][event.target] += 1;
      }
      break;
    }
    case 'sheet_print': {
      daily.sheetPrints += 1;
      break;
    }
    case 'sheet_download': {
      daily.sheetDownloads += 1;
      break;
    }
    case 'senior_mode': {
      daily.seniorModeToggles += 1;
      break;
    }
    case 'search': {
      const q = (event.query || '').trim().slice(0, 60);
      if (q) {
        daily.searches[q] = (daily.searches[q] || 0) + 1;
        if (event.resultCount === 0) {
          daily.zeroResultSearches[q] = (daily.zeroResultSearches[q] || 0) + 1;
        }
      }
      break;
    }
  }

  await writeJson(kv, dayKey, daily);

  // Update available dates index (keep last 90 days)
  const index = await readJson<string[]>(kv, KV_KEYS.ANALYTICS_INDEX, []);
  if (!index.includes(today)) {
    const updatedIndex = [...index, today].sort().slice(-90);
    await writeJson(kv, KV_KEYS.ANALYTICS_INDEX, updatedIndex);
  }
}

export async function getAnalyticsRange(
  kv: KVNamespace | undefined,
  periodOrDays: number | 'today' | 'yesterday' | '7' | '14' | '30' | '60' | '90' = 30
): Promise<DailyAnalytics[]> {
  const index = await readJson<string[]>(kv, KV_KEYS.ANALYTICS_INDEX, []);
  const now = new Date();
  const targetDates: string[] = [];

  if (periodOrDays === 'today') {
    targetDates.push(getKstDateString(now));
  } else if (periodOrDays === 'yesterday') {
    const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    targetDates.push(getKstDateString(yesterday));
  } else {
    const days = typeof periodOrDays === 'number' ? periodOrDays : Number(periodOrDays) || 30;
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
      targetDates.push(getKstDateString(d));
    }
  }

  const indexSet = new Set(index);
  const results = await Promise.all(
    targetDates.map(async (date) => {
      if (!indexSet.has(date)) {
        return createEmptyDaily(date);
      }
      return readJson<DailyAnalytics>(
        kv,
        `${KV_KEYS.ANALYTICS_DAY_PREFIX}${date}`,
        createEmptyDaily(date)
      );
    })
  );
  return results;
}
