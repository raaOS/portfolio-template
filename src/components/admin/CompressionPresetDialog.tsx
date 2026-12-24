'use client';

/**
 * Compression Preset Dialog — Popup pilihan kualitas kompresi sebelum upload dimulai.
 *
 * Memakai elemen native `<dialog>` (sama seperti `ConfirmDialog.tsx`) agar
 * otomatis memiliki focus trap, penanganan tombol Esc, dan tampil di top-layer
 * di atas modal lain. Mengikuti palet Minimal Brutalism terkunci (flat, tanpa shadow).
 *
 * Pemakaian:
 *   const { chooseCompressionPreset } = useCompressionPreset();
 *   const preset = await chooseCompressionPreset({ files, context: 'default' });
 *   if (!preset) return; // user membatalkan upload
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Film, Image as ImageIcon, SlidersHorizontal, X } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import {
  type CompressionContext,
  type CompressionPresetId,
  DEFAULT_COMPRESSION_PRESET,
  analyzeCompressibleFiles,
  formatCompressionBytes,
  getCompressionPresetOptions,
  readStoredCompressionPreset,
  writeStoredCompressionPreset,
} from '@/lib/media/compressionPresets';

export interface CompressionPresetRequest {
  files: readonly File[];
  context?: CompressionContext;
  title?: string;
  /** Nonaktifkan opsi "Asli (Tanpa Kompres)" (mis. saat video di-trim atau > 60 MB FormData). */
  disableOriginal?: boolean;
  disableOriginalReason?: string;
}

interface CompressionPresetContextValue {
  chooseCompressionPreset: (
    request: CompressionPresetRequest
  ) => Promise<CompressionPresetId | null>;
}

const CompressionPresetContext = createContext<CompressionPresetContextValue | null>(null);

interface PendingCompressionRequest {
  request: CompressionPresetRequest;
  context: CompressionContext;
  disableOriginal: boolean;
  disableOriginalReason?: string;
  resolve: (value: CompressionPresetId | null) => void;
}

