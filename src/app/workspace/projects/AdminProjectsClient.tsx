'use client';

import { useMemo, useState, useSyncExternalStore } from 'react';
import { Project, CreateProjectData, UpdateProjectData } from '@/types/projects';
import { AlertCircle, FolderOpen, Loader2, Plus, RefreshCw } from 'lucide-react';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  rectSortingStrategy,
  verticalListSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import dynamic from 'next/dynamic';

import { useAdminAuth } from '@/hooks/useAdminAuth';
import ProjectCardSkeleton from '@/components/admin/ProjectCardSkeleton';
import { useAdminProjects } from '../hooks/useAdminProjects';
import {
  ProjectToolbar,
  type ShowcaseStatusFilter,
  type ShowcaseViewMode,
} from './components/ProjectToolbar';
import { ProjectCard } from './components/ProjectCard';
import { Pagination } from './components/Pagination';
import { useConfirm } from '@/components/admin/ConfirmDialog';
import { useActiveTemplate } from '../desktop/useActiveTemplate';
import { TEMPLATE_NAMES, type ActiveTemplateKey } from '../desktop/templateScope';
import { isProjectVisibleInTemplate } from '@/lib/templates/projectVisibility';

const ProjectForm = dynamic(() => import('@/components/admin/project-form/ProjectForm'), {
  ssr: false,
  loading: () => (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0D0D10]/30">
      <div className="flex items-center gap-2 rounded-lg border-[1.5px] border-[#0D0D10] bg-white px-4 py-2.5 text-xs font-semibold text-[#0D0D10]">
        <Loader2 className="h-4 w-4 animate-spin text-[#1E45FB]" aria-hidden="true" />
        <span>Memuat editor showcase...</span>
      </div>
    </div>
  ),
});

const SecuritySettingsModal = dynamic(() => import('../components/SecuritySettingsModal'), {
  ssr: false,
});

const subscribeHydration = () => () => undefined;
const getHydratedSnapshot = () => true;
const getServerSnapshot = () => false;

interface SortableProjectItemProps {
  id: string;
  children: (dragHandleProps: React.ButtonHTMLAttributes<HTMLButtonElement>) => React.ReactNode;
}

function SortableProjectItem({ id, children }: SortableProjectItemProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id,
  });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 50 : 'auto',
    position: 'relative' as const,
    opacity: isDragging ? 0.85 : 1,
  };
  return (
    <div ref={setNodeRef} style={style} className="h-full">
      {children({
        ...(attributes as React.ButtonHTMLAttributes<HTMLButtonElement>),
        ...(listeners as React.ButtonHTMLAttributes<HTMLButtonElement>),
      })}
    </div>
  );
}

