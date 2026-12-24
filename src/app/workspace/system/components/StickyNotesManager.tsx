'use client';

import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2, Pin, Plus, Star, StickyNote, Trash2 } from 'lucide-react';
import { NoteData } from '@/components/os/ui/elements/StickyNoteItem';
import { useAdminAuth } from '@/hooks/useAdminAuth';
import { getWritableCsrfToken } from '@/lib/security/client-csrf';
import SaveActionBar, { useSaveBar, type SaveResult } from '@/components/admin/SaveActionBar';
import { extractApiErrorMessage, formatSaveError } from '@/lib/admin/saveFeedback';
import { AdminNoteEditor } from './AdminNoteEditor';
import { DEFAULT_NOTE_THEME, type NoteSurfaceTheme } from './AdminNoteToolbar';
import { useConfirm } from '@/components/admin/ConfirmDialog';
import {
  ADMIN_DATA_GC_TIME,
  ADMIN_DATA_STALE_TIME,
  ADMIN_QUERY_KEYS,
  fetchAdminStickyNotes,
} from '../../lib/adminQueries';

const COLORS: Array<{ hex: string; label: string; theme: NoteSurfaceTheme }> = [
  {
    hex: '#fef08a',
    label: 'Kuning',
    theme: {
      bg: '#fef08a',
      ink: '#422006',
      muted: '#713f12',
      border: 'rgba(66, 32, 6, 0.14)',
      toolbarBg: 'rgba(66, 32, 6, 0.06)',
      accent: '#a16207',
    },
  },
  {
    hex: '#bfdbfe',
    label: 'Biru',
    theme: {
      bg: '#bfdbfe',
      ink: '#172554',
      muted: '#1e3a8a',
      border: 'rgba(23, 37, 84, 0.14)',
      toolbarBg: 'rgba(23, 37, 84, 0.06)',
      accent: '#1d4ed8',
    },
  },
  {
    hex: '#bbf7d0',
    label: 'Hijau',
    theme: {
      bg: '#bbf7d0',
      ink: '#052e16',
      muted: '#14532d',
      border: 'rgba(5, 46, 22, 0.14)',
      toolbarBg: 'rgba(5, 46, 22, 0.06)',
      accent: '#15803d',
    },
  },
  {
    hex: '#fbcfe8',
    label: 'Merah Muda',
    theme: {
      bg: '#fbcfe8',
      ink: '#500724',
      muted: '#831843',
      border: 'rgba(80, 7, 36, 0.14)',
      toolbarBg: 'rgba(80, 7, 36, 0.06)',
      accent: '#be185d',
    },
  },
  {
    hex: '#f5f5f4',
    label: 'Putih',
    theme: DEFAULT_NOTE_THEME,
  },
  {
    hex: '#ddd6fe',
    label: 'Ungu',
    theme: {
      bg: '#ddd6fe',
      ink: '#2e1065',
      muted: '#4c1d95',
      border: 'rgba(46, 16, 101, 0.14)',
      toolbarBg: 'rgba(46, 16, 101, 0.06)',
      accent: '#6d28d9',
    },
  },
];

function resolveNoteTheme(color: string | undefined): NoteSurfaceTheme {
  const normalized = (color || '').toLowerCase();
  const matched = COLORS.find((c) => c.hex.toLowerCase() === normalized);
  return matched ? matched.theme : { ...DEFAULT_NOTE_THEME, bg: color || DEFAULT_NOTE_THEME.bg };
}

interface StickyNotesManagerProps {
  onUpdate?: (_data: unknown) => void;
}

