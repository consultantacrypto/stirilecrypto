import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { heroTimeAgo } from './hero-time';

const NOW = Date.parse('2026-12-14T12:00:00.000Z');

describe('hero relative time', () => {
  it('speaks Romanian and falls back to the calendar after a week', () => {
    assert.equal(heroTimeAgo(null, NOW), null);
    assert.equal(heroTimeAgo('not-a-date', NOW), null);
    assert.equal(heroTimeAgo(new Date(NOW + 60_000).toISOString(), NOW), null);
    assert.equal(heroTimeAgo(new Date(NOW - 10_000).toISOString(), NOW), 'chiar acum');
    assert.equal(heroTimeAgo(new Date(NOW - 60_000).toISOString(), NOW), 'acum 1 minut');
    assert.equal(heroTimeAgo(new Date(NOW - 5 * 60_000).toISOString(), NOW), 'acum 5 minute');
    assert.equal(heroTimeAgo(new Date(NOW - 21 * 60_000).toISOString(), NOW), 'acum 21 de minute');
    assert.equal(heroTimeAgo(new Date(NOW - 60 * 60_000).toISOString(), NOW), 'acum 1 oră');
    assert.equal(heroTimeAgo(new Date(NOW - 3 * 60 * 60_000).toISOString(), NOW), 'acum 3 ore');
    assert.equal(heroTimeAgo(new Date(NOW - 24 * 60 * 60_000).toISOString(), NOW), 'acum 1 zi');
    assert.equal(heroTimeAgo(new Date(NOW - 6 * 24 * 60 * 60_000).toISOString(), NOW), 'acum 6 zile');
    assert.equal(heroTimeAgo(new Date(NOW - 8 * 24 * 60 * 60_000).toISOString(), NOW), null);
  });
});
