'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { useScrollTracking, useTimeOnPageTracking } from '@/hooks/useAnalytics';
import {
  captureLandingUtms,
  trackAffiliateClick,
  trackAffiliateCodeCopy,
  trackAffiliateView,
} from '@/lib/affiliate-events';
import { trackEvent } from '@/lib/analytics';
import { affiliateTrackingClientEnabled } from '@/lib/flags';
import { classifyOutbound, gaParam, outboundPlacement } from '@/lib/outbound-clicks';

/** Client-side engagement tracking mounted from the root layout. */
export default function AnalyticsTracker() {
  const pathname = usePathname();
  const portofeleViewSent = useRef(false);
  useScrollTracking();
  useTimeOnPageTracking();

  useEffect(() => {
    if (!affiliateTrackingClientEnabled()) return;
    captureLandingUtms();
  }, []);

  useEffect(() => {
    if (pathname !== '/portofele' && pathname !== '/portofele/') {
      portofeleViewSent.current = false;
      return;
    }
    if (!affiliateTrackingClientEnabled()) return;
    if (portofeleViewSent.current) return;
    portofeleViewSent.current = true;
    trackAffiliateView();
  }, [pathname]);

  useEffect(() => {
    function onClick(event: MouseEvent) {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const copyControl = target.closest('[data-affiliate-event="code_copy"]');
      if (copyControl instanceof HTMLElement) {
        trackAffiliateCodeCopy(copyControl);
      }
      const anchor = target.closest('a');
      if (!(anchor instanceof HTMLAnchorElement)) return;
      const kind = classifyOutbound(anchor.href, anchor.getAttribute('rel'));
      if (!kind) return;
      trackEvent(kind === 'consultancy' ? 'consultancy_click' : 'affiliate_click', {
        link: gaParam(anchor.href),
        placement: outboundPlacement(anchor.dataset.placement, anchor.href, window.location.pathname),
      });
      if (kind === 'affiliate' && !(copyControl instanceof HTMLElement)) {
        trackAffiliateClick(anchor);
      }
    }

    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, []);

  return null;
}
