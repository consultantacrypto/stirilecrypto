import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { NextRequest } from 'next/server';
import { POST } from '../app/api/track/affiliate/route';
import { createAffiliateGate, resetAffiliateGateForTests } from './affiliate-gate';
import {
  AFFILIATE_PATTERNS,
  AFFILIATE_TRACK_PATH,
  affiliateInsertRow,
  affiliateSessionId,
  articleSlugFromPath,
  buildAffiliateClick,
  buildAffiliateCodeCopy,
  buildAffiliateView,
  deliverAffiliateEvent,
  emptyUtm,
  landingUtms,
  parseAffiliateEvent,
  partnerFromHostname,
  sanitizePagePath,
  sanitizeReferrer,
  trackAffiliateClick,
  trackAffiliateCodeCopy,
  trackAffiliateView,
  type AffiliateEvent,
  type AffiliatePageContext,
} from './affiliate-events';
import { affiliateTrackingClientEnabled, affiliateTrackingEnabled } from './flags';

const SESSION = '018f3b2c-7a11-7b22-8c33-0123456789ab';
const OTHER_SESSION = '018f3b2c-7a11-7b22-8c33-0123456789ac';

const LEDGER =
  'https://shop.ledger.com/products/ledger-nano-gen5?r=9111c54498ec&utm_source=stirilecrypto&utm_medium=affiliate&utm_campaign=wallets&utm_content=ledger-ledger-nano-gen5';
const BYBIT =
  'https://partner.bybit.eu/b/STIRICRYPTO?utm_source=stirilecrypto&utm_medium=affiliate&utm_campaign=cta-bybit&src=cta-bybit';
const REDOTPAY = 'https://url.hk/i/en/kqz74';
const BINANCE = 'https://www.binance.com/join?ref=35329648';
const OKX = 'https://www.okx.com/join/77249876';
const KEYSTONE =
  'https://shop.keyst.one/products/keystone-3-pro?variant=44416761102489&rfsn=9430621.40149c9&utm_source=refersion&utm_medium=affiliate&utm_campaign=9430621.40149c9&utm_content=keystone-keystone-3-pro-1-year';
const SAFEPAL =
  'https://www.safepal.com/store/s1?ref=n2rmyza&utm_source=stirilecrypto&utm_medium=affiliate&utm_campaign=wallets&utm_content=safepal-safepal-s1';
const COOLWALLET = 'https://www.coolwallet.io/products/coolwallet-pro/?ref=yzm5nda';

function page(overrides: Partial<AffiliatePageContext> = {}): AffiliatePageContext {
  return {
    pathname: '/portofele',
    search: '',
    referrer: '',
    sessionId: SESSION,
    utm: emptyUtm(),
    ...overrides,
  };
}

function memoryStorage() {
  const values = new Map<string, string>();
  return {
    getItem(key: string) {
      return values.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      values.set(key, value);
    },
  };
}

