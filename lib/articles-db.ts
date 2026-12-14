import { cache } from 'react';
import { authorKeyForArticle, type AuthorKey } from '@/lib/authors';
import { articles } from '@/lib/articles';
import { resolveImageUrl } from '@/lib/image-url';
import { articlePublicationIso } from '@/lib/published-time';
import { HOME_FEED_FIRST_COUNT, HOME_FEED_PAGE_SIZE, type NewsFeedItem } from '@/lib/home-feed';
import { getSupabase } from '@/lib/supabase';
import type { ArticleContentType, Stire } from '@/lib/types/stiri';

export { HOME_FEED_FIRST_COUNT, HOME_FEED_PAGE_SIZE };
export type { NewsFeedItem };

const PUBLISHED_STATUS = 'published';
const MARKET_PULSE_CONTENT_TYPE: ArticleContentType = 'market_pulse';

type StaticArticle = (typeof articles)[number];

type FeedRow = {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  image_url: string | null;
  published_at: string | null;
  created_at?: string | null;
  content_type: ArticleContentType;
};

function rowToFeedItem(row: FeedRow): NewsFeedItem {
  const pulse = row.content_type === MARKET_PULSE_CONTENT_TYPE;
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    excerpt: row.excerpt,
    category: row.category,
    image_url: resolveImageUrl(row),
    dateLabel: formatArticleDate(articlePublicationIso(row.published_at, row.created_at)),
    publishedAt: articlePublicationIso(row.published_at, row.created_at),
    href: pulse ? `/market-pulse/${row.slug}` : `/stiri/${row.slug}`,
  };
}

/**
 * One page of published stories, newest first.
 * `range` is inclusive, so the query asks for limit + 1 and does not load the table.
 * News and market pulse are both included. The old static file is not.
 */
export async function getPublishedFeedPage(
  offset: number,
  limit: number,
): Promise<{ items: NewsFeedItem[]; hasMore: boolean }> {
  const safeOffset = Number.isFinite(offset) && offset > 0 ? Math.floor(offset) : 0;
  const safeLimit = Math.min(18, Math.max(1, Math.floor(limit) || HOME_FEED_PAGE_SIZE));
  const supabase = getSupabase();
  if (!supabase) return { items: [], hasMore: false };

  const { data, error } = await supabase
    .from('stiri')
    .select('id, slug, title, excerpt, category, image_url, published_at, created_at, content_type')
    .eq('status', PUBLISHED_STATUS)
    .order('published_at', { ascending: false, nullsFirst: false })
    .order('id', { ascending: false })
    .range(safeOffset, safeOffset + safeLimit);

  if (error) {
    console.error('[getPublishedFeedPage]', error.message);
    return { items: [], hasMore: false };
  }

  const rows = ((data ?? []) as FeedRow[]).filter((row) =>
    articlePublicationIso(row.published_at, row.created_at),
  );
  const hasMore = (data ?? []).length > safeLimit;
  return { items: rows.slice(0, safeLimit).map(rowToFeedItem), hasMore };
}

export async function getHomeFeedArticles(limit = HOME_FEED_FIRST_COUNT): Promise<NewsFeedItem[]> {
  const page = await getPublishedFeedPage(0, limit);
  return page.items;
}

