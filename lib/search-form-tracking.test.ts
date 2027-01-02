import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { SEARCH_FORM_TRACKING_SCRIPT } from './search-form-tracking';

describe('search form tracking script', () => {
  it('is valid JavaScript', () => {
    assert.doesNotThrow(() => new Function(SEARCH_FORM_TRACKING_SCRIPT));
  });

  it('listens for submit on window in the capture phase and stops it for the search form', () => {
    assert.match(SEARCH_FORM_TRACKING_SCRIPT, /window\.addEventListener\('submit',function\(event\)\{/);
    assert.match(SEARCH_FORM_TRACKING_SCRIPT, /event\.stopImmediatePropagation\(\);/);
    assert.match(SEARCH_FORM_TRACKING_SCRIPT, /\},true\);/);
  });

  it('does not cancel the native navigation', () => {
    assert.doesNotMatch(SEARCH_FORM_TRACKING_SCRIPT, /preventDefault/);
  });

  it('sends the GA4 search event with search_term only in production', () => {
    assert.match(SEARCH_FORM_TRACKING_SCRIPT, /gtag\('event','search',\{search_term:term\}\)/);
    assert.match(SEARCH_FORM_TRACKING_SCRIPT, /__SC_VERCEL_ENV!=='production'/);
  });

  it('matches only the GET /cauta form with a q field', () => {
    assert.match(SEARCH_FORM_TRACKING_SCRIPT, /path!=='\/cauta'/);
    assert.match(SEARCH_FORM_TRACKING_SCRIPT, /method!=='get'/);
    assert.match(SEARCH_FORM_TRACKING_SCRIPT, /\[name="q"\]/);
  });
});