describe('partner detection', () => {
  it('maps allowlisted hosts, including subdomains, and ignores everyone else', () => {
    assert.equal(partnerFromHostname('shop.ledger.com'), 'ledger');
    assert.equal(partnerFromHostname('store.ledger.com'), 'ledger');
    assert.equal(partnerFromHostname('www.trezor.io'), 'trezor');
    assert.equal(partnerFromHostname('tangem.com'), 'tangem');
    assert.equal(partnerFromHostname('shop.keyst.one'), 'keystone');
    assert.equal(partnerFromHostname('partner.bybit.eu'), 'bybit');
    assert.equal(partnerFromHostname('www.okx.com'), 'okx');
    assert.equal(partnerFromHostname('url.hk'), 'redotpay');
    assert.equal(partnerFromHostname('www.redotpay.com'), 'redotpay');
    assert.equal(partnerFromHostname('www.binance.com'), 'binance');
    assert.equal(partnerFromHostname('www.safepal.com'), 'safepal');
    assert.equal(partnerFromHostname('www.coolwallet.io'), 'coolwallet');
    assert.equal(partnerFromHostname('onekey.so'), 'onekey');
    assert.equal(partnerFromHostname('www.ellipal.com'), 'ellipal');
    assert.equal(partnerFromHostname('shop.bitbox.swiss'), 'bitbox');
    assert.equal(partnerFromHostname('shop.ngrave.io'), 'ngrave');
    assert.equal(partnerFromHostname('foundation.xyz'), 'foundation');
    assert.equal(partnerFromHostname('www.cypherock.com'), 'cypherock');
    assert.equal(partnerFromHostname('example.com'), null);
    assert.equal(partnerFromHostname('notledger.com'), null);
    assert.equal(partnerFromHostname('mihaidaniel.ro'), null);
  });

  it('reads partner, product, and placement without keeping the affiliate URL', () => {
    const ledger = buildAffiliateClick(LEDGER, {}, page());
    assert.equal(ledger?.partner, 'ledger');
    assert.equal(ledger?.product, 'ledger-ledger-nano-gen5');
    assert.equal(ledger?.placement, 'wallets');
    assert.equal(ledger?.event_type, 'click');

    const bybit = buildAffiliateClick(BYBIT, { placement: 'article-bybit' }, page({
      pathname: '/stiri/topul-cardurilor-crypto',
      utm: {
        utm_source: 'newsletter',
        utm_medium: 'email',
        utm_campaign: 'march',
        utm_content: null,
        utm_term: null,
      },
      referrer: 'https://news.google.com/articles/abc?utm=1',
    }));
    assert.equal(bybit?.partner, 'bybit');
    assert.equal(bybit?.product, null);
    assert.equal(bybit?.placement, 'article-bybit');
    assert.equal(bybit?.article_slug, 'topul-cardurilor-crypto');
    assert.equal(bybit?.page_path, '/stiri/topul-cardurilor-crypto');
    assert.equal(bybit?.utm_source, 'newsletter');
    assert.equal(bybit?.utm_campaign, 'march');
    assert.equal(bybit?.referrer, 'https://news.google.com/articles/abc');

    assert.equal(buildAffiliateClick(REDOTPAY, { placement: 'article-redotpay' }, page())?.partner, 'redotpay');
    assert.equal(buildAffiliateClick(BINANCE, { placement: 'market-binance' }, page())?.partner, 'binance');
    assert.equal(buildAffiliateClick(OKX, { placement: 'market-okx' }, page())?.partner, 'okx');
    assert.equal(buildAffiliateClick(KEYSTONE, {}, page())?.partner, 'keystone');
    assert.equal(buildAffiliateClick(KEYSTONE, {}, page())?.product, 'keystone-keystone-3-pro-1-year');
    assert.equal(buildAffiliateClick(SAFEPAL, {}, page())?.product, 'safepal-safepal-s1');
    assert.equal(buildAffiliateClick(COOLWALLET, {}, page({ pathname: '/portofele' }))?.product, 'coolwallet-pro');
    assert.equal(
      buildAffiliateClick('https://trezor.io/trezor-safe-5', { placement: 'wallets' }, page())?.partner,
      'trezor',
    );
    assert.equal(
      buildAffiliateClick('https://tangem.com/en/pricing/?cat=2&sku=TG128X2-B', {}, page())?.partner,
      'tangem',
    );

    const overridden = buildAffiliateClick(BINANCE, { partner: 'OKX', product: 'okx-card', placement: 'cta' }, page());
    assert.equal(overridden?.partner, 'okx');
    assert.equal(overridden?.product, 'okx-card');
    assert.equal(overridden?.placement, 'cta');

    assert.equal(buildAffiliateClick('https://example.com/offer', {}, page()), null);
    assert.equal(buildAffiliateClick('javascript:alert(1)', { partner: 'bybit' }, page()), null);

    const stored = JSON.stringify([ledger, bybit, buildAffiliateClick(REDOTPAY, {}, page()), buildAffiliateClick(BINANCE, {}, page()), buildAffiliateClick(OKX, {}, page()), buildAffiliateClick(COOLWALLET, {}, page()), buildAffiliateClick('https://tangem.com/en/pricing/?cat=2&sku=TG128X2-B', {}, page())]);
    for (const secret of ['9111c54498ec', 'STIRICRYPTO', '35329648', 'kqz74', '77249876', 'yzm5nda', 'TG128X2-B', '?']) {
      assert.equal(stored.includes(secret), false, secret);
    }
  });
});

