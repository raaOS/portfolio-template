'use client';

import { CalendarClock } from 'lucide-react';
import type { VacationModeConfig } from '@/lib/services/vacationModeService';

interface VacationModeBannerProps {
  vacationMode?: VacationModeConfig | null;
  className?: string;
}

/**
 * Banner pemberitahuan Mode Cuti storefront (Minimal Brutalism — flat, kontras tinggi).
 * Muncul di `/harga` dan `/checkout` saat owner mengaktifkan `/cuti on` lewat Telegram.
 */
export function VacationModeBanner({ vacationMode, className }: VacationModeBannerProps) {
  if (!vacationMode?.enabled || !vacationMode.message) return null;

  return (
    <aside
      role="status"
      aria-live="polite"
      className={className}
      style={{
        display: 'flex',
        alignItems: 'flex-start',
        gap: '12px',
        padding: '14px 18px',
        backgroundColor: '#FFFDF4',
        border: '1.5px solid #0D0D10',
        borderRadius: '4px',
        color: '#0D0D10',
        maxWidth: '960px',
        margin: '0 auto 24px',
      }}
    >
      <span
        aria-hidden="true"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: '28px',
          height: '28px',
          flexShrink: 0,
          backgroundColor: '#CDF22B',
          border: '1.5px solid #0D0D10',
          borderRadius: '4px',
          color: '#0D0D10',
        }}
      >
        <CalendarClock size={15} strokeWidth={2.2} />
      </span>
      <div style={{ minWidth: 0 }}>
        <p
          style={{
            margin: 0,
            fontSize: '11px',
            fontWeight: 700,
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
            color: '#0D0D10',
          }}
        >
          Info Jadwal Aktivasi
        </p>
        <p
          style={{
            margin: '4px 0 0',
            fontSize: '14px',
            lineHeight: 1.5,
            color: '#0D0D10',
          }}
        >
          {vacationMode.message}
        </p>
      </div>
    </aside>
  );
}
