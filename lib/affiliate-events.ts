import { affiliateTrackingClientEnabled } from '@/lib/flags';

/**
 * Anonymous affiliate/wallet events. Same vocabulary as QuickExit:
 * view | click | code_copy.
 *
 * The stored row is partner, product, placement, article, page, session, and
 * landing UTMs. The outbound affiliate URL, IP, user agent, and email are not stored.
 */

export const AFFILIATE_TRACK_PATH = '/api/track/affiliate';
export const AFFILIATE_SITE = 'stirilecrypto';

export const AFFILIATE_EVENT_TYPES = ['view', 'click', 'code_copy'] as const;
export type AffiliateEventType = (typeof AFFILIATE_EVENT_TYPES)[number];

/** Patterns copied from supabase/sc-affiliate-events.sql. */
export const AFFILIATE_PATTERNS = {
  partner: '^[a-z0-9-]{1,40}$',
  product: '^[a-z0-9-]{1,80}$',
  placement: '^[a-z0-9_/-]{1,60}$',
  article: '^[a-z0-9-]{1,200}$',
  session: '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$',
} as const;

const PARTNER_RE = new RegExp(AFFILIATE_PATTERNS.partner);
const PRODUCT_RE = new RegExp(AFFILIATE_PATTERNS.product);
const PLACEMENT_RE = new RegExp(AFFILIATE_PATTERNS.placement);
const ARTICLE_RE = new RegExp(AFFILIATE_PATTERNS.article);
const SESSION_RE = new RegExp(AFFILIATE_PATTERNS.session);

const SESSION_KEY = 'sc_aff_sid';
const UTM_KEY = 'sc_aff_utm';
const UTM_MAX = 120;

const UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'] as const;

/**
 * Partner domains used on Știrile Crypto. `url.hk` is the RedotPay short link
 * already used in the affiliate boxes. Matching is the registrable host, so
 * shop.ledger.com and partner.bybit.eu resolve to ledger and bybit.
 */
const PARTNER_DOMAINS: ReadonlyArray<{ partner: string; domains: readonly string[] }> = [
  { partner: 'ledger', domains: ['ledger.com'] },
  { partner: 'trezor', domains: ['trezor.io'] },
  { partner: 'tangem', domains: ['tangem.com'] },
  { partner: 'keystone', domains: ['keyst.one', 'keystone.com'] },
  { partner: 'bybit', domains: ['bybit.com', 'bybit.eu'] },
  { partner: 'okx', domains: ['okx.com'] },
  { partner: 'redotpay', domains: ['redotpay.com', 'url.hk'] },
  { partner: 'binance', domains: ['binance.com'] },
  { partner: 'safepal', domains: ['safepal.com'] },
  { partner: 'coolwallet', domains: ['coolwallet.io'] },
  { partner: 'onekey', domains: ['onekey.so'] },
  { partner: 'ellipal', domains: ['ellipal.com'] },
  { partner: 'cypherock', domains: ['cypherock.com'] },
  { partner: 'bitbox', domains: ['bitbox.swiss'] },
  { partner: 'ngrave', domains: ['ngrave.io'] },
  { partner: 'foundation', domains: ['foundation.xyz'] },
];

export type UtmFields = {
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_content: string | null;
  utm_term: string | null;
};

export type AffiliateEvent = {
  event_type: AffiliateEventType;
  partner: string | null;
  product: string | null;
  placement: string;
  article_slug: string | null;
  page_path: string;
  slot_index: number | null;
  session_id: string;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_content: string | null;
  utm_term: string | null;
  referrer: string | null;
};

export type AffiliateHints = {
  partner?: string;
  product?: string;
  placement?: string;
  slot?: string;
};

export type AffiliatePageContext = {
  pathname: string;
  search: string;
  referrer: string;
  sessionId: string;
  utm: UtmFields;
};

export type AffiliateTransport = {
  sendBeacon?: (url: string, body: Blob) => boolean;
  fetch?: (input: string, init: RequestInit) => Promise<unknown>;
};

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

export function emptyUtm(): UtmFields {
  return {
    utm_source: null,
    utm_medium: null,
    utm_campaign: null,
    utm_content: null,
    utm_term: null,
  };
}

export function partnerFromHostname(hostname: string): string | null {
  const host = hostname.toLowerCase().replace(/\.$/, '').replace(/^www\./, '');
  for (const entry of PARTNER_DOMAINS) {
    if (entry.domains.some((domain) => host === domain || host.endsWith(`.${domain}`))) {
      return entry.partner;
    }
  }
  return null;
}

export function articleSlugFromPath(pathname: string): string | null {
  const path = stripQueryAndHash(pathname);
  const match = path.match(/^\/stiri\/([^/]+)\/?$/);
  if (!match) return null;
  return ARTICLE_RE.test(match[1]) ? match[1] : null;
}

