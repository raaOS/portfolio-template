'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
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
  const docRef = useRef(doc);
  const statusRef = useRef(status);
  const inFlightRef = useRef<Promise<boolean> | null>(null);
  const queuedRef = useRef<QueueItem | null>(null);
  const onServerSyncRef = useRef(onServerSync);

  useEffect(() => {
    versionRef.current = version;
  }, [version]);
  useEffect(() => {
    docRef.current = doc;
  }, [doc]);
  useEffect(() => {
    statusRef.current = status;
  }, [status]);
  useEffect(() => {
    onServerSyncRef.current = onServerSync;
  }, [onServerSync]);

  const markSynced = useCallback((revision: number) => {
    savedRevisionRef.current = revision;
    setStatus('saved');
  }, []);

  const saveNow = useCallback(
    async (payload: QueueItem): Promise<boolean> => {
      try {
        setStatus('saving');
        setErrorMessage(null);

        const res = await fetch('/api/admin/infinite-canvas', {
          method: 'PUT',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            'X-CSRF-Token': csrfToken,
          },
          body: JSON.stringify({ doc: payload.doc, baseVersion: versionRef.current }),
        });

        const data = await res.json().catch(() => ({}));

        if (res.status === 409) {
          queuedRef.current = null;
          setStatus('conflict');
          setErrorMessage(data?.error || 'Dokumen diubah di sesi lain.');
          return false;
        }

        if (!res.ok) {
          setStatus('error');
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
        setStatus('saved');
        return true;
      } catch {
        setStatus('error');
        setErrorMessage('Koneksi terputus. Draft belum tersimpan.');
        return false;
      } finally {
        inFlightRef.current = null;
      }
    },
    [csrfToken]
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
    if (inFlightRef.current) await inFlightRef.current;
    if (dirtyRevision > savedRevisionRef.current) {
      queuedRef.current = { doc: docRef.current, revision: dirtyRevision };
    }
    await drainQueue();
    return {
      ok: statusRef.current !== 'error' && statusRef.current !== 'conflict',
      version: versionRef.current,
    };
  }, [dirtyRevision, drainQueue]);

  useEffect(() => {
    if (
      !enabled ||
      statusRef.current === 'conflict' ||
      dirtyRevision <= savedRevisionRef.current
    ) {
      return;
    }

    setStatus('dirty');
    const timer = setTimeout(() => {
      if (inFlightRef.current) {
        queuedRef.current = { doc: docRef.current, revision: dirtyRevision };
        return;
      }
      queuedRef.current = { doc: docRef.current, revision: dirtyRevision };
      void drainQueue();
    }, CANVAS_AUTOSAVE_DELAY_MS);

    return () => clearTimeout(timer);
  }, [dirtyRevision, enabled, drainQueue]);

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
