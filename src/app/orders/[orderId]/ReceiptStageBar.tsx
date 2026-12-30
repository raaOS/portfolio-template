'use client';

import { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { resolveReceiptTone, type ReceiptStage } from '@/lib/billing/orderReceiptStage';

const STEP_HINT: Record<string, string> = {
  Pesanan: 'Order sudah dibuat. Simpan tautan struk ini.',
  Bayar: 'Transfer tepat sesuai nominal, termasuk 3 digit terakhir.',
  Dicek: 'Pembayaran sedang dicek. Jangan bayar ulang.',
  Siap: 'Situs online setelah alamat muncul di struk.',
  Dibatalkan: 'Pesanan ditutup. QRIS lama tidak dipakai.',
  'Refund diproses': 'Jika sudah bayar, dana dikembalikan manual.',
  'Refund selesai': 'Bukti transfer balik sudah dicatat.',
};

const TONE = {
  amber: {
    bar: 'bg-amber-500',
    current: 'bg-amber-500 text-white ring-4 ring-amber-100',
    done: 'bg-slate-900 text-white',
    label: 'text-amber-700',
  },
  emerald: {
    bar: 'bg-emerald-600',
    current: 'bg-emerald-600 text-white ring-4 ring-emerald-100',
    done: 'bg-emerald-600 text-white',
    label: 'text-emerald-700',
  },
  rose: {
    bar: 'bg-rose-500',
    current: 'bg-rose-600 text-white ring-4 ring-rose-100',
    done: 'bg-slate-900 text-white',
    label: 'text-rose-700',
  },
} as const;

export default function ReceiptStageBar({ stage }: { stage: ReceiptStage }) {
  const reduceMotion = useReducedMotion();
  const [peek, setPeek] = useState<number | null>(null);
  const last = Math.max(stage.steps.length - 1, 1);
  const progress = stage.stepIndex / last;
  const inset = 50 / stage.steps.length;
  const shown = peek ?? stage.stepIndex;
  const shownLabel = stage.steps[shown] ?? stage.title;
  const refund = stage.path === 'refund';
  const tone = TONE[resolveReceiptTone(stage)];

  return (
    <div className="rounded-lg border border-slate-200/80 bg-slate-50 p-3.5">
      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
        {refund ? 'Jalur pembatalan' : 'Jalur pesanan'}
      </p>
      <ol
        className="relative mt-3 grid gap-1"
        style={{ gridTemplateColumns: `repeat(${stage.steps.length}, minmax(0, 1fr))` }}
      >
        <span
          aria-hidden="true"
          className="absolute top-[11px] h-[2px] bg-slate-200"
          style={{ left: `${inset}%`, right: `${inset}%` }}
        />
        <motion.span
          aria-hidden="true"
          className={`absolute top-[11px] h-[2px] origin-left ${tone.bar}`}
          initial={false}
          animate={{ scaleX: progress }}
          transition={reduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 120, damping: 18 }}
          style={{ left: `${inset}%`, width: `${100 - inset * 2}%` }}
        />
        {stage.steps.map((label, index) => {
          const done = index < stage.stepIndex;
          const current = index === stage.stepIndex;
          const selected = index === shown;
          return (
            <li key={label} className="relative z-10 flex flex-col items-center gap-1.5 text-center">
              <button
                type="button"
                onClick={() => setPeek(index === stage.stepIndex ? null : index)}
                aria-pressed={selected}
                aria-label={`Langkah ${label}`}
                className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 ${
                  current
                    ? tone.current
                    : done
                      ? tone.done
                      : 'border-2 border-slate-300 bg-white text-slate-400'
                }`}
              >
                {done ? (
                  <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
                    <path d="M1.5 5.2 L4 7.6 L8.5 2.4" fill="none" stroke="currentColor" strokeWidth="1.6" />
                  </svg>
                ) : (
                  index + 1
                )}
              </button>
              <span
                className={`text-[10px] leading-tight ${
                  current || selected ? `font-semibold ${tone.label}` : 'font-medium text-slate-400'
                }`}
              >
                {label}
              </span>
            </li>
          );
        })}
      </ol>
      {peek !== null && (
        <p className="mt-3 text-[12px] leading-relaxed text-slate-600">
          {STEP_HINT[shownLabel] || stage.detail}
        </p>
      )}
    </div>
  );
}
