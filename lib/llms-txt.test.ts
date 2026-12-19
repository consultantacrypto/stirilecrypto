import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import robots, { AI_CITATION_BOTS, BLOCKED_AI_BOTS, PRIVATE_PATHS } from '../app/robots';
import { PERSON_AUTHORS } from './authors';
import { SITE_FEED_URL, SITE_NAME, SITE_NEWS_SITEMAP_URL, SITE_SITEMAP_URL, SITE_URL } from './json-ld';
import { buildLlmsTxt } from './llms-txt';
import { SITE_OPERATOR } from './operator';

describe('robots.txt AI crawlers', () => {
  it('lets citation crawlers use the same public paths as * and keeps CCBot blocked', () => {
    const document = robots();
    const rules = Array.isArray(document.rules) ? document.rules : [document.rules];

    const wildcard = rules.find((rule) => rule.userAgent === '*');
    assert.ok(wildcard);
    assert.equal(wildcard.allow, '/');
    assert.deepEqual(wildcard.disallow, [...PRIVATE_PATHS]);

    for (const bot of AI_CITATION_BOTS) {
      const rule = rules.find((entry) => entry.userAgent === bot);
      assert.ok(rule, `${bot} should have an explicit robots rule`);
      assert.equal(rule.allow, '/');
      assert.deepEqual(rule.disallow, [...PRIVATE_PATHS]);
      assert.notDeepEqual(rule.disallow, ['/']);
    }

    for (const bot of BLOCKED_AI_BOTS) {
      const rule = rules.find((entry) => entry.userAgent === bot);
      assert.ok(rule, `${bot} should stay blocked`);
      assert.deepEqual(rule.disallow, ['/']);
    }

    assert.deepEqual(document.sitemap, [SITE_SITEMAP_URL, SITE_NEWS_SITEMAP_URL]);
  });
});

describe('llms.txt', () => {
  it('publishes the Romanian citation file from real site copy and routes', () => {
    const text = buildLlmsTxt();

    assert.match(text, new RegExp(`^# ${SITE_NAME}\\n`));
    assert.match(text, /publicație online din România/);
    assert.match(text, /Nu inventăm cifre de audiență/);
    assert.equal(text.includes('cititori unici'), false);
    assert.match(text, new RegExp(`Adresa oficială: ${SITE_URL}`));
    assert.match(text, /^## Secțiuni$/m);
    assert.match(text, /^## De reținut$/m);
    assert.match(text, /^## Contact$/m);
    assert.match(text, new RegExp(`${SITE_URL}/stiri/\\{slug\\}`));
    assert.match(text, new RegExp(SITE_SITEMAP_URL));
    assert.match(text, new RegExp(SITE_NEWS_SITEMAP_URL));
    assert.match(text, new RegExp(SITE_FEED_URL));
    assert.match(text, new RegExp(SITE_OPERATOR.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    assert.match(text, new RegExp(SITE_OPERATOR.address.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    assert.match(text, /Publicitate și afiliere/);
    assert.match(text, new RegExp(`${SITE_URL}/contact`));
    assert.match(text, new RegExp(`${SITE_URL}/politica-editoriala`));
    assert.match(text, new RegExp(`${SITE_URL}/despre`));

    for (const author of PERSON_AUTHORS) {
      assert.match(text, new RegExp(`${SITE_URL}${author.path}`));
    }

    assert.equal(text.includes('/admin'), false);
    assert.equal(text.includes('/api/'), false);
    assert.equal(text.includes('Trezor'), false);
    assert.equal(text.includes('Tangem'), false);
  });
});
