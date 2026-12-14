import HomeHero from '@/components/HomeHero';
import HomeNewsGrid from '@/components/HomeNewsGrid';
import { getPublishedFeedPage, HOME_FEED_FIRST_COUNT } from '@/lib/articles-db';
import { heroMoodFromChange } from '@/lib/hero-mood';
import { loadHeroMarketContext } from '@/lib/hero-markets';

export default async function NewsFeed() {
  const feedPromise = getPublishedFeedPage(0, HOME_FEED_FIRST_COUNT);
  const marketPromise = loadHeroMarketContext();
  const [{ items, hasMore }, market] = await Promise.all([feedPromise, marketPromise]);
  const known = market.btcChange !== null;
  const mood = heroMoodFromChange(market.btcChange);
  const lead = items[0] ?? null;

  return (
    <section id="news-feed" className="scroll-mt-20 bg-black pb-12 lg:pb-16">
      <HomeHero mood={mood} known={known} lead={lead} sides={items.slice(1, 4)} market={market} />
      <div className="container mx-auto max-w-7xl px-4 sm:px-6">
        {items.length === 0 ? (
          <p className="mt-12 text-center text-sm text-slate-500">Nu există articole disponibile momentan.</p>
        ) : (
          <HomeNewsGrid initialItems={items} initialHasMore={hasMore} priorityCount={lead?.image_url ? 0 : 2} />
        )}
      </div>
    </section>
  );
}
