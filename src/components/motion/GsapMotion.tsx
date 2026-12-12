'use client';

import { createContext, useContext, useEffect, useRef, type ReactNode } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

let registered = false;
function ensureGsap() {
  if (!registered && typeof window !== 'undefined') {
    gsap.registerPlugin(ScrollTrigger);
    registered = true;
  }
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return true;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

type GsapConfig = {
  enabled: boolean;
  introAnimation: boolean;
};

const GsapContext = createContext<GsapConfig>({
  enabled: true,
  introAnimation: true,
});

export function GsapProvider({
  enabled = true,
  introAnimation = true,
  children,
}: GsapConfig & { children: ReactNode }) {
  return (
    <GsapContext.Provider value={{ enabled, introAnimation }}>{children}</GsapContext.Provider>
  );
}

export function useGsapConfig() {
  return useContext(GsapContext);
}

/**
 * GSAP entrance & ambient mesh choreography for the Hero section.
 * Animates only compositor properties (transform, opacity) and respects
 * prefers-reduced-motion as well as CMS themeRuntime.settings.enableAnimations.
 */
export function GsapHero({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLElement>(null);
  const { enabled, introAnimation } = useGsapConfig();

  useEffect(() => {
    if (!enabled || !introAnimation || prefersReducedMotion() || !ref.current) return;
    ensureGsap();
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });

      const eyebrow = ref.current?.querySelector('[data-gsap="hero-eyebrow"]');
      const logo = ref.current?.querySelector('[data-gsap="hero-logo"]');
      const title = ref.current?.querySelector('[data-gsap="hero-title"]');
      const actions = ref.current?.querySelector('[data-gsap="hero-actions"]');
      const media = ref.current?.querySelector('[data-gsap="hero-media"]');

      if (logo) {
        tl.from(logo, { y: 12, opacity: 0, duration: 0.35, clearProps: 'transform,opacity' }, 0);
      }
      if (eyebrow) {
        tl.from(
          eyebrow,
          { y: 12, opacity: 0, duration: 0.36, clearProps: 'transform,opacity' },
          0.04,
        );
      }
      if (title) {
        tl.from(
          title,
          { y: 20, opacity: 0, duration: 0.48, clearProps: 'transform,opacity' },
          0.08,
        );
      }
      if (actions) {
        tl.from(
          actions,
          { y: 14, opacity: 0, duration: 0.4, clearProps: 'transform,opacity' },
          0.18,
        );
      }
      if (media) {
        tl.from(
          media,
          { y: 24, opacity: 0, scale: 0.985, duration: 0.56, clearProps: 'transform,opacity' },
          0.22,
        );
      }
    }, ref);

    return () => ctx.revert();
  }, [enabled, introAnimation]);

  return (
    <section ref={ref} className={className}>
      {children}
    </section>
  );
}

/**
 * GSAP ScrollTrigger reveal for content sections and staggered card grids.
 * Uses `immediateRender: false` so content is always visible without JS or
 * before ScrollTrigger mounts, and fires `once: true` for crisp corporate restraint.
 */
export function GsapSection({
  children,
  className,
  staggerSelector = '[data-gsap-item]',
}: {
  children: ReactNode;
  className?: string;
  staggerSelector?: string;
}) {
  const ref = useRef<HTMLElement>(null);
  const { enabled } = useGsapConfig();

  useEffect(() => {
    if (!enabled || prefersReducedMotion() || !ref.current) return;
    ensureGsap();
    const ctx = gsap.context(() => {
      const heading = ref.current?.querySelector('[data-gsap="section-heading"]');
      const items = ref.current?.querySelectorAll(staggerSelector);

      if (heading) {
        gsap.from(heading, {
          y: 16,
          opacity: 0,
          duration: 0.42,
          ease: 'power3.out',
          immediateRender: false,
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: ref.current,
            start: 'top 90%',
            once: true,
          },
        });
      }

      if (items && items.length > 0) {
        gsap.from(items, {
          y: 18,
          opacity: 0,
          duration: 0.42,
          stagger: 0.06,
          ease: 'power3.out',
          immediateRender: false,
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: ref.current,
            start: 'top 86%',
            once: true,
          },
        });
      }
    }, ref);

    return () => ctx.revert();
  }, [enabled, staggerSelector]);

  return (
    <section ref={ref} className={className}>
      {children}
    </section>
  );
}

/**
 * GSAP entrance animation for header chrome or floating surfaces.
 */
export function GsapFadeIn({
  children,
  className,
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const { enabled } = useGsapConfig();

  useEffect(() => {
    if (!enabled || prefersReducedMotion() || !ref.current) return;
    ensureGsap();
    const ctx = gsap.context(() => {
      gsap.from(ref.current, {
        y: 12,
        opacity: 0,
        duration: 0.36,
        delay,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      });
    }, ref);
    return () => ctx.revert();
  }, [enabled, delay]);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
