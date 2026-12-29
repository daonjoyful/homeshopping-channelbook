import type { AnalyticsEventPayload, ProviderSlug } from '../types/domain';

const PROVIDER_STORAGE_KEY = 'hscb_selected_provider';
const SENIOR_STORAGE_KEY = 'hscb_senior_mode';

// Zero-Worker analytics helper:
// Never sends requests to Cloudflare Workers/KV from public visitors (saves 100% of Workers quota).
// If GA4 (gtag) is configured in Admin Settings, forwards custom events directly to GA4 for free.
export function trackEvent(payload: AnalyticsEventPayload): void {
  if (typeof window === 'undefined') return;
  try {
    const w = window as unknown as { gtag?: (...args: unknown[]) => void };
    if (typeof w.gtag === 'function') {
      w.gtag('event', payload.type, {
        channel_slug: payload.channelSlug,
        provider: payload.provider,
        platform: payload.platform,
        target: payload.target,
        search_term: payload.query,
      });
    }
  } catch {
    // ignore
  }
}

export function getSavedProvider(): ProviderSlug {
  if (typeof window === 'undefined') return 'kt';
  const saved = window.localStorage.getItem(PROVIDER_STORAGE_KEY);
  if (saved === 'kt' || saved === 'sk' || saved === 'lg' || saved === 'skylife' || saved === 'cable') {
    return saved;
  }
  return 'kt';
}

export function saveSelectedProvider(provider: ProviderSlug): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(PROVIDER_STORAGE_KEY, provider);
  window.dispatchEvent(new CustomEvent('hscb:provider-change', { detail: provider }));
  trackEvent({ type: 'provider_select', provider });
}

export function getSeniorMode(): boolean {
  if (typeof window === 'undefined') return false;
  return window.localStorage.getItem(SENIOR_STORAGE_KEY) === 'true';
}

export function setSeniorMode(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(SENIOR_STORAGE_KEY, enabled ? 'true' : 'false');
  document.documentElement.setAttribute('data-senior-mode', enabled ? 'true' : 'false');
  trackEvent({ type: 'senior_mode' });
}

export function downloadCalendarIcs(params: {
  title: string;
  channelName: string;
  startTime: string;
  endTime: string;
  description: string;
}): void {
  const now = new Date();
  const kst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  const yyyy = kst.getUTCFullYear();
  const mm = String(kst.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(kst.getUTCDate()).padStart(2, '0');
  const startClean = params.startTime.replace(':', '') + '00';
  const endClean = params.endTime.replace(':', '') + '00';

  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//HomeShoppingChannelBook//KR',
    'BEGIN:VEVENT',
    `UID:${Date.now()}@homeshopping-channelbook`,
    `DTSTAMP:${yyyy}${mm}${dd}T${startClean}`,
    `DTSTART;TZID=Asia/Seoul:${yyyy}${mm}${dd}T${startClean}`,
    `DTEND;TZID=Asia/Seoul:${yyyy}${mm}${dd}T${endClean}`,
    `SUMMARY:[${params.channelName}] ${params.title}`,
    `DESCRIPTION:${params.description.replace(/\n/g, '\\n')}`,
    'BEGIN:VALARM',
    'TRIGGER:-PT10M',
    'ACTION:DISPLAY',
    'DESCRIPTION:방송 시작 10분 전입니다.',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `홈쇼핑알림_${params.channelName}_${params.startTime.replace(':', '')}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function shareTextOrCopy(title: string, text: string, url: string): Promise<'shared' | 'copied'> {
  if (typeof navigator !== 'undefined' && navigator.share) {
    try {
      await navigator.share({ title, text, url });
      return 'shared';
    } catch {
      // fallback to clipboard
    }
  }
  if (typeof navigator !== 'undefined' && navigator.clipboard) {
    await navigator.clipboard.writeText(`${text}\n${url}`);
  }
  return 'copied';
}
