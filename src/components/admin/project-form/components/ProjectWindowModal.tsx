import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

interface ProjectWindowModalProps {
  title: string;
  status: 'published' | 'draft';
  onStatusChange: (status: 'published' | 'draft') => void;
  onClose: () => void | Promise<void>;
  actions?: ReactNode;
  children: ReactNode;
}

export default function ProjectWindowModal({
  title,
  status,
  onStatusChange,
  onClose,
  actions,
  children,
}: ProjectWindowModalProps) {
  useEffect(() => {
    if (typeof document === 'undefined') return;

    const previousOverflow = document.body.style.overflow;
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented) {
        void onClose();
      }
    };

    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', handleEscape);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleEscape);
    };
  }, [onClose]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div className="ws-modal-root fixed inset-0 z-[10000] flex items-center justify-center overflow-hidden p-0 md:p-5">
      <button
        type="button"
        aria-label="Tutup editor showcase"
        className="fixed inset-0 cursor-default border-0 bg-[#0D0D10]/45 p-0"
        onClick={() => void onClose()}
      />

      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="project-window-title"
        className="relative z-10 flex h-[100dvh] w-full flex-col overflow-hidden rounded-none border border-zinc-300 bg-white text-left md:h-[min(860px,calc(100dvh-2.5rem))] md:max-w-[1200px] md:rounded-lg"
      >
        <header className="flex h-14 flex-shrink-0 items-center justify-between gap-3 border-b border-zinc-200 bg-[#F8F8F6] px-4 md:px-6">
          <div className="flex min-w-0 items-center gap-4">
            <h2
              id="project-window-title"
              className="min-w-0 truncate text-base font-bold tracking-tight text-[#0D0D10]"
            >
              {title}
            </h2>

            <span className="h-4 w-px bg-zinc-300" aria-hidden="true" />

            {/* Switch Status — borderless, tanpa background kotak, tanpa overlap */}
            <div
              role="group"
              aria-label="Status publikasi showcase"
              className="inline-flex items-center gap-3"
            >
              <button
                type="button"
                aria-pressed={status === 'published'}
                onClick={() => onStatusChange('published')}
                className={`inline-flex h-7 min-h-0 min-w-0 cursor-pointer items-center border-0 bg-transparent px-0.5 text-xs leading-none transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB] ${
                  status === 'published'
                    ? 'font-bold text-emerald-700'
                    : 'font-medium text-[#0D0D10]/45 hover:text-emerald-700'
                }`}
              >
                Publik
              </button>
              <button
                type="button"
                aria-pressed={status === 'draft'}
                onClick={() => onStatusChange('draft')}
                className={`inline-flex h-7 min-h-0 min-w-0 cursor-pointer items-center border-0 bg-transparent px-0.5 text-xs leading-none transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB] ${
                  status === 'draft'
                    ? 'font-bold text-[#0D0D10]'
                    : 'font-medium text-[#0D0D10]/45 hover:text-[#0D0D10]'
                }`}
              >
                Draf
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void onClose()}
            className="flex h-8 w-8 min-h-0 min-w-0 flex-shrink-0 cursor-pointer items-center justify-center border-0 bg-transparent text-[#0D0D10] transition-colors hover:text-red-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB]"
            aria-label="Tutup editor showcase"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </header>

        <div
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-white px-4 py-4 md:px-6 md:py-5"
          data-lenis-prevent
        >
          {children}
        </div>

        {actions && (
          <footer className="flex-shrink-0 border-t border-zinc-200 bg-[#F8F8F6] px-4 py-3 md:px-6">
            {actions}
          </footer>
        )}
      </section>
    </div>,
    document.body
  );
}
