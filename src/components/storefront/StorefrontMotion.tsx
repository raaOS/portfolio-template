'use client';

import type { CSSProperties, ReactNode } from 'react';
import { motion, useReducedMotion, useScroll, useSpring } from 'motion/react';

export const SF_EASE = [0.22, 1, 0.36, 1] as const;

const REVEAL_VIEWPORT = {
  once: true,
  amount: 'some' as const,
  margin: '0px 0px -72px 0px',
};

/** Garis progres scroll tipis di tepi atas layar agar halaman terasa responsif saat di-scroll. */
export function StorefrontScrollProgress() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 220,
    damping: 32,
    restDelta: 0.001,
  });

  // Jangan sembunyikan lewat `useReducedMotion()` di sini: nilainya berbeda
  // antara SSR (null) dan render klien pertama (true) sehingga memicu
  // hydration mismatch. Elemen selalu dirender; CSS `@media
  // (prefers-reduced-motion: reduce)` di globals.css yang menyembunyikannya.
  return (
    <motion.div
      aria-hidden="true"
      className="sf-scroll-progress"
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        height: 3,
        zIndex: 40,
        transformOrigin: '0% 50%',
        backgroundColor: '#1E45FB',
        scaleX,
        pointerEvents: 'none',
      }}
    />
  );
}

export function Reveal({
  children,
  delay = 0,
  y = 18,
  immediate = false,
  className,
}: {
  children: ReactNode;
  delay?: number;
  y?: number;
  immediate?: boolean;
  className?: string;
}) {
  const reduced = useReducedMotion();
  // Penting (anti hidden-at-rest & SSR-safe): konten selalu opacity: 1 di
  // server & client (tanpa layar kosong bila JS/reduced-motion aktif), dan
  // hanya meluncur halus secara vertikal. Boolean(reduced) menyamakan hasil
  // awal SSR (null -> false) dan client normal (false) agar bebas hydration mismatch.
  const disableMotion = Boolean(reduced);
  const hidden = { opacity: 1, y };
  const visible = { opacity: 1, y: 0 };

  if (immediate) {
    return (
      <motion.div
        className={className}
        initial={disableMotion ? false : hidden}
        animate={visible}
        transition={{ duration: disableMotion ? 0 : 0.45, delay: disableMotion ? 0 : delay, ease: SF_EASE }}
      >
        {children}
      </motion.div>
    );
  }

  return (
    <motion.div
      className={className}
      initial={disableMotion ? false : hidden}
      whileInView={visible}
      viewport={REVEAL_VIEWPORT}
      transition={{ duration: disableMotion ? 0 : 0.48, delay: disableMotion ? 0 : delay, ease: SF_EASE }}
    >
      {children}
    </motion.div>
  );
}

/** Kontainer stagger: memunculkan setiap `RevealItem` di dalamnya berurutan halus saat masuk layar. */
export function RevealGroup({
  children,
  className,
  stagger = 0.06,
  delayChildren = 0.02,
  style,
}: {
  children: ReactNode;
  className?: string;
  stagger?: number;
  delayChildren?: number;
  style?: CSSProperties;
}) {
  const reduced = useReducedMotion();
  const disableMotion = Boolean(reduced);
  return (
    <motion.div
      className={className}
      style={style}
      initial={disableMotion ? false : 'hidden'}
      whileInView="visible"
      viewport={REVEAL_VIEWPORT}
      variants={{
        hidden: {},
        visible: {
          transition: {
            staggerChildren: disableMotion ? 0 : stagger,
            delayChildren: disableMotion ? 0 : delayChildren,
          },
        },
      }}
    >
      {children}
    </motion.div>
  );
}

/** Anak dari `RevealGroup` yang meluncur naik secara bergantian (tetap opacity: 1 di SSR). */
export function RevealItem({
  children,
  className,
  style,
}: {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}) {
  const reduced = useReducedMotion();
  const disableMotion = Boolean(reduced);
  return (
    <motion.div
      className={className}
      style={style}
      variants={{
        hidden: disableMotion ? { opacity: 1, y: 0 } : { opacity: 1, y: 16 },
        visible: {
          opacity: 1,
          y: 0,
          transition: { duration: disableMotion ? 0 : 0.44, ease: SF_EASE },
        },
      }}
    >
      {children}
    </motion.div>
  );
}

/** Ikon ceklis vektor tajam untuk kotak centang 18–20 px (pengganti teks ✓ / Lucide tebal). */
export function CheckMark() {
  return (
    <svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M3.25 8.5L6.5 11.75L12.75 4.5"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
