'use client';

import React from 'react';

export interface CanvasCenterpieceProps {
  name: string;
  role?: string;
  skills?: string[];
  projectCount?: number;
  email?: string;
  location?: string;
  isAvailable?: boolean;
  availabilityText?: string;
  isEmpty?: boolean;
  locale?: 'id' | 'en';
  interactive?: boolean;
  hasDragged?: boolean;
  onOpenAbout?: () => void;
}

const PAPER = '#f4f0e6';

const scallopTop: React.CSSProperties = {
  backgroundColor: PAPER,
  maskImage: 'radial-gradient(circle at 6px 0, transparent 5px, #000 5.5px)',
  WebkitMaskImage: 'radial-gradient(circle at 6px 0, transparent 5px, #000 5.5px)',
  maskSize: '12px 8px',
  WebkitMaskSize: '12px 8px',
  maskRepeat: 'repeat-x',
  WebkitMaskRepeat: 'repeat-x',
};

const scallopBottom: React.CSSProperties = {
  backgroundColor: PAPER,
  maskImage: 'radial-gradient(circle at 6px 8px, transparent 5px, #000 5.5px)',
  WebkitMaskImage: 'radial-gradient(circle at 6px 8px, transparent 5px, #000 5.5px)',
  maskSize: '12px 8px',
  WebkitMaskSize: '12px 8px',
  maskRepeat: 'repeat-x',
  WebkitMaskRepeat: 'repeat-x',
};

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0])
    .join('')
    .toUpperCase();
}

/**
 * CanvasCenterpiece — identitas pemilik karya di titik pusat kanvas,
 * dibingkai seperti struk editorial: wordmark besar, daftar keahlian,
 * total karya, dan kontak. Tidak punya kontrol sendiri; pointer event
 * dibiarkan naik ke kanvas supaya drag/zoom tetap bekerja.
 */
