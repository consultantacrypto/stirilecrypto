import { Suspense, type ReactNode } from 'react';
import HeroMoodQuery from '@/components/HeroMoodQuery';
import { HERO_MOOD_BOOT, type HeroMood } from '@/lib/hero-mood';
import styles from './home-hero.module.css';

/**
 * Atmosphere behind the existing slogan. The slogan, heading, and links
 * are passed through unchanged. The field is decorative.
 */
export default function HomeHero({ mood, children }: { mood: HeroMood; children: ReactNode }) {
  return (
    <>
      <Suspense fallback={null}>
        <HeroMoodQuery />
      </Suspense>
      <div className={styles.stage} data-hero-mood={mood} data-hero-source={mood} suppressHydrationWarning>
        <script dangerouslySetInnerHTML={{ __html: HERO_MOOD_BOOT }} />
        <div className={styles.field} aria-hidden="true">
          <div className={styles.wash} />
          <svg className={styles.flow} viewBox="0 0 1200 180" preserveAspectRatio="none" focusable="false">
            <g className={styles.drift}>
              <path
                className={styles.fill}
                d="M0 132 C 180 128, 260 108, 380 104 S 600 120, 740 90 S 980 58, 1200 46 L 1200 180 L 0 180 Z"
              />
              <path
                className={styles.lineSoft}
                d="M0 150 C 200 148, 320 136, 460 132 S 700 142, 860 120 S 1040 98, 1200 86"
              />
              <path
                className={styles.line}
                d="M0 132 C 180 128, 260 108, 380 104 S 600 120, 740 90 S 980 58, 1200 46"
              />
              <path
                className={styles.lineSoft}
                d="M0 112 C 210 108, 320 82, 470 74 S 720 98, 880 60 S 1060 36, 1200 24"
              />
              <circle className={styles.spark} cx="220" cy="118" r="2.2" />
              <circle className={styles.spark} cx="520" cy="108" r="1.7" />
              <circle className={styles.spark} cx="790" cy="78" r="2" />
              <circle className={styles.spark} cx="1040" cy="50" r="1.6" />
            </g>
          </svg>
          <div className={styles.scrim} />
        </div>
        <div className={styles.copy}>{children}</div>
      </div>
    </>
  );
}
