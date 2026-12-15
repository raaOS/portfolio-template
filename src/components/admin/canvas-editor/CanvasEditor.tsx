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
  CanvasCardDoc,
  InfiniteCanvasDoc,
  InfiniteCanvasState,
} from '@/lib/infinite-canvas/types';
import { CANVAS_DOC_MAX_CARDS, EMPTY_CANVAS_DOC } from '@/lib/infinite-canvas/types';
import {
  clampCanvasPosition,
  createScatteredLayout,
  resolveCanvasCenterpieceData,
} from '@/lib/infinite-canvas/layout';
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
} from '@/app/admin/lib/adminQueries';
import { useEditorHistory } from '@/components/admin/magazine-editor/hooks/useEditorHistory';
import { useConfirm } from '@/components/admin/ConfirmDialog';
import { useCanvasAutosave } from './hooks/useCanvasAutosave';
import { CardList } from './CardList';
import { EditorStage } from './EditorStage';
import { Inspector } from './Inspector';
import { ProjectPickerModal } from './ProjectPickerModal';
import { PreviewDialog } from './PreviewDialog';
import ContentWorkspace from './ContentWorkspace';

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
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [editingProjectId, setEditingProjectId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(0.3);
  const [publishing, setPublishing] = useState(false);
  const [banner, setBanner] = useState<Banner | null>(null);
  const [activeTab, setActiveTab] = useState<'canvas' | 'content'>('canvas');
  const dragBaselineRef = useRef<InfiniteCanvasDoc | null>(null);
  const resetMenuRef = useRef<HTMLDetailsElement | null>(null);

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

  const selectedCard = doc.cards.find((card) => card.projectId === selectedProjectId) ?? null;
  const selectedProject = selectedProjectId ? projectMap[selectedProjectId] : undefined;
  const editingProject = editingProjectId ? projectMap[editingProjectId] : undefined;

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

  const handleCardChange = (projectId: string, patch: Partial<CanvasCardDoc>, commit: boolean) => {
    const previous = docRef.current;
    const current = previous.cards.find((card) => card.projectId === projectId);
    const normalizedPatch =
      patch.x !== undefined || patch.y !== undefined
        ? {
            ...patch,
            ...clampCanvasPosition(patch.x ?? current?.x ?? 0, patch.y ?? current?.y ?? 0),
          }
        : patch;

    const next = applyCardPatch(previous, projectId, normalizedPatch);

    if (commit) {
      const baseline = dragBaselineRef.current ?? previous;
      dragBaselineRef.current = null;
      history.commitTransaction(baseline, next);
      bumpDirty();
    } else {
      history.replacePresent(next);
    }
  };

  const handleUpdateCard = (patch: Partial<CanvasCardDoc>, commit: boolean) => {
    if (!selectedProjectId) return;
    const current = docRef.current.cards.find((card) => card.projectId === selectedProjectId);
    const normalizedPatch =
      patch.x !== undefined || patch.y !== undefined
        ? {
            ...patch,
            ...clampCanvasPosition(patch.x ?? current?.x ?? 0, patch.y ?? current?.y ?? 0),
          }
        : patch;

    if (commit) {
      commitDoc(applyCardPatch(docRef.current, selectedProjectId, normalizedPatch));
    } else {
      history.replacePresent(applyCardPatch(docRef.current, selectedProjectId, normalizedPatch));
    }
  };

  const handleUpdateDoc = (patch: Partial<InfiniteCanvasDoc>) => {
    commitDoc({ ...docRef.current, ...patch });
  };

  const handleAddProject = (project: Project) => {
    if (docRef.current.cards.length >= CANVAS_DOC_MAX_CARDS) return;
    const slots = createScatteredLayout(CANVAS_DOC_MAX_CARDS);
    const slot = slots[docRef.current.cards.length % slots.length];
    const position = clampCanvasPosition(slot.offsetX, slot.offsetY);
    const card: CanvasCardDoc = {
      projectId: project.id,
      x: position.x,
      y: position.y,
      rotate: slot.rotate,
    };
    commitDoc({ ...docRef.current, cards: [...docRef.current.cards, card] });
    setSelectedProjectId(project.id);
  };

  const handleRemoveCard = () => {
    if (!selectedProjectId) return;
    commitDoc({
      ...docRef.current,
      cards: docRef.current.cards.filter((card) => card.projectId !== selectedProjectId),
    });
    setSelectedProjectId(null);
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
      setSelectedProjectId(null);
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
    if (resetMenuRef.current) {
      resetMenuRef.current.open = false;
    }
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
      setSelectedProjectId(null);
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
          <div
            role="group"
            aria-label="Mode builder canvas"
            className="flex items-center rounded-md bg-neutral-100 p-0.5"
          >
            <button
              type="button"
              aria-pressed={activeTab === 'canvas'}
              onClick={() => setActiveTab('canvas')}
              className={`rounded px-2.5 py-1 text-xs font-medium ${
                activeTab === 'canvas'
                  ? 'bg-white text-neutral-900 shadow-sm'
                  : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              Kanvas
            </button>
            <button
              type="button"
              aria-pressed={activeTab === 'content'}
              onClick={() => setActiveTab('content')}
              className={`rounded px-2.5 py-1 text-xs font-medium ${
                activeTab === 'content'
                  ? 'bg-white text-neutral-900 shadow-sm'
                  : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              Konten
            </button>
          </div>
          {activeTab === 'canvas' && (
            <>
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

              <details ref={resetMenuRef} className="relative">
                <summary className="flex cursor-pointer list-none items-center gap-1.5 rounded-md border border-neutral-200 px-2.5 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-50">
                  <RefreshCw className="h-3.5 w-3.5" /> Reset
                </summary>
                <div className="absolute right-0 z-30 mt-1 w-52 rounded-lg border border-neutral-200 bg-white py-1 shadow-lg">
                  <button
                    type="button"
                    onClick={() => handleReset('published')}
                    disabled={!publishedDoc}
                    className="block w-full px-3 py-2 text-left text-xs text-neutral-700 hover:bg-neutral-50 disabled:opacity-40"
                  >
                    Muat dari published
                  </button>
                  <button
                    type="button"
                    onClick={() => handleReset('legacy')}
                    className="block w-full px-3 py-2 text-left text-xs text-neutral-700 hover:bg-neutral-50"
                  >
                    Impor pengaturan lama
                  </button>
                  <button
                    type="button"
                    onClick={() => handleReset('scaffold')}
                    className="block w-full px-3 py-2 text-left text-xs text-neutral-700 hover:bg-neutral-50"
                  >
                    Scaffold baru
                  </button>
                </div>
              </details>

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
            selectedProjectId={selectedProjectId}
            onSelect={setSelectedProjectId}
            onAdd={() => setPickerOpen(true)}
            onCleanupOrphans={handleCleanupOrphans}
          />

          <EditorStage
            doc={doc}
            projects={projectMap}
            projectsLoading={projectsLoading}
            centerpiece={centerpiece}
            selectedProjectId={selectedProjectId}
            zoom={zoom}
            onSelect={setSelectedProjectId}
            onDragStart={handleDragStart}
            onChangeCard={handleCardChange}
          />

          <Inspector
            doc={doc}
            selectedCard={selectedCard}
            selectedProject={selectedProject}
            projectsLoading={projectsLoading}
            onUpdateCard={handleUpdateCard}
            onUpdateDoc={handleUpdateDoc}
            onRemoveCard={handleRemoveCard}
            onMoveLayer={handleMoveLayer}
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
