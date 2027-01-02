/**
 * Site search (/cauta) and GA4.
 *
 * GA4 enhanced measurement records the GET search form as form_submit (and form_start),
 * which dashboards can misread as a lead form. This inline script runs before gtag.js
 * (lazyOnload) and listens on window in the capture phase:
 *  - stops the search form's submit event from reaching Google's listener, so no form_submit.
 *    The default action is not cancelled, so the browser still navigates to /cauta?q=...
 *  - on the results page (/cauta?q=...), sends the recommended GA4 search event with
 *    search_term, once per results URL. It is sent from the results page, not during submit,
 *    because gtag batches hits and a hit queued during submit is lost when the page unloads.
 *    gtag is lazyOnload, so the script waits for it (up to ~15 s).
 * Enhanced measurement still records view_search_results on the results page.
 * Only the search form is matched (GET, action path /cauta, field q); other forms are untouched.
 * Events are sent only when window.__SC_VERCEL_ENV === 'production', like the rest of the site.
 */
export const SEARCH_FORM_TRACKING_SCRIPT = [
  "(function(){",
  "if(window.__SC_SEARCH_TRACKING__)return;",
  "window.__SC_SEARCH_TRACKING__=true;",
  "function isSearchForm(form){",
  "if(!form||form.tagName!=='FORM')return false;",
  "var method=(form.getAttribute('method')||'get').toLowerCase();",
  "if(method!=='get')return false;",
  "var path;",
  "try{path=new URL(form.getAttribute('action')||'',window.location.href).pathname;}catch(e){return false;}",
  "if(path!=='/cauta')return false;",
  "return !!form.querySelector('[name=\"q\"]');",
  "}",
  "window.addEventListener('submit',function(event){",
  "if(!isSearchForm(event.target))return;",
  "event.stopImmediatePropagation();",
  "},true);",
  "function sendSearch(){",
  "if(window.__SC_VERCEL_ENV!=='production')return;",
  "if(window.location.pathname!=='/cauta')return;",
  "var term='';",
  "try{term=(new URLSearchParams(window.location.search).get('q')||'').trim().slice(0,100);}catch(e){return;}",
  "if(!term)return;",
  "var key=window.location.pathname+window.location.search;",
  "if(window.__SC_SEARCH_SENT__===key)return;",
  "window.__SC_SEARCH_SENT__=key;",
  "var tries=0;",
  "(function wait(){",
  "if(typeof window.gtag==='function'){window.gtag('event','search',{search_term:term});return;}",
  "if(++tries<60)setTimeout(wait,250);",
  "})();",
  "}",
  "if(document.readyState==='loading'){document.addEventListener('DOMContentLoaded',sendSearch);}else{sendSearch();}",
  "})();",
].join("");
