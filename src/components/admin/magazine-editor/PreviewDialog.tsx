'use client';

import { useEffect } from 'react';
import { AlertTriangle, BookOpen, CheckCircle2, X } from 'lucide-react';
import { checkPublishable } from '@/lib/magazine/schema';
import type { MagazineDoc } from '@/types/magazine';

interface PreviewDialogProps {
  open: boolean;
  doc: MagazineDoc;
  onClose: () => void;
}

export default function PreviewDialog({ open, doc, onClose }: PreviewDialogProps) {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const publishCheck = checkPublishable(doc);

  return (
    <div
      className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Pratinjau 3D Draft Majalah"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-xl border border-gray-200 bg-white p-6 text-gray-900 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-100 text-amber-800">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold">Pratinjau 3D Majalah</h2>
              <p className="text-xs text-gray-500">
                {doc.pages.length} halaman ({doc.format})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-gray-500 hover:bg-gray-100 hover:text-gray-900"
            aria-label="Tutup pratinjau"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 rounded-lg border border-gray-200 bg-gray-50 p-3 text-xs text-gray-700">
          <p className="font-medium text-gray-900">Status kesiapan publish:</p>
          {publishCheck.ok ? (
            <p className="mt-1 flex items-center gap-1.5 text-emerald-700">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              Struktur majalah valid dan siap dipublish ({doc.pages.length} halaman genap).
            </p>
          ) : (
            <ul className="mt-1.5 space-y-1 text-red-700">
              {publishCheck.issues.map((issue) => (
                <li key={issue} className="flex items-start gap-1.5">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{issue}</span>
                </li>
              ))}
            </ul>
          )}
          {publishCheck.warnings.length > 0 ? (
            <ul className="mt-2 space-y-1 border-t border-gray-200 pt-2 text-amber-700">
              {publishCheck.warnings.map((warning) => (
                <li key={warning}>• {warning}</li>
              ))}
            </ul>
          ) : null}
        </div>

        <p className="mt-4 text-xs leading-relaxed text-gray-600">
          Pembaca 3D interaktif untuk draft (rasterisasi `html-to-image` + hotspot) akan
          diaktifkan pada <strong>Fase 3</strong>. Sementara ini susunan halaman dan ukuran
          `744×1024` sudah identik dengan output final.
        </p>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md bg-gray-900 px-4 py-1.5 text-sm font-medium text-white hover:bg-gray-800"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
