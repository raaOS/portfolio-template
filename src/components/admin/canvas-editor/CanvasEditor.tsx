'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Check,
  Eye,
  Loader2,
  Redo2,
  RefreshCw,
  Undo2,
  UploadCloud,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { CreateProjectData, Project, UpdateProjectData } from '@/types/projects';
import type {
  CanvasArrowItem,
  CanvasCardDoc,
  CanvasNoteItem,
  CanvasPhotoItem,
  CanvasZoneItem,
  InfiniteCanvasDoc,
  InfiniteCanvasState,
} from '@/lib/infinite-canvas/types';
import {
  CANVAS_DOC_MAX_ARROWS,
  CANVAS_DOC_MAX_CARDS,
  CANVAS_DOC_MAX_NOTES,
  CANVAS_DOC_MAX_PHOTOS,
  CANVAS_DOC_MAX_ZONES,
  EMPTY_CANVAS_DOC,
} from '@/lib/infinite-canvas/types';
import {
  clampCanvasPosition,
  createGridLayout,
  createScatteredLayout,
  getCanvasWorldBounds,
  resolveCanvasCenterpieceData,
} from '@/lib/infinite-canvas/layout';
import { normalizeCanvasDoc } from '@/lib/infinite-canvas/attachments';
import { useAdminAuth } from '@/hooks/useAdminAuth';
import { getWritableCsrfToken } from '@/lib/security/client-csrf';
import {
  ADMIN_DATA_GC_TIME,
  ADMIN_DATA_STALE_TIME,
  ADMIN_QUERY_KEYS,
  fetchAdminAbout,
  fetchAdminContact,
  fetchAdminHardSkills,
  fetchAdminLabels,
  fetchAdminProjects,
} from '@/app/workspace/lib/adminQueries';
import { useEditorHistory } from '@/components/admin/magazine-editor/hooks/useEditorHistory';
import { useConfirm } from '@/components/admin/ConfirmDialog';
import { useCanvasAutosave } from './hooks/useCanvasAutosave';
import { CardList } from './CardList';
import { EditorStage, type CanvasSelection } from './EditorStage';
import { Inspector } from './Inspector';
import { ProjectPickerModal } from './ProjectPickerModal';
import { PreviewDialog } from './PreviewDialog';
import ContentWorkspace from './ContentWorkspace';
import SmoothActionMenu from '@/components/ui/SmoothActionMenu';
import SlidingSegmented from '@/components/admin/magazine-editor/SlidingSegmented';

const ProjectForm = dynamic(() => import('@/components/admin/project-form/ProjectForm'), {
  ssr: false,
});

type Banner = { tone: 'error' | 'success' | 'info'; message: string };

function applyCardPatch(
  doc: InfiniteCanvasDoc,
  projectId: string,
  patch: Partial<CanvasCardDoc>
): InfiniteCanvasDoc {
  return {
    ...doc,
    cards: doc.cards.map((card) => (card.projectId === projectId ? { ...card, ...patch } : card)),
  };
}