export function CompressionPresetProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<PendingCompressionRequest | null>(null);
  const [selected, setSelected] = useState<CompressionPresetId>(DEFAULT_COMPRESSION_PRESET);
  const prefersReducedMotion = useReducedMotion();
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const confirmBtnRef = useRef<HTMLButtonElement | null>(null);
  const radioRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const pendingRef = useRef<PendingCompressionRequest | null>(null);

  // Bersihkan promise bila provider unmount saat dialog masih terbuka.
  useEffect(() => {
    return () => {
      if (pendingRef.current) {
        pendingRef.current.resolve(null);
        pendingRef.current = null;
      }
    };
  }, []);

  const chooseCompressionPreset = useCallback(
    (request: CompressionPresetRequest): Promise<CompressionPresetId | null> => {
      const summary = analyzeCompressibleFiles(request.files);
      if (!summary.hasCompressible) {
        return Promise.resolve('original');
      }

      const context = request.context ?? 'default';

      // Deteksi otomatis kapan opsi "Asli" harus dinonaktifkan agar tidak gagal 400/413 di server.
      let disableOriginal = Boolean(request.disableOriginal);
      let disableOriginalReason = request.disableOriginalReason;
      if (!disableOriginal && summary.hasUnsupportedOriginalVideo) {
        disableOriginal = true;
        disableOriginalReason =
          'Format video ini perlu dikonversi ke MP4 dulu agar bisa diputar di semua browser.';
      } else if (!disableOriginal && summary.hasUnsupportedOriginalImage) {
        disableOriginal = true;
        disableOriginalReason =
          'Format gambar ini (HEIC/HEIF) wajib dikonversi ke WebP agar tampil di semua browser.';
      } else if (!disableOriginal && summary.hasOversizedFormDataImage) {
        disableOriginal = true;
        disableOriginalReason =
          'Gambar > 30 MB harus dikompres dulu sebelum diunggah agar tidak ditolak server.';
      } else if (!disableOriginal && context !== 'wallpaper' && summary.hasOversizedFormDataVideo) {
        disableOriginal = true;
        disableOriginalReason =
          'Video > 60 MB harus dikompres dulu sebelum diunggah agar tidak ditolak server.';
      }

      // Bila ada permintaan sebelumnya yang belum selesai, tutup bersih sinkron.
      if (pendingRef.current) {
        pendingRef.current.resolve(null);
        pendingRef.current = null;
      }

      const stored = readStoredCompressionPreset(context);
      const initialPreset: CompressionPresetId =
        disableOriginal && stored === 'original' ? DEFAULT_COMPRESSION_PRESET : stored;
      setSelected(initialPreset);

      return new Promise<CompressionPresetId | null>((resolve) => {
        const entry: PendingCompressionRequest = {
          request,
          context,
          disableOriginal,
          disableOriginalReason,
          resolve,
        };
        pendingRef.current = entry;
        setPending(entry);
      });
    },
    []
  );

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (pending) {
      if (!dialog.open && typeof dialog.showModal === 'function') {
        dialog.showModal();
      }
      const focusTimer = window.setTimeout(() => {
        confirmBtnRef.current?.focus();
      }, 0);
      return () => window.clearTimeout(focusTimer);
    }

    if (dialog.open) {
      dialog.close();
    }
  }, [pending]);

  const cancel = useCallback(() => {
    const current = pendingRef.current;
    if (!current) return;
    pendingRef.current = null;
    setPending(null);
    current.resolve(null);
  }, []);

  const confirm = useCallback(() => {
    const current = pendingRef.current;
    if (!current) return;
    const finalPreset: CompressionPresetId =
      current.disableOriginal && selected === 'original' ? DEFAULT_COMPRESSION_PRESET : selected;
    writeStoredCompressionPreset(finalPreset, current.context);
    pendingRef.current = null;
    setPending(null);
    current.resolve(finalPreset);
  }, [selected]);

  // Tangkap tombol Escape di fase capture agar modal induk (mis. MediaPickerModal / IconPickerModal)
  // tidak ikut tertutup saat user cuma ingin membatalkan popup kompresi.
  useEffect(() => {
    if (!pending) return;
    const onCaptureKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopImmediatePropagation();
        cancel();
      }
    };
    window.addEventListener('keydown', onCaptureKeyDown, true);
    return () => window.removeEventListener('keydown', onCaptureKeyDown, true);
  }, [pending, cancel]);

  const onNativeClose = useCallback(() => {
    if (pendingRef.current) cancel();
  }, [cancel]);

  const ctx = useMemo<CompressionPresetContextValue>(
    () => ({ chooseCompressionPreset }),
    [chooseCompressionPreset]
  );

  const activeContext = pending?.context ?? 'default';
  const options = useMemo(() => getCompressionPresetOptions(activeContext), [activeContext]);
  const disableOriginal = pending?.disableOriginal ?? false;
  const disableOriginalReason = pending?.disableOriginalReason;
  const fileSummary = useMemo(
    () => (pending ? analyzeCompressibleFiles(pending.request.files) : null),
    [pending]
  );

  const summaryParts = useMemo(() => {
    if (!fileSummary) return '';
    const parts: string[] = [];
    if (fileSummary.imageCount > 0) parts.push(`${fileSummary.imageCount} gambar`);
    if (fileSummary.videoCount > 0) parts.push(`${fileSummary.videoCount} video`);
    if (fileSummary.otherCount > 0) parts.push(`${fileSummary.otherCount} berkas lain`);
    parts.push(`Total ${formatCompressionBytes(fileSummary.totalBytes)}`);
    return parts.join(' · ');
  }, [fileSummary]);

  const singleFileName =
    pending && pending.request.files.length === 1 ? pending.request.files[0].name : null;

  const handleRadioKeyDown = useCallback(
    (event: React.KeyboardEvent, index: number) => {
      const enabledIndices = options
        .map((opt, idx) => (disableOriginal && opt.id === 'original' ? -1 : idx))
        .filter((idx) => idx >= 0);
      if (enabledIndices.length === 0) return;

      const currentPos = enabledIndices.indexOf(index);
      if (event.key === 'ArrowDown' || event.key === 'ArrowRight') {
        event.preventDefault();
        const nextIdx = enabledIndices[(currentPos + 1) % enabledIndices.length];
        setSelected(options[nextIdx].id);
        radioRefs.current[nextIdx]?.focus();
      } else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
        event.preventDefault();
        const prevIdx =
          enabledIndices[(currentPos - 1 + enabledIndices.length) % enabledIndices.length];
        setSelected(options[prevIdx].id);
        radioRefs.current[prevIdx]?.focus();
      } else if (event.key === 'Enter') {
        event.preventDefault();
        confirm();
      }
    },
    [options, disableOriginal, confirm]
  );

  return (
    <CompressionPresetContext.Provider value={ctx}>
      {children}

      <dialog
        ref={dialogRef}
        onCancel={(e) => {
          e.preventDefault();
          e.stopPropagation();
          cancel();
        }}
        onClose={onNativeClose}
        onClick={(e) => {
          if (e.target === dialogRef.current) cancel();
        }}
        aria-labelledby="compression-preset-title"
        className="m-auto w-[calc(100%-1.5rem)] max-w-lg rounded-xl bg-transparent p-0 backdrop:bg-[#0D0D10]/45"
      >
        {pending && fileSummary && (
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.16, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden rounded-xl border-[1.5px] border-[#0D0D10] bg-white text-[#0D0D10]"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3 border-b-[1.5px] border-[#0D0D10] bg-[#F8F8F6] px-5 py-4">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal
                    className="h-4 w-4 shrink-0 text-[#0D0D10]"
                    aria-hidden="true"
                  />
                  <h2
                    id="compression-preset-title"
                    className="text-base font-bold tracking-tight text-[#0D0D10]"
                  >
                    {pending.request.title ||
                      (activeContext === 'wallpaper'
                        ? 'Pilih Kompresi Wallpaper'
                        : 'Pilih Kompresi Unggahan')}
                  </h2>
                </div>
                <p className="mt-1 text-xs text-[#64646E]">
                  {singleFileName ? (
                    <>
                      <span className="font-medium text-[#2E2E35] break-all">
                        {singleFileName}
                      </span>{' '}
                      · {summaryParts}
                    </>
                  ) : (
                    summaryParts
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={cancel}
                aria-label="Tutup dialog kompresi"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border-[1.5px] border-transparent text-[#2E2E35] transition-colors hover:border-[#0D0D10] hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Preset List */}
            <div className="max-h-[65vh] overflow-y-auto p-5">
              <div
                role="radiogroup"
                aria-label="Pilihan preset kompresi"
                className="space-y-2.5"
              >
                {options.map((opt, index) => {
                  const isDisabledOption = disableOriginal && opt.id === 'original';
                  const isSelected = selected === opt.id && !isDisabledOption;
                  return (
                    <button
                      key={opt.id}
                      ref={(el) => {
                        radioRefs.current[index] = el;
                      }}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      disabled={isDisabledOption}
                      onClick={() => {
                        if (!isDisabledOption) setSelected(opt.id);
                      }}
                      onKeyDown={(e) => handleRadioKeyDown(e, index)}
                      className={`group flex w-full items-start gap-3 rounded-lg border-[1.5px] p-3.5 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB] ${
                        isDisabledOption
                          ? 'cursor-not-allowed border-[#0D0D10]/10 bg-[#F8F8F6] opacity-55'
                          : isSelected
                            ? 'border-[#1E45FB] bg-[#1E45FB]/[0.05]'
                            : 'border-[#0D0D10]/20 bg-white hover:border-[#0D0D10]'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-[1.5px] transition-colors ${
                          isSelected
                            ? 'border-[#1E45FB] bg-[#1E45FB]'
                            : 'border-[#0D0D10] bg-white'
                        }`}
                      >
                        {isSelected && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
                      </span>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-[#0D0D10]">{opt.label}</span>
                          {opt.badge && (
                            <span className="rounded border border-[#0D0D10] bg-[#CDF22B] px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#0D0D10]">
                              {opt.badge}
                            </span>
                          )}
                          <span className="ml-auto font-mono text-[11px] font-medium text-[#64646E]">
                            {opt.speedLabel}
                          </span>
                        </div>

                        <p className="mt-1 text-xs leading-relaxed text-[#2E2E35]">
                          {isDisabledOption && disableOriginalReason
                            ? disableOriginalReason
                            : opt.description}
                        </p>

                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {fileSummary.imageCount > 0 && (
                            <span className="inline-flex items-center gap-1 rounded border border-[#0D0D10]/20 bg-[#F8F8F6] px-2 py-0.5 font-mono text-[11px] text-[#0D0D10]">
                              <ImageIcon className="h-3 w-3 shrink-0" aria-hidden="true" />
                              {opt.imageSummary}
                            </span>
                          )}
                          {fileSummary.videoCount > 0 && (
                            <span className="inline-flex items-center gap-1 rounded border border-[#0D0D10]/20 bg-[#F8F8F6] px-2 py-0.5 font-mono text-[11px] text-[#0D0D10]">
                              <Film className="h-3 w-3 shrink-0" aria-hidden="true" />
                              {opt.videoSummary}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {fileSummary.videoCount > 0 && selected === 'high' && (
                <p className="mt-3 rounded-lg border border-[#0D0D10]/25 bg-[#F8F8F6] px-3 py-2 text-xs leading-relaxed text-[#2E2E35]">
                  Catatan: preset <strong className="font-semibold text-[#0D0D10]">medium</strong>{' '}
                  pada video diproses di browser sehingga memakan waktu lebih lama. Biarkan tab
                  tetap terbuka sampai unggahan selesai.
                </p>
              )}
            </div>

            {/* Footer */}
            <div className="flex items-center justify-end gap-2.5 border-t-[1.5px] border-[#0D0D10] bg-[#F8F8F6] px-5 py-3.5">
              <button
                type="button"
                onClick={cancel}
                className="inline-flex h-9 items-center justify-center rounded-lg border-[1.5px] border-[#0D0D10] bg-white px-4 text-sm font-semibold text-[#0D0D10] transition-colors hover:bg-[#F8F8F6] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB]"
              >
                Batal
              </button>
              <button
                ref={confirmBtnRef}
                type="button"
                onClick={confirm}
                className="inline-flex h-9 items-center justify-center rounded-lg border-[1.5px] border-[#0D0D10] bg-[#1E45FB] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#1738D8] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB]"
              >
                Mulai Unggah
              </button>
            </div>
          </motion.div>
        )}
      </dialog>
    </CompressionPresetContext.Provider>
  );
}

const FALLBACK_CONTEXT: CompressionPresetContextValue = {
  chooseCompressionPreset: async (request) => {
    const summary = analyzeCompressibleFiles(request.files);
    return summary.hasCompressible ? DEFAULT_COMPRESSION_PRESET : 'original';
  },
};

export function useCompressionPreset(): CompressionPresetContextValue {
  const ctx = useContext(CompressionPresetContext);
  // Fallback aman untuk unit test komponen yang merender di luar layout workspace.
  return ctx ?? FALLBACK_CONTEXT;
}
