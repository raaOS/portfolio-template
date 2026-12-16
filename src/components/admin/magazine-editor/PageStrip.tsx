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
  return index % 2 === 1 ? 'L · Kiri' : 'R · Kanan';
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
    <div className="flex h-full flex-col bg-white">
      <div className="border-b border-black/10 px-3 pt-3 pb-3">
        <div className="flex items-center justify-between">
          <span className="text-[12px] font-semibold tracking-[-0.01em] text-[#0D0D10]">
            Halaman ({total}/{MAGAZINE_MAX_PAGES})
          </span>
          <span
            className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
              isOdd
                ? 'border-[#0D0D10] bg-[#CDF22B] text-[#0D0D10]'
                : 'border-black/10 bg-[#F8F8F6] text-[#64646E]'
            }`}
          >
            {isOdd ? 'Ganjil' : `${total / 2} Spread`}
          </span>
        </div>

        <div className="mt-2.5 grid grid-cols-2 gap-1.5">
          <button
            type="button"
            disabled={total + 2 > MAGAZINE_MAX_PAGES}
            onClick={() => onInsertSpread(activeIndex)}
            className="inline-flex h-8 min-h-0 min-w-0 items-center justify-center gap-1 rounded-md border border-[#0D0D10] bg-[#1E45FB] px-2 text-[11px] font-semibold text-white transition-colors hover:bg-[#1738D8] disabled:cursor-not-allowed disabled:opacity-35"
            title="Tambah 2 halaman isi (1 spread)"
          >
            <Plus className="h-3.5 w-3.5 shrink-0" />
            Spread (2)
          </button>
          <button
            type="button"
            disabled={total + 1 > MAGAZINE_MAX_PAGES}
            onClick={() => onInsertSingle(activeIndex)}
            className="inline-flex h-8 min-h-0 min-w-0 items-center justify-center gap-1 rounded-md border border-[#0D0D10] bg-white px-2 text-[11px] font-semibold text-[#0D0D10] transition-colors hover:bg-[#F8F8F6] disabled:cursor-not-allowed disabled:opacity-35"
            title="Sisipkan 1 halaman isi"
          >
            <Plus className="h-3.5 w-3.5 shrink-0" />
            Sisip 1
          </button>
        </div>

        {isOdd ? (
          <div className="mt-2.5 rounded-lg border border-[#0D0D10] bg-[#F8F8F6] p-2.5 text-[11px] leading-snug text-[#0D0D10]">
            <div className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0D0D10]" />
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-[#0D0D10]">Jumlah halaman ganjil</p>
                <p className="mt-0.5 text-[10.5px] text-[#64646E]">
                  Publish wajib jumlah genap.
                </p>
                <button
                  type="button"
                  onClick={onTidyOddPages}
                  className="mt-2 inline-flex h-6 min-h-0 min-w-0 items-center gap-1 rounded border border-[#0D0D10] bg-[#CDF22B] px-2 text-[10.5px] font-semibold text-[#0D0D10] transition-colors hover:bg-[#c2e81f]"
                >
                  <Sparkles className="h-3 w-3 shrink-0" />
                  Rapikan
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </div>

      <div className="magazine-panel-scroll min-h-0 flex-1 space-y-1.5 overflow-y-auto p-2.5">
        {doc.pages.map((page, index) => {
          const isActive = page.id === activePageId;
          const isLocked = page.role !== 'inner';
          const badge = getSpreadBadge(index, total);

          return (
            <div
              key={page.id}
              className={`group overflow-hidden rounded-lg transition-colors ${
                isActive
                  ? 'border-[1.5px] border-[#0D0D10] bg-white'
                  : 'border border-black/10 bg-white hover:border-[#0D0D10]/45 hover:bg-[#F8F8F6]'
              }`}
            >
              <button
                type="button"
                onClick={() => onSelectPage(page.id)}
                className="flex min-h-0 min-w-0 w-full items-center gap-2.5 px-2.5 py-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E45FB]"
              >
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded font-mono text-[11px] font-bold tabular-nums ${
                    isActive
                      ? 'border border-[#0D0D10] bg-[#CDF22B] text-[#0D0D10]'
                      : 'border border-black/10 bg-[#F8F8F6] text-[#64646E]'
                  }`}
                >
                  {String(index + 1).padStart(2, '0')}
                </span>

                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-1.5">
                    <span
                      className={`truncate text-[12px] ${
                        isActive ? 'font-bold text-[#0D0D10]' : 'font-medium text-[#2E2E35]'
                      }`}
                    >
                      Hal. {index + 1}
                    </span>
                    <span className="shrink-0 rounded border border-black/10 bg-[#F8F8F6] px-1.5 py-0.5 font-mono text-[9.5px] font-medium text-[#64646E]">
                      {badge}
                    </span>
                  </span>

                  <span className="mt-0.5 flex items-center gap-1.5 text-[10.5px] text-[#64646E]">
                    <span>{page.blocks.length} blok</span>
                    {page.section ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="truncate font-mono text-[10px] font-semibold text-[#1E45FB]">
                          #{page.section}
                        </span>
                      </>
                    ) : null}
                    {isLocked ? (
                      <span className="ml-auto inline-flex items-center gap-0.5 text-[10px] text-[#64646E]">
                        <Lock className="h-3 w-3 shrink-0" aria-label="Posisi halaman terkunci" />
                      </span>
                    ) : null}
                  </span>
                </span>
              </button>

              {isActive && !isLocked ? (
                <div className="flex items-center justify-between border-t border-black/10 bg-[#F8F8F6] px-2 py-1">
                  <div className="inline-flex items-center gap-0.5 rounded-md border border-black/15 bg-white p-0.5">
                    <button
                      type="button"
                      disabled={index <= 1}
                      onClick={() => onMovePage(index, index - 1)}
                      className="flex h-6 min-h-0 w-6 min-w-0 items-center justify-center rounded text-[#0D0D10] transition-colors hover:bg-[#CDF22B] disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent"
                      title="Pindah ke atas"
                      aria-label={`Pindahkan halaman ${index + 1} ke atas`}
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={index >= total - 2}
                      onClick={() => onMovePage(index, index + 1)}
                      className="flex h-6 min-h-0 w-6 min-w-0 items-center justify-center rounded text-[#0D0D10] transition-colors hover:bg-[#CDF22B] disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent"
                      title="Pindah ke bawah"
                      aria-label={`Pindahkan halaman ${index + 1} ke bawah`}
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={total + 1 > MAGAZINE_MAX_PAGES}
                      onClick={() => onDuplicatePage(index)}
                      className="flex h-6 min-h-0 w-6 min-w-0 items-center justify-center rounded text-[#0D0D10] transition-colors hover:bg-[#CDF22B] disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent"
                      title="Duplikat halaman"
                      aria-label={`Duplikat halaman ${index + 1}`}
                    >
                      <Copy className="h-3 w-3" />
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={total <= MAGAZINE_MIN_PAGES}
                    onClick={() => onDeletePage(index)}
                    className="inline-flex h-6 min-h-0 min-w-0 items-center gap-1 rounded border border-transparent px-1.5 text-[10.5px] font-medium text-[#d70015] transition-colors hover:border-[#d70015]/30 hover:bg-[#d70015]/10 disabled:cursor-not-allowed disabled:opacity-30"
                    title="Hapus halaman"
                    aria-label={`Hapus halaman ${index + 1}`}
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
