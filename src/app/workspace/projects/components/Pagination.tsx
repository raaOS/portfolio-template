import React from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';

interface PaginationProps {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}

function getVisiblePages(currentPage: number, totalPages: number): Array<number | 'ellipsis'> {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  const pages: Array<number | 'ellipsis'> = [1];
  const start = Math.max(2, currentPage - 1);
  const end = Math.min(totalPages - 1, currentPage + 1);

  if (start > 2) pages.push('ellipsis');
  for (let page = start; page <= end; page += 1) {
    pages.push(page);
  }
  if (end < totalPages - 1) pages.push('ellipsis');

  pages.push(totalPages);
  return pages;
}

export const Pagination = ({ currentPage, totalPages, onPageChange }: PaginationProps) => {
  if (totalPages <= 1) return null;

  const visiblePages = getVisiblePages(currentPage, totalPages);

  return (
    <nav
      aria-label="Navigasi halaman showcase"
      className="flex items-center justify-center gap-2 border-t border-zinc-200 pt-5"
    >
      <button
        type="button"
        onClick={() => onPageChange(currentPage - 1)}
        disabled={currentPage === 1}
        aria-label="Halaman sebelumnya"
        className="inline-flex h-8 w-8 min-h-0 min-w-0 cursor-pointer items-center justify-center border-0 bg-transparent text-[#0D0D10] transition-colors hover:text-[#1E45FB] disabled:cursor-not-allowed disabled:text-zinc-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB]"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
      </button>

      <div className="flex items-center gap-1.5">
        {visiblePages.map((item, idx) =>
          item === 'ellipsis' ? (
            <span
              key={`ellipsis-${idx}`}
              aria-hidden="true"
              className="flex h-8 w-6 items-center justify-center text-xs font-semibold text-[#64646E]"
            >
              …
            </span>
          ) : (
            <button
              key={item}
              type="button"
              onClick={() => onPageChange(item)}
              aria-current={currentPage === item ? 'page' : undefined}
              aria-label={`Halaman ${item}`}
              className={`h-8 min-h-0 min-w-[28px] cursor-pointer border-0 bg-transparent px-1.5 text-xs transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB] ${
                currentPage === item
                  ? 'font-bold text-[#1E45FB]'
                  : 'font-medium text-[#0D0D10] hover:text-[#1E45FB]'
              }`}
            >
              {item}
            </button>
          )
        )}
      </div>

      <button
        type="button"
        onClick={() => onPageChange(currentPage + 1)}
        disabled={currentPage === totalPages}
        aria-label="Halaman berikutnya"
        className="inline-flex h-8 w-8 min-h-0 min-w-0 cursor-pointer items-center justify-center border-0 bg-transparent text-[#0D0D10] transition-colors hover:text-[#1E45FB] disabled:cursor-not-allowed disabled:text-zinc-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB]"
      >
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </button>
    </nav>
  );
};
