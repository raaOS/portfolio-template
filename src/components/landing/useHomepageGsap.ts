'use client';

import { useEffect } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger);
}

interface UseHomepageGsapOptions {
  rootRef: React.RefObject<HTMLDivElement | null>;
  /** false = berada di panel sheet single-page (tidak ada scroll window). */
  enabled?: boolean;
}

/**
 * Orkestrasi GSAP ScrollTrigger pada homepage storefront — murni gerak
 * geometris tegas tanpa efek kabut/shadow putih (`opacity` tetap penuh 1):
 * 1. Garis pemisah section tergambar dari kiri ke kanan (`scaleX: 0 -> 1`)
 * 2. Judul masked slide-up (`y: 44 -> 0`, `clipPath`)
 * 3. Panel utama zoom-in reversible mengikuti scroll (`scale: 0.94 -> 1`, `y: 44 -> 0`, `scrub: 0.5`)
 * 4. Kinetic stagger pada kartu jaminan, node pipeline, perbandingan, & FAQ (`y: 40 -> 0`, `scale: 0.97 -> 1`)
 * 5. Parallax desktop (`±32px`) & pengisian meteran kuota 10 GB (`scaleX: 0 -> 1`)
 */
export function useHomepageGsap({ rootRef, enabled = true }: UseHomepageGsapOptions) {
  useEffect(() => {
    const root = rootRef.current;
    if (!enabled || !root || typeof window === 'undefined') return;

    ScrollTrigger.config({ ignoreMobileResize: true });

    const mm = gsap.matchMedia();

    mm.add('(prefers-reduced-motion: no-preference)', () => {
      // 1a. Garis pemisah section tergambar tegas dari kiri ke kanan
      const rules = gsap.utils.toArray<HTMLElement>('[data-gsap="rule"]', root);
      rules.forEach((rule) => {
        gsap.fromTo(
          rule,
          { scaleX: 0, transformOrigin: 'left center' },
          {
            scaleX: 1,
            duration: 0.85,
            ease: 'power4.out',
            force3D: true,
            scrollTrigger: {
              trigger: rule,
              start: 'top 92%',
              toggleActions: 'play none none reverse',
            },
          }
        );
      });

      // 1b. Masked Heading Reveal — naik tegas dari balik garis potong (tanpa pudar putih)
      const headings = gsap.utils.toArray<HTMLElement>('[data-gsap="mask-heading"]', root);
      headings.forEach((heading) => {
        gsap.fromTo(
          heading,
          { y: 44, clipPath: 'inset(0% 0% 42% 0%)' },
          {
            y: 0,
            clipPath: 'inset(0% 0% 0% 0%)',
            duration: 0.8,
            ease: 'power4.out',
            force3D: true,
            scrollTrigger: {
              trigger: heading,
              start: 'top 88%',
              toggleActions: 'play none none reverse',
            },
          }
        );
      });

      // 1c. Subcopy naik mengikuti judul (tanpa pudar putih)
      const subs = gsap.utils.toArray<HTMLElement>('[data-gsap="subcopy"]', root);
      subs.forEach((sub) => {
        gsap.fromTo(
          sub,
          { y: 26 },
          {
            y: 0,
            duration: 0.72,
            delay: 0.06,
            ease: 'power3.out',
            force3D: true,
            scrollTrigger: {
              trigger: sub,
              start: 'top 90%',
              toggleActions: 'play none none reverse',
            },
          }
        );
      });

      // 2. Reversible Panel Zoom-In (1:1 mengikuti scroll, opacity penuh 1 tanpa kabut)
      const curtains = gsap.utils.toArray<HTMLElement>('[data-gsap="curtain"]', root);
      curtains.forEach((el) => {
        gsap.fromTo(
          el,
          {
            y: 48,
            scale: 0.94,
            clipPath: 'inset(8% 0% 0% 0% round 14px)',
          },
          {
            y: 0,
            scale: 1,
            clipPath: 'inset(0% 0% 0% 0% round 14px)',
            ease: 'none',
            force3D: true,
            scrollTrigger: {
              trigger: el,
              start: 'top 94%',
              end: 'top 46%',
              scrub: 0.5,
            },
          }
        );
      });

      // 3. Meteran kuota 10 GB terisi penuh via GPU scaleX
      const meters = gsap.utils.toArray<HTMLElement>('[data-gsap="meter-fill"]', root);
      meters.forEach((meter) => {
        gsap.fromTo(
          meter,
          { scaleX: 0, transformOrigin: 'left center' },
          {
            scaleX: 1,
            duration: 0.95,
            ease: 'power3.out',
            force3D: true,
            scrollTrigger: {
              trigger: meter,
              start: 'top 90%',
              toggleActions: 'play none none reverse',
            },
          }
        );
      });

      // 4. Kinetic Swiss Grid Stagger (gerak tegas tanpa kabut opacity)
      const grids = gsap.utils.toArray<HTMLElement>('[data-gsap="swiss-grid"]', root);
      grids.forEach((grid) => {
        const items = gsap.utils.toArray<HTMLElement>('[data-gsap="swiss-item"]', grid);
        if (items.length === 0) return;
        gsap.fromTo(
          items,
          { y: 40, scale: 0.97 },
          {
            y: 0,
            scale: 1,
            duration: 0.68,
            stagger: 0.09,
            ease: 'power3.out',
            force3D: true,
            scrollTrigger: {
              trigger: grid,
              start: 'top 86%',
              toggleActions: 'play none none reverse',
            },
          }
        );
      });
    });

    // Depth Parallax halus pada blok visual utama — khusus desktop >=1024px
    mm.add('(min-width: 1024px) and (prefers-reduced-motion: no-preference)', () => {
      const parallaxes = gsap.utils.toArray<HTMLElement>('[data-gsap="parallax"]', root);
      parallaxes.forEach((el) => {
        gsap.fromTo(
          el,
          { y: 30 },
          {
            y: -30,
            ease: 'none',
            force3D: true,
            scrollTrigger: {
              trigger: el,
              start: 'top bottom',
              end: 'bottom top',
              scrub: 0.65,
            },
          }
        );
      });
    });

    return () => {
      mm.revert();
    };
  }, [rootRef, enabled]);
}
