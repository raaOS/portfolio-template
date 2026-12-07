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
      <div className="p-4 text-center text-xs text-gray-500">
        Halaman ini masih kosong. Tambahkan blok dari palet kanan.
      </div>
    );
  }

  return (
    <div className="space-y-1 p-2">
      {ordered.map((block, idx) => {
        const Icon = BLOCK_ICONS[block.type];
        const isSelected = block.id === selectedBlockId;
        const isTop = idx === 0;
        const isBottom = idx === ordered.length - 1;

        return (
          <div
            key={block.id}
            className={`rounded-md border px-2 py-1.5 text-xs transition ${
              isSelected
                ? 'border-blue-600 bg-blue-50 text-blue-950'
                : 'border-gray-200 bg-white text-gray-700 hover:border-gray-300'
            }`}
          >
            <button
              type="button"
              onClick={() => onSelectBlock(block.id)}
              className="flex w-full items-center gap-2 text-left"
            >
              <Icon className="h-3.5 w-3.5 shrink-0 text-gray-500" />
              <span className="flex-1 truncate font-medium">
                {describeBlock(block, projectMap)}
              </span>
              <span className="font-mono text-[10px] text-gray-400">z{block.z}</span>
            </button>

            {isSelected ? (
              <div className="mt-1.5 flex items-center justify-end gap-0.5 border-t border-blue-200/70 pt-1">
                <button
                  type="button"
                  disabled={isTop}
                  onClick={() => onReorderLayer(block.id, 'front')}
                  className="rounded p-1 hover:bg-blue-100 disabled:opacity-30"
                  title="Paling atas"
                  aria-label="Layer paling atas"
                >
                  <ChevronsUp className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  disabled={isTop}
                  onClick={() => onReorderLayer(block.id, 'up')}
                  className="rounded p-1 hover:bg-blue-100 disabled:opacity-30"
                  title="Naikkan 1 layer"
                  aria-label="Naikkan layer"
                >
                  <ArrowUp className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  disabled={isBottom}
                  onClick={() => onReorderLayer(block.id, 'down')}
                  className="rounded p-1 hover:bg-blue-100 disabled:opacity-30"
                  title="Turunkan 1 layer"
                  aria-label="Turunkan layer"
                >
                  <ArrowDown className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  disabled={isBottom}
                  onClick={() => onReorderLayer(block.id, 'back')}
                  className="rounded p-1 hover:bg-blue-100 disabled:opacity-30"
                  title="Paling bawah"
                  aria-label="Layer paling bawah"
                >
                  <ChevronsDown className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteBlock(block.id)}
                  className="rounded p-1 text-red-600 hover:bg-red-100"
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
