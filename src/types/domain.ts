export type ChannelType = 'tv' | 'tcommerce';

export type ProviderSlug = 'kt' | 'sk' | 'lg' | 'skylife' | 'cable';

export interface ProviderInfo {
  slug: ProviderSlug;
  name: string;
  shortName: string;
  customerCenter: string;
  description: string;
  badgeColor: string;
}

export interface ChannelNumberEntry {
  provider: ProviderSlug;
  number: string; // e.g. "6", "32 (비수도권 26)"
  note?: string;
  verifiedAt: string; // YYYY-MM-DD
}

export interface AppGuideInfo {
  appName: string;
  sharedWithParent?: string;
  androidUrl: string;
  iosUrl: string;
  appBenefit: string;
  arsBenefit: string;
  discountRatePercent: number; // e.g. 10 for calculator
  pointRatePercent: number; // e.g. 5
  firstOrderCoupon: number; // e.g. 10000 won
  installSteps: string[];
}

export interface SupportInfo {
  customerCenter: string;
  arsOrderPhone?: string;
  operatingHours: string;
  returnPeriodDays: number;
  returnPolicySummary: string;
  nonReturnableNote: string;
}

export interface ChannelItem {
  id: string;
  slug: string;
  name: string;
  englishName: string;
  type: ChannelType;
  parentGroup: string;
  brandColor: string;
  summary: string;
  officialUrl: string;
  scheduleUrl: string;
  liveUrl: string;
  tags: string[];
  featured: boolean;
  active: boolean;
  sortOrder: number;
  numbers: ChannelNumberEntry[];
  app: AppGuideInfo;
  support: SupportInfo;
  updatedAt: string;
}

export interface ScheduleItem {
  id: string;
  channelSlug: string;
  date: string; // YYYY-MM-DD or "TODAY"
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  title: string;
  category: '패션' | '뷰티' | '식품' | '가전' | '리빙' | '건강' | '여행/보험' | '기타';
  price?: number;
  appPrice?: number;
  badge?: string; // e.g. "생방송 EPG", "T커머스 EPG", "추천"
  productUrl?: string;
  isLive?: boolean;
}

export interface LiveScheduleFeed {
  date: string;
  syncedAt: string;
  syncedAtIso: string;
  successChannels: number;
  totalTrackedChannels: number;
  totalItems: number;
  channelStatus: Record<
    string,
    { name: string; status: string; count: number; updatedAt: string; error?: string }
  >;
  items: ScheduleItem[];
}

export interface ComparisonRow {
  id: string;
  criterion: string;
  tvHomeShopping: string;
  tCommerce: string;
  highlight?: string;
}

export interface FaqItem {
  id: string;
  category: '채널번호' | '편성표' | '앱설치' | 'T커머스' | '반품/교환';
  question: string;
  answer: string;
}

export interface NoticeItem {
  id: string;
  title: string;
  content: string;
  date: string;
  pinned?: boolean;
}

export interface GuideData {
  comparisonRows: ComparisonRow[];
  tCommercePros: string[];
  tvHomeShoppingPros: string[];
  smishingChecklist: string[];
  faqs: FaqItem[];
  notices: NoticeItem[];
}

export interface SeoPageConfig {
  path: string;
  title: string;
  description: string;
  robots: 'index,follow' | 'noindex,follow' | 'noindex,nofollow';
  canonical?: string;
  ogImage?: string;
  indexStatus: 'pending' | 'submitted' | 'indexed' | 'error';
  lastSubmittedAt?: string;
  lastCheckedAt?: string;
  note?: string;
}

export interface IndexingLog {
  id: string;
  timestamp: string;
  engine: 'IndexNow' | 'Sitemap' | 'ManualCheck';
  urls: string[];
  status: 'success' | 'failed';
  statusCode?: number;
  message: string;
}

