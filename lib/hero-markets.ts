import { parseFearGreedPayload, type FearGreedReading } from '@/lib/fear-greed';
import { formatScreenerPrice } from '@/lib/screener-data';

/** Same markets endpoint Piața azi uses. Sparkline is on only for these five coins. */
const MARKETS_URL =
  'https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=bitcoin,ethereum,solana,ripple,binancecoin&order=market_cap_desc&sparkline=true&price_change_percentage=24h';

const GLOBAL_URL = 'https://api.coingecko.com/api/v3/global';
const FEAR_GREED_URL = 'https://api.alternative.me/fng/?limit=1';

const HERO_FETCH_MS = 1500;

export const HERO_COIN_ORDER = ['bitcoin', 'ethereum', 'solana', 'ripple', 'binancecoin'] as const;

const HERO_SYMBOL: Record<(typeof HERO_COIN_ORDER)[number], string> = {
  bitcoin: 'BTC',
  ethereum: 'ETH',
  solana: 'SOL',
  ripple: 'XRP',
  binancecoin: 'BNB',
};

export type HeroCoin = {
  id: (typeof HERO_COIN_ORDER)[number];
  symbol: string;
  price: number;
  change24h: number | null;
  /** Downsampled 7d prices for a tiny inline sparkline. Empty when CoinGecko omits it. */
  sparkline: number[];
};

export type HeroGlobal = {
  marketCapUsd: number | null;
  btcDominance: number | null;
};

export type HeroMarketContext = {
  coins: HeroCoin[];
  fear: FearGreedReading | null;
  global: HeroGlobal | null;
  btcChange: number | null;
};

export const EMPTY_HERO_MARKET: HeroMarketContext = {
  coins: [],
  fear: null,
  global: null,
  btcChange: null,
};

export function downsampleSeries(values: number[], maxPoints = 32): number[] {
  if (values.length <= maxPoints) return values;
  const out: number[] = [];
  const step = (values.length - 1) / (maxPoints - 1);
  for (let i = 0; i < maxPoints; i += 1) out.push(values[Math.round(i * step)] ?? values[values.length - 1]);
  return out;
}

/** SVG polyline points. Null when there is nothing to draw. */
/** Desk price. Sub-dollar coins stay at 4 decimals; the rest use the Piața azi formatter. */
export function heroDeskPrice(value: number): string {
  if (value >= 1) return formatScreenerPrice(value);
  return value.toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 4,
    maximumFractionDigits: 4,
  });
}

export function sparklinePoints(prices: number[], width = 64, height = 22): string | null {
  if (prices.length < 2) return null;
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  const span = max - min || 1;
  const step = width / (prices.length - 1);
  return prices
    .map((price, index) => {
      const x = index * step;
      const y = height - 1 - ((price - min) / span) * (height - 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
}

export function parseHeroMarketRows(payload: unknown): HeroCoin[] {
  if (!Array.isArray(payload)) return [];
  const byId = new Map<string, HeroCoin>();
  for (const row of payload) {
    if (!row || typeof row !== 'object') continue;
    const id = (row as { id?: unknown }).id;
    if (typeof id !== 'string' || !(id in HERO_SYMBOL)) continue;
    const coinId = id as HeroCoin['id'];
    const price = (row as { current_price?: unknown }).current_price;
    if (typeof price !== 'number' || !Number.isFinite(price) || price <= 0) continue;
    const rawChange = (row as { price_change_percentage_24h?: unknown }).price_change_percentage_24h;
    const change24h = typeof rawChange === 'number' && Number.isFinite(rawChange) ? rawChange : null;
    const sparkRaw = (row as { sparkline_in_7d?: { price?: unknown } }).sparkline_in_7d?.price;
    const sparkline = Array.isArray(sparkRaw)
      ? downsampleSeries(sparkRaw.filter((value): value is number => typeof value === 'number' && Number.isFinite(value)))
      : [];
    byId.set(coinId, { id: coinId, symbol: HERO_SYMBOL[coinId], price, change24h, sparkline });
  }
  return HERO_COIN_ORDER.flatMap((id) => {
    const coin = byId.get(id);
    return coin ? [coin] : [];
  });
}

export function parseHeroGlobal(payload: unknown): HeroGlobal | null {
  if (!payload || typeof payload !== 'object') return null;
  const data = (payload as { data?: unknown }).data;
  if (!data || typeof data !== 'object') return null;
  const cap = (data as { total_market_cap?: { usd?: unknown } }).total_market_cap?.usd;
  const dominance = (data as { market_cap_percentage?: { btc?: unknown } }).market_cap_percentage?.btc;
  const marketCapUsd = typeof cap === 'number' && Number.isFinite(cap) && cap > 0 ? cap : null;
  const btcDominance = typeof dominance === 'number' && Number.isFinite(dominance) ? dominance : null;
  if (marketCapUsd === null && btcDominance === null) return null;
  return { marketCapUsd, btcDominance };
}

async function fetchJson(url: string, revalidate: number, signal: AbortSignal): Promise<unknown> {
  const response = await fetch(url, {
    signal,
    headers: { Accept: 'application/json' },
    next: { revalidate },
  });
  if (!response.ok) throw new Error(String(response.status));
  return response.json();
}

/** Prices, dominance, and fear & greed. A slow or failed source is omitted, never thrown. */
export async function loadHeroMarketContext(): Promise<HeroMarketContext> {
  const signal = AbortSignal.timeout(HERO_FETCH_MS);
  try {
    const [coins, global, fear] = await Promise.all([
      fetchJson(MARKETS_URL, 60, signal).then(parseHeroMarketRows).catch(() => [] as HeroCoin[]),
      fetchJson(GLOBAL_URL, 300, signal).then(parseHeroGlobal).catch(() => null),
      fetchJson(FEAR_GREED_URL, 300, signal).then(parseFearGreedPayload).catch(() => null),
    ]);
    const btc = coins.find((coin) => coin.id === 'bitcoin');
    return { coins, global, fear, btcChange: btc?.change24h ?? null };
  } catch {
    return EMPTY_HERO_MARKET;
  }
}
