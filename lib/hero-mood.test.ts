import assert from 'node:assert/strict';
import vm from 'node:vm';
import { describe, it } from 'node:test';
import { marketToneFromChange } from './market-tone';
import {
  HERO_MOOD_BOOT,
  HERO_MOOD_DEFAULT,
  heroMoodFromChange,
  heroMoodFromQuery,
} from './hero-mood';

function forceAfterBoot(search: string): Map<string, string> {
  const attrs = new Map<string, string>();
  const stage = {
    setAttribute(name: string, value: string) {
      attrs.set(name, value);
    },
  };
  const context = vm.createContext({
    URLSearchParams,
    location: { search },
    document: { currentScript: { parentElement: stage } },
  });
  vm.runInContext(HERO_MOOD_BOOT, context);
  return attrs;
}

describe('homepage hero mood', () => {
  it('follows the Bitcoin day, and treats a missing day as the safe default', () => {
    assert.equal(HERO_MOOD_DEFAULT, 'bullish');
    assert.equal(heroMoodFromChange(null), 'bullish');
    assert.equal(heroMoodFromChange(Number.NaN), 'bullish');
    assert.equal(heroMoodFromChange(Number.POSITIVE_INFINITY), 'bullish');
    assert.equal(heroMoodFromChange(0), marketToneFromChange(0));
    assert.equal(heroMoodFromChange(2.4), 'bullish');
    assert.equal(heroMoodFromChange(-0.01), 'bearish');
  });

  it('accepts only the preview query values', () => {
    assert.equal(heroMoodFromQuery('bull'), 'bullish');
    assert.equal(heroMoodFromQuery('bear'), 'bearish');
    assert.equal(heroMoodFromQuery('bullish'), null);
    assert.equal(heroMoodFromQuery('Bear'), null);
    assert.equal(heroMoodFromQuery(''), null);
    assert.equal(heroMoodFromQuery(null), null);
    assert.equal(heroMoodFromQuery(undefined), null);
  });

  it('applies the preview query before paint and ignores anything else', () => {
    assert.equal(forceAfterBoot('?hero=bull').get('data-hero-mood'), 'bullish');
    assert.equal(forceAfterBoot('?hero=bull').get('data-hero-known'), 'true');
    assert.equal(forceAfterBoot('?hero=bear').get('data-hero-mood'), 'bearish');
    assert.equal(forceAfterBoot('?hero=bear&utm_source=x').get('data-hero-mood'), 'bearish');
    assert.equal(forceAfterBoot('?hero=bullish').get('data-hero-mood'), undefined);
    assert.equal(forceAfterBoot('').size, 0);
    assert.equal(forceAfterBoot('?x=1').size, 0);
  });
});