export interface SeoData {
  robotsTxt: string;
  indexNowKey: string;
  googleVerification: string;
  naverVerification: string;
  bingVerification: string;
  pages: SeoPageConfig[];
  logs: IndexingLog[];
}

export interface MonetizationSettings {
  adsEnabled: boolean;
  adsenseClientId: string;
  headerSlotEnabled: boolean;
  headerSlotId: string;
  inContentSlotEnabled: boolean;
  inContentSlotId: string;
  footerSlotEnabled: boolean;
  footerSlotId: string;
  affiliateBannerEnabled: boolean;
  affiliateBannerTitle: string;
  affiliateBannerDesc: string;
  affiliateBannerUrl: string;
}

export type AnalyticsPeriod = 'today' | 'yesterday' | '7' | '14' | '30' | '60' | '90';

export interface AnalyticsIntegrationSettings {
  ga4MeasurementId: string;
  ga4PropertyId?: string;
  ga4ServiceAccountJson?: string;
  ga4ServiceAccountConfigured?: boolean;
  cloudflareBeaconToken: string;
  naverAnalyticsId: string;
}

export interface Ga4RealtimeScreen {
  title: string;
  users: number;
  views: number;
}

export interface Ga4AnalyticsResponse {
  configured: boolean;
  source?: 'env' | 'kv';
  message?: string;
  error?: string;
  propertyId?: string;
  period?: AnalyticsPeriod;
  activeUsers30m?: number;
  topScreens?: Ga4RealtimeScreen[];
  totalViews?: number;
  totalUsers?: number;
  totalSessions?: number;
  engagementRate?: number;
  avgSessionDuration?: number;
  previousViews?: number;
  previousUsers?: number;
  daily?: Array<{ date: string; views: number; users: number; sessions: number }>;
  platforms?: Array<{ key: string; label: string; sessions: number }>;
  topSources?: Array<{ label: string; platform: string; sessions: number }>;
  topPages?: Array<{ path: string; title: string; views: number; users: number }>;
  events?: Record<string, number>;
  devices?: Array<{ key: string; label: string; sessions: number }>;
  cities?: Array<{ city: string; users: number }>;
  checkedAt?: string;
}

export interface SiteSettings {
  siteName: string;
  tagline: string;
  siteUrl: string;
  contactEmail: string;
  footerNotice: string;
  defaultOgImage: string;
  monetization: MonetizationSettings;
  analyticsIntegration: AnalyticsIntegrationSettings;
  adminUsername?: string;
  adminPasswordHash?: string;
  updatedAt: string;
}

export interface NaverSearchRow {
  label: string;
  clicks: number;
  impressions: number;
  ctr: number;
  avgRank?: number;
}

export interface NaverSearchReport {
  baseDate: string;
  rangeDays: number;
  queries: NaverSearchRow[];
  pages: NaverSearchRow[];
  updatedAt: string;
}

export interface DailyAnalytics {
  date: string; // YYYY-MM-DD
  pageViews: number;
  uniqueVisitors: number;
  visitorHashes: string[]; // capped to 500 per day in KV
  pageHits: Record<string, number>;
  channelViews: Record<string, number>;
  providerSelections: Record<string, number>;
  appClicks: Record<string, { android: number; ios: number; qr: number }>;
  outboundClicks: Record<string, { live: number; schedule: number; call: number }>;
  sheetPrints: number;
  sheetDownloads: number;
  seniorModeToggles: number;
  searches: Record<string, number>;
  zeroResultSearches: Record<string, number>;
}

export interface AnalyticsEventPayload {
  type:
    | 'pageview'
    | 'channel_view'
    | 'provider_select'
    | 'app_click'
    | 'outbound_click'
    | 'sheet_print'
    | 'sheet_download'
    | 'senior_mode'
    | 'search';
  path?: string;
  channelSlug?: string;
  provider?: string;
  platform?: 'android' | 'ios' | 'qr';
  target?: 'live' | 'schedule' | 'call';
  query?: string;
  resultCount?: number;
}
