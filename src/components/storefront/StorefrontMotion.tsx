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
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 220,
    damping: 32,
    restDelta: 0.001,
  });

  if (reduced) return null;

  return (
    <motion.div
      aria-hidden="true"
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
  y = 26,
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
  const hidden = { opacity: 0, y, scale: 0.985 };
  const visible = { opacity: 1, y: 0, scale: 1 };

  if (immediate) {
    return (
      <motion.div
        className={className}
        initial={reduced ? false : hidden}
        animate={visible}
        transition={{ duration: reduced ? 0 : 0.56, delay: reduced ? 0 : delay, ease: SF_EASE }}
      >
        {children}
      </motion.div>
    );
  }

  return (
    <motion.div
      className={className}
      initial={reduced ? false : hidden}
      whileInView={visible}
      viewport={REVEAL_VIEWPORT}
      transition={{ duration: reduced ? 0 : 0.58, delay: reduced ? 0 : delay, ease: SF_EASE }}
    >
      {children}
    </motion.div>
  );
}

/** Kontainer stagger: memunculkan setiap `RevealItem` di dalamnya berurutan halus saat masuk layar. */
export function RevealGroup({
  children,
  className,
  stagger = 0.08,
  delayChildren = 0.04,
  style,
}: {
  children: ReactNode;
  className?: string;
  stagger?: number;
  delayChildren?: number;
  style?: CSSProperties;
}) {
  const reduced = useReducedMotion();
  return (
    <motion.div
      className={className}
      style={style}
      initial={reduced ? false : 'hidden'}
      whileInView="visible"
      viewport={REVEAL_VIEWPORT}
      variants={{
        hidden: {},
        visible: {
          transition: {
            staggerChildren: reduced ? 0 : stagger,
            delayChildren: reduced ? 0 : delayChildren,
          },
        },
      }}
    >
      {children}
    </motion.div>
  );
}

/** Anak dari `RevealGroup` yang meluncur naik secara bergantian. */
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
  return (
    <motion.div
      className={className}
      style={style}
      variants={{
        hidden: reduced ? { opacity: 1, y: 0, scale: 1 } : { opacity: 0, y: 24, scale: 0.985 },
        visible: {
          opacity: 1,
          y: 0,
          scale: 1,
          transition: { duration: reduced ? 0 : 0.52, ease: SF_EASE },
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
