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
import { useAdminContent } from '@/app/workspace/hooks/useAdminContent';
import {
  ADMIN_DATA_GC_TIME,
  ADMIN_DATA_STALE_TIME,
  ADMIN_PLACEHOLDER_DATA,
  ADMIN_QUERY_KEYS,
  fetchAdminContact,
} from '@/app/workspace/lib/adminQueries';
import { useConfirm } from '@/components/admin/ConfirmDialog';
import { useToast } from '@/contexts/ToastContext';
import { buildMagazineContactBinding, buildMagazineProjectMap } from '@/lib/magazine/bindings';
import {
  addBlockToPage,
  alignBlocksOnPage,
  applyThemePresetToDoc,
  createStackFromBlocks,
  deleteBlockFromPage,
  deleteBlocksFromPage,
  deletePage,
  distributeBlocksOnPage,
  duplicateBlockOnPage,
  duplicatePage,
  insertSinglePage,
  insertSpreadPages,
  moveBlocksOnPage,
  reorderBlockLayer,
  reorderPage,
  tidyOddPages,
  ungroupStackOnPage,
  updateBlockOnPage,
  updatePage,
  updateStackOnPage,
  type BlockAlignMode,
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
  type MagazineMaster,
  type MagazinePage,
  type MagazineStack,
  type MagazineStackDirection,
  type MagazineState,
} from '@/types/magazine';
import ContentWorkspace from '@/components/admin/canvas-editor/ContentWorkspace';
import BlockPalette from './BlockPalette';
import EditorCanvas from './EditorCanvas';
import Inspector from './Inspector';
import LayerList from './LayerList';
import MobileReaderPreview from './MobileReaderPreview';
import PageStrip from './PageStrip';
import PreviewDialog from './PreviewDialog';
import SmoothActionMenu from '@/components/ui/SmoothActionMenu';
import SmoothSelect from './SmoothSelect';
import SlidingSegmented from './SlidingSegmented';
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

  const [activeTab, setActiveTab] = useState<'editor' | 'content'>('editor');
  const [viewportMode, setViewportMode] = useState<'desktop' | 'mobile'>('desktop');
  const [activePageId, setActivePageId] = useState(INITIAL_DOC.pages[0].id);
  const [selectedBlockIds, setSelectedBlockIds] = useState<string[]>([]);
  const [leftTab, setLeftTab] = useState<'pages' | 'layers'>('pages');
  const [zoom, setZoom] = useState(0.68);
  const [showGuides, setShowGuides] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [animateCanvasEffects, setAnimateCanvasEffects] = useState(false);
  const [effectReplayKey, setEffectReplayKey] = useState(0);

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
      setSelectedBlockIds([]);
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

  const selectedBlocks = useMemo(() => {
    if (!activePage || selectedBlockIds.length === 0) return [];
    const idSet = new Set(selectedBlockIds);
    return activePage.blocks.filter((b) => idSet.has(b.id));
  }, [activePage, selectedBlockIds]);

  const selectedBlockId = selectedBlocks[0]?.id ?? null;
  const selectedBlock = selectedBlocks.length === 1 ? selectedBlocks[0] : null;

  const projectMap = useMemo(() => buildMagazineProjectMap(projects), [projects]);
  const contactBinding = useMemo(
    () => buildMagazineContactBinding(aboutData, contactQuery.data),
    [aboutData, contactQuery.data]
  );

  const triggerReplayEffects = useCallback(() => {
    setAnimateCanvasEffects(true);
    setEffectReplayKey((prev) => prev + 1);
  }, []);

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

  const handleCreateStack = useCallback(
    (direction: MagazineStackDirection = 'vertical') => {
      if (!activePage || selectedBlocks.length < 2) return;
      const ids = selectedBlocks.map((b) => b.id);
      const res = createStackFromBlocks(doc, activePage.id, ids, direction, 16);
      if (res.stackId) {
        commitDoc(res.doc);
      }
    },
    [activePage, commitDoc, doc, selectedBlocks]
  );

  // Keyboard shortcuts (undo/redo, arrow nudge, delete, duplicate, select-all, group stack, escape)
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (previewOpen || activeTab !== 'editor') return;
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
      if (mod && event.key.toLowerCase() === 'a' && activePage) {
        event.preventDefault();
        setSelectedBlockIds(activePage.blocks.map((b) => b.id));
        return;
      }
      if (mod && event.key.toLowerCase() === 'g' && selectedBlocks.length >= 2) {
        event.preventDefault();
        handleCreateStack('vertical');
        return;
      }
      if (mod && event.key.toLowerCase() === 'd' && selectedBlock && activePage) {
        event.preventDefault();
        const res = duplicateBlockOnPage(doc, activePage.id, selectedBlock.id);
        if (res.blockId) {
          commitDoc(res.doc);
          setSelectedBlockIds([res.blockId]);
        }
        return;
      }

      if (event.key === 'Escape') {
        setSelectedBlockIds([]);
        return;
      }

      if (selectedBlocks.length === 0 || !activePage) return;

      if (event.key === 'Delete' || event.key === 'Backspace') {
        event.preventDefault();
        const ids = selectedBlocks.map((b) => b.id);
        commitDoc(deleteBlocksFromPage(doc, activePage.id, ids));
        setSelectedBlockIds([]);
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
        const ids = selectedBlocks.map((b) => b.id);
        commitDoc(moveBlocksOnPage(doc, activePage.id, ids, dx, dy));
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    activePage,
    activeTab,
    commitDoc,
    doc,
    handleCreateStack,
    previewOpen,
    redo,
    selectedBlock,
    selectedBlocks,
    undo,
  ]);

  // Drag / resize preview + single-step transaction commit
  const handlePreviewBlockBox = useCallback(
    (blockId: string, box: BlockBox) => {
      if (!activePage) return;
      if (!dragBaselineRef.current) {
        dragBaselineRef.current = doc;
      }
      const next = updateBlockOnPage(
        doc,
        activePage.id,
        blockId,
        (prev) => ({
          ...prev,
          ...box,
        }),
        { skipStackReflow: true }
      );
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

  const handlePreviewMultiMove = useCallback(
    (blockIds: string[], dx: number, dy: number) => {
      if (!activePage) return;
      if (!dragBaselineRef.current) {
        dragBaselineRef.current = doc;
      }
      const baseline = dragBaselineRef.current;
      replacePresent(moveBlocksOnPage(baseline, activePage.id, blockIds, dx, dy));
    },
    [activePage, doc, replacePresent]
  );

  const handleCommitMultiMove = useCallback(
    (blockIds: string[], dx: number, dy: number) => {
      if (!activePage) return;
      const baseline = dragBaselineRef.current || doc;
      dragBaselineRef.current = null;
      const finalDoc = moveBlocksOnPage(baseline, activePage.id, blockIds, dx, dy);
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
    setSelectedBlockIds([result.blockId]);
  };

  const handlePublish = async () => {
    const targetRevision = dirtyRevision;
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
      autosave.markSynced(targetRevision);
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
      setSelectedBlockIds([]);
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
          className="h-8 min-h-0 rounded-md bg-[#1E45FB] px-3 text-[11px] font-medium text-white transition-colors hover:bg-[#1738D8]"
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
        <div className="flex items-center gap-2.5">
          <h1 className="text-[13px] font-semibold tracking-[-0.01em] text-[#0D0D10]">Majalah</h1>
          <SlidingSegmented
            ariaLabel="Mode builder majalah"
            value={activeTab}
            onChange={setActiveTab}
            options={[
              { value: 'editor', label: 'Editor' },
              { value: 'content', label: 'Konten' },
            ]}
          />
          {activeTab === 'editor' && (
            <>
              <SlidingSegmented
                ariaLabel="Tampilan perangkat"
                value={viewportMode}
                onChange={(mode) => {
                  setViewportMode(mode);
                  if (mode === 'mobile') triggerReplayEffects();
                }}
                options={[
                  { value: 'desktop', label: 'Desktop' },
                  { value: 'mobile', label: 'HP' },
                ]}
              />
              <span className="text-[11px] tabular-nums text-[#86868b]">
                Hal. {activePageIndex + 1}/{doc.pages.length}
              </span>
            </>
          )}
        </div>

        {activeTab === 'editor' && (
          <>
            <div className="mx-1 h-4 w-px bg-black/[0.08]" />

            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={!history.canUndo}
                onClick={() => {
                  if (undo()) setDirtyRevision((rev) => rev + 1);
                }}
                className="flex h-7 min-h-0 w-7 items-center justify-center rounded-md text-[#6e6e73] transition-colors hover:text-[#1d1d1f] disabled:opacity-25"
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
                className="flex h-7 min-h-0 w-7 items-center justify-center rounded-md text-[#6e6e73] transition-colors hover:text-[#1d1d1f] disabled:opacity-25"
                title="Redo (Ctrl+Shift+Z)"
                aria-label="Redo"
              >
                <Redo2 className="h-4 w-4" />
              </button>

              {viewportMode === 'desktop' ? (
                <>
                  <div className="mx-1 h-4 w-px bg-black/[0.08]" />

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        setZoom((z) => Math.max(0.35, Math.round((z - 0.1) * 100) / 100))
                      }
                      className="flex h-7 min-h-0 w-7 items-center justify-center rounded-md text-[#6e6e73] transition-colors hover:text-[#1d1d1f]"
                      aria-label="Perkecil kanvas"
                    >
                      <ZoomOut className="h-3.5 w-3.5" />
                    </button>
                    <SmoothSelect
                      size="xs"
                      ariaLabel="Zoom kanvas"
                      minMenuWidth={100}
                      value={String(zoom)}
                      options={[
                        { value: 'fit', label: 'Fit' },
                        ...(!ZOOM_PRESETS.includes(zoom as (typeof ZOOM_PRESETS)[number])
                          ? [{ value: String(zoom), label: `${Math.round(zoom * 100)}%` }]
                          : []),
                        ...ZOOM_PRESETS.map((z) => ({
                          value: String(z),
                          label: `${Math.round(z * 100)}%`,
                        })),
                      ]}
                      onChange={(val) => {
                        if (val === 'fit') handleFitZoom();
                        else setZoom(Number(val));
                      }}
                      className="w-[74px]"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setZoom((z) => Math.min(1.5, Math.round((z + 0.1) * 100) / 100))
                      }
                      className="flex h-7 min-h-0 w-7 items-center justify-center rounded-md text-[#6e6e73] transition-colors hover:text-[#1d1d1f]"
                      aria-label="Perbesar kanvas"
                    >
                      <ZoomIn className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowGuides((g) => !g)}
                    className={`inline-flex h-7 min-h-0 items-center gap-1.5 rounded-md px-2 text-[11px] font-medium transition-colors ${
                      showGuides ? 'text-[#1E45FB]' : 'text-[#6e6e73] hover:text-[#1d1d1f]'
                    }`}
                    title="Tampilkan margin 68px & garis tengah"
                  >
                    <Grid className="h-3.5 w-3.5" />
                    Guides
                  </button>
                </>
              ) : null}
            </div>
          </>
        )}

        <div className="ml-auto flex items-center gap-1.5">
          {isOdd ? (
            <button
              type="button"
              onClick={() => commitDoc(tidyOddPages(doc))}
              className="inline-flex h-7 min-h-0 items-center gap-1 rounded-md px-2 text-[11px] font-medium text-[#8a5a00] transition-colors hover:text-[#6b4600]"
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
                className="inline-flex h-7 min-h-0 items-center gap-1 rounded-md px-1.5 font-medium text-[#1E45FB] transition-colors hover:text-[#1738D8]"
              >
                <Save className="h-3 w-3" />
                Simpan
              </button>
            ) : autosave.status === 'conflict' ? (
              <button
                type="button"
                onClick={() => void loadFromServer()}
                className="inline-flex h-7 min-h-0 items-center gap-1 rounded-md px-1.5 font-medium text-[#ff3b30] transition-colors hover:text-[#d70015]"
              >
                <AlertTriangle className="h-3.5 w-3.5" />
                Konflik — Muat Ulang
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void autosave.flushSave()}
                className="inline-flex h-7 min-h-0 items-center gap-1 rounded-md px-1.5 font-medium text-[#ff3b30] transition-colors hover:text-[#d70015]"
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
            className="inline-flex h-7 min-h-0 items-center gap-1.5 rounded-md border border-black/10 bg-white px-2.5 text-[11px] font-medium text-[#1d1d1f] transition-colors hover:border-black/25 hover:text-black"
          >
            <Eye className="h-3.5 w-3.5" />
            Pratinjau 3D
          </button>

          <button
            type="button"
            disabled={publishing || isOdd}
            onClick={() => void handlePublish()}
            className="inline-flex h-7 min-h-0 items-center gap-1.5 rounded-md border border-[#0D0D10] bg-[#1E45FB] px-3 text-[11px] font-semibold text-white transition-colors hover:bg-[#1738D8] disabled:cursor-not-allowed disabled:opacity-40"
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
            className="flex h-7 min-h-0 w-7 items-center justify-center rounded-md text-[#6e6e73] transition-colors hover:text-[#1d1d1f]"
            title={isFullscreen ? 'Keluar layar penuh' : 'Layar penuh'}
            aria-label={isFullscreen ? 'Keluar layar penuh' : 'Layar penuh'}
          >
            {isFullscreen ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
          </button>

          <SmoothActionMenu
            ariaLabel="Aksi lain"
            title="Aksi lain"
            icon={<MoreHorizontal className="h-4 w-4" />}
            triggerClassName="flex h-7 min-h-0 w-7 min-w-0 items-center justify-center rounded-md text-[#6e6e73] transition-colors hover:text-[#1d1d1f] focus-visible:ring-2 focus-visible:ring-[#1E45FB]/30 focus-visible:outline-none"
            items={[
              {
                id: 'published',
                label: 'Muat Published',
                icon: <RotateCcw className="h-3.5 w-3.5" />,
                disabled: !publishedDoc,
                onSelect: () => void handleReset('published'),
              },
              {
                id: 'scaffold',
                label: 'Scaffold Awal',
                icon: <RotateCcw className="h-3.5 w-3.5" />,
                onSelect: () => void handleReset('scaffold'),
              },
            ]}
          />
        </div>
      </header>

      {/* Main 3-Pane Studio atau Workspace Konten Situs */}
      {activeTab === 'editor' ? (
        <div className="flex min-h-0 flex-1 overflow-hidden">
          {/* Left Sidebar: Pages & Layers */}
          <aside className="flex w-[244px] shrink-0 flex-col border-r border-black/10 bg-white">
            <div className="border-b border-black/10 p-2.5">
              <SlidingSegmented
                ariaLabel="Panel halaman dan layer"
                value={leftTab}
                onChange={setLeftTab}
                options={[
                  { value: 'pages', label: 'Halaman' },
                  { value: 'layers', label: `Layer (${activePage.blocks.length})` },
                ]}
              />
            </div>

            <div className="magazine-panel-scroll min-h-0 flex-1 overflow-y-auto">
              {leftTab === 'pages' ? (
                <PageStrip
                  doc={doc}
                  activePageId={activePage.id}
                  onSelectPage={(pageId) => {
                    setActivePageId(pageId);
                    setSelectedBlockIds([]);
                    if (animateCanvasEffects) setEffectReplayKey((k) => k + 1);
                  }}
                  onInsertSpread={(afterIdx) => {
                    const next = insertSpreadPages(doc, afterIdx);
                    if (next !== doc) {
                      commitDoc(next);
                      const target = next.pages[Math.min(afterIdx + 1, next.pages.length - 2)];
                      if (target) setActivePageId(target.id);
                      setSelectedBlockIds([]);
                    }
                  }}
                  onInsertSingle={(afterIdx) => {
                    const next = insertSinglePage(doc, afterIdx);
                    if (next !== doc) {
                      commitDoc(next);
                      const target = next.pages[Math.min(afterIdx + 1, next.pages.length - 2)];
                      if (target) setActivePageId(target.id);
                      setSelectedBlockIds([]);
                    }
                  }}
                  onDuplicatePage={(idx) => {
                    const next = duplicatePage(doc, idx);
                    if (next !== doc) {
                      commitDoc(next);
                      const target = next.pages[idx + 1];
                      if (target) setActivePageId(target.id);
                      setSelectedBlockIds([]);
                    }
                  }}
                  onDeletePage={(idx) => {
                    const next = deletePage(doc, idx);
                    if (next !== doc) {
                      commitDoc(next);
                      const fallback = next.pages[Math.min(idx, next.pages.length - 1)];
                      if (fallback) setActivePageId(fallback.id);
                      setSelectedBlockIds([]);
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
                  selectedBlockIds={selectedBlockIds}
                  projectMap={projectMap}
                  onSelectBlock={(id, additive) => {
                    if (additive) {
                      setSelectedBlockIds((prev) =>
                        prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
                      );
                    } else {
                      setSelectedBlockIds([id]);
                    }
                  }}
                  onReorderLayer={(blockId, direction: LayerDirection) =>
                    commitDoc(reorderBlockLayer(doc, activePage.id, blockId, direction))
                  }
                  onDeleteBlock={(blockId) => {
                    commitDoc(deleteBlockFromPage(doc, activePage.id, blockId));
                    setSelectedBlockIds((prev) => prev.filter((id) => id !== blockId));
                  }}
                />
              )}
            </div>
          </aside>

          {/* Center Canvas Workspace: Desktop Sheet atau Mobile Reader Preview */}
          <main
            ref={workspaceRef}
            className="magazine-panel-scroll relative min-w-0 flex-1 overflow-auto bg-[#f5f5f7]"
          >
            {viewportMode === 'desktop' ? (
              <EditorCanvas
                key={activePage.id}
                page={activePage}
                pageNumber={activePageIndex + 1}
                zoom={zoom}
                showGuides={showGuides}
                theme={doc.theme}
                master={doc.master}
                animateEffects={animateCanvasEffects}
                effectReplayKey={effectReplayKey}
                selectedBlockId={selectedBlockId}
                selectedBlockIds={selectedBlockIds}
                projectMap={projectMap}
                contact={contactBinding}
                onSelectBlock={(id) => setSelectedBlockIds(id ? [id] : [])}
                onSelectBlocks={setSelectedBlockIds}
                onPreviewBlockBox={handlePreviewBlockBox}
                onCommitBlockBox={handleCommitBlockBox}
                onCancelBlockBox={handleCancelBlockBox}
                onPreviewMultiMove={handlePreviewMultiMove}
                onCommitMultiMove={handleCommitMultiMove}
                onCommitText={(blockId, text) =>
                  commitDoc(
                    updateBlockOnPage(doc, activePage.id, blockId, (prev) => ({
                      ...prev,
                      content: { ...prev.content, text },
                    }))
                  )
                }
                onAlignBlocks={(mode: BlockAlignMode) =>
                  commitDoc(alignBlocksOnPage(doc, activePage.id, selectedBlockIds, mode))
                }
                onDistributeBlocks={(axis) =>
                  commitDoc(distributeBlocksOnPage(doc, activePage.id, selectedBlockIds, axis))
                }
                onCreateStack={handleCreateStack}
                onDeleteSelected={() => {
                  commitDoc(deleteBlocksFromPage(doc, activePage.id, selectedBlockIds));
                  setSelectedBlockIds([]);
                }}
              />
            ) : (
              <MobileReaderPreview
                doc={doc}
                activePageIndex={activePageIndex}
                effectReplayKey={effectReplayKey}
                projectMap={projectMap}
                contact={contactBinding}
                onSelectPageIndex={(nextIdx) => {
                  const target = doc.pages[nextIdx];
                  if (target) {
                    setActivePageId(target.id);
                    setSelectedBlockIds([]);
                    setEffectReplayKey((k) => k + 1);
                  }
                }}
                onReplayEffects={triggerReplayEffects}
              />
            )}
          </main>

          {/* Right Sidebar: Block Palette + Contextual Inspector */}
          <aside className="flex w-[300px] shrink-0 flex-col border-l border-black/10 bg-white">
            <BlockPalette
              blockCount={activePage.blocks.length}
              onAddBlock={handleAddBlock}
            />
            <div className="min-h-0 flex-1">
              <Inspector
                doc={doc}
                page={activePage}
                selectedBlock={selectedBlock}
                selectedBlocks={selectedBlocks}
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
                onApplyThemePreset={(presetId) => commitDoc(applyThemePresetToDoc(doc, presetId))}
                onUpdateMaster={(patch: Partial<MagazineMaster>) =>
                  commitDoc({
                    ...doc,
                    master: {
                      enabled: doc.master?.enabled ?? false,
                      headerText: doc.master?.headerText ?? '',
                      footerText: doc.master?.footerText ?? '',
                      showPageNumbers: doc.master?.showPageNumbers ?? true,
                      ...patch,
                    },
                  })
                }
                onReplayEffects={triggerReplayEffects}
                onCreateStack={handleCreateStack}
                onUpdateStack={(stackId: string, patch: Partial<Omit<MagazineStack, 'id'>>) =>
                  commitDoc(updateStackOnPage(doc, activePage.id, stackId, patch))
                }
                onUngroupStack={(stackId: string) =>
                  commitDoc(ungroupStackOnPage(doc, activePage.id, stackId))
                }
                onAlignBlocks={(mode: BlockAlignMode) =>
                  commitDoc(alignBlocksOnPage(doc, activePage.id, selectedBlockIds, mode))
                }
                onDistributeBlocks={(axis) =>
                  commitDoc(distributeBlocksOnPage(doc, activePage.id, selectedBlockIds, axis))
                }
                onDeleteSelectedBlocks={() => {
                  commitDoc(deleteBlocksFromPage(doc, activePage.id, selectedBlockIds));
                  setSelectedBlockIds([]);
                }}
                onDuplicateBlock={(blockId) => {
                  const res = duplicateBlockOnPage(doc, activePage.id, blockId);
                  if (res.blockId) {
                    commitDoc(res.doc);
                    setSelectedBlockIds([res.blockId]);
                  }
                }}
                onDeleteBlock={(blockId) => {
                  commitDoc(deleteBlockFromPage(doc, activePage.id, blockId));
                  setSelectedBlockIds((prev) => prev.filter((id) => id !== blockId));
                }}
              />
            </div>
          </aside>
        </div>
      ) : (
        <ContentWorkspace profileVariant="default" navLabel="Konten majalah" />
      )}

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