export function CanvasCenterpiece({
  name,
  role,
  skills = [],
  projectCount = 0,
  email,
  location,
  isAvailable = true,
  availabilityText,
  isEmpty = false,
  locale = 'id',
  interactive = true,
  hasDragged = false,
  onOpenAbout,
}: CanvasCenterpieceProps) {
  const isEnglish = locale === 'en';
  const isClickable = interactive && Boolean(onOpenAbout);

  const coBrand = role ? `${role} × ${name}` : isEnglish ? 'Selected works' : 'Karya pilihan';
  const initials = getInitials(name);
  const receiptNumber = String(projectCount).padStart(3, '0');
  const meta = [email, location].filter(Boolean);

  const handleClick = (event: React.MouseEvent) => {
    if (!isClickable) return;
    event.stopPropagation();
    if (hasDragged) return;
    onOpenAbout?.();
  };

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (!isClickable) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onOpenAbout?.();
    }
  };

  return (
    <div
      data-testid="canvas-centerpiece"
      role={isClickable ? 'button' : undefined}
      tabIndex={isClickable ? 0 : undefined}
      aria-label={
        isClickable
          ? isEnglish
            ? `Open full profile of ${name}`
            : `Buka profil lengkap ${name}`
          : undefined
      }
      onClick={isClickable ? handleClick : undefined}
      onKeyDown={isClickable ? handleKeyDown : undefined}
      className={`${
        interactive ? 'pointer-events-auto' : 'pointer-events-none'
      } ${
        isClickable
          ? 'cursor-pointer transition-[filter] duration-200 hover:drop-shadow-[0_28px_28px_rgba(28,26,23,0.24)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 focus-visible:ring-offset-4 dark:focus-visible:ring-white'
          : ''
      } absolute left-1/2 top-1/2 z-10 w-[min(84vw,20rem)] -translate-x-1/2 -translate-y-1/2 select-none drop-shadow-[0_24px_24px_rgba(28,26,23,0.16)] dark:drop-shadow-[0_24px_32px_rgba(0,0,0,0.5)]`}
    >
      <div aria-hidden="true" className="h-2 w-full" style={scallopTop} />

      <div className="bg-[#f4f0e6] px-5 pb-4 pt-2 text-[#1c1a17] sm:px-6">
        <p className="text-center font-mono text-[9px] uppercase leading-relaxed tracking-[0.18em] text-[#1c1a17]/65 sm:text-[10px]">
          <span aria-hidden="true">*** </span>
          {coBrand}
          <span aria-hidden="true"> ***</span>
        </p>

        <h1 className="mt-2 break-words text-center text-[clamp(1.9rem,7.6vw,2.9rem)] font-semibold lowercase leading-[0.92] tracking-[-0.045em] text-[#15130f]">
          {name}
        </h1>

        {availabilityText && (
          <div className="mt-4 flex items-center justify-center gap-1.5 border-y border-dashed border-[#1c1a17]/25 py-2 font-mono text-[10px] uppercase tracking-[0.12em] text-[#1c1a17]/70">
            <span
              aria-hidden="true"
              className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                isAvailable ? 'bg-emerald-600' : 'bg-amber-600'
              }`}
            />
            <span className="break-words text-center">{availabilityText}</span>
          </div>
        )}

        <div className="mt-3 flex items-baseline justify-between gap-3 font-mono text-[10px] uppercase tracking-[0.14em] text-[#1c1a17]/50">
          <span>Tools</span>
          <span>No. {receiptNumber}</span>
        </div>

        <ul className="mt-2 space-y-2 font-mono text-[12px] leading-tight">
          {skills.length > 0 ? (
            skills.map((skill, index) => (
              <li key={`${skill}-${index}`} className="flex items-baseline justify-between gap-3">
                <span className="break-words uppercase tracking-[0.02em]">{skill}</span>
                <span className="shrink-0 text-[#1c1a17]/50">
                  {String(index + 1).padStart(2, '0')}
                </span>
              </li>
            ))
          ) : (
            <li className="text-center text-[11px] normal-case tracking-normal text-[#1c1a17]/55">
              {isEnglish ? 'No tools listed yet.' : 'Belum ada tools yang dicatat.'}
            </li>
          )}
        </ul>

        <div className="mt-3 flex items-baseline justify-between gap-3 border-t border-dashed border-[#1c1a17]/30 pt-3 font-mono">
          <span className="text-[10px] uppercase tracking-[0.14em] text-[#1c1a17]/60">
            Total
          </span>
          <span className="text-sm font-semibold tracking-[0.01em]">
            {projectCount} {isEnglish ? 'WORKS' : 'KARYA'}
          </span>
        </div>

        <div className="mt-4 border-t border-dashed border-[#1c1a17]/30 pt-3 text-center font-mono">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em]">
            <span aria-hidden="true">** </span>
            {isClickable
              ? isEnglish
                ? 'About & Works'
                : 'Profil & Karya'
              : isEnglish
                ? 'Open a work'
                : 'Buka sebuah karya'}
            <span aria-hidden="true"> **</span>
          </p>
          <p className="mt-1 text-[9px] uppercase tracking-[0.12em] text-[#1c1a17]/55">
            {isClickable
              ? isEnglish
                ? 'click receipt: about · click card · drag'
                : 'klik struk: profil · klik kartu · geser'
              : isEnglish
                ? 'click a card · drag canvas'
                : 'klik kartu · geser kanvas'}
          </p>
        </div>

        {isEmpty && (
          <p className="mt-3 text-center text-[11px] leading-relaxed text-[#1c1a17]/65">
            {isEnglish
              ? 'No work has been published yet. Projects added from the admin panel will appear here.'
              : 'Belum ada karya yang dipublikasikan. Project yang ditambahkan dari panel admin akan tampil di sini.'}
          </p>
        )}

        {meta.length > 0 && (
          <div className="mt-3 border-t border-dashed border-[#1c1a17]/25 pt-2 text-center font-mono text-[9px] uppercase leading-relaxed tracking-[0.1em] text-[#1c1a17]/60 sm:text-[10px]">
            {meta.map((line) => (
              <p key={line} className="break-words">
                {line}
              </p>
            ))}
          </div>
        )}

        <div aria-hidden="true" className="mt-3 flex justify-center">
          <span className="grid h-8 w-8 place-items-center rounded-full border border-[#1c1a17]/30 font-mono text-[10px] font-semibold tracking-[0.08em] text-[#1c1a17]/70">
            {initials}
          </span>
        </div>
      </div>

      <div aria-hidden="true" className="h-2 w-full" style={scallopBottom} />
    </div>
  );
}
