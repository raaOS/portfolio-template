'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { getWritableCsrfToken } from '@/lib/security/client-csrf';
import type { InfiniteCanvasDoc, InfiniteCanvasState } from '@/lib/infinite-canvas/types';

export type CanvasAutosaveStatus =
  | 'idle'
  | 'dirty'
  | 'saving'
  | 'saved'
  | 'error'
  | 'conflict';

export const CANVAS_AUTOSAVE_DELAY_MS = 1500;

interface UseCanvasAutosaveOptions {
  doc: InfiniteCanvasDoc;
  version: number;
  dirtyRevision: number;
  enabled: boolean;
  csrfToken: string;
  onServerSync: (state: InfiniteCanvasState, savedRevision: number) => void;
}

interface QueueItem {
  doc: InfiniteCanvasDoc;
  revision: number;
}

export function useCanvasAutosave({
  doc,
  version,
  dirtyRevision,
  enabled,
  csrfToken,
  onServerSync,
}: UseCanvasAutosaveOptions) {
  const [status, setStatus] = useState<CanvasAutosaveStatus>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const versionRef = useRef(version);
  const savedRevisionRef = useRef(dirtyRevision);
  const dirtyRevisionRef = useRef(dirtyRevision);
  const docRef = useRef(doc);
  const statusRef = useRef(status);
  const inFlightRef = useRef<Promise<boolean> | null>(null);
  const queuedRef = useRef<QueueItem | null>(null);
  const onServerSyncRef = useRef(onServerSync);

  // Sync refs di useLayoutEffect (sebelum paint/interaksi user) agar callback
  // async membaca nilai terbaru dan tetap patuh rule react-hooks/refs.
  useLayoutEffect(() => {
    versionRef.current = version;
    dirtyRevisionRef.current = dirtyRevision;
    docRef.current = doc;
    statusRef.current = status;
    onServerSyncRef.current = onServerSync;
  }, [dirtyRevision, doc, onServerSync, status, version]);

  const updateStatus = useCallback((next: CanvasAutosaveStatus) => {
    statusRef.current = next;
    setStatus(next);
  }, []);

  const markSynced = useCallback(
    (revision: number) => {
      savedRevisionRef.current = revision;
      queuedRef.current = null;
      setErrorMessage(null);
      updateStatus(dirtyRevisionRef.current > revision ? 'dirty' : 'saved');
    },
    [updateStatus]
  );

  const saveNow = useCallback(
    async (payload: QueueItem): Promise<boolean> => {
      try {
        updateStatus('saving');
        setErrorMessage(null);

        const res = await fetch('/api/admin/infinite-canvas', {
          method: 'PUT',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            'X-CSRF-Token': getWritableCsrfToken(csrfToken),
          },
          body: JSON.stringify({ doc: payload.doc, baseVersion: versionRef.current }),
        });

        const data = await res.json().catch(() => ({}));

        if (res.status === 409) {
          queuedRef.current = null;
          updateStatus('conflict');
          setErrorMessage(data?.error || 'Dokumen diubah di sesi lain.');
          return false;
        }

        if (!res.ok) {
          updateStatus('error');
          setErrorMessage(
            Array.isArray(data?.issues) && data.issues.length > 0
              ? data.issues[0]
              : data?.error || 'Gagal menyimpan draft.'
          );
          return false;
        }

        if (typeof data?.state?.version === 'number') {
          versionRef.current = data.state.version;
        }
        savedRevisionRef.current = payload.revision;
        onServerSyncRef.current(data.state as InfiniteCanvasState, payload.revision);
        updateStatus(dirtyRevisionRef.current > payload.revision ? 'dirty' : 'saved');
        return true;
      } catch {
        updateStatus('error');
        setErrorMessage('Koneksi terputus. Draft belum tersimpan.');
        return false;
      } finally {
        inFlightRef.current = null;
      }
    },
    [csrfToken, updateStatus]
  );

  const drainQueue = useCallback(async () => {
    while (queuedRef.current) {
      const next = queuedRef.current;
      queuedRef.current = null;
      if (next.revision <= savedRevisionRef.current) continue;

      inFlightRef.current = saveNow(next);
      const ok = await inFlightRef.current;
      if (!ok) break;
    }
  }, [saveNow]);

  const flushSave = useCallback(async () => {
    const targetRevision = dirtyRevisionRef.current;
    if (inFlightRef.current) await inFlightRef.current;
    const latestRevision = Math.max(targetRevision, dirtyRevisionRef.current);
    if (latestRevision > savedRevisionRef.current) {
      queuedRef.current = { doc: docRef.current, revision: latestRevision };
    }
    await drainQueue();
    return {
      ok: statusRef.current !== 'error' && statusRef.current !== 'conflict',
      version: versionRef.current,
    };
  }, [drainQueue]);

  useEffect(() => {
    if (
      !enabled ||
      statusRef.current === 'conflict' ||
      dirtyRevision <= savedRevisionRef.current
    ) {
      return;
    }

    updateStatus('dirty');
    const timer = setTimeout(() => {
      if (inFlightRef.current) {
        queuedRef.current = { doc: docRef.current, revision: dirtyRevision };
        return;
      }
      queuedRef.current = { doc: docRef.current, revision: dirtyRevision };
      void drainQueue();
    }, CANVAS_AUTOSAVE_DELAY_MS);

    return () => clearTimeout(timer);
  }, [dirtyRevision, enabled, drainQueue, updateStatus]);

  useEffect(() => {
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      if (dirtyRevision > savedRevisionRef.current || status === 'saving') {
        event.preventDefault();
        event.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [dirtyRevision, status]);

  return {
    status,
    errorMessage,
    flushSave,
    markSynced,
    setStatus,
  };
}