/** Latest published Market Pulse (daily technical analysis). */
export async function getLatestMarketPulse(): Promise<Stire | null> {
  const supabase = getSupabase();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from('stiri')
    .select('*')
    .eq('status', PUBLISHED_STATUS)
    .eq('content_type', MARKET_PULSE_CONTENT_TYPE)
    .order('published_at', { ascending: false, nullsFirst: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    console.error('[getLatestMarketPulse]', error.message);
    return null;
  }

  return data as Stire | null;
}

export interface MarketPulseArchiveItem {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  image_url: string;
  dateLabel: string;
  published_at: string | null;
}

function stireToMarketPulseArchiveItem(stire: Stire): MarketPulseArchiveItem {
  return {
    id: stire.id,
    slug: stire.slug,
    title: stire.title,
    excerpt: stire.excerpt,
    image_url: resolveImageUrl(stire),
    dateLabel: formatArticleDate(articlePublicationIso(stire.published_at, stire.created_at)),
    published_at: articlePublicationIso(stire.published_at, stire.created_at),
  };
}

/** Chronological archive of published Market Pulse analyses (newest first). */
export async function getMarketPulseArchive(): Promise<MarketPulseArchiveItem[]> {
  const supabase = getSupabase();
  if (!supabase) return [];

  const { data, error } = await supabase
    .from('stiri')
    .select('id, slug, title, excerpt, image_url, published_at, created_at')
    .eq('status', PUBLISHED_STATUS)
    .eq('content_type', MARKET_PULSE_CONTENT_TYPE)
    .order('published_at', { ascending: false, nullsFirst: false });

  if (error) {
    console.error('[getMarketPulseArchive]', error.message);
    return [];
  }

  return (data ?? []).map((row) => stireToMarketPulseArchiveItem(row as Stire));
}

/** All published Market Pulse rows — RSS, sitemap, feeds. */
export async function getAllPublishedMarketPulseArticles(): Promise<Stire[]> {
  const supabase = getSupabase();
  if (!supabase) return [];

  const { data, error } = await supabase
    .from('stiri')
    .select('*')
    .eq('status', PUBLISHED_STATUS)
    .eq('content_type', MARKET_PULSE_CONTENT_TYPE)
    .order('published_at', { ascending: false, nullsFirst: false });

  if (error) {
    console.error('[getAllPublishedMarketPulseArticles]', error.message);
    return [];
  }

  return (data ?? []) as Stire[];
}

const NEWS_SITEMAP_MAX_URLS = 1000;
const NEWS_SITEMAP_WINDOW_MS = 48 * 60 * 60 * 1000;

/**
 * Published /stiri articles from the last 48 hours for Google News sitemap.
 * Throws on Supabase query failure so the route can return 5xx instead of fake XML.
 */
export async function getPublishedNewsForSitemap(now = new Date()): Promise<Stire[]> {
  const supabase = getSupabase();
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }

  const since = new Date(now.getTime() - NEWS_SITEMAP_WINDOW_MS).toISOString();

  const { data, error } = await supabase
    .from('stiri')
    .select('id, slug, title, excerpt, category, content_type, image_url, published_at, status')
    .eq('status', PUBLISHED_STATUS)
    .eq('content_type', 'news')
    .not('published_at', 'is', null)
    .gte('published_at', since)
    .order('published_at', { ascending: false })
    .limit(NEWS_SITEMAP_MAX_URLS);

  if (error) {
    throw new Error(error.message);
  }

  return (data ?? []) as Stire[];
}

export async function getPublishedArticles(limit = 6): Promise<Stire[]> {
  const supabase = getSupabase();
  if (!supabase) return [];

  const { data, error } = await supabase
    .from('stiri')
    .select('*')
    .eq('status', PUBLISHED_STATUS)
    .neq('content_type', MARKET_PULSE_CONTENT_TYPE)
    .order('published_at', { ascending: false, nullsFirst: false })
    .limit(limit);

  if (error) {
    console.error('[getPublishedArticles]', error.message);
    return [];
  }

  return (data ?? []) as Stire[];
}

/** All published rows from Supabase (no limit) — for /stiri listing */
export async function getAllPublishedArticles(): Promise<Stire[]> {
  const supabase = getSupabase();
  if (!supabase) return [];

  const { data, error } = await supabase
    .from('stiri')
    .select('id, slug, title, excerpt, category, content_type, image_url, published_at, created_at, status, views')
    .eq('status', PUBLISHED_STATUS)
    .neq('content_type', MARKET_PULSE_CONTENT_TYPE)
    .order('published_at', { ascending: false, nullsFirst: false });

  if (error) {
    console.error('[getAllPublishedArticles]', error.message);
    return [];
  }

  return ((data ?? []) as Stire[]).filter((row) =>
    articlePublicationIso(row.published_at, row.created_at),
  );
}

/** Card shape for /stiri grid — Supabase + legacy static */
export interface NewsListingItem {
  id: string;
  slug: string;
  title: string;
  summary: string;
  category: string;
  image: string;
  date: string;
  impact: ArticleImpact;
}

function stireToListingItem(stire: Stire): NewsListingItem {
  return {
    id: stire.id,
    slug: stire.slug,
    title: stire.title,
    summary: stire.excerpt,
    category: stire.category,
    image: resolveImageUrl(stire),
    date: formatArticleDate(articlePublicationIso(stire.published_at, stire.created_at)),
    impact: 'neutral',
  };
}

function staticArticleToListingItem(article: StaticArticle): NewsListingItem {
  return {
    id: article.id ?? article.slug ?? 'static-article',
    slug: article.slug ?? '',
    title: article.title ?? '',
    summary: article.summary ?? '',
    category: article.category ?? '',
    image: resolveImageUrl({ image: article.image ?? '' }),
    date: article.date ?? '',
    impact: parseStaticImpact(article.impact),
  };
}

/**
 * /stiri listing: Supabase published first, then static articles.
 * Duplicate slugs: Supabase wins; static entry is skipped.
 */
