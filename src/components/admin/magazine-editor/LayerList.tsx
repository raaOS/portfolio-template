'use client';

import {
  ArrowDown,
  ArrowUp,
  Briefcase,
  ChevronsDown,
  ChevronsUp,
  Heading,
  Image as ImageIcon,
  Minus,
  Phone,
  Quote,
  Square,
  Trash2,
  Type,
} from 'lucide-react';
import type { LayerDirection } from '@/lib/magazine/editorOps';
import type {
  MagazineBlock,
  MagazineBlockType,
  MagazineProjectBinding,
} from '@/types/magazine';

interface LayerListProps {
  blocks: MagazineBlock[];
  selectedBlockId: string | null;
  projectMap: Record<string, MagazineProjectBinding>;
  onSelectBlock: (blockId: string) => void;
  onReorderLayer: (blockId: string, direction: LayerDirection) => void;
  onDeleteBlock: (blockId: string) => void;
}

const BLOCK_ICONS: Record<MagazineBlockType, typeof Type> = {
  text: Type,
  heading: Heading,
  image: ImageIcon,
  project: Briefcase,
  quote: Quote,
  contact: Phone,
  divider: Minus,
  shape: Square,
};

function describeBlock(
  block: MagazineBlock,
  projectMap: Record<string, MagazineProjectBinding>
): string {
  if (block.type === 'project') {
    const project = block.content.projectId ? projectMap[block.content.projectId] : undefined;
    return project ? project.title : 'Karya (belum dipilih)';
  }
  if (block.type === 'image') {
    return block.content.alt?.trim() || (block.content.mediaUrl ? 'Gambar' : 'Gambar kosong');
  }
  if (block.type === 'contact') return 'Kontak Situs';
  if (block.type === 'divider') return 'Garis Pemisah';
  if (block.type === 'shape') return 'Bentuk';
  const snippet = block.content.text?.trim().replace(/\s+/g, ' ');
  return snippet ? snippet.slice(0, 26) : block.type;
}

export default function LayerList({
  blocks,
  selectedBlockId,
  projectMap,
  onSelectBlock,
  onReorderLayer,
  onDeleteBlock,
}: LayerListProps) {
  // Urutkan dari layer paling atas (z terbesar) ke paling bawah
  const ordered = blocks
    .map((block, index) => ({ block, index }))
    .sort((a, b) => b.block.z - a.block.z || b.index - a.index)
    .map((entry) => entry.block);

  if (ordered.length === 0) {
    return (
      <div className="px-4 py-6 text-center text-[11px] leading-relaxed text-[#86868b]">
        Halaman ini masih kosong. Tambahkan blok dari palet kanan.
      </div>
    );
  }

  return (
    <div className="space-y-0.5 p-2">
      {ordered.map((block, idx) => {
        const Icon = BLOCK_ICONS[block.type];
        const isSelected = block.id === selectedBlockId;
        const isTop = idx === 0;
        const isBottom = idx === ordered.length - 1;

        return (
          <div
            key={block.id}
            className={`rounded-lg transition-colors ${
              isSelected ? 'bg-[#e8f2ff]' : 'hover:bg-black/[0.03]'
            }`}
          >
            <button
              type="button"
              onClick={() => onSelectBlock(block.id)}
              className="flex w-full items-center gap-2 px-2.5 py-2 text-left"
            >
              <Icon
                className={`h-3.5 w-3.5 shrink-0 ${
                  isSelected ? 'text-[#0071e3]' : 'text-[#86868b]'
                }`}
              />
              <span
                className={`flex-1 truncate text-[12px] ${
                  isSelected ? 'font-medium text-[#0071e3]' : 'text-[#1d1d1f]'
                }`}
              >
                {describeBlock(block, projectMap)}
              </span>
              <span className="font-mono text-[10px] text-[#a1a1aa]">z{block.z}</span>
            </button>

            {isSelected ? (
              <div className="flex items-center justify-end gap-0.5 px-2 pb-1.5">
                <button
                  type="button"
                  disabled={isTop}
                  onClick={() => onReorderLayer(block.id, 'front')}
                  className="flex h-6 w-6 items-center justify-center rounded text-[#6e6e73] transition-colors hover:text-[#0071e3] disabled:opacity-25"
                  title="Paling atas"
                  aria-label="Layer paling atas"
                >
                  <ChevronsUp className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  disabled={isTop}
                  onClick={() => onReorderLayer(block.id, 'up')}
                  className="flex h-6 w-6 items-center justify-center rounded text-[#6e6e73] transition-colors hover:text-[#0071e3] disabled:opacity-25"
                  title="Naikkan 1 layer"
                  aria-label="Naikkan layer"
                >
                  <ArrowUp className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  disabled={isBottom}
                  onClick={() => onReorderLayer(block.id, 'down')}
                  className="flex h-6 w-6 items-center justify-center rounded text-[#6e6e73] transition-colors hover:text-[#0071e3] disabled:opacity-25"
                  title="Turunkan 1 layer"
                  aria-label="Turunkan layer"
                >
                  <ArrowDown className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  disabled={isBottom}
                  onClick={() => onReorderLayer(block.id, 'back')}
                  className="flex h-6 w-6 items-center justify-center rounded text-[#6e6e73] transition-colors hover:text-[#0071e3] disabled:opacity-25"
                  title="Paling bawah"
                  aria-label="Layer paling bawah"
                >
                  <ChevronsDown className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteBlock(block.id)}
                  className="flex h-6 w-6 items-center justify-center rounded text-[#ff3b30] transition-colors hover:text-[#d70015]"
                  title="Hapus blok"
                  aria-label="Hapus blok"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