export default function StickyNotesManager({}: StickyNotesManagerProps) {
  const queryClient = useQueryClient();
  const [notes, setNotes] = useState<NoteData[]>([]);
  const saveBar = useSaveBar();
  const { csrfToken } = useAdminAuth();
  const { confirm } = useConfirm();

  const notesQuery = useQuery({
    queryKey: ADMIN_QUERY_KEYS.stickyNotes,
    queryFn: fetchAdminStickyNotes,
    staleTime: ADMIN_DATA_STALE_TIME,
    gcTime: ADMIN_DATA_GC_TIME,
  });

  const [prevNotesData, setPrevNotesData] = useState<typeof notesQuery.data>(undefined);
  if (notesQuery.data && notesQuery.data !== prevNotesData) {
    setPrevNotesData(notesQuery.data);
    if (!saveBar.isDirty) {
      setNotes(notesQuery.data);
    }
  }

  const handleSave = async () => {
    const overLimitIdx = notes.findIndex((n) => (n.text || '').length > 5000);
    if (overLimitIdx >= 0) {
      const length = (notes[overLimitIdx]?.text || '').length;
      await saveBar.runSave(async () => ({
        ok: false,
        error: `Catatan #${overLimitIdx + 1} melebihi batas 5.000 karakter HTML (${length.toLocaleString('id-ID')} karakter). Ringkas isinya lalu coba lagi.`,
      }));
      return;
    }

    await saveBar.runSave(async (): Promise<SaveResult> => {
      try {
        const response = await fetch('/api/sticky-notes', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'x-csrf-token': getWritableCsrfToken(csrfToken),
          },
          credentials: 'include',
          body: JSON.stringify(notes),
        });

        if (response.ok) {
          queryClient.setQueryData(ADMIN_QUERY_KEYS.stickyNotes, notes);
          return { ok: true, status: response.status };
        }
        return {
          ok: false,
          status: response.status,
          error: await extractApiErrorMessage(response),
        };
      } catch (err) {
        return { ok: false, error: formatSaveError(err) };
      }
    });
  };

  const handleDiscard = () => {
    if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setNotes(notesQuery.data ?? []);
    saveBar.clearDirty();
  };

  const handleAddNote = () => {
    const newNote: NoteData = {
      id: crypto.randomUUID(),
      text: 'Catatan Baru',
      date: new Date().toISOString(),
      color: COLORS[0].hex,
      isStarred: false,
      isDeleted: false,
      x: 100 + notes.length * 20,
      y: 100 + notes.length * 20,
      width: 280,
      height: 280,
      zIndex: 100,
      fontFamily: 'var(--font-handwritten, "Comic Sans MS", "Chalkboard SE", cursive)',
      fontSize: 18,
      isPinned: false,
    };
    setNotes((prev) => [newNote, ...prev]);
    saveBar.markDirty();
  };

  const updateNote = (id: string, updates: Partial<NoteData>) => {
    setNotes((prev) => prev.map((note) => (note.id === id ? { ...note, ...updates } : note)));
    saveBar.markDirty();
  };

  const deleteNote = async (id: string) => {
    const ok = await confirm({
      title: 'Hapus catatan tempel?',
      message: 'Catatan ini akan dihapus dari daftar. Klik Simpan Perubahan untuk menerapkannya.',
      confirmText: 'Hapus',
      cancelText: 'Batal',
      tone: 'danger',
    });
    if (ok) {
      setNotes((prev) => prev.filter((n) => n.id !== id));
      saveBar.markDirty();
    }
  };

  if (notesQuery.isLoading) {
    return (
      <div className="flex items-center justify-center py-12 text-[#64646E]">
        <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
      </div>
    );
  }

  if (notesQuery.error) {
    return (
      <div
        role="alert"
        className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700"
      >
        <span>Gagal memuat catatan tempel. Periksa koneksi lalu coba lagi.</span>
        <button
          type="button"
          onClick={() => void notesQuery.refetch()}
          className="cursor-pointer border-0 bg-transparent font-semibold text-red-700 underline"
        >
          Coba Lagi
        </button>
      </div>
    );
  }

  const visibleNotes = notes.filter((n) => !n.isDeleted);

  return (
    <div className="space-y-6">
      {/* Bar Aksi Bersih — Editorial Minimalist */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-y border-zinc-200 py-3.5">
        <span className="font-mono text-xs text-[#64646E]">{visibleNotes.length} catatan tempel</span>

        <button
          type="button"
          onClick={handleAddNote}
          className="inline-flex h-9 min-h-0 min-w-0 cursor-pointer items-center gap-1.5 border-0 bg-transparent px-0.5 text-xs font-semibold text-[#0D0D10] transition-colors hover:text-[#1E45FB] focus-visible:underline"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Tambah Catatan</span>
        </button>
      </div>

      {visibleNotes.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 border-b border-zinc-200 py-14 text-center">
          <StickyNote className="h-7 w-7 text-zinc-400" aria-hidden="true" />
          <p className="text-sm font-bold text-[#0D0D10]">Belum ada catatan tempel</p>
          <p className="text-xs text-[#64646E]">
            Klik <strong>+ Tambah Catatan</strong> untuk menambahkan sticky note di desktop macOS.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {visibleNotes.map((note) => {
            const theme = resolveNoteTheme(note.color);
            return (
              <div
                key={note.id}
                className="flex flex-col overflow-hidden rounded-xl transition-colors"
                style={{
                  backgroundColor: theme.bg,
                  border: `1px solid ${theme.border}`,
                  color: theme.ink,
                }}
              >
                <div className="flex flex-1 flex-col space-y-3.5 p-4">
                  {/* Bar Warna + Pin + Star + Hapus */}
                  <div
                    className="flex items-center justify-between gap-2 pb-3"
                    style={{ borderBottom: `1px solid ${theme.border}` }}
                  >
                    <div
                      className="flex items-center gap-2"
                      role="radiogroup"
                      aria-label="Warna catatan"
                    >
                      {COLORS.map((c) => {
                        const isPicked = note.color?.toLowerCase() === c.hex.toLowerCase();
                        return (
                          <button
                            key={c.hex}
                            type="button"
                            role="radio"
                            aria-checked={isPicked}
                            aria-label={`Warna ${c.label}`}
                            onClick={() => updateNote(note.id, { color: c.hex })}
                            className="h-4 w-4 min-h-0 min-w-0 cursor-pointer rounded-full transition-opacity hover:opacity-90"
                            style={{
                              backgroundColor: c.hex,
                              border: isPicked
                                ? `2px solid ${theme.ink}`
                                : `1px solid ${theme.border}`,
                            }}
                            title={c.label}
                          />
                        );
                      })}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        aria-pressed={Boolean(note.isPinned)}
                        onClick={() => updateNote(note.id, { isPinned: !note.isPinned })}
                        className="inline-flex h-7 w-7 min-h-0 min-w-0 cursor-pointer items-center justify-center border-0 bg-transparent transition-opacity hover:opacity-100 focus-visible:underline"
                        style={{
                          color: note.isPinned ? theme.accent : theme.ink,
                          opacity: note.isPinned ? 1 : 0.65,
                        }}
                        title={note.isPinned ? 'Lepas sematan' : 'Sematkan catatan'}
                        aria-label={note.isPinned ? 'Lepas sematan' : 'Sematkan catatan'}
                      >
                        <Pin
                          className={`h-3.5 w-3.5 ${note.isPinned ? 'fill-current' : ''}`}
                          aria-hidden="true"
                        />
                      </button>

                      <button
                        type="button"
                        aria-pressed={Boolean(note.isStarred)}
                        onClick={() => updateNote(note.id, { isStarred: !note.isStarred })}
                        className="inline-flex h-7 w-7 min-h-0 min-w-0 cursor-pointer items-center justify-center border-0 bg-transparent transition-opacity hover:opacity-100 focus-visible:underline"
                        style={{
                          color: note.isStarred ? theme.accent : theme.ink,
                          opacity: note.isStarred ? 1 : 0.65,
                        }}
                        title={note.isStarred ? 'Hapus bintang' : 'Tandai bintang'}
                        aria-label={note.isStarred ? 'Hapus bintang' : 'Tandai bintang'}
                      >
                        <Star
                          className={`h-3.5 w-3.5 ${note.isStarred ? 'fill-current' : ''}`}
                          aria-hidden="true"
                        />
                      </button>

                      <button
                        type="button"
                        onClick={() => void deleteNote(note.id)}
                        className="inline-flex h-7 w-7 min-h-0 min-w-0 cursor-pointer items-center justify-center border-0 bg-transparent opacity-70 transition-colors hover:text-[#DC2626] hover:opacity-100 focus-visible:underline"
                        style={{ color: theme.ink }}
                        title="Hapus catatan"
                        aria-label="Hapus catatan"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {/* Editor menyatu langsung di atas kertas warna */}
                  <AdminNoteEditor
                    value={note.text}
                    onChange={(val) => updateNote(note.id, { text: val })}
                    fontSize={note.fontSize || 18}
                    onFontSizeChange={(size) => updateNote(note.id, { fontSize: size })}
                    theme={theme}
                  />

                  {/* Meta Posisi */}
                  <div
                    className="flex items-center justify-between pt-2 font-mono text-[11px]"
                    style={{
                      color: theme.muted,
                      borderTop: `1px solid ${theme.border}`,
                    }}
                  >
                    <span>ID {note.id.slice(0, 8)}</span>
                    <span>
                      x:{Math.round(note.x || 0)} · y:{Math.round(note.y || 0)}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <SaveActionBar
        status={saveBar.status}
        errorMessage={saveBar.errorMessage}
        dirtyLabel="Perubahan catatan tempel belum disimpan"
        savingLabel="Menyimpan catatan tempel…"
        savedLabel="Catatan tempel tersimpan"
        onSave={() => void handleSave()}
        onDiscard={handleDiscard}
        onDismissError={saveBar.dismissError}
      />
    </div>
  );
}
