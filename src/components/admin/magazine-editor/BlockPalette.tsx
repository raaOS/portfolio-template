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
    <div className="border-b border-black/10 bg-white px-3.5 py-3">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-[11px] font-semibold tracking-[0.08em] text-[#64646E] uppercase">
          Tambah Blok
        </span>
        <span className="rounded border border-black/10 bg-[#F8F8F6] px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-[#64646E]">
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
            className="flex min-h-0 min-w-0 flex-col items-center justify-center gap-1 rounded-md border border-black/10 bg-[#F8F8F6] px-1 py-2 text-[#0D0D10] transition-colors hover:border-[#0D0D10] hover:bg-[#CDF22B] focus-visible:ring-2 focus-visible:ring-[#1E45FB] focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-30"
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span className="text-[10px] font-semibold">{label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
