import Link from 'next/link';
import HeroSlogan from '@/components/HeroSlogan';
import HomeHero from '@/components/HomeHero';
import HomeNewsGrid from '@/components/HomeNewsGrid';
import { getPublishedFeedPage, HOME_FEED_FIRST_COUNT } from '@/lib/articles-db';
import { HOME_BITCOIN_ANCHOR, HOME_STIRI_ANCHOR } from '@/lib/editorial-links';
import { heroMoodFromChange } from '@/lib/hero-mood';
import { HOME_H2 } from '@/lib/home-seo';
import { btcChangeFromScreener } from '@/lib/market-tone';
import { fetchScreenerData } from '@/lib/screener-data';

export default async function NewsFeed() {
  // Same 15-coin screener Piața azi already requests. Started with the feed
  // so the hero waits in parallel and does not add a second round trip.
  const feedPromise = getPublishedFeedPage(0, HOME_FEED_FIRST_COUNT);
  const screenerPromise = fetchScreenerData(15);
  const [{ items, hasMore }, screener] = await Promise.all([feedPromise, screenerPromise]);
  const mood = heroMoodFromChange(btcChangeFromScreener(screener));

  return (
    <section id="news-feed" className="scroll-mt-20 bg-black pb-12 lg:pb-16">
      <HomeHero mood={mood}>
        <div className="mx-auto max-w-3xl pt-5 text-center">
          <HeroSlogan />
          <h2 className="mt-4 font-[family-name:var(--font-space)] text-lg font-semibold tracking-tight text-zinc-200 sm:text-xl">
            {HOME_H2}
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-zinc-400">
            <Link
              href="/stiri"
              className="text-sm text-zinc-300 underline decoration-white/20 underline-offset-4 hover:text-white"
            >
              {HOME_STIRI_ANCHOR}
            </Link>
            {' și '}
            <Link
              href="/hub/bitcoin"
              className="text-sm text-zinc-300 underline decoration-white/20 underline-offset-4 hover:text-white"
            >
              {HOME_BITCOIN_ANCHOR}
            </Link>
            .
          </p>
        </div>
      </HomeHero>
      <div className="container mx-auto max-w-7xl px-4 sm:px-6">
        {items.length === 0 ? (
          <p className="mt-12 text-center text-sm text-slate-500">Nu există articole disponibile momentan.</p>
        ) : (
          <HomeNewsGrid initialItems={items} initialHasMore={hasMore} />
        )}
      </div>
    </section>
  );
}
