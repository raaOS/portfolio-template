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
      <div className="border-b border-gray-200 p-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold tracking-wide text-gray-500 uppercase">
            Halaman ({total}/{MAGAZINE_MAX_PAGES})
          </span>
        </div>

        <div className="mt-2 grid grid-cols-2 gap-1.5">
          <button
            type="button"
            disabled={total + 2 > MAGAZINE_MAX_PAGES}
            onClick={() => onInsertSpread(activeIndex)}
            className="flex items-center justify-center gap-1 rounded-md bg-gray-900 px-2 py-1.5 text-xs font-medium text-white transition hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-40"
            title="Tambah 2 halaman isi (1 spread)"
          >
            <Plus className="h-3.5 w-3.5" />
            Spread (2)
          </button>
          <button
            type="button"
            disabled={total + 1 > MAGAZINE_MAX_PAGES}
            onClick={() => onInsertSingle(activeIndex)}
            className="flex items-center justify-center gap-1 rounded-md border border-gray-300 bg-white px-2 py-1.5 text-xs font-medium text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
            title="Sisipkan 1 halaman isi"
          >
            <Plus className="h-3.5 w-3.5" />
            Sisip 1
          </button>
        </div>

        {isOdd ? (
          <div className="mt-2 rounded-md border border-amber-300 bg-amber-50 p-2 text-[11px] text-amber-900">
            <div className="flex items-start gap-1.5">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
              <div className="flex-1">
                <p className="font-medium">Jumlah halaman ganjil</p>
                <p className="text-amber-800/90">Publish wajib genap.</p>
                <button
                  type="button"
                  onClick={onTidyOddPages}
                  className="mt-1.5 inline-flex items-center gap-1 rounded bg-amber-600 px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-amber-700"
                >
                  <Sparkles className="h-3 w-3" />
                  Rapikan
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </div>

      <div className="flex-1 space-y-1.5 overflow-y-auto p-2">
        {doc.pages.map((page, index) => {
          const isActive = page.id === activePageId;
          const isLocked = page.role !== 'inner';
          const badge = getSpreadBadge(index, total);

          return (
            <div
              key={page.id}
              className={`group rounded-lg border p-2 transition ${
                isActive
                  ? 'border-blue-600 bg-blue-50/70 ring-1 ring-blue-600/20'
                  : 'border-gray-200 bg-white hover:border-gray-300'
              }`}
            >
              <button
                type="button"
                onClick={() => onSelectPage(page.id)}
                className="flex w-full items-center justify-between text-left"
              >
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold text-gray-900">
                      Hal. {index + 1}
                    </span>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                        page.role === 'cover' || page.role === 'back'
                          ? 'bg-gray-900 text-white'
                          : 'bg-gray-100 text-gray-700'
                      }`}
                    >
                      {badge}
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center gap-2 text-[11px] text-gray-500">
                    <span>{page.blocks.length} blok</span>
                    {page.section ? (
                      <span className="rounded bg-emerald-50 px-1 text-[10px] font-medium text-emerald-700">
                        #{page.section}
                      </span>
                    ) : null}
                  </div>
                </div>
                {isLocked ? (
                  <Lock
                    className="h-3.5 w-3.5 text-gray-400"
                    aria-label="Posisi halaman terkunci"
                  />
                ) : null}
              </button>

              {!isLocked ? (
                <div className="mt-2 flex items-center justify-end gap-1 border-t border-gray-100 pt-1.5">
                  <button
                    type="button"
                    disabled={index <= 1}
                    onClick={() => onMovePage(index, index - 1)}
                    className="rounded p-1 text-gray-500 hover:bg-gray-100 hover:text-gray-900 disabled:opacity-30"
                    title="Pindah ke atas"
                    aria-label={`Pindahkan halaman ${index + 1} ke atas`}
                  >
                    <ArrowUp className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    disabled={index >= total - 2}
                    onClick={() => onMovePage(index, index + 1)}
                    className="rounded p-1 text-gray-500 hover:bg-gray-100 hover:text-gray-900 disabled:opacity-30"
                    title="Pindah ke bawah"
                    aria-label={`Pindahkan halaman ${index + 1} ke bawah`}
                  >
                    <ArrowDown className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    disabled={total + 1 > MAGAZINE_MAX_PAGES}
                    onClick={() => onDuplicatePage(index)}
                    className="rounded p-1 text-gray-500 hover:bg-gray-100 hover:text-gray-900 disabled:opacity-30"
                    title="Duplikat halaman"
                    aria-label={`Duplikat halaman ${index + 1}`}
                  >
                    <Copy className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    disabled={total <= MAGAZINE_MIN_PAGES}
                    onClick={() => onDeletePage(index)}
                    className="rounded p-1 text-red-500 hover:bg-red-50 hover:text-red-700 disabled:opacity-30"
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
