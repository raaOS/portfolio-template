'use client';

import type { ReactNode } from 'react';
import { motion, useReducedMotion } from 'motion/react';

export const SF_EASE = [0.22, 1, 0.36, 1] as const;

export function Reveal({
  children,
  delay = 0,
  className,
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  const reduced = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduced ? false : { opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: reduced ? 0 : 0.36, delay: reduced ? 0 : delay, ease: SF_EASE }}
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
