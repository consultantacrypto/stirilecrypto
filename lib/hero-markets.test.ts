import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { heroDeskPrice, parseHeroGlobal, parseHeroMarketRows, sparklinePoints } from './hero-markets';

describe('hero market parsing', () => {
  it('keeps BTC, ETH, SOL, XRP and BNB in desk order and drops a broken price', () => {
    const coins = parseHeroMarketRows([
      { id: 'ripple', current_price: 2.1, price_change_percentage_24h: -1.2, sparkline_in_7d: { price: [2, 2.2, 2.1] } },
      { id: 'bitcoin', current_price: 90000, price_change_percentage_24h: 1.5, sparkline_in_7d: { price: [1, 2, 3, 4] } },
      { id: 'solana', current_price: 0, price_change_percentage_24h: 4 },
      { id: 'ethereum', current_price: 3000, price_change_percentage_24h: null },
      { id: 'dogecoin', current_price: 0.1, price_change_percentage_24h: 8 },
      { id: 'binancecoin', current_price: 600, price_change_percentage_24h: 0.2 },
    ]);
    assert.deepEqual(
      coins.map((coin) => coin.symbol),
      ['BTC', 'ETH', 'XRP', 'BNB'],
    );
    assert.equal(coins[0]?.change24h, 1.5);
    assert.equal(coins[1]?.change24h, null);
    assert.equal(coins[0]?.sparkline.length, 4);
    assert.equal(coins[3]?.sparkline.length, 0);
  });

  it('draws a sparkline only when two prices exist', () => {
    assert.equal(heroDeskPrice(0.775488), '$0.7755');
    assert.equal(sparklinePoints([10]), null);
    const points = sparklinePoints([1, 3]);
    assert.ok(points);
    assert.match(points ?? '', /0\.0,/);
    assert.match(points ?? '', /64\.0,/);
  });

  it('reads total cap and bitcoin dominance, and hides a broken payload', () => {
    assert.equal(parseHeroGlobal(null), null);
    assert.equal(parseHeroGlobal({ data: {} }), null);
    assert.deepEqual(parseHeroGlobal({ data: { total_market_cap: { usd: 3.2e12 }, market_cap_percentage: { btc: 57.2 } } }), {
      marketCapUsd: 3.2e12,
      btcDominance: 57.2,
    });
    assert.deepEqual(parseHeroGlobal({ data: { total_market_cap: { usd: 3.2e12 } } }), {
      marketCapUsd: 3.2e12,
      btcDominance: null,
    });
  });
});
