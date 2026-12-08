'use client';

import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Copy,
  Lock,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  MAGAZINE_MAX_PAGES,
  MAGAZINE_MIN_PAGES,
  type MagazineDoc,
} from '@/types/magazine';

interface PageStripProps {
  doc: MagazineDoc;
  activePageId: string;
  onSelectPage: (pageId: string) => void;
  onInsertSpread: (afterIndex: number) => void;
  onInsertSingle: (afterIndex: number) => void;
  onDuplicatePage: (index: number) => void;
  onDeletePage: (index: number) => void;
  onMovePage: (fromIndex: number, toIndex: number) => void;
  onTidyOddPages: () => void;
}

function getSpreadBadge(index: number, total: number): string {
  if (index === 0) return 'R · Cover';
  if (index === total - 1) {
    return total % 2 === 0 ? 'L · Back' : 'R · Back!';
  }
  return index % 2 === 1 ? 'L' : 'R';
}

export default function PageStrip({
  doc,
  activePageId,
  onSelectPage,
  onInsertSpread,
  onInsertSingle,
  onDuplicatePage,
  onDeletePage,
  onMovePage,
  onTidyOddPages,
}: PageStripProps) {
  const activeIndex = Math.max(
    0,
    doc.pages.findIndex((p) => p.id === activePageId)
  );
  const total = doc.pages.length;
  const isOdd = total % 2 !== 0;

  return (
    <div className="flex h-full flex-col">
      <div className="px-4 pt-4 pb-3">
        <div className="flex items-center justify-between">
          <span className="text-[12px] font-semibold tracking-[-0.01em] text-[#1d1d1f]">
            Halaman ({total}/{MAGAZINE_MAX_PAGES})
          </span>
        </div>

        <div className="mt-2.5 grid grid-cols-2 gap-1.5">
          <button
            type="button"
            disabled={total + 2 > MAGAZINE_MAX_PAGES}
            onClick={() => onInsertSpread(activeIndex)}
            className="inline-flex h-7 items-center justify-center gap-1 rounded-md bg-[#1d1d1f] text-[11px] font-medium text-white transition-colors hover:bg-black disabled:cursor-not-allowed disabled:opacity-30"
            title="Tambah 2 halaman isi (1 spread)"
          >
            <Plus className="h-3.5 w-3.5" />
            Spread (2)
          </button>
          <button
            type="button"
            disabled={total + 1 > MAGAZINE_MAX_PAGES}
            onClick={() => onInsertSingle(activeIndex)}
            className="inline-flex h-7 items-center justify-center gap-1 rounded-md border border-black/10 bg-white text-[11px] font-medium text-[#1d1d1f] transition-colors hover:border-black/20 disabled:cursor-not-allowed disabled:opacity-30"
            title="Sisipkan 1 halaman isi"
          >
            <Plus className="h-3.5 w-3.5" />
            Sisip 1
          </button>
        </div>

        {isOdd ? (
          <div className="mt-2.5 rounded-lg bg-[#fff7e6] px-2.5 py-2 text-[11px] leading-relaxed text-[#8a5a00]">
            <div className="flex items-start gap-1.5">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <div className="flex-1">
                <p className="font-medium">Jumlah halaman ganjil</p>
                <p className="text-[#8a5a00]/80">Publish wajib genap.</p>
                <button
                  type="button"
                  onClick={onTidyOddPages}
                  className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-[#8a5a00] underline-offset-2 hover:underline"
                >
                  <Sparkles className="h-3 w-3" />
                  Rapikan
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </div>

      <div className="magazine-panel-scroll min-h-0 flex-1 space-y-0.5 overflow-y-auto px-2 pb-3">
        {doc.pages.map((page, index) => {
          const isActive = page.id === activePageId;
          const isLocked = page.role !== 'inner';
          const badge = getSpreadBadge(index, total);

          return (
            <div
              key={page.id}
              className={`group rounded-lg transition-colors ${
                isActive ? 'bg-[#e8f2ff]' : 'hover:bg-black/[0.03]'
              }`}
            >
              <button
                type="button"
                onClick={() => onSelectPage(page.id)}
                className="flex w-full items-start gap-2.5 px-2.5 py-2 text-left"
              >
                <span
                  className={`mt-0.5 w-4 shrink-0 text-right text-[11px] font-medium tabular-nums ${
                    isActive ? 'text-[#0071e3]' : 'text-[#86868b]'
                  }`}
                >
                  {index + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5">
                    <span
                      className={`text-[12px] font-medium ${
                        isActive ? 'text-[#0071e3]' : 'text-[#1d1d1f]'
                      }`}
                    >
                      Hal. {index + 1}
                    </span>
                    <span className="text-[10px] text-[#86868b]">{badge}</span>
                  </span>
                  <span className="mt-0.5 flex items-center gap-1.5 text-[10px] text-[#86868b]">
                    <span>{page.blocks.length} blok</span>
                    {page.section ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">#{page.section}</span>
                      </>
                    ) : null}
                  </span>
                </span>
                {isLocked ? (
                  <Lock
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#a1a1aa]"
                    aria-label="Posisi halaman terkunci"
                  />
                ) : null}
              </button>

              {!isLocked ? (
                <div
                  className={`flex items-center justify-end gap-0.5 px-2 pb-1.5 transition-opacity ${
                    isActive
                      ? 'opacity-100'
                      : 'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100'
                  }`}
                >
                  <button
                    type="button"
                    disabled={index <= 1}
                    onClick={() => onMovePage(index, index - 1)}
                    className="flex h-6 w-6 items-center justify-center rounded text-[#86868b] transition-colors hover:text-[#1d1d1f] disabled:opacity-25"
                    title="Pindah ke atas"
                    aria-label={`Pindahkan halaman ${index + 1} ke atas`}
                  >
                    <ArrowUp className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    disabled={index >= total - 2}
                    onClick={() => onMovePage(index, index + 1)}
                    className="flex h-6 w-6 items-center justify-center rounded text-[#86868b] transition-colors hover:text-[#1d1d1f] disabled:opacity-25"
                    title="Pindah ke bawah"
                    aria-label={`Pindahkan halaman ${index + 1} ke bawah`}
                  >
                    <ArrowDown className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    disabled={total + 1 > MAGAZINE_MAX_PAGES}
                    onClick={() => onDuplicatePage(index)}
                    className="flex h-6 w-6 items-center justify-center rounded text-[#86868b] transition-colors hover:text-[#1d1d1f] disabled:opacity-25"
                    title="Duplikat halaman"
                    aria-label={`Duplikat halaman ${index + 1}`}
                  >
                    <Copy className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    disabled={total <= MAGAZINE_MIN_PAGES}
                    onClick={() => onDeletePage(index)}
                    className="flex h-6 w-6 items-center justify-center rounded text-[#ff3b30] transition-colors hover:text-[#d70015] disabled:opacity-25"
                    title="Hapus halaman"
                    aria-label={`Hapus halaman ${index + 1}`}
                  >
                    <Trash2 className="h-3 w-3" />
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
