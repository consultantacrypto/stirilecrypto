import type { AffiliateEvent } from '@/lib/affiliate-events';

const DEDUPE_MS = 60_000;
const WINDOW_MS = 60_000;
const MAX_PER_SESSION = 30;
const GLOBAL_MAX = 500;

export type AffiliateGateDecision = 'insert' | 'duplicate' | 'limited';

export function createAffiliateGate() {
  const recent = new Map<string, number>();
  const hits = new Map<string, number[]>();
  let globalStart = 0;
  let globalCount = 0;

  function prune(now: number) {
    if (recent.size < 2000) return;
    for (const [key, at] of recent) {
      if (now - at >= DEDUPE_MS) recent.delete(key);
    }
    for (const [id, stamps] of hits) {
      const kept = stamps.filter((at) => now - at < WINDOW_MS);
      if (kept.length === 0) hits.delete(id);
      else hits.set(id, kept);
    }
  }

  return {
    reset() {
      recent.clear();
      hits.clear();
      globalStart = 0;
      globalCount = 0;
    },
    accept(event: AffiliateEvent, now = Date.now()): AffiliateGateDecision {
      prune(now);
      if (now - globalStart >= WINDOW_MS) {
        globalStart = now;
        globalCount = 0;
      }
      if (globalCount >= GLOBAL_MAX) return 'limited';

      const key = [
        event.session_id,
        event.event_type,
        event.placement,
        event.partner ?? '',
        event.product ?? '',
        event.article_slug ?? '',
      ].join('\n');
      const last = recent.get(key);
      if (last !== undefined && now - last < DEDUPE_MS) return 'duplicate';

      const stamps = (hits.get(event.session_id) ?? []).filter((at) => now - at < WINDOW_MS);
      if (stamps.length >= MAX_PER_SESSION) {
        hits.set(event.session_id, stamps);
        return 'limited';
      }

      stamps.push(now);
      hits.set(event.session_id, stamps);
      recent.set(key, now);
      globalCount += 1;
      return 'insert';
    },
  };
}

const sharedGate = createAffiliateGate();

export function takeAffiliateEvent(event: AffiliateEvent, now = Date.now()): AffiliateGateDecision {
  return sharedGate.accept(event, now);
}

export function resetAffiliateGateForTests(): void {
  sharedGate.reset();
}