describe('page, article, session, and landing UTMs', () => {
  it('keeps an article slug only from /stiri/{slug} and a path without query or hash', () => {
    assert.equal(articleSlugFromPath('/stiri/bitcoin-etf'), 'bitcoin-etf');
    assert.equal(articleSlugFromPath('/stiri/bitcoin-etf/'), 'bitcoin-etf');
    assert.equal(articleSlugFromPath('/stiri/Bitcoin'), null);
    assert.equal(articleSlugFromPath('/stiri/foo/bar'), null);
    assert.equal(articleSlugFromPath('/portofele'), null);
    assert.equal(sanitizePagePath('/portofele/?utm=1'), '/portofele');
    assert.equal(sanitizePagePath('/foo?x=1#y'), '/foo');
    assert.equal(sanitizePagePath('https://evil.example'), null);
    assert.equal(sanitizePagePath('/a@b'), null);
    assert.equal(sanitizeReferrer('https://www.google.com/search?q=ledger'), 'https://www.google.com/search');
    assert.equal(sanitizeReferrer('https://user:pass@evil.example/path'), null);
    assert.equal(sanitizeReferrer('not a url'), null);
  });

  it('stores the first landing UTMs and a session uuid', () => {
    const storage = memoryStorage();
    const first = landingUtms('?utm_source=newsletter&utm_medium=email&utm_campaign=march&ignored=1', storage);
    const second = landingUtms('', storage);
    assert.equal(first.utm_source, 'newsletter');
    assert.equal(second.utm_source, 'newsletter');
    assert.equal(second.utm_campaign, 'march');
    assert.equal(JSON.stringify(second).includes('ignored'), false);

    const long = 'x'.repeat(180);
    assert.equal(landingUtms(`?utm_source=${long}`, memoryStorage()).utm_source?.length, 120);

    const created = affiliateSessionId(storage, () => SESSION);
    assert.equal(affiliateSessionId(storage, () => OTHER_SESSION), created);
    assert.equal(created, SESSION);
  });
});

describe('event validation', () => {
  it('accepts view, click, and code_copy only in the SQL shape', () => {
    const view = buildAffiliateView(page({
      referrer: 'https://www.google.com/search?q=ledger',
      utm: { ...emptyUtm(), utm_source: 'google' },
    }));
    assert.equal(view?.event_type, 'view');
    assert.equal(view?.partner, null);
    assert.equal(view?.product, null);
    assert.equal(view?.slot_index, null);
    assert.equal(view?.placement, 'portofele');
    assert.equal(view?.page_path, '/portofele');
    assert.equal(view?.referrer, 'https://www.google.com/search');
    assert.equal(buildAffiliateView(page({ pathname: '/stiri/bitcoin-etf' })), null);

    const copy = buildAffiliateCodeCopy(
      { partner: 'Tangem', product: 'tangem-2-cards', placement: 'portofele', slot: '2' },
      page(),
    );
    assert.equal(copy?.event_type, 'code_copy');
    assert.equal(copy?.partner, 'tangem');
    assert.equal(copy?.product, 'tangem-2-cards');
    assert.equal(copy?.slot_index, 2);
    assert.equal(buildAffiliateCodeCopy({}, page()), null);
    assert.equal(buildAffiliateCodeCopy({ partner: 'tangem', slot: '41' }, page())?.slot_index, null);

    assert.ok(view);
    const click = buildAffiliateClick(LEDGER, { slot: '0' }, page());
    assert.ok(click);
    assert.equal(click?.slot_index, 0);

    assert.equal(parseAffiliateEvent({ ...view, partner: 'ledger' }), null);
    assert.equal(parseAffiliateEvent({ ...click, partner: null }), null);
    assert.equal(parseAffiliateEvent({ ...click, event_type: 'purchase' }), null);
    assert.equal(parseAffiliateEvent({ ...click, session_id: 'not-a-uuid' }), null);
    assert.equal(parseAffiliateEvent({ ...click, page_path: 'https://evil.example' }), null);
    assert.equal(parseAffiliateEvent({ ...click, page_path: '/portofele?x=1' }), null);
    assert.equal(parseAffiliateEvent({ ...click, placement: 'Has Space' }), null);
    assert.equal(parseAffiliateEvent({ ...click, partner: '../ledger' }), null);
    assert.equal(parseAffiliateEvent({ ...click, utm_source: 'x'.repeat(121) }), null);
    assert.equal(parseAffiliateEvent({ ...click, referrer: 'https://example.com/path?q=1' }), null);
    assert.equal(parseAffiliateEvent({ ...click, slot_index: 41 }), null);
    assert.equal(parseAffiliateEvent({ ...view, slot_index: 0 }), null);

    const withExtras = parseAffiliateEvent({
      ...click,
      href: 'https://partner.bybit.eu/b/SECRET',
      email: 'a@b.c',
      ip: '203.0.113.4',
      user_agent: 'Mozilla/5.0',
    });
    const encoded = JSON.stringify(withExtras);
    assert.equal(encoded.includes('SECRET'), false);
    assert.equal(encoded.includes('a@b.c'), false);
    assert.equal(encoded.includes('203.0.113.4'), false);
    assert.equal(encoded.includes('Mozilla'), false);
    assert.deepEqual(Object.keys(affiliateInsertRow(click as AffiliateEvent)).sort(), [
      'article_slug',
      'event_type',
      'page_path',
      'partner',
      'placement',
      'product',
      'referrer',
      'session_id',
      'site',
      'slot_index',
      'utm_campaign',
      'utm_content',
      'utm_medium',
      'utm_source',
      'utm_term',
    ]);
    assert.equal(affiliateInsertRow(click as AffiliateEvent).site, 'stirilecrypto');
  });

  it('keeps the SQL file aligned with the event checks', () => {
    const sql = readFileSync(new URL('../supabase/sc-affiliate-events.sql', import.meta.url), 'utf8');
    assert.match(sql, /CREATE TABLE IF NOT EXISTS public\.sc_affiliate_click_events/);
    assert.match(sql, /event_type IN \('view','click','code_copy'\)/);
    assert.match(sql, /GRANT SELECT, INSERT ON TABLE public\.sc_affiliate_click_events TO service_role/);
    assert.match(sql, /security_invoker = true/);
    assert.match(sql, /No IP, no PII/);
    for (const pattern of Object.values(AFFILIATE_PATTERNS)) {
      assert.equal(sql.includes(pattern), true, pattern);
    }
  });
});