export async function getMergedNewsListingArticles(): Promise<NewsListingItem[]> {
  const fromDb = await getAllPublishedArticles();
  const dbSlugs = new Set(fromDb.map((s) => s.slug));
  const dbItems = fromDb.map(stireToListingItem);

  const staticItems = articles
    .filter((article) => !dbSlugs.has(article.slug))
    .map(staticArticleToListingItem);

  return [...dbItems, ...staticItems];
}

export async function getArticleBySlug(slug: string): Promise<Stire | null> {
  const supabase = getSupabase();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from('stiri')
    .select('*')
    .eq('slug', slug)
    .eq('status', PUBLISHED_STATUS)
    .neq('content_type', MARKET_PULSE_CONTENT_TYPE)
    .maybeSingle();

  if (error) {
    console.error('[getArticleBySlug]', error.message);
    return null;
  }

  return data as Stire | null;
}

/** Published Market Pulse by slug — only rows with content_type = market_pulse. */
export async function getMarketPulseBySlug(slug: string): Promise<Stire | null> {
  const supabase = getSupabase();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from('stiri')
    .select('*')
    .eq('slug', slug)
    .eq('status', PUBLISHED_STATUS)
    .eq('content_type', MARKET_PULSE_CONTENT_TYPE)
    .maybeSingle();

  if (error) {
    console.error('[getMarketPulseBySlug]', error.message);
    return null;
  }

  return data as Stire | null;
}

async function fetchMarketPulseForPage(slug: string): Promise<ArticlePageData | null> {
  const fromDb = await getMarketPulseBySlug(slug);
  if (!fromDb) return null;
  return stireToPageData(fromDb);
}

/** Deduped per request — safe for generateMetadata + page component */
export const getMarketPulseForPage = cache(fetchMarketPulseForPage);

export type ArticleImpact = 'bullish' | 'bearish' | 'neutral';

/** Normalized article for detail page (Supabase + legacy static) */
export interface ArticlePageData {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  content: string;
  category: string;
  image_url: string;
  dateLabel: string;
  /** ISO 8601 — for JSON-LD & OpenGraph */
  published_at: string | null;
  /** ISO 8601 — falls back to published_at when absent */
  updated_at: string | null;
  readTime: string;
  mihaiTake: string | null;
  impact: ArticleImpact;
  views: number;
  meta_title: string | null;
  meta_description: string | null;
  authorKey: AuthorKey;
}

function parseStaticImpact(impact: string | undefined): ArticleImpact {
  if (impact === 'bullish' || impact === 'bearish' || impact === 'neutral') {
    return impact;
  }
  return 'neutral';
}

function staticArticleToPageData(article: StaticArticle): ArticlePageData {
  const publishedIso = parseDisplayDateToIso(article.date ?? '');
  return {
    id: article.id ?? article.slug ?? 'static-article',
    slug: article.slug ?? '',
    title: article.title ?? '',
    excerpt: article.summary ?? '',
    content: article.content ?? '',
    category: article.category ?? '',
    image_url: resolveImageUrl({ image: article.image ?? '' }),
    dateLabel: article.date ?? '',
    published_at: publishedIso,
    updated_at: publishedIso,
    readTime: article.readTime ?? '5 min',
    mihaiTake: 'mihaiTake' in article && article.mihaiTake ? article.mihaiTake : null,
    impact: parseStaticImpact(article.impact),
    views: 0,
    meta_title: null,
    meta_description: null,
    authorKey: authorKeyForArticle({
      authorName: article.author,
      slug: article.slug ?? '',
    }),
  };
}

function parseDisplayDateToIso(display: string): string | null {
  const parsed = new Date(display);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString();
}

function stireToPageData(stire: Stire): ArticlePageData {
  const publishedIso = articlePublicationIso(stire.published_at, stire.created_at);
  const updatedIso = publishedIso;
  return {
    id: stire.id,
    slug: stire.slug,
    title: stire.title,
    excerpt: stire.excerpt,
    content: stire.content,
    category: stire.category,
    image_url: resolveImageUrl(stire),
    dateLabel: formatArticleDate(publishedIso),
    published_at: publishedIso,
    updated_at: updatedIso,
    readTime: '5 min',
    mihaiTake: null,
    impact: 'neutral',
    views: typeof stire.views === 'number' ? stire.views : Number(stire.views ?? 0),
    meta_title: stire.meta_title ?? null,
    meta_description: stire.meta_description ?? null,
    authorKey: authorKeyForArticle({
      authorName: stire.author,
      slug: stire.slug,
    }),
  };
}