export function sanitizePagePath(pathname: string): string | null {
  if (typeof pathname !== 'string') return null;
  const cut = stripQueryAndHash(pathname.trim());
  if (!cut.startsWith('/')) return null;
  const normalized = cut.length > 1 && cut.endsWith('/') ? cut.slice(0, -1) : cut;
  if (normalized.length < 1 || normalized.length > 240) return null;
  if (/[?@#]/.test(normalized)) return null;
  return normalized;
}

/** Keeps origin and path. Drops query, hash, and userinfo so the value can pass the SQL check. */
export function sanitizeReferrer(value: string | null | undefined): string | null {
  if (!value) return null;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
  if (url.username || url.password) return null;
  const path = url.pathname === '/' ? '' : url.pathname;
  const cleaned = `${url.protocol}//${url.host}${path}`;
  if (cleaned.length > 200 || /[?@#]/.test(cleaned) || !/^https?:\/\//.test(cleaned)) return null;
  return cleaned;
}

export function utmFromSearch(search: string): UtmFields {
  const query = search.startsWith('?') ? search.slice(1) : search;
  const params = new URLSearchParams(query);
  const utm = emptyUtm();
  for (const key of UTM_KEYS) {
    const raw = params.get(key);
    if (!raw) continue;
    const trimmed = raw.trim();
    if (!trimmed) continue;
    utm[key] = trimmed.slice(0, UTM_MAX);
  }
  return utm;
}

/** First landing URL in the tab wins. Later client navigations keep those UTMs. */
export function landingUtms(search: string, storage: StorageLike | null): UtmFields {
  if (storage) {
    const saved = safeGet(storage, UTM_KEY);
    if (saved) {
      try {
        const parsed = utmFromStored(JSON.parse(saved) as unknown);
        if (parsed) return parsed;
      } catch {
        // Replace a corrupt value with the current landing parameters.
      }
    }
  }
  const utm = utmFromSearch(search);
  if (storage) safeSet(storage, UTM_KEY, JSON.stringify(utm));
  return utm;
}

export function affiliateSessionId(storage: StorageLike | null, createId: () => string): string {
  if (storage) {
    const existing = safeGet(storage, SESSION_KEY);
    if (existing && SESSION_RE.test(existing.trim().toLowerCase())) {
      return existing.trim().toLowerCase();
    }
  }
  const id = createId().trim().toLowerCase();
  if (!SESSION_RE.test(id)) return '';
  if (storage) safeSet(storage, SESSION_KEY, id);
  return id;
}

export function slotFromHint(value: string | null | undefined): number | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!/^(?:[0-9]|[1-3][0-9]|40)$/.test(trimmed)) return null;
  return Number(trimmed);
}

/**
 * Accepts a payload only when it satisfies the same checks as the SQL table.
 * Unknown fields (href, email, ip, user agent) are ignored and not returned.
 */
export function parseAffiliateEvent(input: unknown): AffiliateEvent | null {
  if (!isRecord(input)) return null;

  const eventType = input.event_type;
  if (eventType !== 'view' && eventType !== 'click' && eventType !== 'code_copy') return null;

  const partner = boundedSlug(input.partner, PARTNER_RE);
  const product = boundedSlug(input.product, PRODUCT_RE);
  const placement = boundedSlug(input.placement, PLACEMENT_RE);
  const articleSlug = boundedSlug(input.article_slug, ARTICLE_RE);
  const pagePath = requiredPagePath(input.page_path);
  const slotIndex = optionalSlot(input.slot_index);
  const sessionId = requiredSession(input.session_id);
  const referrer = optionalReferrer(input.referrer);
  const utm = {
    utm_source: optionalUtm(input.utm_source),
    utm_medium: optionalUtm(input.utm_medium),
    utm_campaign: optionalUtm(input.utm_campaign),
    utm_content: optionalUtm(input.utm_content),
    utm_term: optionalUtm(input.utm_term),
  };

  if (
    partner === undefined ||
    product === undefined ||
    !placement ||
    articleSlug === undefined ||
    !pagePath ||
    slotIndex === undefined ||
    !sessionId ||
    referrer === undefined
  ) {
    return null;
  }
  if (Object.values(utm).some((value) => value === undefined)) return null;

  const event: AffiliateEvent = {
    event_type: eventType,
    partner,
    product,
    placement,
    article_slug: articleSlug,
    page_path: pagePath,
    slot_index: slotIndex,
    session_id: sessionId,
    utm_source: utm.utm_source ?? null,
    utm_medium: utm.utm_medium ?? null,
    utm_campaign: utm.utm_campaign ?? null,
    utm_content: utm.utm_content ?? null,
    utm_term: utm.utm_term ?? null,
    referrer,
  };

  const viewShape = event.event_type === 'view' && event.partner === null && event.product === null && event.slot_index === null;
  const actionShape = (event.event_type === 'click' || event.event_type === 'code_copy') && event.partner !== null;
  if (!viewShape && !actionShape) return null;
  return event;
}

export function affiliateInsertRow(event: AffiliateEvent) {
  return {
    site: AFFILIATE_SITE,
    event_type: event.event_type,
    partner: event.partner,
    product: event.product,
    placement: event.placement,
    article_slug: event.article_slug,
    page_path: event.page_path,
    slot_index: event.slot_index,
    session_id: event.session_id,
    utm_source: event.utm_source,
    utm_medium: event.utm_medium,
    utm_campaign: event.utm_campaign,
    utm_content: event.utm_content,
    utm_term: event.utm_term,
    referrer: event.referrer,
  };
}

export function buildAffiliateClick(
  href: string,
  hints: AffiliateHints,
  page: AffiliatePageContext,
): AffiliateEvent | null {
  const url = httpUrl(href);
  if (!url) return null;
  const partner = matchSlug(hints.partner, PARTNER_RE) ?? partnerFromHostname(url.hostname);
  if (!partner) return null;
  return parseAffiliateEvent({
    event_type: 'click',
    partner,
    product: matchSlug(hints.product, PRODUCT_RE) ?? productFromOutbound(url),
    placement: resolvePlacement(hints.placement, url, page.pathname),
    article_slug: articleSlugFromPath(page.pathname),
    page_path: sanitizePagePath(page.pathname),
    slot_index: slotFromHint(hints.slot),
    session_id: page.sessionId,
    ...page.utm,
    referrer: sanitizeReferrer(page.referrer),
  });
}

export function buildAffiliateCodeCopy(hints: AffiliateHints, page: AffiliatePageContext): AffiliateEvent | null {
  const partner = matchSlug(hints.partner, PARTNER_RE);
  if (!partner) return null;
  return parseAffiliateEvent({
    event_type: 'code_copy',
    partner,
    product: matchSlug(hints.product, PRODUCT_RE),
    placement: matchSlug(hints.placement, PLACEMENT_RE) ?? 'code-copy',
    article_slug: articleSlugFromPath(page.pathname),
    page_path: sanitizePagePath(page.pathname),
    slot_index: slotFromHint(hints.slot),
    session_id: page.sessionId,
    ...page.utm,
    referrer: sanitizeReferrer(page.referrer),
  });
}

export function buildAffiliateView(page: AffiliatePageContext): AffiliateEvent | null {
  const path = sanitizePagePath(page.pathname);
  if (path !== '/portofele') return null;
  return parseAffiliateEvent({
    event_type: 'view',
    partner: null,
    product: null,
    placement: 'portofele',
    article_slug: null,
    page_path: path,
    slot_index: null,
    session_id: page.sessionId,
    ...page.utm,
    referrer: sanitizeReferrer(page.referrer),
  });
}

export function deliverAffiliateEvent(event: AffiliateEvent, transport?: AffiliateTransport): void {
  const body = JSON.stringify(event);
  const beacon = transport
    ? transport.sendBeacon
    : typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function'
      ? navigator.sendBeacon.bind(navigator)
      : undefined;

  if (beacon) {
    try {
      const blob = new Blob([body], { type: 'application/json' });
      if (beacon(AFFILIATE_TRACK_PATH, blob)) return;
    } catch {
      // Beacon can reject the payload. The fetch below is still fire-and-forget.
    }
  }

  const fetchImpl = transport?.fetch ?? fetch;
  void Promise.resolve(
    fetchImpl(AFFILIATE_TRACK_PATH, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body,
      keepalive: true,
      credentials: 'omit',
    }),
  ).catch(() => {
    // Navigation must not wait on tracking.
  });
}

/** Records the landing UTMs once per tab. No-op until the caller has checked the client flag. */
export function captureLandingUtms(): void {
  if (typeof window === 'undefined') return;
  landingUtms(window.location.search, sessionStorageOrNull());
}

export function trackAffiliateClick(anchor: HTMLAnchorElement): void {
  if (!affiliateTrackingClientEnabled()) return;
  try {
    const page = browserAffiliateContext();
    if (!page) return;
    const event = buildAffiliateClick(anchor.href, hintsFromDataset(anchor.dataset), page);
    if (!event) return;
    deliverAffiliateEvent(event);
  } catch {
    // Tracking never blocks the click.
  }
}

export function trackAffiliateCodeCopy(element: HTMLElement): void {
  if (!affiliateTrackingClientEnabled()) return;
  try {
    const page = browserAffiliateContext();
    if (!page) return;
    const event = buildAffiliateCodeCopy(hintsFromDataset(element.dataset), page);
    if (!event) return;
    deliverAffiliateEvent(event);
  } catch {
    // Tracking never blocks the click.
  }
}

export function trackAffiliateView(): void {
  if (!affiliateTrackingClientEnabled()) return;
  try {
    const page = browserAffiliateContext();
    if (!page) return;
    const event = buildAffiliateView(page);
    if (!event) return;
    deliverAffiliateEvent(event);
  } catch {
    // A missed page view is not a user-facing error.
  }
}

function hintsFromDataset(dataset: DOMStringMap): AffiliateHints {
  return {
    partner: dataset.partner,
    product: dataset.product,
    placement: dataset.placement,
    slot: dataset.slot,
  };
}

function browserAffiliateContext(): AffiliatePageContext | null {
  if (typeof window === 'undefined') return null;
  const storage = sessionStorageOrNull();
  const sessionId = affiliateSessionId(storage, () => crypto.randomUUID());
  if (!sessionId) return null;
  return {
    pathname: window.location.pathname,
    search: window.location.search,
    referrer: typeof document === 'undefined' ? '' : document.referrer,
    sessionId,
    utm: landingUtms(window.location.search, storage),
  };
}

function sessionStorageOrNull(): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

function resolvePlacement(explicit: string | undefined, url: URL, pathname: string): string {
  const fromExplicit = matchSlug(explicit, PLACEMENT_RE);
  if (fromExplicit) return fromExplicit;
  const campaign = matchSlug(url.searchParams.get('utm_campaign') ?? undefined, PLACEMENT_RE);
  if (campaign) return campaign;
  const src = matchSlug(url.searchParams.get('src') ?? undefined, PLACEMENT_RE);
  if (src) return src;
  const path = sanitizePagePath(pathname);
  if (path && PLACEMENT_RE.test(path)) return path;
  if (articleSlugFromPath(pathname)) return 'article';
  return 'site';
}

function productFromOutbound(url: URL): string | null {
  const fromContent = matchSlug(url.searchParams.get('utm_content') ?? undefined, PRODUCT_RE);
  if (fromContent) return fromContent;
  const parts = url.pathname.split('/').filter(Boolean);
  const index = parts.findIndex((part) => part === 'products' || part === 'product');
  if (index < 0) return null;
  return matchSlug(parts[index + 1], PRODUCT_RE);
}

function httpUrl(href: string): URL | null {
  try {
    const url = new URL(href);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    return url;
  } catch {
    return null;
  }
}

function matchSlug(value: string | null | undefined, pattern: RegExp): string | null {
  if (typeof value !== 'string') return null;
  const normalized = value.trim().toLowerCase();
  if (!normalized || !pattern.test(normalized)) return null;
  return normalized;
}

function boundedSlug(value: unknown, pattern: RegExp): string | null | undefined {
  if (value == null) return null;
  if (typeof value !== 'string') return undefined;
  const normalized = value.trim().toLowerCase();
  if (!normalized) return null;
  if (!pattern.test(normalized)) return undefined;
  return normalized;
}

function requiredPagePath(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const path = value.trim();
  if (path.length < 1 || path.length > 240) return undefined;
  if (!path.startsWith('/') || /[?@#]/.test(path)) return undefined;
  return path;
}

function requiredSession(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const id = value.trim().toLowerCase();
  if (!SESSION_RE.test(id)) return undefined;
  return id;
}

function optionalSlot(value: unknown): number | null | undefined {
  if (value == null) return null;
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > 40) return undefined;
  return value;
}

function optionalUtm(value: unknown): string | null | undefined {
  if (value == null) return null;
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.length > UTM_MAX) return undefined;
  return trimmed;
}

function optionalReferrer(value: unknown): string | null | undefined {
  if (value == null) return null;
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.length > 200 || /[?@#]/.test(trimmed) || !/^https?:\/\//.test(trimmed)) return undefined;
  return trimmed;
}

function utmFromStored(value: unknown): UtmFields | null {
  if (!isRecord(value)) return null;
  const utm = emptyUtm();
  for (const key of UTM_KEYS) {
    const field = optionalUtm(value[key]);
    if (field === undefined) return null;
    utm[key] = field;
  }
  return utm;
}

function stripQueryAndHash(value: string): string {
  return value.split('?')[0]?.split('#')[0] ?? '';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function safeGet(storage: StorageLike, key: string): string | null {
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(storage: StorageLike, key: string, value: string): void {
  try {
    storage.setItem(key, value);
  } catch {
    // Private mode can reject storage. The event still sends for this page view.
  }
}
