'use client';

import {
  ArrowDown,
  ArrowUp,
  Briefcase,
  ChevronsDown,
  ChevronsUp,
  Heading,
  Image as ImageIcon,
  Layers,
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
  selectedBlockIds?: string[];
  projectMap: Record<string, MagazineProjectBinding>;
  onSelectBlock: (blockId: string, additive?: boolean) => void;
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

const TYPE_SHORT_LABELS: Record<MagazineBlockType, string> = {
  text: 'Teks',
  heading: 'Judul',
  image: 'Gambar',
  project: 'Karya',
  quote: 'Kutipan',
  contact: 'Kontak',
  divider: 'Garis',
  shape: 'Bentuk',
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
  return snippet ? snippet.slice(0, 28) : TYPE_SHORT_LABELS[block.type];
}

export default function LayerList({
  blocks,
  selectedBlockId,
  selectedBlockIds,
  projectMap,
  onSelectBlock,
  onReorderLayer,
  onDeleteBlock,
}: LayerListProps) {
  const selectedSet = new Set(
    selectedBlockIds ?? (selectedBlockId ? [selectedBlockId] : [])
  );

  // Urutkan dari layer paling atas (z terbesar) ke paling bawah
  const ordered = blocks
    .map((block, index) => ({ block, index }))
    .sort((a, b) => b.block.z - a.block.z || b.index - a.index)
    .map((entry) => entry.block);

  if (ordered.length === 0) {
    return (
      <div className="mx-2.5 my-3 rounded-lg border border-dashed border-black/15 bg-[#F8F8F6] px-4 py-6 text-center">
        <Layers className="mx-auto mb-1.5 h-4 w-4 text-[#64646E]" aria-hidden="true" />
        <p className="text-[11.5px] font-semibold text-[#0D0D10]">Belum ada layer</p>
        <p className="mt-0.5 text-[10.5px] leading-relaxed text-[#64646E]">
          Tambahkan blok dari panel kanan untuk mulai menyusun halaman.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white">
      <div className="flex items-center justify-between border-b border-black/10 px-3 py-2 text-[10.5px] text-[#64646E]">
        <span className="font-medium text-[#0D0D10]">Urutan Atas → Bawah</span>
        <span>Shift+Klik = Multi</span>
      </div>

      <div className="space-y-1.5 p-2.5">
        {ordered.map((block, idx) => {
          const Icon = BLOCK_ICONS[block.type];
          const isSelected = selectedSet.has(block.id);
          const isTop = idx === 0;
          const isBottom = idx === ordered.length - 1;

          return (
            <div
              key={block.id}
              className={`overflow-hidden rounded-lg transition-colors ${
                isSelected
                  ? 'border-[1.5px] border-[#0D0D10] bg-white'
                  : 'border border-black/10 bg-white hover:border-[#0D0D10]/45 hover:bg-[#F8F8F6]'
              }`}
            >
              <button
                type="button"
                onClick={(e) => onSelectBlock(block.id, e.shiftKey)}
                className="flex min-h-0 min-w-0 w-full items-center gap-2.5 px-2.5 py-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E45FB]"
              >
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded ${
                    isSelected
                      ? 'border border-[#0D0D10] bg-[#CDF22B] text-[#0D0D10]'
                      : 'border border-black/10 bg-[#F8F8F6] text-[#64646E]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                </span>

                <span className="min-w-0 flex-1">
                  <span
                    className={`block truncate text-[12px] leading-tight ${
                      isSelected ? 'font-bold text-[#0D0D10]' : 'font-medium text-[#2E2E35]'
                    }`}
                  >
                    {describeBlock(block, projectMap)}
                  </span>
                  <span className="mt-0.5 flex items-center gap-1.5 text-[10px] text-[#64646E]">
                    <span>{TYPE_SHORT_LABELS[block.type]}</span>
                    {block.stackId ? (
                      <span className="rounded border border-[#0D0D10] bg-[#CDF22B] px-1 font-mono text-[9px] font-bold text-[#0D0D10]">
                        Stack
                      </span>
                    ) : null}
                  </span>
                </span>

                <span className="shrink-0 rounded border border-black/10 bg-[#F8F8F6] px-1.5 py-0.5 font-mono text-[9.5px] font-medium text-[#64646E]">
                  z{block.z}
                </span>
              </button>

              {isSelected ? (
                <div className="flex items-center justify-between border-t border-black/10 bg-[#F8F8F6] px-2 py-1">
                  <div className="inline-flex items-center gap-0.5 rounded-md border border-black/15 bg-white p-0.5">
                    <button
                      type="button"
                      disabled={isTop}
                      onClick={() => onReorderLayer(block.id, 'front')}
                      className="flex h-6 min-h-0 w-6 min-w-0 items-center justify-center rounded text-[#0D0D10] transition-colors hover:bg-[#CDF22B] disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent"
                      title="Paling atas"
                      aria-label="Layer paling atas"
                    >
                      <ChevronsUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={isTop}
                      onClick={() => onReorderLayer(block.id, 'up')}
                      className="flex h-6 min-h-0 w-6 min-w-0 items-center justify-center rounded text-[#0D0D10] transition-colors hover:bg-[#CDF22B] disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent"
                      title="Naikkan 1 layer"
                      aria-label="Naikkan layer"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={isBottom}
                      onClick={() => onReorderLayer(block.id, 'down')}
                      className="flex h-6 min-h-0 w-6 min-w-0 items-center justify-center rounded text-[#0D0D10] transition-colors hover:bg-[#CDF22B] disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent"
                      title="Turunkan 1 layer"
                      aria-label="Turunkan layer"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={isBottom}
                      onClick={() => onReorderLayer(block.id, 'back')}
                      className="flex h-6 min-h-0 w-6 min-w-0 items-center justify-center rounded text-[#0D0D10] transition-colors hover:bg-[#CDF22B] disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent"
                      title="Paling bawah"
                      aria-label="Layer paling bawah"
                    >
                      <ChevronsDown className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => onDeleteBlock(block.id)}
                    className="inline-flex h-6 min-h-0 min-w-0 items-center gap-1 rounded border border-transparent px-1.5 text-[10.5px] font-medium text-[#d70015] transition-colors hover:border-[#d70015]/30 hover:bg-[#d70015]/10"
                    title="Hapus blok"
                    aria-label="Hapus blok"
                  >
                    <Trash2 className="h-3 w-3" />
                    Hapus
                  </button>
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
