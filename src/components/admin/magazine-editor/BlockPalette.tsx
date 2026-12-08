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
    <div className="border-b border-black/[0.06] px-4 py-3.5">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-[11px] font-semibold tracking-[0.08em] text-[#86868b] uppercase">
          Tambah Blok
        </span>
        <span className="text-[10px] tabular-nums text-[#a1a1aa]">
          {blockCount}/{MAGAZINE_MAX_BLOCKS_PER_PAGE}
        </span>
      </div>

      <div className="grid grid-cols-4 gap-0.5">
        {PALETTE_ITEMS.map(({ type, label, icon: Icon }) => (
          <button
            key={type}
            type="button"
            disabled={isFull}
            onClick={() => onAddBlock(type)}
            className="flex flex-col items-center justify-center gap-1 rounded-md px-1 py-2 text-[#6e6e73] transition-colors hover:text-[#0071e3] focus-visible:ring-2 focus-visible:ring-[#0071e3]/30 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-30"
          >
            <Icon className="h-4 w-4" />
            <span className="text-[10px] font-medium">{label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
