'use client';

import {
  Briefcase,
  Heading,
  Image as ImageIcon,
  Minus,
  Phone,
  Quote,
  Square,
  Type,
} from 'lucide-react';
import {
  MAGAZINE_MAX_BLOCKS_PER_PAGE,
  type MagazineBlockType,
} from '@/types/magazine';

interface BlockPaletteProps {
  blockCount: number;
  onAddBlock: (type: MagazineBlockType) => void;
}

const PALETTE_ITEMS: Array<{
  type: MagazineBlockType;
  label: string;
  icon: typeof Type;
}> = [
  { type: 'heading', label: 'Judul', icon: Heading },
  { type: 'text', label: 'Teks', icon: Type },
  { type: 'image', label: 'Gambar', icon: ImageIcon },
  { type: 'project', label: 'Karya', icon: Briefcase },
  { type: 'quote', label: 'Kutipan', icon: Quote },
  { type: 'contact', label: 'Kontak', icon: Phone },
  { type: 'divider', label: 'Garis', icon: Minus },
  { type: 'shape', label: 'Bentuk', icon: Square },
];

export default function BlockPalette({ blockCount, onAddBlock }: BlockPaletteProps) {
  const isFull = blockCount >= MAGAZINE_MAX_BLOCKS_PER_PAGE;

  return (
    <div className="border-b border-gray-200 p-3">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-xs font-semibold tracking-wide text-gray-500 uppercase">
          Tambah Blok
        </span>
        <span className="font-mono text-[11px] text-gray-500">
          {blockCount}/{MAGAZINE_MAX_BLOCKS_PER_PAGE}
        </span>
      </div>

      <div className="grid grid-cols-4 gap-1.5">
        {PALETTE_ITEMS.map(({ type, label, icon: Icon }) => (
          <button
            key={type}
            type="button"
            disabled={isFull}
            onClick={() => onAddBlock(type)}
            className="flex flex-col items-center justify-center gap-1 rounded-md border border-gray-200 bg-white px-1 py-2 text-[11px] font-medium text-gray-700 transition hover:border-blue-500 hover:bg-blue-50 hover:text-blue-700 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Icon className="h-4 w-4" />
            <span>{label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
