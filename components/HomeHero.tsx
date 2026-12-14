import { Suspense } from 'react';
import Link from 'next/link';
import ArticleCoverImage from '@/components/ArticleCoverImage';
import HeroMoodQuery from '@/components/HeroMoodQuery';
import HeroSlogan from '@/components/HeroSlogan';
import { HERO_MOOD_BOOT, type HeroMood } from '@/lib/hero-mood';
import { heroTimeAgo } from '@/lib/hero-time';
import { heroDeskPrice, sparklinePoints, type HeroCoin, type HeroMarketContext } from '@/lib/hero-markets';
import type { NewsFeedItem } from '@/lib/home-feed';
import { HOME_H2 } from '@/lib/home-seo';
import { HOME_BITCOIN_ANCHOR, HOME_STIRI_ANCHOR } from '@/lib/editorial-links';
import { marketToneLabel } from '@/lib/market-tone';
import { formatHeatmapChange, formatScreenerCompactUsd } from '@/lib/screener-data';
import styles from './home-hero.module.css';

const LEAD_SIZES = '(max-width: 1023px) 92vw, (max-width: 1280px) 58vw, 760px';

function storyWhen(item: NewsFeedItem): string {
  return heroTimeAgo(item.publishedAt, Date.now()) ?? item.dateLabel;
}

function fearBand(value: number): 'fear' | 'neutral' | 'greed' {
  if (value < 45) return 'fear';
  if (value < 55) return 'neutral';
  return 'greed';
}

function Gauge({ value }: { value: number }) {
  const radius = 14;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (Math.min(100, Math.max(0, value)) / 100) * circumference;
  return (
    <svg className={styles.gauge} viewBox="0 0 36 36" aria-hidden="true" focusable="false">
      <circle className={styles.gaugeTrack} cx="18" cy="18" r={radius} />
      <circle
        className={styles.gaugeValue}
        cx="18"
        cy="18"
        r={radius}
        strokeDasharray={circumference}
        strokeDashoffset={offset}
      />
    </svg>
  );
}

function Spark({ prices, up, flat }: { prices: number[]; up: boolean; flat?: boolean }) {
  const points = sparklinePoints(prices);
  const toneClass = flat ? styles.changeFlat : up ? styles.changeUp : styles.changeDown;
  return (
    <span className={`${styles.spark} ${toneClass}`} aria-hidden="true">
      {points ? (
        <svg viewBox="0 0 64 22" width="100%" height="22" preserveAspectRatio="none" focusable="false">
          <polyline points={points} />
        </svg>
      ) : null}
    </span>
  );
}

function CoinCard({ coin }: { coin: HeroCoin }) {
  const tone = coin.change24h === null ? 'flat' : coin.change24h >= 0 ? 'up' : 'down';
  const toneClass = tone === 'up' ? styles.changeUp : tone === 'down' ? styles.changeDown : styles.changeFlat;
  return (
    <div className={styles.coin}>
      <div className={styles.coinTop}>
        <span className={styles.symbol}>{coin.symbol}</span>
        {coin.change24h !== null ? (
          <span className={toneClass}>{formatHeatmapChange(coin.change24h)}</span>
        ) : null}
      </div>
      <span className={styles.price}>{heroDeskPrice(coin.price)}</span>
      <Spark prices={coin.sparkline} up={tone !== 'down'} flat={tone === 'flat'} />
    </div>
  );
}

export default function HomeHero({
  mood,
  known,
  lead,
  sides,
  market,
}: {
  mood: HeroMood;
  known: boolean;
  lead: NewsFeedItem | null;
  sides: NewsFeedItem[];
  market: HeroMarketContext;
}) {
  const fear = market.fear;
  const dominance = market.global?.btcDominance ?? null;
  const marketCap = market.global?.marketCapUsd ?? null;
  const showPulse = Boolean(fear) || dominance !== null || marketCap !== null;

  return (
    <>
      <Suspense fallback={null}>
        <HeroMoodQuery />
      </Suspense>
      <div
        className={styles.stage}
        data-hero-mood={mood}
        data-hero-source={mood}
        data-hero-known={known ? 'true' : 'false'}
        data-hero-known-source={known ? 'true' : 'false'}
        suppressHydrationWarning
      >
        <script dangerouslySetInnerHTML={{ __html: HERO_MOOD_BOOT }} />
        <div className={styles.wrap}>
          <header className={styles.mast}>
            <p className={styles.live}>
              <span className={styles.dot} aria-hidden="true" />
              LIVE
            </p>
            <HeroSlogan className={styles.slogan} />
            <p className={styles.pillBull}>Piața azi: {marketToneLabel('bullish')}</p>
            <p className={styles.pillBear}>Piața azi: {marketToneLabel('bearish')}</p>
          </header>

          <div className={styles.seo}>
            <h2>{HOME_H2}</h2>
            <p>
              <Link href="/stiri">{HOME_STIRI_ANCHOR}</Link>
              {' și '}
              <Link href="/hub/bitcoin">{HOME_BITCOIN_ANCHOR}</Link>.
            </p>
          </div>

          {lead ? (
            <div className={styles.stories}>
              <Link href={lead.href} className={styles.lead}>
                {lead.image_url ? (
                  <ArticleCoverImage
                    src={lead.image_url}
                    alt={lead.title}
                    priority
                    coverWidth={1200}
                    aspectRatio="16/10"
                    sizes={LEAD_SIZES}
                    className={styles.figure}
                  />
                ) : null}
                <div>
                  <span className={styles.kicker}>{lead.category}</span>
                  <h3 className={styles.leadTitle}>{lead.title}</h3>
                  {lead.excerpt ? <p className={styles.excerpt}>{lead.excerpt}</p> : null}
                  <time className={styles.when} dateTime={lead.publishedAt ?? undefined}>
                    {storyWhen(lead)}
                  </time>
                </div>
              </Link>
              {sides.length > 0 ? (
                <ol className={styles.side} aria-label={HOME_H2}>
                  {sides.map((item) => (
                    <li key={item.id}>
                      <Link href={item.href}>
                        <span className={styles.kicker}>{item.category}</span>
                        <span className={styles.sideTitle}>{item.title}</span>
                        <time className={styles.when} dateTime={item.publishedAt ?? undefined}>
                          {storyWhen(item)}
                        </time>
                      </Link>
                    </li>
                  ))}
                </ol>
              ) : null}
            </div>
          ) : null}

          {showPulse ? (
            <div className={styles.pulse}>
              {fear ? (
                <div className={styles.fear} data-band={fearBand(fear.value)}>
                  <Gauge value={fear.value} />
                  <span className={styles.fearCopy}>
                    <span className={styles.fearValue}>{fear.value}</span>
                    <span className={styles.metaLabel}>Frică și lăcomie · {fear.label}</span>
                  </span>
                </div>
              ) : null}
              {dominance !== null ? (
                <span className={styles.stat}>
                  <strong>{dominance.toFixed(1)}%</strong>
                  <span className={styles.metaLabel}>Dominanță BTC</span>
                </span>
              ) : null}
              {marketCap !== null ? (
                <span className={styles.stat}>
                  <strong>{formatScreenerCompactUsd(marketCap)}</strong>
                  <span className={styles.metaLabel}>Capitalizare</span>
                </span>
              ) : null}
            </div>
          ) : null}

          {market.coins.length > 0 ? (
            <div className={styles.strip} aria-label="Cotații la 24h, CoinGecko">
              <Link href="/market" className={styles.marketLink}>
                Piața azi
              </Link>
              {market.coins.map((coin) => (
                <CoinCard key={coin.id} coin={coin} />
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </>
  );
}
