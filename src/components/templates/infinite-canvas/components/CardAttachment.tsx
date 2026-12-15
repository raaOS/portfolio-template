'use client';

import React from 'react';
import type { CardAttachmentStyle } from '@/types/about';
import type { CardAttachmentSide } from '@/lib/infinite-canvas/attachments';

interface CardAttachmentProps {
  variant: CardAttachmentStyle;
  side: CardAttachmentSide;
}

/**
 * Tempelan dekoratif di bingkai kartu. Non-interaktif: tidak menangkap klik
 * dan tidak masuk pohon aksesibilitas.
 */
export function CardAttachment({ variant, side }: CardAttachmentProps) {
  if (variant === 'none') return null;

  if (variant === 'paperclip') {
    return (
      <div
        aria-hidden="true"
        data-attachment="paperclip"
        className={`pointer-events-none absolute -top-3 z-20 h-11 w-8 drop-shadow-[0_1px_1px_rgba(0,0,0,0.3)] ${
          side === 'left' ? 'left-3 -rotate-6' : 'right-3 rotate-6'
        }`}
      >
        <svg viewBox="0 0 28 44" className="h-full w-full" fill="none">
          <path
            d="M8.5 11.5v20a5.5 5.5 0 0 0 11 0V9a4 4 0 0 0-8 0v21.5a2.2 2.2 0 0 0 4.4 0V11"
            stroke="#e5e7eb"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <path
            d="M8.5 11.5v20a5.5 5.5 0 0 0 11 0V9a4 4 0 0 0-8 0v21.5a2.2 2.2 0 0 0 4.4 0V11"
            stroke="#6b7280"
            strokeWidth="1.1"
            strokeLinecap="round"
          />
        </svg>
      </div>
    );
  }

  if (variant === 'tape') {
    return (
      <div
        aria-hidden="true"
        data-attachment="tape"
        className={`pointer-events-none absolute -top-2.5 z-20 h-6 w-16 bg-white/55 shadow-[0_1px_2px_rgba(0,0,0,0.12)] ring-1 ring-black/5 ${
          side === 'left' ? 'left-[16%] -rotate-6' : 'right-[16%] rotate-6'
        }`}
        style={{ clipPath: 'polygon(2% 0, 98% 3%, 100% 94%, 4% 100%)' }}
      />
    );
  }

  return (
    <div
      aria-hidden="true"
      data-attachment="pin"
      className="pointer-events-none absolute -top-2 left-1/2 z-20 flex -translate-x-1/2 flex-col items-center"
    >
      <span className="relative block h-4 w-4 rounded-full bg-rose-600 ring-1 ring-black/20 shadow-[0_2px_3px_rgba(0,0,0,0.3)]">
        <span className="absolute left-1 top-0.5 h-1 w-1 rounded-full bg-white/80" />
      </span>
      <span className="h-2.5 w-px bg-neutral-500/70" />
    </div>
  );
}
