import React from 'react';
import { Bold, Italic, List, ListOrdered, CheckSquare, Minus, Plus } from 'lucide-react';

export interface NoteSurfaceTheme {
  bg: string;
  ink: string;
  muted: string;
  border: string;
  toolbarBg: string;
  accent: string;
}

export const DEFAULT_NOTE_THEME: NoteSurfaceTheme = {
  bg: '#f5f5f4',
  ink: '#18181b',
  muted: '#52525b',
  border: 'rgba(24, 24, 27, 0.12)',
  toolbarBg: 'rgba(24, 24, 27, 0.05)',
  accent: '#1E45FB',
};

interface AdminNoteToolbarProps {
  onFormat: (command: string, value?: string) => void;
  onInsertChecklist: () => void;
  fontSize: number;
  onFontSizeChange: (newSize: number) => void;
  theme?: NoteSurfaceTheme;
}

export const AdminNoteToolbar = ({
  onFormat,
  onInsertChecklist,
  fontSize,
  onFontSizeChange,
  theme = DEFAULT_NOTE_THEME,
}: AdminNoteToolbarProps) => (
  <div
    className="flex flex-wrap items-center gap-1 rounded-md px-1.5 py-1"
    style={{
      backgroundColor: theme.toolbarBg,
      border: `1px solid ${theme.border}`,
      color: theme.ink,
    }}
    onPointerDown={(e) => e.stopPropagation()}
    onMouseDown={(e) => {
      e.preventDefault();
      e.stopPropagation();
    }}
  >
    <button
      type="button"
      onClick={() => onFormat('bold')}
      className="inline-flex h-7 w-7 min-h-0 min-w-0 cursor-pointer items-center justify-center rounded border-0 bg-transparent opacity-75 transition-opacity hover:opacity-100"
      style={{ color: theme.ink }}
      title="Tebal"
      aria-label="Tebal"
    >
      <Bold size={15} aria-hidden="true" />
    </button>
    <button
      type="button"
      onClick={() => onFormat('italic')}
      className="inline-flex h-7 w-7 min-h-0 min-w-0 cursor-pointer items-center justify-center rounded border-0 bg-transparent opacity-75 transition-opacity hover:opacity-100"
      style={{ color: theme.ink }}
      title="Miring"
      aria-label="Miring"
    >
      <Italic size={15} aria-hidden="true" />
    </button>
    <button
      type="button"
      onClick={() => onFormat('insertUnorderedList')}
      className="inline-flex h-7 w-7 min-h-0 min-w-0 cursor-pointer items-center justify-center rounded border-0 bg-transparent opacity-75 transition-opacity hover:opacity-100"
      style={{ color: theme.ink }}
      title="Daftar poin"
      aria-label="Daftar poin"
    >
      <List size={15} aria-hidden="true" />
    </button>
    <button
      type="button"
      onClick={() => onFormat('insertOrderedList')}
      className="inline-flex h-7 w-7 min-h-0 min-w-0 cursor-pointer items-center justify-center rounded border-0 bg-transparent opacity-75 transition-opacity hover:opacity-100"
      style={{ color: theme.ink }}
      title="Daftar bernomor"
      aria-label="Daftar bernomor"
    >
      <ListOrdered size={15} aria-hidden="true" />
    </button>
    <button
      type="button"
      onClick={onInsertChecklist}
      className="inline-flex h-7 w-7 min-h-0 min-w-0 cursor-pointer items-center justify-center rounded border-0 bg-transparent opacity-75 transition-opacity hover:opacity-100"
      style={{ color: theme.ink }}
      title="Sisipkan ceklis"
      aria-label="Sisipkan ceklis"
    >
      <CheckSquare size={15} aria-hidden="true" />
    </button>

    <div
      className="mx-1 h-4 w-[1px]"
      style={{ backgroundColor: theme.border }}
      aria-hidden="true"
    />

    <button
      type="button"
      onClick={() => onFormat('formatBlock', 'P')}
      className="inline-flex h-7 w-6 min-h-0 min-w-0 cursor-pointer items-center justify-center rounded border-0 bg-transparent text-xs font-bold opacity-75 transition-opacity hover:opacity-100"
      style={{ color: theme.ink }}
      title="Paragraf"
      aria-label="Paragraf"
    >
      P
    </button>
    <button
      type="button"
      onClick={() => onFormat('formatBlock', 'H1')}
      className="inline-flex h-7 w-7 min-h-0 min-w-0 cursor-pointer items-center justify-center rounded border-0 bg-transparent text-xs font-bold opacity-75 transition-opacity hover:opacity-100"
      style={{ color: theme.ink }}
      title="Judul"
      aria-label="Judul"
    >
      H1
    </button>

    <div
      className="mx-1 h-4 w-[1px]"
      style={{ backgroundColor: theme.border }}
      aria-hidden="true"
    />

    <div
      className="flex items-center gap-0.5 rounded px-1"
      style={{ border: `1px solid ${theme.border}` }}
    >
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onFontSizeChange(Math.max(10, fontSize - 2));
        }}
        className="inline-flex h-6 w-6 min-h-0 min-w-0 cursor-pointer items-center justify-center rounded border-0 bg-transparent opacity-75 transition-opacity hover:opacity-100"
        style={{ color: theme.ink }}
        title="Perkecil ukuran huruf"
        aria-label="Perkecil ukuran huruf"
      >
        <Minus size={13} aria-hidden="true" />
      </button>
      <span
        className="w-6 select-none text-center font-mono text-xs font-bold"
        style={{ color: theme.ink }}
      >
        {fontSize}
      </span>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onFontSizeChange(Math.min(72, fontSize + 2));
        }}
        className="inline-flex h-6 w-6 min-h-0 min-w-0 cursor-pointer items-center justify-center rounded border-0 bg-transparent opacity-75 transition-opacity hover:opacity-100"
        style={{ color: theme.ink }}
        title="Perbesar ukuran huruf"
        aria-label="Perbesar ukuran huruf"
      >
        <Plus size={13} aria-hidden="true" />
      </button>
    </div>
  </div>
);
