'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  Eye,
  Grid,
  Loader2,
  Maximize2,
  Minimize2,
  MoreHorizontal,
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
  const menuRef = useRef<HTMLDetailsElement>(null);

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
      <div className="flex h-full min-h-[480px] items-center justify-center gap-2 bg-[#f5f5f7] text-[12px] text-[#86868b]">
        <Loader2 className="h-4 w-4 animate-spin" />
        Memuat Editor Majalah...
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="flex h-full min-h-[480px] flex-col items-center justify-center gap-3 bg-[#f5f5f7] p-6 text-center">
        <p className="text-[12px] font-medium text-[#ff3b30]">{loadError}</p>
        <button
          type="button"
          onClick={() => void loadFromServer()}
          className="h-8 rounded-md bg-[#0071e3] px-3 text-[11px] font-medium text-white transition-colors hover:bg-[#0077ed]"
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
          ? 'fixed inset-0 z-[9500] flex flex-col bg-[#f5f5f7] text-[#1d1d1f]'
          : 'flex h-full min-h-[560px] flex-col bg-[#f5f5f7] text-[#1d1d1f]'
      }
    >
      {/* Toolbar */}
      <header className="flex h-12 shrink-0 items-center gap-2 border-b border-black/[0.07] bg-white px-4">
        <div className="flex items-baseline gap-2">
          <h1 className="text-[13px] font-semibold tracking-[-0.01em]">Majalah</h1>
          <span className="text-[11px] tabular-nums text-[#86868b]">
            Hal. {activePageIndex + 1}/{doc.pages.length}
          </span>
        </div>

        <div className="mx-1 h-4 w-px bg-black/[0.08]" />

        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={!history.canUndo}
            onClick={() => {
              if (undo()) setDirtyRevision((rev) => rev + 1);
            }}
            className="flex h-7 w-7 items-center justify-center rounded-md text-[#6e6e73] transition-colors hover:text-[#1d1d1f] disabled:opacity-25"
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
            className="flex h-7 w-7 items-center justify-center rounded-md text-[#6e6e73] transition-colors hover:text-[#1d1d1f] disabled:opacity-25"
            title="Redo (Ctrl+Shift+Z)"
            aria-label="Redo"
          >
            <Redo2 className="h-4 w-4" />
          </button>

          <div className="mx-1 h-4 w-px bg-black/[0.08]" />

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.35, Math.round((z - 0.1) * 100) / 100))}
              className="flex h-7 w-7 items-center justify-center rounded-md text-[#6e6e73] transition-colors hover:text-[#1d1d1f]"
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
              className="h-7 rounded-md bg-transparent px-1 text-[11px] font-medium tabular-nums text-[#6e6e73] transition-colors hover:text-[#1d1d1f] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071e3]/50"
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
              className="flex h-7 w-7 items-center justify-center rounded-md text-[#6e6e73] transition-colors hover:text-[#1d1d1f]"
              aria-label="Perbesar kanvas"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowGuides((g) => !g)}
            className={`inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-[11px] font-medium transition-colors ${
              showGuides
                ? 'text-[#0071e3]'
                : 'text-[#6e6e73] hover:text-[#1d1d1f]'
            }`}
            title="Tampilkan margin 68px & garis tengah"
          >
            <Grid className="h-3.5 w-3.5" />
            Guides
          </button>
        </div>

        <div className="ml-auto flex items-center gap-1.5">
          {isOdd ? (
            <button
              type="button"
              onClick={() => commitDoc(tidyOddPages(doc))}
              className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-[11px] font-medium text-[#8a5a00] transition-colors hover:text-[#6b4600]"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Ganjil — Rapikan
            </button>
          ) : null}

          {/* Autosave status */}
          <div className="flex items-center text-[11px]">
            {autosave.status === 'saving' ? (
              <span className="inline-flex items-center gap-1.5 text-[#86868b]">
                <Loader2 className="h-3 w-3 animate-spin" />
                Menyimpan...
              </span>
            ) : autosave.status === 'saved' || autosave.status === 'idle' ? (
              <span className="inline-flex items-center gap-1.5 text-[#86868b]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#30d158]" />
                Tersimpan
              </span>
            ) : autosave.status === 'dirty' ? (
              <button
                type="button"
                onClick={() => void autosave.flushSave()}
                className="inline-flex h-7 items-center gap-1 rounded-md px-1.5 font-medium text-[#0071e3] transition-colors hover:text-[#0077ed]"
              >
                <Save className="h-3 w-3" />
                Simpan
              </button>
            ) : autosave.status === 'conflict' ? (
              <button
                type="button"
                onClick={() => void loadFromServer()}
                className="inline-flex h-7 items-center gap-1 rounded-md px-1.5 font-medium text-[#ff3b30] transition-colors hover:text-[#d70015]"
              >
                <AlertTriangle className="h-3.5 w-3.5" />
                Konflik — Muat Ulang
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void autosave.flushSave()}
                className="inline-flex h-7 items-center gap-1 rounded-md px-1.5 font-medium text-[#ff3b30] transition-colors hover:text-[#d70015]"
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
            className="inline-flex h-7 items-center gap-1.5 rounded-md border border-black/10 bg-white px-2.5 text-[11px] font-medium text-[#1d1d1f] transition-colors hover:border-black/25 hover:text-black"
          >
            <Eye className="h-3.5 w-3.5" />
            Pratinjau 3D
          </button>

          <button
            type="button"
            disabled={publishing || isOdd}
            onClick={() => void handlePublish()}
            className="inline-flex h-7 items-center gap-1.5 rounded-md bg-[#0071e3] px-3 text-[11px] font-semibold text-white transition-colors hover:bg-[#0077ed] disabled:cursor-not-allowed disabled:opacity-40"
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
            className="flex h-7 w-7 items-center justify-center rounded-md text-[#6e6e73] transition-colors hover:text-[#1d1d1f]"
            title={isFullscreen ? 'Keluar layar penuh' : 'Layar penuh'}
            aria-label={isFullscreen ? 'Keluar layar penuh' : 'Layar penuh'}
          >
            {isFullscreen ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
          </button>

          <details ref={menuRef} className="relative">
            <summary
              className="flex h-7 w-7 cursor-pointer list-none items-center justify-center rounded-md text-[#6e6e73] transition-colors hover:text-[#1d1d1f] focus-visible:ring-2 focus-visible:ring-[#0071e3]/30 focus-visible:outline-none [&::-webkit-details-marker]:hidden"
              title="Aksi lain"
              aria-label="Aksi lain"
            >
              <MoreHorizontal className="h-4 w-4" />
            </summary>
            <div className="absolute top-full right-0 z-20 mt-1 w-52 rounded-lg border border-black/10 bg-white p-1 shadow-[0_12px_32px_rgba(0,0,0,0.12)]">
              <button
                type="button"
                disabled={!publishedDoc}
                onClick={() => {
                  menuRef.current?.removeAttribute('open');
                  void handleReset('published');
                }}
                className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[11px] text-[#1d1d1f] transition-colors hover:bg-black/[0.04] disabled:opacity-40"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Muat Published
              </button>
              <button
                type="button"
                onClick={() => {
                  menuRef.current?.removeAttribute('open');
                  void handleReset('scaffold');
                }}
                className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[11px] text-[#1d1d1f] transition-colors hover:bg-black/[0.04]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Scaffold Awal
              </button>
            </div>
          </details>
        </div>
      </header>

      {/* Main 3-Pane Studio */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Left Sidebar: Pages & Layers */}
        <aside className="flex w-[236px] shrink-0 flex-col border-r border-black/[0.06] bg-[#fbfbfd]">
          <div className="p-3 pb-2">
            <div className="flex rounded-lg bg-black/[0.04] p-0.5">
              <button
                type="button"
                onClick={() => setLeftTab('pages')}
                className={`h-7 flex-1 rounded-[7px] text-[11px] font-medium transition-colors ${
                  leftTab === 'pages'
                    ? 'bg-white text-[#1d1d1f] shadow-[0_1px_2px_rgba(0,0,0,0.08)]'
                    : 'text-[#6e6e73] hover:text-[#1d1d1f]'
                }`}
              >
                Halaman
              </button>
              <button
                type="button"
                onClick={() => setLeftTab('layers')}
                className={`h-7 flex-1 rounded-[7px] text-[11px] font-medium transition-colors ${
                  leftTab === 'layers'
                    ? 'bg-white text-[#1d1d1f] shadow-[0_1px_2px_rgba(0,0,0,0.08)]'
                    : 'text-[#6e6e73] hover:text-[#1d1d1f]'
                }`}
              >
                Layer ({activePage.blocks.length})
              </button>
            </div>
          </div>

          <div className="magazine-panel-scroll min-h-0 flex-1 overflow-y-auto">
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
        <main ref={workspaceRef} className="magazine-panel-scroll relative min-w-0 flex-1 overflow-auto bg-[#f5f5f7]">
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
        <aside className="flex w-[300px] shrink-0 flex-col border-l border-black/[0.06] bg-[#fbfbfd]">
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