describe('dedupe and delivery', () => {
  it('drops a repeated tuple and caps a session', () => {
    const gate = createAffiliateGate();
    const event = buildAffiliateClick(LEDGER, {}, page());
    assert.ok(event);
    assert.equal(gate.accept(event, 0), 'insert');
    assert.equal(gate.accept(event, 1_000), 'duplicate');
    assert.equal(gate.accept(event, 60_000), 'insert');

    const limited = createAffiliateGate();
    for (let index = 0; index < 30; index += 1) {
      const next = buildAffiliateClick(LEDGER, { placement: `slot-${index}` }, page());
      assert.ok(next);
      assert.equal(limited.accept(next, index), 'insert');
    }
    const overflow = buildAffiliateClick(LEDGER, { placement: 'overflow' }, page());
    assert.ok(overflow);
    assert.equal(limited.accept(overflow, 31), 'limited');
    const other = buildAffiliateClick(LEDGER, { placement: 'overflow' }, page({ sessionId: OTHER_SESSION }));
    assert.ok(other);
    assert.equal(limited.accept(other, 31), 'insert');
  });

  it('prefers sendBeacon and falls back to keepalive fetch', async () => {
    const event = buildAffiliateView(page());
    assert.ok(event);
    let beaconBody = '';
    let fetchInit: RequestInit | undefined;
    deliverAffiliateEvent(event, {
      sendBeacon(url, body) {
        assert.equal(url, AFFILIATE_TRACK_PATH);
        beaconBody = body.type;
        return true;
      },
      fetch() {
        throw new Error('fetch should not run when beacon accepts the payload');
      },
    });
    assert.equal(beaconBody, 'application/json');

    deliverAffiliateEvent(event, {
      sendBeacon() {
        return false;
      },
      fetch(_url, init) {
        fetchInit = init;
        return Promise.resolve(new Response(null, { status: 204 }));
      },
    });
    assert.equal(fetchInit?.method, 'POST');
    assert.equal(fetchInit?.keepalive, true);
    assert.equal(fetchInit?.credentials, 'omit');
  });
});

