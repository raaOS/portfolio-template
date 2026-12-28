'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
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
import { Loader2, Plus, Wrench } from 'lucide-react';
import { useAdminAuth } from '@/hooks/useAdminAuth';
import { getWritableCsrfToken } from '@/lib/security/client-csrf';
import { HardSkill } from '@/types/hardSkill';
import { useHardSkills } from '../../hooks/useHardSkills';
import SkillEditor from './SkillEditor';
import SkillListItem from './SkillListItem';
import { useToast } from '@/contexts/ToastContext';
import { useConfirm } from '@/components/admin/ConfirmDialog';
import SaveActionBar, { useSaveBar } from '@/components/admin/SaveActionBar';

export default function HardSkillsManager() {
  const { csrfToken } = useAdminAuth();
  const { showWarning, showError } = useToast();
  const { confirm } = useConfirm();
  const saveBar = useSaveBar();
  const { markDirty, clearDirty } = saveBar;
  const {
    skills,
    loading,
    loadError,
    reorderSkills,
    toggleSkillStatus,
    deleteSkill,
    confirmDeleteSkill,
    addOrUpdateSkill,
  } = useHardSkills(csrfToken || undefined);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<HardSkill | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [isSearchingIcon, setIsSearchingIcon] = useState(false);
  const iconSearchAbortRef = useRef<AbortController | null>(null);
  const editingIdRef = useRef<string | null>(null);
  const editorDirtyRef = useRef(false);

  useEffect(() => {
    editingIdRef.current = editForm?.id ?? null;
  }, [editForm?.id]);

  useEffect(() => {
    return () => {
      iconSearchAbortRef.current?.abort();
    };
  }, []);

  const handleEditorDirtyChange = useCallback(
    (dirty: boolean) => {
      const wasDirty = editorDirtyRef.current;
      editorDirtyRef.current = dirty;
      if (dirty && !wasDirty) markDirty();
      else if (!dirty && wasDirty) clearDirty();
    },
    [clearDirty, markDirty]
  );

  const resetIconSearch = () => {
    iconSearchAbortRef.current?.abort();
    iconSearchAbortRef.current = null;
    setIsSearchingIcon(false);
  };

  const confirmDiscardEditing = async () => {
    if (!editorDirtyRef.current) return true;
    return confirm({
      title: 'Buang perubahan?',
      message: 'Perubahan pada keahlian teknis ini belum disimpan dan akan hilang.',
      confirmText: 'Buang',
      cancelText: 'Lanjut Edit',
      tone: 'danger',
    });
  };

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const handleAutoIcon = async () => {
    if (!editForm?.name.trim()) {
      showWarning('Isi nama keahlian dulu sebelum mencari ikon.');
      return;
    }
    const targetId = editForm.id;
    iconSearchAbortRef.current?.abort();
    const controller = new AbortController();
    iconSearchAbortRef.current = controller;
    setIsSearchingIcon(true);
    try {
      const res = await fetch('/api/utils/search-icon', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-csrf-token': getWritableCsrfToken(csrfToken),
        },
        credentials: 'include',
        body: JSON.stringify({ query: editForm.name.trim() }),
        signal: controller.signal,
      });
      if (controller.signal.aborted || editingIdRef.current !== targetId) return;
      if (res.ok) {
        const data = await res.json();
        if (data.iconUrl) {
          setEditForm((prev) =>
            prev && prev.id === targetId ? { ...prev, iconUrl: data.iconUrl } : prev
          );
        } else {
          showError('Ikon tidak ditemukan. Coba unggah ikon secara manual.');
        }
      } else {
        showError('Ikon tidak ditemukan. Coba unggah ikon secara manual.');
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      showError('Gagal mencari ikon. Periksa koneksi internet.');
    } finally {
      if (iconSearchAbortRef.current === controller) {
        iconSearchAbortRef.current = null;
        setIsSearchingIcon(false);
      }
    }
  };

  const handleSave = async (skill: HardSkill) => {
    const res = await saveBar.runSave(() =>
      addOrUpdateSkill({ ...skill, updatedAt: new Date().toISOString() }, isAdding)
    );
    if (res.ok) {
      resetIconSearch();
      editorDirtyRef.current = false;
      setEditingId(null);
      setIsAdding(false);
      setEditForm(null);
    }
  };

  const handleEdit = async (skill: HardSkill) => {
    if (editingId === skill.id) return;
    if (!(await confirmDiscardEditing())) return;
    resetIconSearch();
    setIsAdding(false);
    setEditingId(skill.id);
    setEditForm({
      ...skill,
      details: skill.details && skill.details.length > 0 ? [...skill.details] : [''],
    });
  };

  const handleAdd = async () => {
    if (!(await confirmDiscardEditing())) return;
    resetIconSearch();
    setEditingId(null);
    setIsAdding(true);
    setEditForm({
      id: `hard-${Date.now()}`,
      name: '',
      iconUrl: '',
      level: 'Intermediate',
      order: 1,
      details: [''],
      isActive: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
  };

  const handleClose = () => {
    resetIconSearch();
    setEditingId(null);
    setIsAdding(false);
    setEditForm(null);
  };

  const canReorder = !isAdding && editingId === null && skills.length > 1;

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = skills.findIndex((item) => item.id === active.id);
    const newIndex = skills.findIndex((item) => item.id === over.id);
    if (oldIndex < 0 || newIndex < 0) return;

    await saveBar.runSave(() => reorderSkills(arrayMove(skills, oldIndex, newIndex)), {
      allowSupersede: true,
    });
  };

  const handleToggle = async (id: string) => {
    await saveBar.runSave(() => toggleSkillStatus(id), { allowSupersede: true });
  };

  const handleDelete = async (id: string) => {
    const confirmed = await confirmDeleteSkill(id);
    if (!confirmed) return;
    await saveBar.runSave(() => deleteSkill(id), { allowSupersede: true });
  };

  const publicCount = skills.filter((s) => s.isActive !== false).length;

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
            <h3
              className="text-sm font-bold text-[#0D0D10]"
              title={
                canReorder
                  ? 'Software, tools, atau bahasa teknis. Seret handle kiri untuk atur urutan · klik baris untuk edit.'
                  : 'Software, tools, atau bahasa teknis yang kamu kuasai.'
              }
            >
              Keahlian Teknis &amp; Alat (Hard Skills)
            </h3>
            <span className="font-mono text-xs text-[#64646E]">
              {skills.length} total · {publicCount} publik
            </span>
          </div>
          <p
            className="sr-only"
            title={
              canReorder
                ? 'Software, tools, atau bahasa teknis. Seret handle kiri untuk atur urutan · klik baris untuk edit.'
                : 'Software, tools, atau bahasa teknis yang kamu kuasai.'
            }
          >
            {canReorder
              ? 'Software, tools, atau bahasa teknis. Seret handle kiri untuk atur urutan · klik baris untuk edit.'
              : 'Software, tools, atau bahasa teknis yang kamu kuasai.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleAdd()}
          disabled={isAdding}
          className="inline-flex h-9 min-h-0 min-w-0 cursor-pointer items-center gap-1.5 rounded-md bg-[#1E45FB] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#1637D8] disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB]"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Tambah Keahlian</span>
        </button>
      </div>

      {/* Inline Form Tambah Baru */}
      {isAdding && editForm && (
        <SkillEditor
          editForm={editForm}
          isAdding
          isSearchingIcon={isSearchingIcon}
          onClose={handleClose}
          onSave={handleSave}
          onAutoIcon={() => void handleAutoIcon()}
          onDirtyChange={handleEditorDirtyChange}
          setEditForm={setEditForm}
        />
      )}

      {loading ? (
        <div className="flex items-center justify-center py-10 text-[#64646E]">
          <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
        </div>
      ) : loadError ? (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700"
        >
          {loadError}
        </div>
      ) : skills.length > 0 ? (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={(event) => void handleDragEnd(event)}
        >
          <SortableContext
            items={skills.map((s) => s.id)}
            strategy={verticalListSortingStrategy}
          >
            <div className="divide-y divide-zinc-200 border-y border-zinc-200">
              {skills.map((skill) => {
                if (editingId === skill.id && editForm) {
                  return (
                    <div key={skill.id} className="py-1">
                      <SkillEditor
                        editForm={editForm}
                        isAdding={false}
                        isSearchingIcon={isSearchingIcon}
                        onClose={handleClose}
                        onSave={handleSave}
                        onAutoIcon={() => void handleAutoIcon()}
                        onDirtyChange={handleEditorDirtyChange}
                        setEditForm={setEditForm}
                      />
                    </div>
                  );
                }

                return (
                  <SkillListItem
                    key={skill.id}
                    skill={skill}
                    sortable={canReorder}
                    onEdit={handleEdit}
                    onDelete={(id) => void handleDelete(id)}
                    onToggleStatus={(id) => void handleToggle(id)}
                  />
                );
              })}
            </div>
          </SortableContext>
        </DndContext>
      ) : (
        <div className="flex flex-col items-center justify-center gap-2 border-y border-zinc-200 py-10 text-center">
          <Wrench className="h-6 w-6 text-zinc-400" aria-hidden="true" />
          <p className="text-xs font-semibold text-[#0D0D10]">Belum ada keahlian teknis</p>
          <p className="text-xs text-[#64646E]">
            Tambahkan alat atau keahlian teknis utamamu agar tampil di tab Skillset.
          </p>
        </div>
      )}

      <SaveActionBar
        sticky={false}
        status={saveBar.status}
        errorMessage={saveBar.errorMessage}
        savingLabel="Menyimpan keahlian teknis…"
        savedLabel="Keahlian teknis tersimpan"
        onDismissError={saveBar.dismissToIdle}
      />
    </section>
  );
}
