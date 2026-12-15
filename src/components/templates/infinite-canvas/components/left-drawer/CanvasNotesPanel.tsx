// Panel "Noted" (sticky notes) di `CanvasLeftDrawer`.
// JSX dipindah apa adanya dari `CanvasLeftDrawer.tsx`.

import { Plus, Trash2 } from 'lucide-react';
import type { QuickNote } from './canvasNotes';

interface CanvasNotesPanelProps {
  notes: QuickNote[];
  newNoteText: string;
  onNewNoteTextChange: (value: string) => void;
  onAddNote: () => void;
  onDeleteNote: (id: string) => void;
}

export function CanvasNotesPanel({
  notes,
  newNoteText,
  onNewNoteTextChange,
  onAddNote,
  onDeleteNote,
}: CanvasNotesPanelProps) {
  return (
    <div className="space-y-5">
      {/* Add New Note input */}
      <div className="p-4 rounded-2xl bg-neutral-50 dark:bg-neutral-800/50 border border-neutral-200 dark:border-neutral-700/60 space-y-2.5">
        <h4 className="text-xs font-mono uppercase tracking-wider text-neutral-500 dark:text-neutral-400 font-semibold">
          Tambah Catatan Cepat
        </h4>
        <textarea
          placeholder="Tulis memo atau catatan pengingat di sini..."
          rows={3}
          value={newNoteText}
          onChange={(e) => onNewNoteTextChange(e.target.value)}
          className="w-full px-3 py-2 text-xs rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 text-neutral-900 dark:text-white placeholder:text-neutral-400 focus:outline-none focus:ring-1 focus:ring-neutral-900 dark:focus:ring-white resize-none"
        />
        <button
          type="button"
          onClick={onAddNote}
          disabled={!newNoteText.trim()}
          className="flex items-center justify-center gap-1.5 w-full py-2 px-3 rounded-lg bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white text-xs font-semibold transition-colors cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Simpan Catatan</span>
        </button>
      </div>

      {/* Notes Grid */}
      <div className="space-y-3">
        <h4 className="text-xs font-mono uppercase tracking-wider text-neutral-500 dark:text-neutral-400 font-semibold">
          Daftar Memo ({notes.length})
        </h4>
        {notes.map((note) => (
          <div
            key={note.id}
            className={`relative p-4 rounded-xl border transition-transform hover:-translate-y-0.5 ${note.color}`}
          >
            <div className="flex items-center justify-between pb-2 mb-2 border-b border-black/10">
              <span className="text-[10px] font-mono opacity-60 uppercase font-semibold">{note.date}</span>
              <button
                type="button"
                onClick={() => onDeleteNote(note.id)}
                className="p-1 rounded text-black/40 hover:text-black/80 hover:bg-black/5 transition-colors cursor-pointer"
                title="Hapus Catatan"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className="text-xs whitespace-pre-wrap leading-relaxed font-sans">{note.text}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
