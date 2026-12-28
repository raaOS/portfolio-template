'use client';

import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { AlertCircle, RotateCcw, Save, X } from 'lucide-react';
import {
  formatSaveError,
  type SaveBarStatus,
  type SaveResult,
} from '@/lib/admin/saveFeedback';
import { useOptionalWorkspaceNavigationGuard } from '@/components/admin/WorkspaceNavigationGuard';

export type { SaveBarStatus, SaveResult };

interface UseSaveBarOptions {
  /** Durasi tampilan status "Berhasil tersimpan" sebelum menutup otomatis (ms). */
  autoClearSavedMs?: number;
  /** Aktifkan peringatan browser saat menutup tab ketika ada perubahan belum disimpan. */
  warnOnUnload?: boolean;
}

/**
 * Hook state terpusat untuk `SaveActionBar`:
 * - Mencegah double-submit via `inFlightRef`
 * - Mengelola transisi `idle` → `dirty` → `saving` → `saved` (auto-clear) / `error`
 * - Menyediakan `beforeunload` guard otomatis saat `dirty` atau `saving`
 */
export function useSaveBar({
  autoClearSavedMs = 2400,
  warnOnUnload = true,
}: UseSaveBarOptions = {}) {
  const [status, setStatus] = useState<SaveBarStatus>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const inFlightRef = useRef(false);
  const editVersionRef = useRef(0);
  const queuedEntryRef = useRef<{
    task: () => Promise<SaveResult | boolean | void>;
    resolve: (result: SaveResult) => void;
  } | null>(null);
  const clearTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const navGuard = useOptionalWorkspaceNavigationGuard();
  const guardId = useId();

  const clearSavedTimer = useCallback(() => {
    if (clearTimerRef.current) {
      clearTimeout(clearTimerRef.current);
      clearTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearSavedTimer();
    };
  }, [clearSavedTimer]);

  useEffect(() => {
    if (!warnOnUnload) return;
    if (status !== 'dirty' && status !== 'saving') return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [status, warnOnUnload]);

  useEffect(() => {
    if (!warnOnUnload || !navGuard) return;
    if (status !== 'dirty' && status !== 'saving') return;
    return navGuard.registerGuard(`savebar-${guardId}`, () =>
      status === 'saving'
        ? 'Perubahan sedang disimpan. Jika berpindah sekarang, penyimpanan bisa terputus.'
        : 'Ada perubahan belum disimpan yang akan hilang jika kamu berpindah menu.'
    );
  }, [guardId, navGuard, status, warnOnUnload]);

  const markDirty = useCallback(() => {
    editVersionRef.current += 1;
    clearSavedTimer();
    setErrorMessage(null);
    setStatus((prev) => (inFlightRef.current ? prev : 'dirty'));
  }, [clearSavedTimer]);

  const clearDirty = useCallback(() => {
    clearSavedTimer();
    setErrorMessage(null);
    setStatus('idle');
  }, [clearSavedTimer]);

  const dismissError = useCallback(() => {
    setErrorMessage(null);
    setStatus((prev) => (prev === 'error' ? 'dirty' : prev));
  }, []);

  const dismissToIdle = useCallback(() => {
    clearSavedTimer();
    setErrorMessage(null);
    setStatus('idle');
  }, [clearSavedTimer]);

  const runSave = useCallback(
    async (
      task: () => Promise<SaveResult | boolean | void>,
      options?: { keepDirtyOnSuccess?: boolean; allowSupersede?: boolean }
    ): Promise<SaveResult> => {
      if (inFlightRef.current) {
        if (options?.allowSupersede) {
          return new Promise<SaveResult>((resolve) => {
            if (queuedEntryRef.current) {
              queuedEntryRef.current.resolve({
                ok: false,
                superseded: true,
                error: 'Digantikan oleh perubahan terbaru.',
              });
            }
            queuedEntryRef.current = { task, resolve };
          });
        }
        return { ok: false, error: 'Penyimpanan sedang berjalan.' };
      }

      clearSavedTimer();
      inFlightRef.current = true;
      setErrorMessage(null);
      setStatus('saving');

      let currentEntry: {
        task: () => Promise<SaveResult | boolean | void>;
        resolve?: (result: SaveResult) => void;
      } | null = { task };
      let lastResult: SaveResult = { ok: true };

      try {
        while (currentEntry) {
          const versionAtStart = editVersionRef.current;
          const activeEntry = currentEntry;
          currentEntry = null;

          const raw = await activeEntry.task();
          let result: SaveResult;
          if (typeof raw === 'boolean') {
            result = raw
              ? { ok: true }
              : { ok: false, error: formatSaveError(null) };
          } else if (raw && typeof raw === 'object' && 'ok' in raw) {
            result = raw;
          } else {
            result = { ok: true };
          }
          lastResult = result;

          if (queuedEntryRef.current) {
            activeEntry.resolve?.({
              ok: false,
              superseded: true,
              error: 'Digantikan oleh perubahan terbaru.',
            });
            currentEntry = queuedEntryRef.current;
            queuedEntryRef.current = null;
            continue;
          }

          if (!result.ok) {
            const msg = result.error || formatSaveError(null, result.status);
            const finalErr: SaveResult = { ok: false, error: msg, status: result.status };
            setErrorMessage(msg);
            setStatus('error');
            activeEntry.resolve?.(finalErr);
            return finalErr;
          }

          // Jika user sempat mengedit lagi selama request berjalan, tetap tampilkan status dirty
          // agar perubahan terbaru tidak dikira sudah tersimpan.
          const editedWhileSaving = editVersionRef.current !== versionAtStart;
          if (options?.keepDirtyOnSuccess || editedWhileSaving) {
            setStatus('dirty');
          } else {
            setStatus('saved');
            clearTimerRef.current = setTimeout(() => {
              clearTimerRef.current = null;
              setStatus((curr) => (curr === 'saved' ? 'idle' : curr));
            }, autoClearSavedMs);
          }
          activeEntry.resolve?.(result);
        }
        return lastResult;
      } catch (err) {
        const msg = formatSaveError(err);
        const failResult: SaveResult = { ok: false, error: msg };
        if (queuedEntryRef.current) {
          queuedEntryRef.current.resolve(failResult);
          queuedEntryRef.current = null;
        }
        setErrorMessage(msg);
        setStatus('error');
        return failResult;
      } finally {
        inFlightRef.current = false;
      }
    },
    [autoClearSavedMs, clearSavedTimer]
  );

  return {
    status,
    errorMessage,
    isDirty: status === 'dirty' || status === 'error',
    isSaving: status === 'saving',
    markDirty,
    clearDirty,
    dismissError,
    dismissToIdle,
    runSave,
  };
}

export type SaveMorphPhase = 'idle' | 'saving' | 'saved' | 'error';

export interface SaveMorphButtonProps {
  phase: SaveMorphPhase;
  idleLabel?: string;
  savingLabel?: string;
  savedLabel?: string;
  errorLabel?: string;
  disabled?: boolean;
  onClick?: () => void;
  className?: string;
}

/**
 * Tombol simpan yang berubah status:
 * biru Simpan → isi hijau bergerak di dalam tombol (tanpa persen) → hijau Tersimpan / merah Coba Lagi.
 * Isi hijau hanya tanda sedang jalan. Simpan form tidak punya progres byte.
 */
export function SaveMorphButton({
  phase,
  idleLabel = 'Simpan',
  savingLabel = 'Menyimpan…',
  savedLabel = 'Tersimpan',
  errorLabel = 'Coba Lagi',
  disabled = false,
  onClick,
  className = '',
}: SaveMorphButtonProps) {
  const prefersReducedMotion = useReducedMotion();
  const label =
    phase === 'saving'
      ? savingLabel
      : phase === 'saved'
        ? savedLabel
        : phase === 'error'
          ? errorLabel
          : idleLabel;
  const isBusy = phase === 'saving';
  const isSaved = phase === 'saved';
  const clickable = Boolean(onClick) && !disabled && !isBusy && !isSaved;

  return (
    <button
      type="button"
      onClick={clickable ? onClick : undefined}
      disabled={disabled || isBusy || isSaved}
      aria-busy={isBusy}
      className={`relative inline-flex h-8 min-h-0 min-w-[8.5rem] cursor-pointer items-center justify-center overflow-hidden rounded-lg px-3.5 text-xs font-semibold text-white transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed ${
        phase === 'saved'
          ? 'bg-[#15803D] focus-visible:outline-[#15803D]'
          : phase === 'error'
            ? 'bg-[#DC2626] hover:bg-[#B91C1C] focus-visible:outline-[#DC2626]'
            : phase === 'saving'
              ? 'bg-[#166534] focus-visible:outline-[#15803D]'
              : 'bg-[#1E45FB] hover:bg-[#3B5EFF] focus-visible:outline-[#1E45FB] disabled:opacity-50'
      } ${className}`}
    >
      {phase === 'saving' && (
        <span className="pointer-events-none absolute inset-0" aria-hidden="true">
          {prefersReducedMotion ? (
            <span className="absolute inset-y-0 left-0 w-2/5 bg-[#22C55E]" />
          ) : (
            <motion.span
              className="absolute inset-y-0 w-2/5 bg-[#22C55E]"
              initial={{ x: '-120%' }}
              animate={{ x: ['-120%', '280%'] }}
              transition={{ duration: 1.4, ease: 'easeInOut', repeat: Infinity }}
            />
          )}
        </span>
      )}
      <span className="relative z-10 truncate">{label}</span>
    </button>
  );
}

export interface SaveActionBarProps {
  status: SaveBarStatus;
  errorMessage?: string | null;
  dirtyLabel?: string;
  savingLabel?: string;
  savedLabel?: string;
  saveButtonLabel?: string;
  sticky?: boolean;
  onSave?: () => void;
  onDiscard?: () => void;
  onDismissError?: () => void;
}

/**
 * Bilah aksi simpan seragam untuk Workspace CRUD (Apple HIG / Editorial Minimalist):
 * - Muncul halus di bawah layar saat ada perubahan (`dirty`), saat menyimpan (`saving`),
 *   saat berhasil (`saved`), atau saat gagal (`error`).
 * - Permukaan kaca terang (putih transparan + hairline) agar ringan dan menyatu dengan Workspace.
 * - Tombol Simpan biru berubah saat proses: isi hijau bergerak di dalam tombol tanpa persen,
 *   lalu hijau Tersimpan atau merah Coba Lagi. Menghormati `prefers-reduced-motion`.
 * - Dilengkapi penjelasan alasan gagal yang jujur.
 */
export default function SaveActionBar({
  status,
  errorMessage,
  dirtyLabel = 'Ada perubahan belum disimpan',
  savingLabel = 'Menyimpan perubahan…',
  savedLabel = 'Berhasil tersimpan',
  saveButtonLabel = 'Simpan Perubahan',
  sticky = true,
  onSave,
  onDiscard,
  onDismissError,
}: SaveActionBarProps) {
  const prefersReducedMotion = useReducedMotion();
  const visible = status !== 'idle';

  return (
    <div
      className={
        sticky
          ? 'pointer-events-none sticky bottom-4 z-40 mt-6 flex justify-center px-2'
          : 'pointer-events-none mt-4 flex justify-center px-0'
      }
    >
      <AnimatePresence mode="wait">
        {visible && (
          <motion.div
            key="save-action-bar"
            role={status === 'error' ? 'alert' : 'status'}
            aria-live={status === 'error' ? 'assertive' : 'polite'}
            initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 14, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.98 }}
            transition={
              prefersReducedMotion
                ? { duration: 0 }
                : { type: 'spring', stiffness: 420, damping: 32 }
            }
            className={`pointer-events-auto relative w-full max-w-2xl overflow-hidden rounded-xl border shadow-lg shadow-black/5 backdrop-blur-xl ${
              status === 'error'
                ? 'border-red-200 bg-red-50/95 text-[#0D0D10]'
                : 'border-[#0D0D10]/10 bg-white/90 text-[#0D0D10]'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              {/* Kiri: Ikon Status + Pesan */}
              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                {status === 'error' && (
                  <>
                    <AlertCircle
                      className="h-4 w-4 shrink-0 text-red-600"
                      aria-hidden="true"
                    />
                    <span className="text-xs font-medium leading-snug text-red-700">
                      {errorMessage || 'Gagal menyimpan perubahan. Silakan coba lagi.'}
                    </span>
                  </>
                )}

                {status === 'dirty' && (
                  <>
                    <Save className="h-3.5 w-3.5 shrink-0 text-[#1E45FB]" aria-hidden="true" />
                    <span className="truncate text-xs font-medium text-[#0D0D10]">
                      {dirtyLabel}
                    </span>
                  </>
                )}
              </div>

              {/* Kanan: Tombol Aksi (Batal / Simpan / Coba Lagi) */}
              <div className="flex shrink-0 items-center gap-3">
                {status === 'dirty' && onDiscard && (
                  <button
                    type="button"
                    onClick={onDiscard}
                    className="inline-flex h-8 min-h-0 min-w-0 cursor-pointer items-center gap-1 rounded-md border-0 bg-transparent px-1 text-xs font-semibold text-[#64646E] transition-colors hover:text-[#0D0D10] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Batal</span>
                  </button>
                )}

                {(status === 'dirty' || status === 'saving' || status === 'saved') && onSave && (
                  <SaveMorphButton
                    phase={status === 'dirty' ? 'idle' : status}
                    idleLabel={saveButtonLabel}
                    savingLabel={savingLabel}
                    savedLabel={savedLabel}
                    onClick={onSave}
                  />
                )}

                {status === 'saved' && !onSave && (
                  <SaveMorphButton phase="saved" savedLabel={savedLabel} />
                )}

                {status === 'saving' && !onSave && (
                  <SaveMorphButton phase="saving" savingLabel={savingLabel} />
                )}

                {status === 'error' && onSave && (
                  <SaveMorphButton phase="error" onClick={onSave} />
                )}

                {status === 'error' && onDismissError && (
                  <button
                    type="button"
                    onClick={onDismissError}
                    aria-label="Tutup pesan gagal"
                    className="inline-flex h-7 w-7 min-h-0 min-w-0 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent text-[#64646E] transition-colors hover:text-[#0D0D10] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB]"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