describe('feature flag', () => {
  it('stays off unless the env value is exactly true', () => {
    const previousServer = process.env.AFFILIATE_TRACKING_ENABLED;
    const previousClient = process.env.NEXT_PUBLIC_AFFILIATE_TRACKING_ENABLED;
    try {
      delete process.env.AFFILIATE_TRACKING_ENABLED;
      delete process.env.NEXT_PUBLIC_AFFILIATE_TRACKING_ENABLED;
      assert.equal(affiliateTrackingEnabled(), false);
      assert.equal(affiliateTrackingClientEnabled(), false);
      process.env.AFFILIATE_TRACKING_ENABLED = 'false';
      process.env.NEXT_PUBLIC_AFFILIATE_TRACKING_ENABLED = '';
      assert.equal(affiliateTrackingEnabled(), false);
      assert.equal(affiliateTrackingClientEnabled(), false);
      process.env.AFFILIATE_TRACKING_ENABLED = ' true ';
      process.env.NEXT_PUBLIC_AFFILIATE_TRACKING_ENABLED = 'TRUE';
      assert.equal(affiliateTrackingEnabled(), true);
      assert.equal(affiliateTrackingClientEnabled(), true);
      const flagsSource = readFileSync(new URL('./flags.ts', import.meta.url), 'utf8');
      assert.match(flagsSource, /process\.env\.NEXT_PUBLIC_AFFILIATE_TRACKING_ENABLED\?\.trim\(\)/);
    } finally {
      restoreEnv('AFFILIATE_TRACKING_ENABLED', previousServer);
      restoreEnv('NEXT_PUBLIC_AFFILIATE_TRACKING_ENABLED', previousClient);
    }
  });

  it('does not touch the network while the client flag is off', () => {
    const previousClient = process.env.NEXT_PUBLIC_AFFILIATE_TRACKING_ENABLED;
    const originalFetch = globalThis.fetch;
    let called = false;
    delete process.env.NEXT_PUBLIC_AFFILIATE_TRACKING_ENABLED;
    globalThis.fetch = (() => {
      called = true;
      return Promise.resolve(new Response(null, { status: 204 }));
    }) as typeof fetch;
    try {
      trackAffiliateClick({ href: LEDGER, dataset: {} } as unknown as HTMLAnchorElement);
      trackAffiliateView();
      trackAffiliateCodeCopy({ dataset: { partner: 'tangem' } } as unknown as HTMLElement);
      assert.equal(called, false);
    } finally {
      globalThis.fetch = originalFetch;
      restoreEnv('NEXT_PUBLIC_AFFILIATE_TRACKING_ENABLED', previousClient);
    }
  });

  it('returns 204 without writing when the server flag is off or Supabase env is missing', async () => {
    const click = buildAffiliateClick(LEDGER, {}, page());
    assert.ok(click);
    resetAffiliateGateForTests();

    const disabled = await postAffiliate(click, undefined);
    assert.equal(disabled, 204);

    const missingEnv = await postAffiliate(click, 'true');
    assert.equal(missingEnv, 204);

    const invalid = await postAffiliate({ ...click, event_type: 'purchase' }, 'true');
    assert.equal(invalid, 400);

    const shaped = await postAffiliate({ ...click, event_type: 'view', partner: 'ledger' }, 'true');
    assert.equal(shaped, 400);
  });
});

async function postAffiliate(body: unknown, flag: string | undefined): Promise<number> {
  const previousFlag = process.env.AFFILIATE_TRACKING_ENABLED;
  const previousUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const previousKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (flag === undefined) delete process.env.AFFILIATE_TRACKING_ENABLED;
  else process.env.AFFILIATE_TRACKING_ENABLED = flag;
  process.env.NEXT_PUBLIC_SUPABASE_URL = '';
  process.env.SUPABASE_SERVICE_ROLE_KEY = '';
  try {
    const response = await POST(
      new NextRequest('http://localhost/api/track/affiliate', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      }),
    );
    return response.status;
  } finally {
    restoreEnv('AFFILIATE_TRACKING_ENABLED', previousFlag);
    restoreEnv('NEXT_PUBLIC_SUPABASE_URL', previousUrl);
    restoreEnv('SUPABASE_SERVICE_ROLE_KEY', previousKey);
  }
}

function restoreEnv(name: 'AFFILIATE_TRACKING_ENABLED' | 'NEXT_PUBLIC_AFFILIATE_TRACKING_ENABLED' | 'NEXT_PUBLIC_SUPABASE_URL' | 'SUPABASE_SERVICE_ROLE_KEY', previous: string | undefined) {
  if (previous === undefined) delete process.env[name];
  else process.env[name] = previous;
}
