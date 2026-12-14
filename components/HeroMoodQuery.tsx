'use client';

import { useSearchParams } from 'next/navigation';
import { useLayoutEffect } from 'react';
import { heroMoodFromQuery } from '@/lib/hero-mood';

const STAGE = '[data-hero-source]';

function applyHeroQuery() {
  const stage = document.querySelector(STAGE);
  if (!stage) return;
  const forced = heroMoodFromQuery(new URLSearchParams(window.location.search).get('hero'));
  const source = stage.getAttribute('data-hero-source');
  stage.setAttribute('data-hero-mood', forced ?? source ?? 'bullish');
}

/** Keeps `?hero=bull|bear` applied after hydration and client navigations. */
export default function HeroMoodQuery() {
  const hero = useSearchParams().get('hero');

  useLayoutEffect(() => {
    applyHeroQuery();
    return () => {
      const stage = document.querySelector(STAGE);
      const source = stage?.getAttribute('data-hero-source');
      if (stage && source) stage.setAttribute('data-hero-mood', source);
    };
  }, [hero]);

  return null;
}