export function getStaticArticleBySlug(slug: string): ArticlePageData | null {
  const article = articles.find((a) => a.slug === slug);
  if (!article) return null;
  return staticArticleToPageData(article);
}

async function fetchArticleForPage(slug: string): Promise<ArticlePageData | null> {
  const fromDb = await getArticleBySlug(slug);
  if (fromDb) return stireToPageData(fromDb);

  return getStaticArticleBySlug(slug);
}

/** Deduped per request — safe for generateMetadata + page component */
export const getArticleForPage = cache(fetchArticleForPage);

export async function getAllArticleSlugs(): Promise<{ slug: string }[]> {
  const dbSlugs = await getPublishedSlugs();
  const seen = new Set(dbSlugs.map((s) => s.slug));

  for (const article of articles) {
    if (!seen.has(article.slug)) {
      dbSlugs.push({ slug: article.slug });
      seen.add(article.slug);
    }
  }

  return dbSlugs;
}

export async function getPublishedSlugs(): Promise<{ slug: string }[]> {
  const supabase = getSupabase();
  if (!supabase) return [];

  const { data, error } = await supabase
    .from('stiri')
    .select('slug')
    .eq('status', PUBLISHED_STATUS)
    .neq('content_type', MARKET_PULSE_CONTENT_TYPE);

  if (error) {
    console.error('[getPublishedSlugs]', error.message);
    return [];
  }

  return (data ?? []) as { slug: string }[];
}

export async function getMarketPulseSlugs(): Promise<{ slug: string }[]> {
  const supabase = getSupabase();
  if (!supabase) return [];

  const { data, error } = await supabase
    .from('stiri')
    .select('slug')
    .eq('status', PUBLISHED_STATUS)
    .eq('content_type', MARKET_PULSE_CONTENT_TYPE);

  if (error) {
    console.error('[getMarketPulseSlugs]', error.message);
    return [];
  }

  return (data ?? []) as { slug: string }[];
}

type RelatedRow = {
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  image_url: string | null;
  published_at: string | null;
};

function relatedRowToListingItem(row: RelatedRow, idFallback: string): NewsListingItem {
  return {
    id: idFallback,
    slug: row.slug,
    title: row.title,
    summary: row.excerpt,
    category: row.category,
    image: resolveImageUrl(row),
    date: formatArticleDate(row.published_at),
    impact: 'neutral',
  };
}

/** Related cards: prefer same category, then fill with latest news. */
export async function getMergedRelatedArticles(
  currentSlug: string,
  limit = 3,
  category?: string | null
): Promise<NewsListingItem[]> {
  const items: NewsListingItem[] = [];
  const seen = new Set<string>([currentSlug]);
  const supabase = getSupabase();

  if (supabase && category?.trim()) {
    const { data, error } = await supabase
      .from('stiri')
      .select('slug, title, excerpt, category, image_url, published_at')
      .eq('status', PUBLISHED_STATUS)
      .neq('content_type', MARKET_PULSE_CONTENT_TYPE)
      .neq('slug', currentSlug)
      .ilike('category', `%${category.trim()}%`)
      .order('published_at', { ascending: false, nullsFirst: false })
      .limit(limit);

    if (!error && data) {
      for (const row of data as RelatedRow[]) {
        if (seen.has(row.slug)) continue;
        seen.add(row.slug);
        items.push(relatedRowToListingItem(row, row.slug));
      }
    } else if (error) {
      console.error('[getMergedRelatedArticles] category query', error.message);
    }
  }

  if (supabase && items.length < limit) {
    const { data, error } = await supabase
      .from('stiri')
      .select('slug, title, excerpt, category, image_url, published_at')
      .eq('status', PUBLISHED_STATUS)
      .neq('content_type', MARKET_PULSE_CONTENT_TYPE)
      .neq('slug', currentSlug)
      .order('published_at', { ascending: false, nullsFirst: false })
      .limit(limit * 2);

    if (!error && data) {
      for (const row of data as RelatedRow[]) {
        if (items.length >= limit) break;
        if (seen.has(row.slug)) continue;
        seen.add(row.slug);
        items.push(relatedRowToListingItem(row, row.slug));
      }
    } else if (error) {
      console.error('[getMergedRelatedArticles]', error.message);
    }
  }

  if (items.length < limit) {
    const staticFill = articles
      .filter((a) => !seen.has(a.slug))
      .slice(0, limit - items.length)
      .map(staticArticleToListingItem);
    items.push(...staticFill);
  }

  return items.slice(0, limit);
}

export function formatArticleDate(iso: string | null): string {
  if (!iso) return 'Recent';
  return new Date(iso).toLocaleDateString('ro-RO', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Europe/Bucharest',
  });
}
