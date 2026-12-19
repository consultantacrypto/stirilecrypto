import type { MetadataRoute } from 'next';
import { SITE_NEWS_SITEMAP_URL, SITE_SITEMAP_URL } from '@/lib/json-ld';

/**
 * ChatGPT, Claude, Perplexity, and Google-Extended may crawl the same public
 * pages as general crawlers. CCBot stays fully blocked.
 */
export const AI_CITATION_BOTS = [
  'GPTBot',
  'OAI-SearchBot',
  'ChatGPT-User',
  'ClaudeBot',
  'anthropic-ai',
  'PerplexityBot',
  'Google-Extended',
] as const;

export const BLOCKED_AI_BOTS = ['CCBot'] as const;

export const PRIVATE_PATHS = [
  '/admin/',
  '/admin',
  '/api/',
  '/login',
  '/editeaza',
  '/articol-nou',
  '/newsletter/',
] as const;

const PUBLIC_CRAWL_RULE = {
  allow: '/',
  disallow: [...PRIVATE_PATHS],
};

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        ...PUBLIC_CRAWL_RULE,
      },
      ...AI_CITATION_BOTS.map((userAgent) => ({
        userAgent,
        ...PUBLIC_CRAWL_RULE,
      })),
      ...BLOCKED_AI_BOTS.map((userAgent) => ({
        userAgent,
        disallow: ['/'],
      })),
    ],
    sitemap: [SITE_SITEMAP_URL, SITE_NEWS_SITEMAP_URL],
  };
}
