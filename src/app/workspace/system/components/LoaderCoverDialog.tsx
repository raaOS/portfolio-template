'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Search, Trash2, X } from 'lucide-react';

export interface LoaderCoverOption {
  id: string;
  title: string;
  imageSrc: string;
}

interface LoaderCoverDialogProps {
  templateLabel: string;
  covers: LoaderCoverOption[];
  selectedIds: string[];
  maxImages: number;
  onToggle: (id: string) => void;
  onClear: () => void;
  onClose: () => void;
}

/**
 * Dialog "Kelola Gambar" — satu-satunya tempat memilih cover Showcase untuk
 * tumpukan loader. Memakai `<dialog>` native (top layer, Escape & focus
 * management bawaan browser) dengan pencarian judul dan badge urutan.
 */
export default function LoaderCoverDialog({
  templateLabel,
  covers,
  selectedIds,
  maxImages,
  onToggle,
  onClear,
  onClose,
}: LoaderCoverDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (!dialog.open && typeof dialog.showModal === 'function') dialog.showModal();
    searchRef.current?.focus();
    return () => {
      if (dialog.open && typeof dialog.close === 'function') dialog.close();
    };
  }, []);

  const filteredCovers = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return covers;
    return covers.filter((cover) => cover.title.toLowerCase().includes(needle));
  }, [covers, query]);

  const selectedCount = selectedIds.length;
  const isFull = selectedCount >= maxImages;
  const hasQuery = query.trim().length > 0;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="loader-cover-dialog-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className="m-auto max-h-[min(760px,calc(100vh-40px))] w-[min(920px,calc(100vw-32px))] overflow-hidden rounded-2xl border border-[#E6E6EC] bg-white p-0 text-[#0D0D10] shadow-2xl backdrop:bg-[#0D0D10]/35 backdrop:backdrop-blur-sm"
    >
      <div className="flex max-h-[min(760px,calc(100vh-40px))] flex-col">
        {/* Header */}
        <header className="flex items-start justify-between gap-3 border-b border-[#E6E6EC] px-5 py-4">
          <div className="min-w-0">
            <h2
              id="loader-cover-dialog-title"
              className="text-sm font-semibold text-[#0D0D10]"
            >
              Kelola Gambar Loader
            </h2>
            <p className="mt-0.5 text-xs text-[#64646E]">
              {templateLabel} — pilih cover Showcase. Nomor pada badge menentukan urutan
              tumpukan (#1 paling awal).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog kelola gambar"
            className="inline-flex h-8 w-8 min-h-0 min-w-0 shrink-0 cursor-pointer items-center justify-center rounded-lg border-0 bg-transparent text-[#64646E] transition-colors hover:bg-[#F5F5F7] hover:text-[#0D0D10] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </header>

        {/* Toolbar: cari + hitungan */}
        <div className="flex flex-wrap items-center gap-2 border-b border-[#E6E6EC] px-5 py-3">
          <label className="relative min-w-[180px] flex-1">
            <span className="sr-only">Cari judul Showcase</span>
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8E8E98]"
              aria-hidden="true"
            />
            <input
              ref={searchRef}
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Cari judul Showcase…"
              className="h-8 w-full rounded-lg border border-[#E6E6EC] bg-[#F8F8F6] pl-8 pr-3 text-xs text-[#0D0D10] placeholder:text-[#8E8E98] focus:border-[#1E45FB] focus:bg-white focus:outline-none"
            />
          </label>

          <span
            aria-live="polite"
            className={`font-mono text-xs font-semibold ${
              isFull ? 'text-[#1E45FB]' : 'text-[#64646E]'
            }`}
          >
            {selectedCount}/{maxImages} terpilih
          </span>

          {selectedCount > 0 && (
            <button
              type="button"
              onClick={onClear}
              className="inline-flex h-8 min-h-0 min-w-0 cursor-pointer items-center gap-1 rounded-lg border-0 bg-transparent px-2 text-xs font-medium text-[#64646E] transition-colors hover:bg-[#FEF2F2] hover:text-[#DC2626] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB]"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Kosongkan</span>
            </button>
          )}
        </div>

        {/* Batas tercapai */}
        {isFull && (
          <p
            role="status"
            className="border-b border-[#E6E6EC] bg-[#F5F7FF] px-5 py-2 text-[11px] text-[#1E45FB]"
          >
            Batas {maxImages} gambar tercapai. Lepas salah satu cover untuk menggantinya.
          </p>
        )}

        {/* Grid cover */}
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
          {covers.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[#D5D5DC] bg-[#F8F8F6] px-4 py-6 text-center text-xs text-[#64646E]">
              Belum ada Showcase yang memiliki cover gambar. Tambahkan cover di menu
              Showcase terlebih dahulu.
            </p>
          ) : filteredCovers.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[#D5D5DC] bg-[#F8F8F6] px-4 py-6 text-center text-xs text-[#64646E]">
              Tidak ada cover yang judulnya cocok dengan “{query.trim()}”.
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {filteredCovers.map((cover) => {
                const orderIndex = selectedIds.indexOf(cover.id);
                const isSelected = orderIndex >= 0;
                const isDisabled = !isSelected && isFull;
                return (
                  <button
                    key={cover.id}
                    type="button"
                    role="checkbox"
                    aria-checked={isSelected}
                    disabled={isDisabled}
                    aria-label={
                      isSelected
                        ? `Lepas ${cover.title} (urutan #${orderIndex + 1})`
                        : `Pilih ${cover.title}`
                    }
                    onClick={() => onToggle(cover.id)}
                    className={`group flex min-h-0 min-w-0 flex-col gap-1.5 rounded-xl border p-1.5 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB] ${
                      isSelected
                        ? 'border-[#1E45FB] bg-[#F5F7FF]'
                        : isDisabled
                          ? 'cursor-not-allowed border-[#E6E6EC] bg-white opacity-40'
                          : 'cursor-pointer border-[#E6E6EC] bg-white hover:border-[#C7C7D2]'
                    }`}
                  >
                    <span className="relative block aspect-[4/3] w-full overflow-hidden rounded-lg bg-[#F5F5F7]">
                      <img
                        src={cover.imageSrc}
                        alt=""
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.04] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                      />
                      <span
                        className={`absolute left-1.5 top-1.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 font-mono text-[10px] font-bold leading-none transition-colors ${
                          isSelected
                            ? 'bg-[#1E45FB] text-white shadow-sm'
                            : 'bg-white/90 text-[#8E8E98] ring-1 ring-inset ring-[#D5D5DC] backdrop-blur-sm'
                        }`}
                      >
                        {isSelected ? (
                          `#${orderIndex + 1}`
                        ) : (
                          <Check
                            className="h-3 w-3 opacity-0 transition-opacity group-hover:opacity-60"
                            aria-hidden="true"
                          />
                        )}
                      </span>
                    </span>
                    <span
                      className={`truncate text-xs font-medium ${
                        isSelected ? 'text-[#1E45FB]' : 'text-[#0D0D10]'
                      }`}
                    >
                      {cover.title}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E6E6EC] px-5 py-3">
          <p className="text-[11px] text-[#8E8E98]">
            {hasQuery
              ? `${filteredCovers.length} dari ${covers.length} cover tampil.`
              : 'Pilihan langsung masuk ke formulir; klik Simpan di panel untuk menerapkan.'}
          </p>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 min-h-0 min-w-0 cursor-pointer items-center rounded-lg bg-[#1E45FB] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#1638D6] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB]"
          >
            Selesai
          </button>
        </footer>
      </div>
    </dialog>
  );
}
