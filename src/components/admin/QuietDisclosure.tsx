'use client';

import React from 'react';

interface QuietDisclosureProps {
  summary: string;
  children: React.ReactNode;
  className?: string;
}

/**
 * Accordion tenang untuk detail sekunder.
 * Isi tetap di DOM agar pembaca layar dan tes bisa membukanya.
 */
export default function QuietDisclosure({
  summary,
  children,
  className = '',
}: QuietDisclosureProps) {
  return (
    <details className={`group rounded-lg border border-[#E6E6EC] bg-white ${className}`}>
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3 py-2 text-xs font-semibold text-[#0D0D10] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB] [&::-webkit-details-marker]:hidden">
        <span>{summary}</span>
        <span
          aria-hidden="true"
          className="text-[#64646E] transition-transform group-open:rotate-180 motion-reduce:transition-none"
        >
          ▾
        </span>
      </summary>
      <div className="border-t border-[#E6E6EC] px-3 py-2 text-xs leading-relaxed text-[#2E2E35]">
        {children}
      </div>
    </details>
  );
}
