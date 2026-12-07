'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  Check,
  Eye,
  Grid,
  Loader2,
  Maximize2,
  Minimize2,
  Redo2,
  RotateCcw,
  Save,
  Send,
  Sparkles,
  Undo2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useAdminAuth } from '@/hooks/useAdminAuth';
import { useAdminContent } from '@/app/admin/hooks/useAdminContent';
import {
  ADMIN_DATA_GC_TIME,
  ADMIN_DATA_STALE_TIME,
  ADMIN_PLACEHOLDER_DATA,
  ADMIN_QUERY_KEYS,
  fetchAdminContact,
} from '@/app/admin/lib/adminQueries';
import { useConfirm } from '@/components/admin/ConfirmDialog';
import { useToast } from '@/contexts/ToastContext';
import { buildMagazineContactBinding, buildMagazineProjectMap } from '@/lib/magazine/bindings';
import {
  addBlockToPage,
  clampBlockBounds,
  deleteBlockFromPage,
  deletePage,
  duplicateBlockOnPage,
  duplicatePage,
  insertSinglePage,
  insertSpreadPages,
  reorderBlockLayer,
  reorderPage,
  tidyOddPages,
  updateBlockOnPage,
  updatePage,
  type LayerDirection,
} from '@/lib/magazine/editorOps';
import { createScaffoldDoc } from '@/lib/magazine/scaffold';
import { checkPublishable } from '@/lib/magazine/schema';
import { getWritableCsrfToken } from '@/lib/security/client-csrf';
import {
  MAGAZINE_PAGE_HEIGHT,
  MAGAZINE_PAGE_WIDTH,
  type MagazineBlock,
  type MagazineBlockType,
  type MagazineDoc,
  type MagazinePage,
  type MagazineState,
} from '@/types/magazine';
import BlockPalette from './BlockPalette';
import EditorCanvas from './EditorCanvas';
import Inspector from './Inspector';
import LayerList from './LayerList';
import PageStrip from './PageStrip';
import PreviewDialog from './PreviewDialog';
import { useAutosave } from './hooks/useAutosave';
import { useEditorHistory } from './hooks/useEditorHistory';
import type { BlockBox } from './snapGuides';

const INITIAL_DOC = createScaffoldDoc({ siteName: 'Portfolio' });
const ZOOM_PRESETS = [0.5, 0.75, 1, 1.25] as const;

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable
  );
}

async function fetchMagazineStateFromApi(signal?: AbortSignal): Promise<MagazineState> {
  const res = await fetch('/api/admin/leafthrough', {
    credentials: 'include',
    signal,
  });
  const data = (await res.json().catch(() => ({}))) as Partial<MagazineState> & {
    error?: string;
  };
  if (!res.ok || !data.draft || typeof data.version !== 'number') {
    throw new Error(data.error || 'Gagal memuat dokumen majalah.');
  }
  return {
    draft: data.draft,
    published: data.published ?? null,
    version: data.version,
  };
}

