'use client';

import { useSearchParams } from 'next/navigation';
import { useLayoutEffect } from 'react';
import { heroMoodFromQuery } from '@/lib/hero-mood';

const STAGE = '[data-hero-source]';

function applyHeroQuery() {
  const stage = document.querySelector(STAGE);
  if (!stage) return;
  const forced = heroMoodFromQuery(new URLSearchParams(window.location.search).get('hero'));
  if (forced) {
    stage.setAttribute('data-hero-mood', forced);
    stage.setAttribute('data-hero-known', 'true');
    return;
  }
  const source = stage.getAttribute('data-hero-source');
  const known = stage.getAttribute('data-hero-known-source');
  if (source) stage.setAttribute('data-hero-mood', source);
  if (known) stage.setAttribute('data-hero-known', known);
}

/** Keeps `?hero=bull|bear` applied after hydration and client navigations. */
export default function HeroMoodQuery() {
  const hero = useSearchParams().get('hero');

  useLayoutEffect(() => {
    applyHeroQuery();
    return () => {
      const stage = document.querySelector(STAGE);
      if (!stage) return;
      const source = stage.getAttribute('data-hero-source');
      const known = stage.getAttribute('data-hero-known-source');
      if (source) stage.setAttribute('data-hero-mood', source);
      if (known) stage.setAttribute('data-hero-known', known);
    };
  }, [hero]);

  return null;
}
