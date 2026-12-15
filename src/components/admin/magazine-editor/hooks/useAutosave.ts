'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { getWritableCsrfToken } from '@/lib/security/client-csrf';
import type { MagazineDoc, MagazineState } from '@/types/magazine';

export type AutosaveStatus = 'idle' | 'dirty' | 'saving' | 'saved' | 'error' | 'conflict';

export const AUTOSAVE_DELAY_MS = 1500;

interface UseAutosaveOptions {
  doc: MagazineDoc;
  version: number;
  dirtyRevision: number;
  csrfToken: string;
  enabled: boolean;
  onServerSync: (state: MagazineState, savedRevision: number) => void;
}

export function useAutosave({
  doc,
  version,
  dirtyRevision,
  csrfToken,
  enabled,
  onServerSync,
}: UseAutosaveOptions) {
  const [networkStatus, setNetworkStatus] = useState<'idle' | 'saving' | 'saved' | 'error' | 'conflict'>('idle');
  const [savedRevision, setSavedRevision] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const inFlightRef = useRef(false);
  const queuedRef = useRef<{ doc: MagazineDoc; revision: number } | null>(null);
  const latestVersionRef = useRef(version);
  const savedRevisionRef = useRef(0);
  const latestRevisionRef = useRef(dirtyRevision);
  const latestDocRef = useRef(doc);
  const networkStatusRef = useRef(networkStatus);

  // Sync ref di useLayoutEffect (sebelum paint/interaksi user) supaya
  // flushSave/executeSave membaca nilai terbaru tanpa melanggar react-hooks/refs.
  useLayoutEffect(() => {
    latestVersionRef.current = version;
    latestRevisionRef.current = dirtyRevision;
    latestDocRef.current = doc;
    networkStatusRef.current = networkStatus;
  }, [dirtyRevision, doc, networkStatus, version]);

  const updateNetworkStatus = useCallback(
    (next: 'idle' | 'saving' | 'saved' | 'error' | 'conflict') => {
      networkStatusRef.current = next;
      setNetworkStatus(next);
    },
    []
  );

  const executeSave = useCallback(
    async (initialDoc: MagazineDoc, initialRevision: number): Promise<boolean> => {
      if (inFlightRef.current) {
        queuedRef.current = { doc: initialDoc, revision: initialRevision };
        return true;
      }

      inFlightRef.current = true;
      updateNetworkStatus('saving');
      setErrorMessage(null);

      let nextPayload: { doc: MagazineDoc; revision: number } | null = {
        doc: initialDoc,
        revision: initialRevision,
      };

      try {
        while (nextPayload) {
          const current = nextPayload;
          nextPayload = null;

          const res = await fetch('/api/admin/leafthrough', {
            method: 'PUT',
            credentials: 'include',
            headers: {
              'Content-Type': 'application/json',
              'X-CSRF-Token': getWritableCsrfToken(csrfToken),
            },
            body: JSON.stringify({
              doc: current.doc,
              baseVersion: latestVersionRef.current,
            }),
          });

          const data = (await res.json().catch(() => ({}))) as Partial<MagazineState> & {
            error?: string;
            issues?: string[];
          };

          if (res.status === 409) {
            queuedRef.current = null;
            updateNetworkStatus('conflict');
            setErrorMessage(
              data.error || 'Dokumen sudah diubah di tab lain. Muat ulang sebelum melanjutkan.'
            );
            return false;
          }

          if (!res.ok || !data.draft || typeof data.version !== 'number') {
            queuedRef.current = null;
            updateNetworkStatus('error');
            setErrorMessage(data.issues?.[0] || data.error || 'Gagal menyimpan draft.');
            return false;
          }

          latestVersionRef.current = data.version;
          const nextSaved = Math.max(savedRevisionRef.current, current.revision);
          savedRevisionRef.current = nextSaved;
          setSavedRevision(nextSaved);

          onServerSync(
            {
              draft: data.draft,
              published: data.published ?? null,
              version: data.version,
            },
            current.revision
          );

          const queued = queuedRef.current;
          queuedRef.current = null;
          if (queued && queued.revision > savedRevisionRef.current) {
            nextPayload = queued;
          }
        }

        updateNetworkStatus('saved');
        return true;
      } catch {
        updateNetworkStatus('error');
        setErrorMessage('Koneksi terputus saat menyimpan draft.');
        return false;
      } finally {
        inFlightRef.current = false;
      }
    },
    [csrfToken, onServerSync, updateNetworkStatus]
  );

  /** Simpan segera (misalnya sebelum Publish atau saat tombol Simpan ditekan). */
  const flushSave = useCallback(async (): Promise<{ ok: boolean; version: number }> => {
    if (networkStatusRef.current === 'conflict') {
      return { ok: false, version: latestVersionRef.current };
    }
    if (latestRevisionRef.current <= savedRevisionRef.current && !inFlightRef.current) {
      return { ok: true, version: latestVersionRef.current };
    }
    const ok = await executeSave(latestDocRef.current, latestRevisionRef.current);
    return { ok, version: latestVersionRef.current };
  }, [executeSave]);

  const markSynced = useCallback(
    (revision: number) => {
      savedRevisionRef.current = revision;
      setSavedRevision(revision);
      queuedRef.current = null;
      setErrorMessage(null);
      updateNetworkStatus('idle');
    },
    [updateNetworkStatus]
  );

  const isDirty = dirtyRevision > savedRevision;

  // Debounce autosave 1,5 detik saat ada perubahan belum tersimpan
  useEffect(() => {
    if (!enabled) return;
    if (!isDirty) return;
    if (networkStatus === 'conflict') return;

    const timer = window.setTimeout(() => {
      void executeSave(doc, dirtyRevision);
    }, AUTOSAVE_DELAY_MS);

    return () => window.clearTimeout(timer);
  }, [dirtyRevision, doc, enabled, executeSave, isDirty, networkStatus]);

  // Guard beforeunload saat masih ada perubahan yang belum tersimpan
  useEffect(() => {
    const hasPending = isDirty || networkStatus === 'saving';
    if (!hasPending) return;

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty, networkStatus]);

  const status: AutosaveStatus =
    networkStatus === 'saving' || networkStatus === 'conflict' || networkStatus === 'error'
      ? networkStatus
      : isDirty
        ? 'dirty'
        : networkStatus;

  return {
    status,
    errorMessage,
    isDirty,
    flushSave,
    markSynced,
  };
}