export default function CanvasEditor() {
  const { csrfToken } = useAdminAuth();
  const { confirm } = useConfirm();
  const queryClient = useQueryClient();
  const history = useEditorHistory<InfiniteCanvasDoc>(EMPTY_CANVAS_DOC);
  const doc = history.doc;
  const docRef = useRef(doc);

  useLayoutEffect(() => {
    docRef.current = doc;
  }, [doc]);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const [publishedDoc, setPublishedDoc] = useState<InfiniteCanvasDoc | null>(null);
  const [dirtyRevision, setDirtyRevision] = useState(0);
  const [migrated, setMigrated] = useState(false);
  const [selection, setSelection] = useState<CanvasSelection>(null);
  const [viewportMode, setViewportMode] = useState<'desktop' | 'mobile'>('desktop');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [editingProjectId, setEditingProjectId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(0.3);
  const [publishing, setPublishing] = useState(false);
  const [banner, setBanner] = useState<Banner | null>(null);
  const [activeTab, setActiveTab] = useState<'canvas' | 'content'>('canvas');
  const dragBaselineRef = useRef<InfiniteCanvasDoc | null>(null);

  const autosave = useCanvasAutosave({
    doc,
    version,
    dirtyRevision,
    enabled: !loading,
    csrfToken: getWritableCsrfToken(csrfToken),
    onServerSync: (state: InfiniteCanvasState) => {
      setVersion(state.version);
      setPublishedDoc(state.published);
      setMigrated(false);
    },
  });

  const { data: projectsResponse, isLoading: projectsLoading } = useQuery({
    queryKey: ADMIN_QUERY_KEYS.projects,
    queryFn: fetchAdminProjects,
    staleTime: ADMIN_DATA_STALE_TIME,
    gcTime: ADMIN_DATA_GC_TIME,
  });
  const projects = projectsResponse?.data?.projects ?? [];

  const { data: labels = [] } = useQuery({
    queryKey: ADMIN_QUERY_KEYS.labels,
    queryFn: fetchAdminLabels,
    staleTime: ADMIN_DATA_STALE_TIME,
    gcTime: ADMIN_DATA_GC_TIME,
  });

  const { data: aboutData } = useQuery({
    queryKey: ADMIN_QUERY_KEYS.about,
    queryFn: fetchAdminAbout,
    staleTime: ADMIN_DATA_STALE_TIME,
    gcTime: ADMIN_DATA_GC_TIME,
  });

  const { data: hardSkills = [] } = useQuery({
    queryKey: ADMIN_QUERY_KEYS.hardSkills,
    queryFn: fetchAdminHardSkills,
    staleTime: ADMIN_DATA_STALE_TIME,
    gcTime: ADMIN_DATA_GC_TIME,
  });

  const { data: contactData } = useQuery({
    queryKey: ADMIN_QUERY_KEYS.contact,
    queryFn: fetchAdminContact,
    staleTime: ADMIN_DATA_STALE_TIME,
    gcTime: ADMIN_DATA_GC_TIME,
  });

  const publishedCount = projects.filter((project) => project.status !== 'draft').length;
  const centerpiece = resolveCanvasCenterpieceData({
    heroTitle: aboutData?.hero?.title,
    mottoBadge: aboutData?.professional?.motto?.badge,
    availabilityStatus: aboutData?.hero?.availability?.status,
    availabilityText: aboutData?.hero?.availability?.text,
    hardSkills,
    projectCount: publishedCount,
    cardCount: doc.cards.length,
    email: contactData?.info?.email,
    location: contactData?.info?.address,
  });

  const projectMap = projects.reduce<Record<string, Project>>((acc, project) => {
    acc[project.id] = project;
    return acc;
  }, {});

  const selectedProjectId = selection?.kind === 'card' ? selection.id : null;
  const selectedCard = selectedProjectId
    ? doc.cards.find((card) => card.projectId === selectedProjectId) ?? null
    : null;
  const selectedProject = selectedProjectId ? projectMap[selectedProjectId] : undefined;
  const editingProject = editingProjectId ? projectMap[editingProjectId] : undefined;

  const makeItemId = (prefix: string) =>
    `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

  const currentBounds = getCanvasWorldBounds(doc.boardSize);

  const applyState = useCallback(
    (state: InfiniteCanvasState) => {
      history.reset(state.draft);
      setVersion(state.version);
      setPublishedDoc(state.published);
      setMigrated(state.migrated);
      setDirtyRevision(0);
      autosave.markSynced(0);
    },
    [autosave, history]
  );

  useEffect(() => {
    let cancelled = false;
    fetch('/api/admin/infinite-canvas', { credentials: 'include' })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data?.error || 'Gagal memuat dokumen canvas.');
        if (!cancelled) applyState(data.state as InfiniteCanvasState);
      })
      .catch((error: unknown) => {
        if (!cancelled) setLoadError(error instanceof Error ? error.message : 'Gagal memuat.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // applyState stabil untuk siklus hidup editor.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const bumpDirty = () => setDirtyRevision((revision) => revision + 1);

  const commitDoc = (next: InfiniteCanvasDoc) => {
    history.push(next);
    bumpDirty();
  };

  const handleDragStart = () => {
    dragBaselineRef.current = docRef.current;
  };

  const commitOrReplace = (next: InfiniteCanvasDoc, commit: boolean) => {
    if (commit) {
      const baseline = dragBaselineRef.current ?? docRef.current;
      dragBaselineRef.current = null;
      history.commitTransaction(baseline, next);
      bumpDirty();
    } else {
      history.replacePresent(next);
    }
  };

  const handleCardChange = (projectId: string, patch: Partial<CanvasCardDoc>, commit: boolean) => {
    const previous = docRef.current;
    const bounds = getCanvasWorldBounds(previous.boardSize);
    const current = previous.cards.find((card) => card.projectId === projectId);
    const normalizedPatch =
      patch.x !== undefined || patch.y !== undefined
        ? {
            ...patch,
            ...clampCanvasPosition(patch.x ?? current?.x ?? 0, patch.y ?? current?.y ?? 0, bounds),
          }
        : patch;

    const next = applyCardPatch(previous, projectId, normalizedPatch);
    commitOrReplace(next, commit);
  };

  const handleUpdateCard = (patch: Partial<CanvasCardDoc>, commit: boolean) => {
    if (!selectedProjectId) return;
    const bounds = getCanvasWorldBounds(docRef.current.boardSize);
    const current = docRef.current.cards.find((card) => card.projectId === selectedProjectId);
    const normalizedPatch =
      patch.x !== undefined || patch.y !== undefined
        ? {
            ...patch,
            ...clampCanvasPosition(patch.x ?? current?.x ?? 0, patch.y ?? current?.y ?? 0, bounds),
          }
        : patch;

    if (commit) {
      commitDoc(applyCardPatch(docRef.current, selectedProjectId, normalizedPatch));
    } else {
      history.replacePresent(applyCardPatch(docRef.current, selectedProjectId, normalizedPatch));
    }
  };

  const handleUpdateDoc = (patch: Partial<InfiniteCanvasDoc>) => {
    const merged: InfiniteCanvasDoc = { ...docRef.current, ...patch };
    commitDoc(patch.boardSize ? normalizeCanvasDoc(merged) : merged);
  };

  const handleAddProject = (project: Project) => {
    if (docRef.current.cards.length >= CANVAS_DOC_MAX_CARDS) return;
    const bounds = getCanvasWorldBounds(docRef.current.boardSize);
    const slots = createScatteredLayout(CANVAS_DOC_MAX_CARDS, 1, bounds);
    const slot = slots[docRef.current.cards.length % slots.length];
    const position = clampCanvasPosition(slot.offsetX, slot.offsetY, bounds);
    const card: CanvasCardDoc = {
      projectId: project.id,
      x: position.x,
      y: position.y,
      rotate: slot.rotate,
    };
    commitDoc({ ...docRef.current, cards: [...docRef.current.cards, card] });
    setSelection({ kind: 'card', id: project.id });
  };

  const handleAddNote = () => {
    const existing = docRef.current.notes ?? [];
    if (existing.length >= CANVAS_DOC_MAX_NOTES) return;
    const offset = (existing.length % 5) * 32;
    const pos = clampCanvasPosition(340 + offset, -240 + offset, currentBounds);
    const note: CanvasNoteItem = {
      id: makeItemId('note'),
      text: 'Catatan singkat studio atau cerita balik layar karya.',
      x: pos.x,
      y: pos.y,
      rotate: -3,
      tone: 'yellow',
      attachment: 'tape',
      width: 220,
    };
    commitDoc({ ...docRef.current, notes: [...existing, note] });
    setSelection({ kind: 'note', id: note.id });
  };

  const handleNoteChange = (noteId: string, patch: Partial<CanvasNoteItem>, commit: boolean) => {
    const previous = docRef.current;
    const bounds = getCanvasWorldBounds(previous.boardSize);
    const nextNotes = (previous.notes ?? []).map((note) => {
      if (note.id !== noteId) return note;
      const merged = { ...note, ...patch };
      const pos = clampCanvasPosition(merged.x, merged.y, bounds);
      return { ...merged, x: pos.x, y: pos.y };
    });
    commitOrReplace({ ...previous, notes: nextNotes }, commit);
  };

  const handleAddZone = () => {
    const existing = docRef.current.zones ?? [];
    if (existing.length >= CANVAS_DOC_MAX_ZONES) return;
    const offset = (existing.length % 4) * 48;
    const pos = clampCanvasPosition(-520 + offset, -460 + offset, currentBounds);
    const zone: CanvasZoneItem = {
      id: makeItemId('zone'),
      title: 'BRANDING',
      subtitle: 'KARYA PILIHAN',
      x: pos.x,
      y: pos.y,
      rotate: 0,
      size: 'md',
    };
    commitDoc({ ...docRef.current, zones: [...existing, zone] });
    setSelection({ kind: 'zone', id: zone.id });
  };

  const handleZoneChange = (zoneId: string, patch: Partial<CanvasZoneItem>, commit: boolean) => {
    const previous = docRef.current;
    const bounds = getCanvasWorldBounds(previous.boardSize);
    const nextZones = (previous.zones ?? []).map((zone) => {
      if (zone.id !== zoneId) return zone;
      const merged = { ...zone, ...patch };
      const pos = clampCanvasPosition(merged.x, merged.y, bounds);
      return { ...merged, x: pos.x, y: pos.y };
    });
    commitOrReplace({ ...previous, zones: nextZones }, commit);
  };

  const handleAddPhoto = () => {
    const existing = docRef.current.photos ?? [];
    if (existing.length >= CANVAS_DOC_MAX_PHOTOS) return;
    const offset = (existing.length % 5) * 36;
    const pos = clampCanvasPosition(-420 + offset, 260 + offset, currentBounds);
    const photo: CanvasPhotoItem = {
      id: makeItemId('photo'),
      mediaUrl: '',
      caption: 'Behind the scenes',
      x: pos.x,
      y: pos.y,
      rotate: 4,
      attachment: 'tape',
      size: 'md',
    };
    commitDoc({ ...docRef.current, photos: [...existing, photo] });
    setSelection({ kind: 'photo', id: photo.id });
  };

  const handlePhotoChange = (photoId: string, patch: Partial<CanvasPhotoItem>, commit: boolean) => {
    const previous = docRef.current;
    const bounds = getCanvasWorldBounds(previous.boardSize);
    const nextPhotos = (previous.photos ?? []).map((photo) => {
      if (photo.id !== photoId) return photo;
      const merged = { ...photo, ...patch };
      const pos = clampCanvasPosition(merged.x, merged.y, bounds);
      return { ...merged, x: pos.x, y: pos.y };
    });
    commitOrReplace({ ...previous, photos: nextPhotos }, commit);
  };

  const handleAddArrow = (from?: { x: number; y: number }) => {
    const existing = docRef.current.arrows ?? [];
    if (existing.length >= CANVAS_DOC_MAX_ARROWS) return;
    const firstCard = docRef.current.cards[0];
    const start = clampCanvasPosition(from?.x ?? 220, from?.y ?? -160, currentBounds);
    const end = clampCanvasPosition(
      firstCard ? firstCard.x : start.x + 220,
      firstCard ? firstCard.y - 110 : start.y + 120,
      currentBounds
    );
    const arrow: CanvasArrowItem = {
      id: makeItemId('arrow'),
      fromX: start.x,
      fromY: start.y,
      toX: end.x,
      toY: end.y,
      label: '',
      curved: true,
    };
    commitDoc({ ...docRef.current, arrows: [...existing, arrow] });
    setSelection({ kind: 'arrow', id: arrow.id });
  };

  const handleArrowChange = (arrowId: string, patch: Partial<CanvasArrowItem>, commit: boolean) => {
    const previous = docRef.current;
    const bounds = getCanvasWorldBounds(previous.boardSize);
    const nextArrows = (previous.arrows ?? []).map((arrow) => {
      if (arrow.id !== arrowId) return arrow;
      const merged = { ...arrow, ...patch };
      const from = clampCanvasPosition(merged.fromX, merged.fromY, bounds);
      const to = clampCanvasPosition(merged.toX, merged.toY, bounds);
      return { ...merged, fromX: from.x, fromY: from.y, toX: to.x, toY: to.y };
    });
    commitOrReplace({ ...previous, arrows: nextArrows }, commit);
  };

  const handleAutoArrange = (mode: 'scatter' | 'grid') => {
    const cards = docRef.current.cards;
    if (cards.length === 0) return;
    const bounds = getCanvasWorldBounds(docRef.current.boardSize);
    const placements =
      mode === 'grid'
        ? createGridLayout(cards.length, bounds)
        : createScatteredLayout(cards.length, Math.floor(Date.now() % 1000) + 1, bounds);
    const arranged = cards.map((card, idx) => {
      const slot = placements[idx % placements.length];
      return {
        ...card,
        x: slot.offsetX,
        y: slot.offsetY,
        rotate: slot.rotate,
      };
    });
    commitDoc({ ...docRef.current, cards: arranged });
  };

  const handleRemoveSelected = () => {
    if (!selection) return;
    if (selection.kind === 'card') {
      commitDoc({
        ...docRef.current,
        cards: docRef.current.cards.filter((card) => card.projectId !== selection.id),
      });
    } else if (selection.kind === 'note') {
      commitDoc({
        ...docRef.current,
        notes: (docRef.current.notes ?? []).filter((n) => n.id !== selection.id),
      });
    } else if (selection.kind === 'zone') {
      commitDoc({
        ...docRef.current,
        zones: (docRef.current.zones ?? []).filter((z) => z.id !== selection.id),
      });
    } else if (selection.kind === 'photo') {
      commitDoc({
        ...docRef.current,
        photos: (docRef.current.photos ?? []).filter((p) => p.id !== selection.id),
      });
    } else if (selection.kind === 'arrow') {
      commitDoc({
        ...docRef.current,
        arrows: (docRef.current.arrows ?? []).filter((a) => a.id !== selection.id),
      });
    }
    setSelection(null);
  };

  const handleCleanupOrphans = () => {
    if (projectsLoading) return;
    const cleanedCards = docRef.current.cards.filter((card) => Boolean(projectMap[card.projectId]));
    if (cleanedCards.length === docRef.current.cards.length) return;
    commitDoc({
      ...docRef.current,
      cards: cleanedCards,
    });
    if (selectedProjectId && !projectMap[selectedProjectId]) {
      setSelection(null);
    }
  };

  const handleMoveLayer = (direction: 'up' | 'down') => {
    if (!selectedProjectId) return;
    const cards = [...docRef.current.cards];
    const index = cards.findIndex((card) => card.projectId === selectedProjectId);
    if (index < 0) return;
    const target = direction === 'up' ? index + 1 : index - 1;
    if (target < 0 || target >= cards.length) return;
    [cards[index], cards[target]] = [cards[target], cards[index]];
    commitDoc({ ...docRef.current, cards });
  };

  const handlePublish = async () => {
    const targetRevision = dirtyRevision;
    setPublishing(true);
    setBanner(null);
    try {
      const flush = await autosave.flushSave();
      if (!flush.ok) {
        setBanner({ tone: 'error', message: 'Draft belum tersimpan. Muat ulang lalu coba lagi.' });
        return;
      }

      const res = await fetch('/api/admin/infinite-canvas/publish', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': getWritableCsrfToken(csrfToken),
        },
        body: JSON.stringify({ baseVersion: flush.version }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const issues = Array.isArray(data?.issues) ? data.issues.join(' ') : '';
        setBanner({
          tone: 'error',
          message: [data?.error || 'Gagal publish.', issues].filter(Boolean).join(' '),
        });
        return;
      }

      setVersion(data.state.version);
      setPublishedDoc(data.state.published);
      autosave.markSynced(targetRevision);
      setBanner({ tone: 'success', message: 'Canvas berhasil dipublish.' });
    } catch {
      setBanner({ tone: 'error', message: 'Koneksi terputus saat publish.' });
    } finally {
      setPublishing(false);
    }
  };

  const handleReset = async (target: 'published' | 'scaffold' | 'legacy') => {
    const label =
      target === 'published'
        ? 'muat ulang dari published'
        : target === 'legacy'
          ? 'impor pengaturan lama'
          : 'buat scaffold baru';
    const ok = await confirm({
      title: 'Reset draft canvas?',
      message: `Yakin ingin ${label}? Draft saat ini akan diganti.`,
      confirmText: 'Reset',
      cancelText: 'Batal',
      tone: 'danger',
    });
    if (!ok) return;

    try {
      const res = await fetch('/api/admin/infinite-canvas/reset', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': getWritableCsrfToken(csrfToken),
        },
        body: JSON.stringify({ target, baseVersion: version }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setBanner({ tone: 'error', message: data?.error || 'Gagal reset.' });
        return;
      }
      applyState(data.state as InfiniteCanvasState);
      setSelection(null);
      setBanner({ tone: 'info', message: 'Draft berhasil direset.' });
    } catch {
      setBanner({ tone: 'error', message: 'Koneksi terputus saat reset.' });
    }
  };

  const handleProjectSubmit = async (data: CreateProjectData | UpdateProjectData) => {
    if (!editingProjectId) return;
    const res = await fetch(`/api/projects/${editingProjectId}`, {
      method: 'PUT',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': getWritableCsrfToken(csrfToken),
      },
      body: JSON.stringify({ ...data, id: editingProjectId }),
    });
    if (!res.ok) {
      const error = await res.json().catch(() => ({}));
      throw new Error(error?.error || 'Gagal menyimpan project.');
    }
    await queryClient.invalidateQueries({ queryKey: ['projects'] });
    await queryClient.refetchQueries({ queryKey: ADMIN_QUERY_KEYS.projects });
  };

  const statusText: Record<string, string> = {
    idle: 'Tersimpan',
    dirty: 'Belum tersimpan',
    saving: 'Menyimpan…',
    saved: 'Tersimpan',
    error: 'Gagal menyimpan',
    conflict: 'Konflik versi',
  };

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center gap-2 text-sm text-neutral-500">
        <Loader2 className="h-4 w-4 animate-spin" /> Memuat dokumen canvas…
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center">
        <AlertTriangle className="h-5 w-5 text-amber-600" />
        <p className="text-sm font-medium text-neutral-800">{loadError}</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="rounded-md border border-neutral-200 px-3 py-1.5 text-xs text-neutral-700 hover:bg-neutral-50"
        >
          Muat ulang
        </button>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-[#fafafa]">
      <header className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-neutral-200 bg-white px-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="text-sm font-semibold text-neutral-900">Canvas</span>
          <SlidingSegmented
            ariaLabel="Mode builder canvas"
            value={activeTab}
            onChange={setActiveTab}
            options={[
              { value: 'canvas', label: 'Kanvas' },
              { value: 'content', label: 'Konten' },
            ]}
          />
          {activeTab === 'canvas' && (
            <>
              <SlidingSegmented
                ariaLabel="Tampilan perangkat canvas"
                value={viewportMode}
                onChange={setViewportMode}
                options={[
                  { value: 'desktop', label: 'Desktop' },
                  { value: 'mobile', label: 'HP' },
                ]}
              />
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                  publishedDoc
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-neutral-100 text-neutral-500'
                }`}
              >
                {publishedDoc ? 'Published' : 'Belum publish'}
              </span>
              <span className="font-mono text-[10px] text-neutral-500">
                {statusText[autosave.status] ?? autosave.status}
              </span>
              {migrated && (
                <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] text-amber-700">
                  Diimpor dari pengaturan lama
                </span>
              )}
            </>
          )}
        </div>

        <div className="flex items-center gap-1">
          {activeTab === 'canvas' && (
            <>
              <button
                type="button"
                onClick={() => history.undo()}
                disabled={!history.canUndo}
                aria-label="Undo"
                className="rounded-md p-1.5 text-neutral-600 hover:bg-neutral-100 disabled:opacity-30"
              >
                <Undo2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => history.redo()}
                disabled={!history.canRedo}
                aria-label="Redo"
                className="rounded-md p-1.5 text-neutral-600 hover:bg-neutral-100 disabled:opacity-30"
              >
                <Redo2 className="h-3.5 w-3.5" />
              </button>

              <span className="mx-1 h-4 w-px bg-neutral-200" />

              <button
                type="button"
                onClick={() =>
                  setZoom((value) => Math.max(0.2, Math.round((value - 0.05) * 100) / 100))
                }
                aria-label="Perkecil editor"
                className="rounded-md p-1.5 text-neutral-600 hover:bg-neutral-100"
              >
                <ZoomOut className="h-3.5 w-3.5" />
              </button>
              <span className="w-10 text-center font-mono text-[10px] text-neutral-600">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() =>
                  setZoom((value) => Math.min(1, Math.round((value + 0.05) * 100) / 100))
                }
                aria-label="Perbesar editor"
                className="rounded-md p-1.5 text-neutral-600 hover:bg-neutral-100"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </button>

              <span className="mx-1 h-4 w-px bg-neutral-200" />

              <button
                type="button"
                onClick={() => setPreviewOpen(true)}
                className="flex items-center gap-1.5 rounded-md border border-neutral-200 px-2.5 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-50"
              >
                <Eye className="h-3.5 w-3.5" /> Pratinjau
              </button>

              <SmoothActionMenu
                ariaLabel="Reset"
                triggerLabel="Reset"
                icon={<RefreshCw className="h-3.5 w-3.5" />}
                triggerClassName="flex min-h-0 items-center gap-1.5 rounded-md border border-neutral-200 bg-white px-2.5 py-1.5 text-xs font-medium text-neutral-700 transition-colors hover:border-[#0D0D10] hover:text-[#0D0D10]"
                items={[
                  {
                    id: 'published',
                    label: 'Muat dari published',
                    disabled: !publishedDoc,
                    onSelect: () => void handleReset('published'),
                  },
                  {
                    id: 'legacy',
                    label: 'Impor pengaturan lama',
                    onSelect: () => void handleReset('legacy'),
                  },
                  {
                    id: 'scaffold',
                    label: 'Scaffold baru',
                    onSelect: () => void handleReset('scaffold'),
                  },
                ]}
              />

              <button
                type="button"
                onClick={handlePublish}
                disabled={publishing}
                className="flex items-center gap-1.5 rounded-md bg-neutral-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-neutral-800 disabled:opacity-60"
              >
                {publishing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <UploadCloud className="h-3.5 w-3.5" />
                )}
                Publish
              </button>
            </>
          )}
        </div>
      </header>

      {banner && (
        <div
          className={`flex items-start justify-between gap-3 border-b px-4 py-2 text-xs ${
            banner.tone === 'error'
              ? 'border-red-200 bg-red-50 text-red-800'
              : banner.tone === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-neutral-200 bg-neutral-50 text-neutral-700'
          }`}
        >
          <span className="flex items-start gap-1.5">
            {banner.tone === 'success' ? (
              <Check className="mt-0.5 h-3.5 w-3.5" />
            ) : (
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5" />
            )}
            {banner.message}
          </span>
          <button type="button" onClick={() => setBanner(null)} className="text-[11px] underline">
            Tutup
          </button>
        </div>
      )}

      {autosave.errorMessage && autosave.status !== 'saved' && (
        <div className="border-b border-red-200 bg-red-50 px-4 py-2 text-xs text-red-800">
          {autosave.errorMessage}
        </div>
      )}

      {activeTab === 'canvas' ? (
        <div className="flex min-h-0 flex-1">
          <CardList
            doc={doc}
            projects={projectMap}
            projectsLoading={projectsLoading}
            selection={selection}
            onSelect={setSelection}
            onAddCard={() => setPickerOpen(true)}
            onAddNote={handleAddNote}
            onAddZone={handleAddZone}
            onAddPhoto={handleAddPhoto}
            onAddArrow={() => handleAddArrow()}
            onCleanupOrphans={handleCleanupOrphans}
          />

          {viewportMode === 'desktop' ? (
            <EditorStage
              doc={doc}
              projects={projectMap}
              projectsLoading={projectsLoading}
              centerpiece={centerpiece}
              selection={selection}
              zoom={zoom}
              onSelect={setSelection}
              onChangeZoom={setZoom}
              onDragStart={handleDragStart}
              onChangeCard={handleCardChange}
              onChangeNote={handleNoteChange}
              onChangeZone={handleZoneChange}
              onChangePhoto={handlePhotoChange}
              onChangeArrow={handleArrowChange}
            />
          ) : (
            <div
              data-canvas-mobile-preview
              className="flex min-h-0 flex-1 items-center justify-center overflow-auto bg-[#ededeb] p-6"
            >
              <div className="flex h-[680px] w-[390px] max-w-full flex-col overflow-hidden rounded-[28px] border-2 border-[#0D0D10] bg-white">
                <div className="flex h-10 shrink-0 items-center justify-between border-b border-black/10 bg-[#F8F8F6] px-5 text-[11px] font-semibold text-[#0D0D10]">
                  <span>Pratinjau HP · 390px</span>
                  <span className="font-mono text-[10px] text-[#64646E]">
                    {doc.cards.length} karya
                  </span>
                </div>
                <EditorStage
                  doc={doc}
                  projects={projectMap}
                  projectsLoading={projectsLoading}
                  centerpiece={centerpiece}
                  selection={null}
                  zoom={0.26}
                  readOnly
                  onSelect={() => undefined}
                />
              </div>
            </div>
          )}

          <Inspector
            doc={doc}
            selection={selection}
            selectedCard={selectedCard}
            selectedProject={selectedProject}
            projects={projects}
            aboutData={aboutData ?? undefined}
            csrfToken={getWritableCsrfToken(csrfToken)}
            projectsLoading={projectsLoading}
            onUpdateCard={handleUpdateCard}
            onUpdateNote={handleNoteChange}
            onUpdateZone={handleZoneChange}
            onUpdatePhoto={handlePhotoChange}
            onUpdateArrow={handleArrowChange}
            onUpdateDoc={handleUpdateDoc}
            onRemoveSelected={handleRemoveSelected}
            onMoveLayer={handleMoveLayer}
            onAutoArrange={handleAutoArrange}
            onAddArrowFromNote={(note) => handleAddArrow({ x: note.x, y: note.y })}
            onEditProject={() => {
              if (selectedProjectId) setEditingProjectId(selectedProjectId);
            }}
          />
        </div>
      ) : (
        <ContentWorkspace />
      )}

      <ProjectPickerModal
        open={pickerOpen}
        projects={projects}
        selectedIds={doc.cards.map((card) => card.projectId)}
        onAdd={handleAddProject}
        onClose={() => setPickerOpen(false)}
      />

      <PreviewDialog
        open={previewOpen}
        doc={doc}
        projects={projectMap}
        centerpiece={centerpiece}
        onClose={() => setPreviewOpen(false)}
      />

      {editingProject && (
        <ProjectForm
          project={editingProject}
          allProjects={projects}
          labels={labels}
          title={`Edit: ${editingProject.title}`}
          onSubmit={handleProjectSubmit}
          onCancel={() => setEditingProjectId(null)}
        />
      )}
    </div>
  );
}
