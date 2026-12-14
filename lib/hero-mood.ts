import { marketToneFromChange, type MarketTone } from '@/lib/market-tone';

/**
 * Homepage hero mood. Same split as Piața azi: a flat or up Bitcoin day is
 * bullish, a down day is bearish. When that feed is missing, stay bullish —
 * a missing number is not a decline, and red would read as an alarm.
 */
export const HERO_MOOD_DEFAULT: MarketTone = 'bullish';

export type HeroMood = MarketTone;

/** `?hero=bull` or `?hero=bear`. Anything else is ignored. */
export function heroMoodFromQuery(value: string | null | undefined): HeroMood | null {
  if (value === 'bull') return 'bullish';
  if (value === 'bear') return 'bearish';
  return null;
}

export function heroMoodFromChange(change24h: number | null): HeroMood {
  if (change24h === null || !Number.isFinite(change24h)) return HERO_MOOD_DEFAULT;
  return marketToneFromChange(change24h);
}

/**
 * Runs as the hero is parsed, before it paints. Sets the mood on the hero
 * element only — not on <html> or <body>, which React hydrates.
 * Client navigations are handled separately.
 */
export const HERO_MOOD_BOOT =
  '(function(){try{var q=new URLSearchParams(location.search).get("hero");var mood=q==="bull"?"bullish":q==="bear"?"bearish":"";var el=document.currentScript&&document.currentScript.parentElement;if(el&&mood){el.setAttribute("data-hero-mood",mood);el.setAttribute("data-hero-known","true");}}catch(e){}})();';
