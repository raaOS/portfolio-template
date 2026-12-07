'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { toCanvas } from 'html-to-image';
import MagazineDocument from '@/components/templates/leafthrough/MagazineDocument';
import '@/components/templates/leafthrough/leafthrough.css';
import { useAdminAuth } from '@/hooks/useAdminAuth';
import {
  MAGAZINE_PAGE_HEIGHT,
  MAGAZINE_PAGE_WIDTH,
  type MagazineDoc,
  type MagazineState,
} from '@/types/magazine';

interface ApiErrorPayload {
  error?: string;
  issues?: string[];
  warnings?: string[];
}

export default function AdminLeafThroughDebugPage() {
  const { csrfToken } = useAdminAuth();
  const [state, setState] = useState<MagazineState | null>(null);
  const [coverTitle, setCoverTitle] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorDetails, setErrorDetails] = useState<string[]>([]);
  const [rasterInfo, setRasterInfo] = useState<{
    width: number;
    height: number;
    blobUrl: string;
  } | null>(null);

  const stageRef = useRef<HTMLDivElement>(null);
  const rasterUrlRef = useRef<string | null>(null);

  const revokeRasterUrl = useCallback(() => {
    if (rasterUrlRef.current) {
      URL.revokeObjectURL(rasterUrlRef.current);
      rasterUrlRef.current = null;
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      try {
        const res = await fetch('/api/admin/leafthrough', {
          signal: controller.signal,
        });
        const data = (await res.json()) as MagazineState & ApiErrorPayload;
        if (!res.ok) {
          setErrorDetails([data.error || 'Gagal memuat dokumen majalah.']);
          return;
        }
        setState({ draft: data.draft, published: data.published, version: data.version });
        const titleBlock = data.draft.pages[0]?.blocks.find(
          (block) => block.id === 'block-cover-title'
        );
        setCoverTitle(titleBlock?.content.text || '');
      } catch (error) {
        if ((error as Error).name !== 'AbortError') {
          setErrorDetails(['Gagal menghubungi server.']);
        }
      } finally {
        setLoading(false);
      }
    }

    load();
    return () => {
      controller.abort();
      revokeRasterUrl();
    };
  }, [revokeRasterUrl]);

  const applyDocUpdate = (nextDoc: MagazineDoc): MagazineDoc => ({
    ...nextDoc,
    pages: nextDoc.pages.map((page, index) => {
      if (index !== 0) return page;
      return {
        ...page,
        blocks: page.blocks.map((block) =>
          block.id === 'block-cover-title'
            ? { ...block, content: { ...block.content, text: coverTitle } }
            : block
        ),
      };
    }),
  });

  const handleMutation = async (
    url: string,
    method: 'PUT' | 'POST',
    body: Record<string, unknown>,
    successLabel: string
  ) => {
    setBusy(true);
    setStatusMessage(null);
    setErrorDetails([]);
    try {
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': csrfToken,
        },
        body: JSON.stringify(body),
      });
      const data = (await res.json()) as MagazineState & ApiErrorPayload;
      if (!res.ok) {
        setErrorDetails([data.error || 'Permintaan ditolak.', ...(data.issues || [])]);
        return;
      }
      setState({ draft: data.draft, published: data.published, version: data.version });
      const titleBlock = data.draft.pages[0]?.blocks.find(
        (block) => block.id === 'block-cover-title'
      );
      setCoverTitle(titleBlock?.content.text || '');
      setStatusMessage(successLabel);
    } catch {
      setErrorDetails(['Terjadi kesalahan jaringan.']);
    } finally {
      setBusy(false);
    }
  };

  const handleSave = () => {
    if (!state) return;
    const nextDoc = applyDocUpdate(state.draft);
    void handleMutation(
      '/api/admin/leafthrough',
      'PUT',
      { doc: nextDoc, baseVersion: state.version },
      'Draft tersimpan.'
    );
  };

  const handlePublish = () => {
    if (!state) return;
    void handleMutation(
      '/api/admin/leafthrough/publish',
      'POST',
      { baseVersion: state.version },
      'Majalah dipublish.'
    );
  };

  const handleReset = (target: 'scaffold' | 'published') => {
    if (!state) return;
    void handleMutation(
      '/api/admin/leafthrough/reset',
      'POST',
      { target, baseVersion: state.version },
      `Draft direset ke ${target}.`
    );
  };

  const handleRasterTest = async () => {
    const firstSheet = stageRef.current?.querySelector<HTMLElement>('[data-magazine-sheet]');
    if (!firstSheet) {
      setErrorDetails(['Elemen .lt-sheet tidak ditemukan.']);
      return;
    }

    setBusy(true);
    setErrorDetails([]);
    try {
      const canvas = await toCanvas(firstSheet, {
        width: MAGAZINE_PAGE_WIDTH,
        height: MAGAZINE_PAGE_HEIGHT,
        pixelRatio: 1,
        skipFonts: true,
      });
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, 'image/webp', 0.92)
      );
      if (!blob) {
        setErrorDetails(['Gagal mengonversi canvas ke WebP blob.']);
        return;
      }
      revokeRasterUrl();
      const blobUrl = URL.createObjectURL(blob);
      rasterUrlRef.current = blobUrl;
      setRasterInfo({ width: canvas.width, height: canvas.height, blobUrl });
      canvas.width = 0;
      canvas.height = 0;
      setStatusMessage(`Rasterisasi halaman 1 berhasil (${MAGAZINE_PAGE_WIDTH}x${MAGAZINE_PAGE_HEIGHT}).`);
    } catch (error) {
      setErrorDetails([`Rasterisasi gagal: ${(error as Error).message}`]);
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return <div className="p-8 text-sm text-gray-600">Memuat dokumen LeafThrough...</div>;
  }

  return (
    <div className="min-h-screen bg-gray-100 p-6 text-gray-900">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="rounded-lg border border-gray-200 bg-white p-5">
          <h1 className="text-xl font-semibold">LeafThrough — Halaman Uji Fase 1</h1>
          <p className="mt-1 text-sm text-gray-600">
            Uji round-trip scaffold, simpan draft, publish, reset, dan rasterisasi 744x1024.
          </p>

          {state ? (
            <div className="mt-4 flex flex-wrap items-end gap-3">
              <label className="flex flex-col gap-1 text-xs font-medium text-gray-700">
                Judul Cover
                <input
                  type="text"
                  value={coverTitle}
                  onChange={(e) => setCoverTitle(e.target.value)}
                  className="rounded border border-gray-300 px-3 py-1.5 text-sm"
                />
              </label>

              <button
                type="button"
                disabled={busy}
                onClick={handleSave}
                className="rounded bg-gray-900 px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50"
              >
                Simpan Draft
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handlePublish}
                className="rounded bg-emerald-700 px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50"
              >
                Publish
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleReset('scaffold')}
                className="rounded border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium disabled:opacity-50"
              >
                Reset Scaffold
              </button>
              <button
                type="button"
                disabled={busy || !state.published}
                onClick={() => handleReset('published')}
                className="rounded border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium disabled:opacity-50"
              >
                Reset Published
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleRasterTest()}
                className="rounded border border-blue-600 px-3 py-1.5 text-sm font-medium text-blue-700 disabled:opacity-50"
              >
                Uji Rasterisasi Hal. 1
              </button>
            </div>
          ) : null}

          {state ? (
            <div className="mt-3 flex flex-wrap gap-4 text-xs text-gray-600">
              <span>Versi: {state.version}</span>
              <span>Halaman draft: {state.draft.pages.length}</span>
              <span>Status published: {state.published ? 'Ada' : 'Belum'}</span>
            </div>
          ) : null}

          {statusMessage ? (
            <p className="mt-3 rounded bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
              {statusMessage}
            </p>
          ) : null}
          {errorDetails.length > 0 ? (
            <ul className="mt-3 list-disc rounded bg-red-50 py-2 pr-3 pl-7 text-sm text-red-800">
              {errorDetails.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          ) : null}
        </header>

        {rasterInfo ? (
          <section className="rounded-lg border border-gray-200 bg-white p-4">
            <h2 className="mb-2 text-sm font-semibold">
              Hasil Rasterisasi ({rasterInfo.width} x {rasterInfo.height})
            </h2>
            <img
              src={rasterInfo.blobUrl}
              alt="Hasil rasterisasi halaman 1"
              className="max-w-xs border border-gray-300"
            />
          </section>
        ) : null}

        {state ? (
          <section ref={stageRef} className="overflow-x-auto pb-8">
            <MagazineDocument doc={state.draft} hidden={false} mode="editor" />
          </section>
        ) : null}
      </div>
    </div>
  );
}
