'use client';

import { useCallback, useRef, useState } from 'react';
import {
  DndContext,
  PointerSensor,
  KeyboardSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { AlertCircle, BriefcaseBusiness, Plus, RefreshCw } from 'lucide-react';
import { useAdminAuth } from '@/hooks/useAdminAuth';
import { useAdminExperience } from '@/app/workspace/hooks/useAdminExperience';
import { useConfirm } from '@/components/admin/ConfirmDialog';
import type { WorkExperience } from '@/types/experience';
import ExperienceCard from '@/app/workspace/content/experience/components/ExperienceCard';
import ExperienceForm from '@/app/workspace/content/experience/components/ExperienceForm';
import AdminLoading from '@/components/admin/AdminLoading';
import SaveActionBar, { useSaveBar } from '@/components/admin/SaveActionBar';

type StatusFilter = 'all' | 'public' | 'draft';

export default function AdminExperienceClient({ hideHeader = false }: { hideHeader?: boolean }) {
  const { csrfToken, isAdmin, isLoading: authLoading } = useAdminAuth();
  const { confirm } = useConfirm();
  const saveBar = useSaveBar();
  const { markDirty, clearDirty } = saveBar;
  const { experienceData, loading, error, handleUpdateWorkHistory, getLatestWorkHistory, refreshData } =
    useAdminExperience(csrfToken);

  const [isAddingNew, setIsAddingNew] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const editorDirtyRef = useRef(false);

  const handleEditorDirtyChange = useCallback(
    (dirty: boolean) => {
      const wasDirty = editorDirtyRef.current;
      editorDirtyRef.current = dirty;
      if (dirty && !wasDirty) markDirty();
      else if (!dirty && wasDirty) clearDirty();
    },
    [clearDirty, markDirty]
  );

  const confirmDiscardEditing = async () => {
    if (!editorDirtyRef.current) return true;
    return confirm({
      title: 'Buang perubahan?',
      message: 'Perubahan pada pengalaman kerja ini belum disimpan dan akan hilang.',
      confirmText: 'Buang',
      cancelText: 'Lanjut Edit',
      tone: 'danger',
    });
  };

  const handleStartAdd = async () => {
    if (!(await confirmDiscardEditing())) return;
    setEditingId(null);
    setIsAddingNew(true);
  };

  const handleStartEdit = async (id: string) => {
    if (editingId === id) return;
    if (!(await confirmDiscardEditing())) return;
    setIsAddingNew(false);
    setEditingId(id);
  };

  const handleFilterChange = async (nextFilter: StatusFilter) => {
    if (nextFilter === statusFilter) return;
    if (editingId !== null && !(await confirmDiscardEditing())) return;
    setStatusFilter(nextFilter);
  };

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  if (authLoading || (loading && !experienceData)) {
    return (
      <div className="p-4 md:p-6">
        <AdminLoading size="default" />
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-4xl p-6 text-center">
        <h2 className="text-lg font-bold text-[#0D0D10]">Akses Terbatas</h2>
        <p className="mt-1 text-xs text-[#64646E]">
          Silakan login terlebih dahulu untuk mengelola Pengalaman &amp; CV.
        </p>
        <a
          href="/workspace/login"
          className="mt-4 inline-flex h-9 items-center rounded-md bg-[#1E45FB] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#1637D8]"
        >
          Masuk ke Workspace
        </a>
      </div>
    );
  }

  if (!experienceData) {
    return (
      <div className="p-4 md:p-6">
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-red-700"
        >
          <div className="flex items-center gap-2 text-xs font-semibold">
            <AlertCircle className="h-4 w-4 flex-shrink-0" aria-hidden="true" />
            <span>Gagal memuat data pengalaman kerja.</span>
          </div>
          <button
            type="button"
            onClick={() => void refreshData()}
            className="inline-flex h-8 min-h-0 min-w-0 cursor-pointer items-center gap-1.5 border-0 bg-transparent px-1 text-xs font-semibold text-red-700 transition-colors hover:text-red-900 focus-visible:underline"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Coba lagi</span>
          </button>
        </div>
      </div>
    );
  }

  const allItems = experienceData.workExperience;
  const publicCount = allItems.filter((item) => item.isActive !== false).length;
  const draftCount = allItems.length - publicCount;

  const visibleItems = allItems.filter((item) => {
    if (statusFilter === 'public') return item.isActive !== false;
    if (statusFilter === 'draft') return item.isActive === false;
    return true;
  });

  const canReorder = statusFilter === 'all' && !isAddingNew && editingId === null && allItems.length > 1;

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const latest = getLatestWorkHistory();
    const oldIndex = latest.findIndex((item) => item.id === active.id);
    const newIndex = latest.findIndex((item) => item.id === over.id);
    if (oldIndex < 0 || newIndex < 0) return;

    const reordered = arrayMove(latest, oldIndex, newIndex);
    await saveBar.runSave(() => handleUpdateWorkHistory(reordered), { allowSupersede: true });
  };

  return (
    <div className="ws-modal-root mx-auto max-w-4xl space-y-6 p-4 md:p-6">
      {/* Header Halaman + Konteks Lokasi Tampil */}
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          {!hideHeader && (
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <h2
                className="text-xl font-bold tracking-tight text-[#0D0D10]"
                title="Kelola riwayat pengalaman kerja yang tampil di tab CV pada jendela About Me dan panel CV situs portofoliomu."
              >
                Pengalaman &amp; CV
              </h2>
              <span className="font-mono text-xs text-[#64646E]">
                {allItems.length} total · {publicCount} publik · {draftCount} draf
              </span>
            </div>
          )}
          <p className="sr-only">
            Kelola riwayat pengalaman kerja yang tampil di tab CV pada jendela About Me dan panel CV
            situs portofoliomu.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleStartAdd()}
          disabled={isAddingNew}
          className="inline-flex h-9 min-h-0 min-w-0 cursor-pointer items-center gap-1.5 rounded-md bg-[#1E45FB] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#1637D8] disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB]"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Tambah Pengalaman</span>
        </button>
      </header>

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700"
        >
          <AlertCircle className="h-4 w-4 flex-shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {/* Filter Status Borderless + Petunjuk Interaktif */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 pb-3">
        <div className="flex items-center gap-5" role="group" aria-label="Filter status pengalaman">
          {(
            [
              { key: 'all', label: 'Semua', count: allItems.length },
              { key: 'public', label: 'Publik', count: publicCount },
              { key: 'draft', label: 'Draf', count: draftCount },
            ] as const
          ).map((tab) => {
            const active = statusFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                aria-pressed={active}
                onClick={() => void handleFilterChange(tab.key)}
                className={`inline-flex h-7 min-h-0 min-w-0 cursor-pointer items-center gap-1.5 border-0 bg-transparent px-0.5 text-xs transition-colors focus-visible:underline ${
                  active
                    ? 'font-bold text-[#1E45FB]'
                    : 'font-semibold text-[#0D0D10] hover:text-[#1E45FB]'
                }`}
              >
                <span>{tab.label}</span>
                <span className="font-mono text-[11px] opacity-65">{tab.count}</span>
              </button>
            );
          })}
        </div>

        <span className="text-xs text-[#64646E]">
          {canReorder
            ? 'Seret handle di kiri untuk ubah urutan · Klik baris untuk edit'
            : 'Klik baris mana saja untuk langsung mengedit'}
        </span>
      </div>

      {/* Inline Form Tambah Baru (muncul langsung di atas timeline) */}
      {isAddingNew && (
        <ExperienceForm
          onDirtyChange={handleEditorDirtyChange}
          onCancel={() => setIsAddingNew(false)}
          onSave={async (item: WorkExperience) => {
            const res = await saveBar.runSave(() =>
              handleUpdateWorkHistory([item, ...getLatestWorkHistory()])
            );
            if (res.ok) {
              editorDirtyRef.current = false;
              setIsAddingNew(false);
            }
          }}
        />
      )}

      {/* Interactive Timeline */}
      {visibleItems.length > 0 ? (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={(event) => void handleDragEnd(event)}
        >
          <SortableContext
            items={visibleItems.map((item) => item.id)}
            strategy={verticalListSortingStrategy}
          >
            <div className="divide-y divide-zinc-200 border-b border-zinc-200">
              {visibleItems.map((work) => {
                if (editingId === work.id) {
                  return (
                    <div key={work.id} className="py-1">
                      <ExperienceForm
                        work={work}
                        onDirtyChange={handleEditorDirtyChange}
                        onCancel={() => setEditingId(null)}
                        onSave={async (updated: WorkExperience) => {
                          const res = await saveBar.runSave(() =>
                            handleUpdateWorkHistory(
                              getLatestWorkHistory().map((entry) =>
                                entry.id === updated.id ? updated : entry
                              )
                            )
                          );
                          if (res.ok) {
                            editorDirtyRef.current = false;
                            setEditingId(null);
                          }
                        }}
                      />
                    </div>
                  );
                }

                return (
                  <ExperienceCard
                    key={work.id}
                    work={work}
                    sortable={canReorder}
                    onEdit={() => void handleStartEdit(work.id)}
                    onDelete={async () => {
                      const ok = await confirm({
                        title: 'Hapus pengalaman kerja?',
                        message: `Pengalaman "${work.position}" di ${work.company} akan dihapus permanen dari CV.`,
                        confirmText: 'Hapus',
                        cancelText: 'Batal',
                        tone: 'danger',
                      });
                      if (ok) {
                        await saveBar.runSave(
                          () =>
                            handleUpdateWorkHistory(
                              getLatestWorkHistory().filter((entry) => entry.id !== work.id)
                            ),
                          { allowSupersede: true }
                        );
                      }
                    }}
                    onToggleStatus={async () => {
                      const nextActive = work.isActive === false;
                      await saveBar.runSave(
                        () =>
                          handleUpdateWorkHistory(
                            getLatestWorkHistory().map((entry) =>
                              entry.id === work.id ? { ...entry, isActive: nextActive } : entry
                            )
                          ),
                        { allowSupersede: true }
                      );
                    }}
                  />
                );
              })}
            </div>
          </SortableContext>
        </DndContext>
      ) : (
        <div className="flex flex-col items-center justify-center gap-3 border-y border-zinc-200 py-14 text-center">
          <BriefcaseBusiness className="h-7 w-7 text-zinc-400" aria-hidden="true" />
          <div className="space-y-1">
            <p className="text-sm font-bold text-[#0D0D10]">
              {statusFilter === 'all'
                ? 'Belum ada pengalaman kerja'
                : statusFilter === 'public'
                  ? 'Belum ada pengalaman berstatus Publik'
                  : 'Tidak ada pengalaman berstatus Draf'}
            </p>
            <p className="text-xs text-[#64646E]">
              {statusFilter === 'all'
                ? 'Tambahkan riwayat kerja pertamamu agar tampil di tab CV portofolio.'
                : 'Ubah filter status untuk melihat pengalaman lainnya.'}
            </p>
          </div>
          {statusFilter === 'all' ? (
            <button
              type="button"
              onClick={() => void handleStartAdd()}
              className="mt-1 inline-flex h-9 min-h-0 min-w-0 cursor-pointer items-center gap-1.5 rounded-md bg-[#1E45FB] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#1637D8] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB]"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Tambah Pengalaman Pertama</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void handleFilterChange('all')}
              className="inline-flex h-8 min-h-0 min-w-0 cursor-pointer items-center border-0 bg-transparent px-1 text-xs font-semibold text-[#1E45FB] hover:text-[#1637D8] focus-visible:underline"
            >
              Tampilkan semua pengalaman
            </button>
          )}
        </div>
      )}

      <SaveActionBar
        status={saveBar.status}
        errorMessage={saveBar.errorMessage}
        savingLabel="Menyimpan pengalaman & CV…"
        savedLabel="Pengalaman & CV tersimpan"
        onDismissError={saveBar.dismissToIdle}
      />
    </div>
  );
}