export default function AdminProjectsClient() {
  useAdminAuth();
  const { confirm } = useConfirm();

  const {
    orderedProjects,
    isLoading,
    error,
    commentCounts,
    createMutation,
    updateMutation,
    deleteMutation,
    handleReorder,
    handleBulkUpdate,
    isBulkUpdating,
    selectedProjectIds,
    toggleProjectSelection,
    selectAllProjects,
    clearSelection,
    labels,
    refreshProjects,
  } = useAdminProjects();

  // Local UI State
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [showSecurityModal, setShowSecurityModal] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<ShowcaseStatusFilter>('all');
  const [pendingProjectIds, setPendingProjectIds] = useState<Set<string>>(new Set());
  const [templateFilter, setTemplateFilter] = useState<'all' | ActiveTemplateKey>('all');
  const [viewMode, setViewMode] = useState<ShowcaseViewMode>('grid');
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [isRetrying, setIsRetrying] = useState(false);
  const { ownedTemplates } = useActiveTemplate();
  const isDndReady = useSyncExternalStore(
    subscribeHydration,
    getHydratedSnapshot,
    getServerSnapshot
  );
  const ITEMS_PER_PAGE = 18;

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const activeTemplateFilter =
    templateFilter !== 'all' && ownedTemplates.includes(templateFilter) ? templateFilter : 'all';

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const publishedCount = useMemo(
    () => orderedProjects.filter((project) => project.status === 'published').length,
    [orderedProjects]
  );
  const draftCount = orderedProjects.length - publishedCount;

  const filteredProjects = useMemo(() => {
    return orderedProjects.filter((project) => {
      if (
        activeTemplateFilter !== 'all' &&
        !isProjectVisibleInTemplate(project, activeTemplateFilter)
      ) {
        return false;
      }
      if (statusFilter !== 'all' && project.status !== statusFilter) {
        return false;
      }
      if (normalizedQuery) {
        const haystack = [
          project.title,
          project.client,
          project.description,
          String(project.year),
          ...(project.tags || []),
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(normalizedQuery)) {
          return false;
        }
      }
      return true;
    });
  }, [orderedProjects, activeTemplateFilter, statusFilter, normalizedQuery]);

  const isFiltered =
    activeTemplateFilter !== 'all' || statusFilter !== 'all' || normalizedQuery.length > 0;
  const canReorder = isDndReady && !isFiltered && !isSelectionMode;

  const totalPages = Math.ceil(filteredProjects.length / ITEMS_PER_PAGE);
  const displayPage = totalPages > 0 ? Math.min(currentPage, totalPages) : 1;
  const paginatedProjects = filteredProjects.slice(
    (displayPage - 1) * ITEMS_PER_PAGE,
    displayPage * ITEMS_PER_PAGE
  );

  const handleToggleProjectStatus = (project: Project) => {
    const nextStatus = project.status === 'published' ? 'draft' : 'published';
    if (pendingProjectIds.has(project.id)) return;
    setPendingProjectIds((prev) => new Set(prev).add(project.id));
    updateMutation.mutate(
      { id: project.id, status: nextStatus },
      {
        onSettled: () => {
          setPendingProjectIds((prev) => {
            const next = new Set(prev);
            next.delete(project.id);
            return next;
          });
        },
      }
    );
  };

  const handleDeleteProject = async (id: string) => {
    if (pendingProjectIds.has(id)) return;
    const target = orderedProjects.find((item) => item.id === id);
    const ok = await confirm({
      title: `Hapus showcase${target ? ` "${target.title}"` : ''}?`,
      message:
        'Showcase ini beserta media dan komentarnya akan dihapus permanen. Tindakan ini tidak bisa dibatalkan.',
      confirmText: 'Hapus Permanen',
      cancelText: 'Batal',
      tone: 'danger',
    });
    if (!ok) return;
    setPendingProjectIds((prev) => new Set(prev).add(id));
    deleteMutation.mutate(id, {
      onSettled: () => {
        setPendingProjectIds((prev) => {
          const next = new Set(prev);
          next.delete(id);
          return next;
        });
      },
    });
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over?.id) return;
    if (active.id !== over.id) {
      const oldIndex = orderedProjects.findIndex((i) => i.id === active.id);
      const newIndex = orderedProjects.findIndex((i) => i.id === over.id);
      if (oldIndex < 0 || newIndex < 0) return;
      const newItems = [...orderedProjects];
      const [movedItem] = newItems.splice(oldIndex, 1);
      newItems.splice(newIndex, 0, movedItem);
      handleReorder(newItems);
    }
  };

  const handleToggleSelectionMode = () => {
    setIsSelectionMode((prev) => {
      if (prev) clearSelection();
      return !prev;
    });
  };

  const handleExitSelectionMode = () => {
    clearSelection();
    setIsSelectionMode(false);
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setStatusFilter('all');
    setTemplateFilter('all');
    setCurrentPage(1);
    clearSelection();
  };

  const handleRetryLoad = async () => {
    setIsRetrying(true);
    try {
      await refreshProjects(true);
    } finally {
      setIsRetrying(false);
    }
  };

  const renderProjectCard = (
    project: Project,
    index: number,
    dragHandleProps?: React.ButtonHTMLAttributes<HTMLButtonElement>
  ) => (
    <ProjectCard
      project={project}
      viewMode={viewMode}
      isSelectionMode={isSelectionMode}
      priority={index < 6}
      eager={index < 12}
      selectedProjectIds={selectedProjectIds}
      toggleProjectSelection={toggleProjectSelection}
      handleToggleProjectStatus={handleToggleProjectStatus}
      setEditingProject={setEditingProject}
      handleDeleteProject={handleDeleteProject}
      commentCount={commentCounts[project.slug] || 0}
      isPending={pendingProjectIds.has(project.id)}
      dragHandleProps={dragHandleProps}
    />
  );

  const listContainerClass =
    viewMode === 'list'
      ? 'flex flex-col gap-2.5'
      : 'grid grid-cols-[repeat(auto-fill,minmax(272px,1fr))] gap-5';

  return (
    <div className="ws-modal-root space-y-5 p-4 md:p-6">
      <ProjectToolbar
        totalCount={orderedProjects.length}
        publishedCount={publishedCount}
        draftCount={draftCount}
        filteredCount={filteredProjects.length}
        searchQuery={searchQuery}
        onSearchChange={(value) => {
          setSearchQuery(value);
          setCurrentPage(1);
          clearSelection();
        }}
        statusFilter={statusFilter}
        onStatusFilterChange={(nextStatus) => {
          setStatusFilter(nextStatus);
          setCurrentPage(1);
          clearSelection();
        }}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        isSelectionMode={isSelectionMode}
        onToggleSelectionMode={handleToggleSelectionMode}
        onExitSelectionMode={handleExitSelectionMode}
        selectedProjectIds={selectedProjectIds}
        isBulkUpdating={isBulkUpdating}
        handleBulkUpdate={async (action) => {
          const ok = await handleBulkUpdate(action);
          if (ok) setIsSelectionMode(false);
        }}
        selectAllProjects={() => selectAllProjects(filteredProjects.map((p) => p.id))}
        onOpenModerationModal={() => setShowSecurityModal(true)}
        onCreateNew={() => setShowCreateForm(true)}
      />

      {/* Filter Template (tampil hanya bila pemilik punya > 1 template) — borderless */}
      {ownedTemplates.length > 1 && (
        <div
          className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-zinc-200 pb-2.5"
          role="group"
          aria-label="Saring showcase menurut template"
        >
          <span className="text-xs font-medium text-[#64646E]">Template:</span>
          <button
            type="button"
            aria-pressed={activeTemplateFilter === 'all'}
            onClick={() => {
              setTemplateFilter('all');
              setCurrentPage(1);
              clearSelection();
            }}
            className={`inline-flex h-7 min-h-0 min-w-0 cursor-pointer items-center gap-1 border-0 bg-transparent px-0.5 text-xs transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB] ${
              activeTemplateFilter === 'all'
                ? 'font-bold text-[#1E45FB]'
                : 'font-medium text-[#0D0D10] hover:text-[#1E45FB]'
            }`}
          >
            <span>Semua</span>
            <span className="font-mono text-[11px] opacity-65">{orderedProjects.length}</span>
          </button>
          {ownedTemplates.map((key) => {
            const count = orderedProjects.filter((p) => isProjectVisibleInTemplate(p, key)).length;
            const active = activeTemplateFilter === key;
            return (
              <button
                key={key}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setTemplateFilter(key);
                  setCurrentPage(1);
                  clearSelection();
                }}
                className={`inline-flex h-7 min-h-0 min-w-0 cursor-pointer items-center gap-1 border-0 bg-transparent px-0.5 text-xs transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB] ${
                  active
                    ? 'font-bold text-[#1E45FB]'
                    : 'font-medium text-[#0D0D10] hover:text-[#1E45FB]'
                }`}
              >
                <span>{TEMPLATE_NAMES[key]}</span>
                <span className="font-mono text-[11px] opacity-65">{count}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Info halus saat mode urutkan nonaktif karena filter/cari */}
      {isFiltered && filteredProjects.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#64646E]">
          <span>
            Menampilkan <strong className="text-[#0D0D10]">{filteredProjects.length}</strong> dari{' '}
            {orderedProjects.length} showcase. Geser urutan aktif saat semua filter dikosongkan.
          </span>
          <button
            type="button"
            onClick={handleResetFilters}
            className="cursor-pointer font-semibold text-[#1E45FB] underline-offset-2 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB]"
          >
            Reset filter
          </button>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border-[1.5px] border-red-700 bg-red-50 px-4 py-3"
        >
          <div className="flex items-center gap-2.5 text-red-800">
            <AlertCircle className="h-4 w-4 flex-shrink-0" aria-hidden="true" />
            <p className="text-xs font-semibold">
              Gagal memuat daftar showcase. Periksa koneksi lalu coba lagi.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleRetryLoad()}
            disabled={isRetrying}
            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border-[1.5px] border-red-700 bg-white px-3 text-xs font-semibold text-red-700 transition-colors hover:bg-red-100 disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB]"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isRetrying ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>{isRetrying ? 'Memuat...' : 'Coba lagi'}</span>
          </button>
        </div>
      )}

      {isLoading ? (
        <div className={listContainerClass}>
          {[...Array(6)].map((_, i) => (
            <ProjectCardSkeleton key={i} viewMode={viewMode} />
          ))}
        </div>
      ) : filteredProjects.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border-[1.5px] border-dashed border-[#0D0D10]/30 bg-[#F8F8F6] px-6 py-16 text-center">
          <FolderOpen className="mb-3 h-8 w-8 text-[#64646E]" aria-hidden="true" />
          <p className="text-sm font-bold text-[#0D0D10]">
            {orderedProjects.length > 0
              ? 'Tidak ada showcase yang cocok'
              : 'Belum ada showcase di situsmu'}
          </p>
          <p className="mt-1 max-w-sm text-xs leading-relaxed text-[#64646E]">
            {orderedProjects.length > 0
              ? 'Coba ubah kata kunci pencarian atau tampilkan semua status dan template.'
              : 'Tambahkan showcase pertamamu untuk mulai memajang hasil kerja di halaman portofolio.'}
          </p>
          {orderedProjects.length > 0 ? (
            <button
              type="button"
              onClick={handleResetFilters}
              className="mt-4 inline-flex h-9 cursor-pointer items-center rounded-md border-[1.5px] border-[#0D0D10] bg-[#CDF22B] px-3.5 text-xs font-semibold text-[#0D0D10] transition-colors hover:bg-[#bfe522] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB]"
            >
              Tampilkan semua showcase
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowCreateForm(true)}
              className="mt-4 inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-md border-[1.5px] border-[#0D0D10] bg-[#1E45FB] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#1637D8] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0D0D10]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Tambah Showcase Pertama</span>
            </button>
          )}
        </div>
      ) : (
        <>
          {canReorder ? (
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={handleDragEnd}
            >
              <SortableContext
                items={paginatedProjects.map((p) => p.id)}
                strategy={viewMode === 'list' ? verticalListSortingStrategy : rectSortingStrategy}
              >
                <div className={listContainerClass}>
                  {paginatedProjects.map((project, index) => (
                    <SortableProjectItem key={project.id} id={project.id}>
                      {(dragHandleProps) => renderProjectCard(project, index, dragHandleProps)}
                    </SortableProjectItem>
                  ))}
                </div>
              </SortableContext>
            </DndContext>
          ) : (
            <div className={listContainerClass}>
              {paginatedProjects.map((project, index) => (
                <div key={project.id} className="h-full">
                  {renderProjectCard(project, index)}
                </div>
              ))}
            </div>
          )}

          <Pagination
            currentPage={displayPage}
            totalPages={totalPages}
            onPageChange={setCurrentPage}
          />
        </>
      )}

      {(showCreateForm || editingProject) && (
        <ProjectForm
          project={editingProject || undefined}
          allProjects={orderedProjects}
          labels={labels}
          title={editingProject ? 'Edit Showcase' : 'Showcase Baru'}
          onCancel={() => {
            setShowCreateForm(false);
            setEditingProject(null);
          }}
          onSubmit={async (data) => {
            if (editingProject) {
              await updateMutation.mutateAsync(data as UpdateProjectData);
            } else {
              await createMutation.mutateAsync(data as CreateProjectData);
            }
          }}
        />
      )}

      {showSecurityModal && <SecuritySettingsModal onClose={() => setShowSecurityModal(false)} />}
    </div>
  );
}
