'use client';

import { useCallback, useState } from 'react';
import type { MagazineDoc } from '@/types/magazine';

export const MAX_EDITOR_HISTORY = 50;

interface HistoryState {
  past: MagazineDoc[];
  present: MagazineDoc;
  future: MagazineDoc[];
}

export function useEditorHistory(initialDoc: MagazineDoc) {
  const [history, setHistory] = useState<HistoryState>({
    past: [],
    present: initialDoc,
    future: [],
  });

  /** Ganti dokumen awal (saat muat dari server / reset), bersihkan tumpukan undo. */
  const reset = useCallback((doc: MagazineDoc) => {
    setHistory({ past: [], present: doc, future: [] });
  }, []);

  /** Catat perubahan baru ke riwayat undo (maks 50 langkah). */
  const push = useCallback((nextDoc: MagazineDoc) => {
    setHistory((prev) => ({
      past: [...prev.past.slice(-(MAX_EDITOR_HISTORY - 1)), prev.present],
      present: nextDoc,
      future: [],
    }));
  }, []);

  /**
   * Catat transaksi drag/resize sebagai SATU langkah undo dari `baselineDoc`
   * ke `finalDoc` (tidak mencatat per piksel).
   */
  const commitTransaction = useCallback((baselineDoc: MagazineDoc, finalDoc: MagazineDoc) => {
    setHistory((prev) => ({
      past: [...prev.past.slice(-(MAX_EDITOR_HISTORY - 1)), baselineDoc],
      present: finalDoc,
      future: [],
    }));
  }, []);

  /** Perbarui tampilan sementara tanpa menambah entri undo (live drag/input). */
  const replacePresent = useCallback((nextDoc: MagazineDoc) => {
    setHistory((prev) => ({ ...prev, present: nextDoc }));
  }, []);

  const undo = useCallback((): boolean => {
    if (history.past.length === 0) return false;
    setHistory((prev) => {
      if (prev.past.length === 0) return prev;
      const previous = prev.past[prev.past.length - 1];
      return {
        past: prev.past.slice(0, -1),
        present: previous,
        future: [prev.present, ...prev.future].slice(0, MAX_EDITOR_HISTORY),
      };
    });
    return true;
  }, [history.past.length]);

  const redo = useCallback((): boolean => {
    if (history.future.length === 0) return false;
    setHistory((prev) => {
      if (prev.future.length === 0) return prev;
      const [next, ...restFuture] = prev.future;
      return {
        past: [...prev.past.slice(-(MAX_EDITOR_HISTORY - 1)), prev.present],
        present: next,
        future: restFuture,
      };
    });
    return true;
  }, [history.future.length]);

  return {
    doc: history.present,
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
    undoCount: history.past.length,
    redoCount: history.future.length,
    reset,
    push,
    commitTransaction,
    replacePresent,
    undo,
    redo,
  };
}