export default function MagazineEditor() {
  const { csrfToken } = useAdminAuth();
  const { projects, contentData: aboutData } = useAdminContent(csrfToken);
  const { showSuccess, showError, showWarning } = useToast();
  const { confirm } = useConfirm();

  const contactQuery = useQuery({
    queryKey: ADMIN_QUERY_KEYS.contact,
    queryFn: fetchAdminContact,
    staleTime: ADMIN_DATA_STALE_TIME,
    gcTime: ADMIN_DATA_GC_TIME,
    placeholderData: ADMIN_PLACEHOLDER_DATA.contact,
  });

  const history = useEditorHistory(INITIAL_DOC);
  const { doc, reset, push, commitTransaction, replacePresent, undo, redo } = history;

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const [publishedDoc, setPublishedDoc] = useState<MagazineDoc | null>(null);
  const [dirtyRevision, setDirtyRevision] = useState(0);

  const [activePageId, setActivePageId] = useState(INITIAL_DOC.pages[0].id);
  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(null);
  const [leftTab, setLeftTab] = useState<'pages' | 'layers'>('pages');
  const [zoom, setZoom] = useState(0.68);
  const [showGuides, setShowGuides] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [publishing, setPublishing] = useState(false);

  const dragBaselineRef = useRef<MagazineDoc | null>(null);
  const workspaceRef = useRef<HTMLDivElement>(null);

  const applyLoadedState = useCallback(
    (state: MagazineState) => {
      reset(state.draft);
      setPublishedDoc(state.published);
      setVersion(state.version);
      setDirtyRevision(0);
      setActivePageId((prev) =>
        state.draft.pages.some((p) => p.id === prev) ? prev : state.draft.pages[0].id
      );
      setSelectedBlockId(null);
    },
    [reset]
  );

  const loadFromServer = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const state = await fetchMagazineStateFromApi();
      applyLoadedState(state);
    } catch (error) {
      setLoadError(
        error instanceof Error ? error.message : 'Tidak dapat terhubung ke server majalah.'
      );
    } finally {
      setLoading(false);
    }
  }, [applyLoadedState]);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function init() {
      try {
        const state = await fetchMagazineStateFromApi(controller.signal);
        if (!active) return;
        applyLoadedState(state);
      } catch (error) {
        if (!active || (error as Error).name === 'AbortError') return;
        setLoadError(
          error instanceof Error ? error.message : 'Tidak dapat terhubung ke server majalah.'
        );
      } finally {
        if (active) setLoading(false);
      }
    }

    void init();
    return () => {
      active = false;
      controller.abort();
    };
  }, [applyLoadedState]);

  const handleServerSync = useCallback((state: MagazineState) => {
    setVersion(state.version);
    setPublishedDoc(state.published);
  }, []);

  const autosave = useAutosave({
    doc,
    version,
    dirtyRevision,
    csrfToken,
    enabled: !loading && !loadError,
    onServerSync: handleServerSync,
  });

  const commitDoc = useCallback(
    (nextDoc: MagazineDoc) => {
      push(nextDoc);
      setDirtyRevision((rev) => rev + 1);
    },
    [push]
  );

  const activePageIndex = useMemo(() => {
    const idx = doc.pages.findIndex((p) => p.id === activePageId);
    return idx >= 0 ? idx : 0;
  }, [activePageId, doc.pages]);

  const activePage = doc.pages[activePageIndex] || doc.pages[0];
  const selectedBlock = useMemo(
    () => activePage?.blocks.find((b) => b.id === selectedBlockId) ?? null,
    [activePage, selectedBlockId]
  );

  const projectMap = useMemo(() => buildMagazineProjectMap(projects), [projects]);
  const contactBinding = useMemo(
    () => buildMagazineContactBinding(aboutData, contactQuery.data),
    [aboutData, contactQuery.data]
  );

  const handleFitZoom = useCallback(() => {
    const el = workspaceRef.current;
    if (!el) {
      setZoom(0.68);
      return;
    }
    const availW = Math.max(300, el.clientWidth - 72);
    const availH = Math.max(400, el.clientHeight - 72);
    const fit = Math.min(availW / MAGAZINE_PAGE_WIDTH, availH / MAGAZINE_PAGE_HEIGHT, 1);
    setZoom(Math.max(0.35, Math.round(fit * 100) / 100));
  }, []);

  // Keyboard shortcuts (undo/redo, arrow nudge, delete, duplicate, escape)
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (previewOpen) return;
      if (isTypingTarget(event.target)) return;

      const mod = event.ctrlKey || event.metaKey;
      if (mod && event.key.toLowerCase() === 'z') {
        event.preventDefault();
        if (event.shiftKey) {
          if (redo()) setDirtyRevision((rev) => rev + 1);
        } else if (undo()) {
          setDirtyRevision((rev) => rev + 1);
        }
        return;
      }
      if (mod && event.key.toLowerCase() === 'y') {
        event.preventDefault();
        if (redo()) setDirtyRevision((rev) => rev + 1);
        return;
      }
      if (mod && event.key.toLowerCase() === 'd' && selectedBlock && activePage) {
        event.preventDefault();
        const res = duplicateBlockOnPage(doc, activePage.id, selectedBlock.id);
        if (res.blockId) {
          commitDoc(res.doc);
          setSelectedBlockId(res.blockId);
        }
        return;
      }

      if (event.key === 'Escape') {
        setSelectedBlockId(null);
        return;
      }

      if (!selectedBlock || !activePage) return;

      if (event.key === 'Delete' || event.key === 'Backspace') {
        event.preventDefault();
        commitDoc(deleteBlockFromPage(doc, activePage.id, selectedBlock.id));
        setSelectedBlockId(null);
        return;
      }

      const step = event.shiftKey ? 10 : 1;
      let dx = 0;
      let dy = 0;
      if (event.key === 'ArrowLeft') dx = -step;
      else if (event.key === 'ArrowRight') dx = step;
      else if (event.key === 'ArrowUp') dy = -step;
      else if (event.key === 'ArrowDown') dy = step;

      if (dx !== 0 || dy !== 0) {
        event.preventDefault();
        commitDoc(
          updateBlockOnPage(doc, activePage.id, selectedBlock.id, (prev) =>
            clampBlockBounds({ ...prev, x: prev.x + dx, y: prev.y + dy })
          )
        );
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activePage, commitDoc, doc, previewOpen, redo, selectedBlock, undo]);

  // Drag / resize preview + single-step transaction commit
  const handlePreviewBlockBox = useCallback(
    (blockId: string, box: BlockBox) => {
      if (!activePage) return;
      if (!dragBaselineRef.current) {
        dragBaselineRef.current = doc;
      }
      const next = updateBlockOnPage(doc, activePage.id, blockId, (prev) => ({
        ...prev,
        ...box,
      }));
      replacePresent(next);
    },
    [activePage, doc, replacePresent]
  );

  const handleCommitBlockBox = useCallback(
    (blockId: string, box: BlockBox) => {
      if (!activePage) return;
      const baseline = dragBaselineRef.current || doc;
      dragBaselineRef.current = null;
      const finalDoc = updateBlockOnPage(baseline, activePage.id, blockId, (prev) => ({
        ...prev,
        ...box,
      }));
      commitTransaction(baseline, finalDoc);
      setDirtyRevision((rev) => rev + 1);
    },
    [activePage, commitTransaction, doc]
  );

  const handleCancelBlockBox = useCallback(() => {
    const baseline = dragBaselineRef.current;
    dragBaselineRef.current = null;
    if (baseline) {
      replacePresent(baseline);
    }
  }, [replacePresent]);

  const handleAddBlock = (type: MagazineBlockType) => {
    if (!activePage) return;
    const result = addBlockToPage(doc, activePage.id, type);
    if (!result.blockId) {
      showWarning('Batas maksimal 40 blok per halaman sudah tercapai.');
      return;
    }
    commitDoc(result.doc);
    setSelectedBlockId(result.blockId);
  };

  const handlePublish = async () => {
    const check = checkPublishable(doc);
    if (!check.ok) {
      showError(check.issues[0] || 'Draft belum memenuhi syarat publish.');
      return;
    }

    setPublishing(true);
    try {
      const saved = await autosave.flushSave();
      if (!saved.ok) {
        showError('Simpan draft gagal sebelum publish.');
        return;
      }

      const res = await fetch('/api/admin/leafthrough/publish', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': getWritableCsrfToken(csrfToken),
        },
        body: JSON.stringify({ baseVersion: saved.version }),
      });

      const data = (await res.json().catch(() => ({}))) as Partial<MagazineState> & {
        error?: string;
        issues?: string[];
        warnings?: string[];
      };

      if (!res.ok || !data.draft || typeof data.version !== 'number') {
        showError(data.issues?.[0] || data.error || 'Gagal mempublish majalah.');
        return;
      }

      setVersion(data.version);
      setPublishedDoc(data.published ?? data.draft);
      autosave.markSynced(dirtyRevision);
      if (data.warnings?.length) {
        showWarning(`Majalah dipublish dengan catatan: ${data.warnings[0]}`);
      } else {
        showSuccess('Majalah berhasil dipublish!');
      }
    } catch {
      showError('Koneksi terputus saat publish majalah.');
    } finally {
      setPublishing(false);
    }
  };

  const handleReset = async (target: 'published' | 'scaffold') => {
    const ok = await confirm({
      title: target === 'published' ? 'Reset ke versi Published?' : 'Reset ke Scaffold Awal?',
      message:
        target === 'published'
          ? 'Semua perubahan draft yang belum dipublish akan diganti dengan versi live terakhir.'
          : 'Semua halaman draft akan dikembalikan ke 4 halaman scaffold awal. Versi live tidak berubah.',
      confirmText: 'Ya, Reset Draft',
      cancelText: 'Batal',
    });
    if (!ok) return;

    try {
      const res = await fetch('/api/admin/leafthrough/reset', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': getWritableCsrfToken(csrfToken),
        },
        body: JSON.stringify({ target, baseVersion: version }),
      });
      const data = (await res.json().catch(() => ({}))) as Partial<MagazineState> & {
        error?: string;
      };
      if (!res.ok || !data.draft || typeof data.version !== 'number') {
        showError(data.error || 'Gagal mereset draft.');
        return;
      }
      reset(data.draft);
      setVersion(data.version);
      setPublishedDoc(data.published ?? null);
      setDirtyRevision(0);
      autosave.markSynced(0);
      setActivePageId(data.draft.pages[0].id);
      setSelectedBlockId(null);
      showSuccess(
        target === 'published' ? 'Draft dimuat ulang dari published.' : 'Draft direset ke scaffold.'
      );
    } catch {
      showError('Gagal menghubungi server saat reset draft.');
    }
  };

  if (loading) {
    return (
      <div className="flex h-full min-h-[480px] items-center justify-center bg-gray-50 text-sm text-gray-600">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        Memuat Editor Majalah...
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="flex h-full min-h-[480px] flex-col items-center justify-center gap-3 bg-gray-50 p-6 text-center">
        <p className="text-sm font-medium text-red-700">{loadError}</p>
        <button
          type="button"
          onClick={() => void loadFromServer()}
          className="rounded-md bg-gray-900 px-3 py-1.5 text-xs font-medium text-white"
        >
          Coba Lagi
        </button>
      </div>
    );
  }

  const isOdd = doc.pages.length % 2 !== 0;

  return (
    <div
      className={
        isFullscreen
          ? 'fixed inset-0 z-[9500] flex flex-col bg-white text-gray-900'
          : 'flex h-full min-h-[640px] flex-col bg-white text-gray-900'
      }
    >
      {/* Top Framer-style Studio Toolbar */}
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200 bg-white px-3 py-2">
        <div className="flex items-center gap-2">
          <span className="rounded bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900">
            Majalah
          </span>
          <span className="text-xs text-gray-500">
            Hal. {activePageIndex + 1}/{doc.pages.length}
          </span>

          <div className="mx-1 h-4 w-px bg-gray-200" />

          <button
            type="button"
            disabled={!history.canUndo}
            onClick={() => {
              if (undo()) setDirtyRevision((rev) => rev + 1);
            }}
            className="rounded p-1.5 text-gray-600 hover:bg-gray-100 disabled:opacity-30"
            title="Undo (Ctrl+Z)"
            aria-label="Undo"
          >
            <Undo2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            disabled={!history.canRedo}
            onClick={() => {
              if (redo()) setDirtyRevision((rev) => rev + 1);
            }}
            className="rounded p-1.5 text-gray-600 hover:bg-gray-100 disabled:opacity-30"
            title="Redo (Ctrl+Shift+Z)"
            aria-label="Redo"
          >
            <Redo2 className="h-4 w-4" />
          </button>

          <div className="mx-1 h-4 w-px bg-gray-200" />

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.35, Math.round((z - 0.1) * 100) / 100))}
              className="rounded p-1 text-gray-600 hover:bg-gray-100"
              aria-label="Perkecil kanvas"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <select
              aria-label="Zoom kanvas"
              value={String(zoom)}
              onChange={(e) => {
                if (e.target.value === 'fit') handleFitZoom();
                else setZoom(Number(e.target.value));
              }}
              className="rounded border border-gray-200 bg-gray-50 px-1.5 py-0.5 text-xs font-medium"
            >
              <option value="fit">Fit</option>
              {!ZOOM_PRESETS.includes(zoom as (typeof ZOOM_PRESETS)[number]) ? (
                <option value={String(zoom)}>{Math.round(zoom * 100)}%</option>
              ) : null}
              {ZOOM_PRESETS.map((z) => (
                <option key={z} value={String(z)}>
                  {Math.round(z * 100)}%
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.5, Math.round((z + 0.1) * 100) / 100))}
              className="rounded p-1 text-gray-600 hover:bg-gray-100"
              aria-label="Perbesar kanvas"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowGuides((g) => !g)}
            className={`inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium ${
              showGuides
                ? 'bg-blue-50 text-blue-700'
                : 'text-gray-600 hover:bg-gray-100'
            }`}
            title="Tampilkan margin 68px & garis tengah"
          >
            <Grid className="h-3.5 w-3.5" />
            Guides
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isOdd ? (
            <button
              type="button"
              onClick={() => commitDoc(tidyOddPages(doc))}
              className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-900 hover:bg-amber-100"
            >
              <Sparkles className="h-3.5 w-3.5 text-amber-600" />
              Ganjil — Rapikan
            </button>
          ) : null}

          {/* Autosave status */}
          <div className="flex items-center gap-1.5 text-xs">
            {autosave.status === 'saving' ? (
              <span className="inline-flex items-center gap-1 text-gray-500">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Menyimpan...
              </span>
            ) : autosave.status === 'saved' || autosave.status === 'idle' ? (
              <span className="inline-flex items-center gap-1 text-emerald-700">
                <Check className="h-3.5 w-3.5" />
                Tersimpan
              </span>
            ) : autosave.status === 'dirty' ? (
              <button
                type="button"
                onClick={() => void autosave.flushSave()}
                className="inline-flex items-center gap-1 rounded border border-gray-300 px-2 py-0.5 text-gray-700 hover:bg-gray-100"
              >
                <Save className="h-3 w-3" />
                Simpan
              </button>
            ) : autosave.status === 'conflict' ? (
              <button
                type="button"
                onClick={() => void loadFromServer()}
                className="inline-flex items-center gap-1 rounded bg-red-600 px-2 py-1 font-medium text-white hover:bg-red-700"
              >
                <AlertTriangle className="h-3.5 w-3.5" />
                Konflik — Muat Ulang
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void autosave.flushSave()}
                className="inline-flex items-center gap-1 rounded bg-red-50 px-2 py-1 font-medium text-red-700 hover:bg-red-100"
                title={autosave.errorMessage || undefined}
              >
                <AlertTriangle className="h-3.5 w-3.5" />
                Gagal — Coba Lagi
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            className="inline-flex items-center gap-1 rounded-md border border-gray-300 bg-white px-2.5 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50"
          >
            <Eye className="h-3.5 w-3.5" />
            Pratinjau 3D
          </button>

          <button
            type="button"
            disabled={!publishedDoc}
            onClick={() => void handleReset('published')}
            className="inline-flex items-center gap-1 rounded-md border border-gray-300 bg-white px-2 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-40"
            title="Reset draft ke versi published terakhir"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Published
          </button>

          <button
            type="button"
            onClick={() => void handleReset('scaffold')}
            className="rounded-md border border-gray-300 bg-white px-2 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50"
            title="Reset draft ke scaffold awal"
          >
            Scaffold
          </button>

          <button
            type="button"
            disabled={publishing || isOdd}
            onClick={() => void handlePublish()}
            className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-3 py-1 text-xs font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-45"
            title={isOdd ? 'Publish wajib jumlah halaman genap' : 'Terbitkan draft ke situs publik'}
          >
            {publishing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Send className="h-3.5 w-3.5" />
            )}
            Publish
          </button>

          <button
            type="button"
            onClick={() => setIsFullscreen((fs) => !fs)}
            className="rounded-md border border-gray-300 bg-white p-1.5 text-gray-700 hover:bg-gray-50"
            title={isFullscreen ? 'Keluar layar penuh' : 'Layar penuh'}
            aria-label={isFullscreen ? 'Keluar layar penuh' : 'Layar penuh'}
          >
            {isFullscreen ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </header>

      {/* Main 3-Pane Studio */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Left Sidebar: Pages & Layers */}
        <aside className="flex w-60 shrink-0 flex-col border-r border-gray-200 bg-white">
          <div className="grid grid-cols-2 border-b border-gray-200">
            <button
              type="button"
              onClick={() => setLeftTab('pages')}
              className={`border-b-2 py-2 text-xs font-semibold ${
                leftTab === 'pages'
                  ? 'border-gray-900 text-gray-900'
                  : 'border-transparent text-gray-500 hover:text-gray-800'
              }`}
            >
              Halaman
            </button>
            <button
              type="button"
              onClick={() => setLeftTab('layers')}
              className={`border-b-2 py-2 text-xs font-semibold ${
                leftTab === 'layers'
                  ? 'border-gray-900 text-gray-900'
                  : 'border-transparent text-gray-500 hover:text-gray-800'
              }`}
            >
              Layer ({activePage.blocks.length})
            </button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto">
            {leftTab === 'pages' ? (
              <PageStrip
                doc={doc}
                activePageId={activePage.id}
                onSelectPage={(pageId) => {
                  setActivePageId(pageId);
                  setSelectedBlockId(null);
                }}
                onInsertSpread={(afterIdx) => {
                  const next = insertSpreadPages(doc, afterIdx);
                  if (next !== doc) {
                    commitDoc(next);
                    const target = next.pages[Math.min(afterIdx + 1, next.pages.length - 2)];
                    if (target) setActivePageId(target.id);
                    setSelectedBlockId(null);
                  }
                }}
                onInsertSingle={(afterIdx) => {
                  const next = insertSinglePage(doc, afterIdx);
                  if (next !== doc) {
                    commitDoc(next);
                    const target = next.pages[Math.min(afterIdx + 1, next.pages.length - 2)];
                    if (target) setActivePageId(target.id);
                    setSelectedBlockId(null);
                  }
                }}
                onDuplicatePage={(idx) => {
                  const next = duplicatePage(doc, idx);
                  if (next !== doc) {
                    commitDoc(next);
                    const target = next.pages[idx + 1];
                    if (target) setActivePageId(target.id);
                    setSelectedBlockId(null);
                  }
                }}
                onDeletePage={(idx) => {
                  const next = deletePage(doc, idx);
                  if (next !== doc) {
                    commitDoc(next);
                    const fallback = next.pages[Math.min(idx, next.pages.length - 1)];
                    if (fallback) setActivePageId(fallback.id);
                    setSelectedBlockId(null);
                  }
                }}
                onMovePage={(fromIdx, toIdx) => {
                  const next = reorderPage(doc, fromIdx, toIdx);
                  if (next !== doc) commitDoc(next);
                }}
                onTidyOddPages={() => commitDoc(tidyOddPages(doc))}
              />
            ) : (
              <LayerList
                blocks={activePage.blocks}
                selectedBlockId={selectedBlockId}
                projectMap={projectMap}
                onSelectBlock={(id) => setSelectedBlockId(id)}
                onReorderLayer={(blockId, direction: LayerDirection) =>
                  commitDoc(reorderBlockLayer(doc, activePage.id, blockId, direction))
                }
                onDeleteBlock={(blockId) => {
                  commitDoc(deleteBlockFromPage(doc, activePage.id, blockId));
                  if (selectedBlockId === blockId) setSelectedBlockId(null);
                }}
              />
            )}
          </div>
        </aside>

        {/* Center Canvas Workspace */}
        <main ref={workspaceRef} className="min-w-0 flex-1 overflow-auto">
          <EditorCanvas
            key={activePage.id}
            page={activePage}
            pageNumber={activePageIndex + 1}
            zoom={zoom}
            showGuides={showGuides}
            selectedBlockId={selectedBlockId}
            projectMap={projectMap}
            contact={contactBinding}
            onSelectBlock={(id) => setSelectedBlockId(id)}
            onPreviewBlockBox={handlePreviewBlockBox}
            onCommitBlockBox={handleCommitBlockBox}
            onCancelBlockBox={handleCancelBlockBox}
            onCommitText={(blockId, text) =>
              commitDoc(
                updateBlockOnPage(doc, activePage.id, blockId, (prev) => ({
                  ...prev,
                  content: { ...prev.content, text },
                }))
              )
            }
          />
        </main>

        {/* Right Sidebar: Block Palette + Contextual Inspector */}
        <aside className="flex w-76 shrink-0 flex-col border-l border-gray-200 bg-white">
          <BlockPalette
            blockCount={activePage.blocks.length}
            onAddBlock={handleAddBlock}
          />
          <div className="min-h-0 flex-1">
            <Inspector
              doc={doc}
              page={activePage}
              selectedBlock={selectedBlock}
              projects={projects}
              projectMap={projectMap}
              contactBinding={contactBinding}
              aboutData={aboutData ?? undefined}
              csrfToken={csrfToken}
              onUpdatePage={(updater: (page: MagazinePage) => MagazinePage) =>
                commitDoc(updatePage(doc, activePage.id, updater))
              }
              onUpdateBlock={(blockId: string, updater: (block: MagazineBlock) => MagazineBlock) =>
                commitDoc(updateBlockOnPage(doc, activePage.id, blockId, updater))
              }
              onUpdateTheme={(patch) =>
                commitDoc({ ...doc, theme: { ...doc.theme, ...patch } })
              }
              onDuplicateBlock={(blockId) => {
                const res = duplicateBlockOnPage(doc, activePage.id, blockId);
                if (res.blockId) {
                  commitDoc(res.doc);
                  setSelectedBlockId(res.blockId);
                }
              }}
              onDeleteBlock={(blockId) => {
                commitDoc(deleteBlockFromPage(doc, activePage.id, blockId));
                if (selectedBlockId === blockId) setSelectedBlockId(null);
              }}
            />
          </div>
        </aside>
      </div>

      <PreviewDialog
        open={previewOpen}
        doc={doc}
        projectMap={projectMap}
        contact={contactBinding}
        onClose={() => setPreviewOpen(false)}
      />
    </div>
  );
}
