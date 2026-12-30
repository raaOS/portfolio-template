import React from 'react';
import {
  CheckSquare,
  Eye,
  EyeOff,
  LayoutGrid,
  List,
  Loader2,
  Plus,
  Search,
  Shield,
  Trash2,
  X,
} from 'lucide-react';

export type ShowcaseStatusFilter = 'all' | 'published' | 'draft';
export type ShowcaseViewMode = 'grid' | 'list';

interface ProjectToolbarProps {
  totalCount: number;
  publishedCount: number;
  draftCount: number;
  filteredCount: number;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  statusFilter: ShowcaseStatusFilter;
  onStatusFilterChange: (status: ShowcaseStatusFilter) => void;
  viewMode: ShowcaseViewMode;
  onViewModeChange: (mode: ShowcaseViewMode) => void;
  isSelectionMode: boolean;
  onToggleSelectionMode: () => void;
  onExitSelectionMode: () => void;
  selectedProjectIds: Set<string>;
  isBulkUpdating: boolean;
  handleBulkUpdate: (action: 'publish' | 'draft' | 'delete') => void;
  selectAllProjects: () => void;
  onOpenModerationModal: () => void;
  onCreateNew: () => void;
}

const STATUS_OPTIONS: Array<{ value: ShowcaseStatusFilter; label: string }> = [
  { value: 'all', label: 'Semua' },
  { value: 'published', label: 'Publik' },
  { value: 'draft', label: 'Draf' },
];

export const ProjectToolbar = ({
  totalCount,
  publishedCount,
  draftCount,
  filteredCount,
  searchQuery,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  viewMode,
  onViewModeChange,
  isSelectionMode,
  onToggleSelectionMode,
  onExitSelectionMode,
  selectedProjectIds,
  isBulkUpdating,
  handleBulkUpdate,
  selectAllProjects,
  onOpenModerationModal,
  onCreateNew,
}: ProjectToolbarProps) => {
  const selectedCount = selectedProjectIds.size;
  const isAllSelected = filteredCount > 0 && selectedCount === filteredCount;

  const getStatusCount = (status: ShowcaseStatusFilter) => {
    if (status === 'published') return publishedCount;
    if (status === 'draft') return draftCount;
    return totalCount;
  };

  return (
    <div className="space-y-4">
      {/* Baris 1: Judul, Ringkasan Nyata, & Aksi Utama */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h2
              className="text-xl font-bold tracking-tight text-[#0D0D10]"
              title="Kelola daftar proyek yang tampil di halaman Projects dan galeri portofoliomu."
            >
              Showcase
            </h2>
            <p className="text-xs font-medium text-[#64646E]">
              {totalCount} total · {publishedCount} publik · {draftCount} draf
            </p>
          </div>
          <p className="sr-only">
            Kelola daftar proyek yang tampil di halaman Projects dan galeri portofoliomu.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onOpenModerationModal}
            className="inline-flex h-9 min-h-0 min-w-0 cursor-pointer items-center gap-1.5 border-0 bg-transparent px-1 text-xs font-semibold text-[#0D0D10] transition-colors hover:text-[#1E45FB] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB]"
          >
            <Shield className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Filter Komentar</span>
          </button>

          <button
            type="button"
            onClick={onCreateNew}
            className="inline-flex h-9 min-h-0 min-w-0 cursor-pointer items-center gap-1.5 rounded-md bg-[#1E45FB] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#1637D8] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0D0D10]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Tambah Showcase</span>
          </button>
        </div>
      </div>

      {/* Baris 2: Pencarian, Filter Status (borderless), Pilih Semua, & Grid/List */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative min-w-0 flex-1 lg:max-w-md">
          <label htmlFor="showcase-search" className="sr-only">
            Cari showcase berdasarkan judul, klien, atau tag
          </label>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64646E]"
            aria-hidden="true"
          />
          <input
            id="showcase-search"
            type="search"
            value={searchQuery}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder="Cari judul, klien, atau tag..."
            className="h-9 w-full rounded-md border border-zinc-300 bg-white pl-9 pr-8 text-xs font-medium text-[#0D0D10] placeholder:text-[#64646E] transition-colors hover:border-[#0D0D10] focus:border-[#1E45FB] focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Hapus kata kunci pencarian"
              className="absolute right-1.5 top-1/2 flex h-6 w-6 min-h-0 min-w-0 -translate-y-1/2 cursor-pointer items-center justify-center border-0 bg-transparent text-[#0D0D10] transition-colors hover:text-[#1E45FB] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1E45FB]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-4">
          {/* Filter Status — tanpa border & tanpa background kotak */}
          <div
            role="group"
            aria-label="Saring showcase berdasarkan status"
            className="inline-flex items-center gap-3"
          >
            {STATUS_OPTIONS.map((option) => {
              const active = statusFilter === option.value;
              const count = getStatusCount(option.value);
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onStatusFilterChange(option.value)}
                  className={`inline-flex h-8 min-h-0 min-w-0 cursor-pointer items-center gap-1 border-0 bg-transparent px-0.5 text-xs transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB] ${
                    active
                      ? 'font-bold text-[#1E45FB]'
                      : 'font-medium text-[#0D0D10] hover:text-[#1E45FB]'
                  }`}
                >
                  <span>{option.label}</span>
                  <span className="font-mono text-[11px] opacity-65">{count}</span>
                </button>
              );
            })}
          </div>

          <span className="hidden h-4 w-px bg-zinc-200 sm:inline-block" aria-hidden="true" />

          {/* Toggle Mode Pilih (ala Apple Photos) */}
          {filteredCount > 0 && (
            <button
              type="button"
              onClick={onToggleSelectionMode}
              aria-pressed={isSelectionMode}
              className={`inline-flex h-8 min-h-0 min-w-0 cursor-pointer items-center gap-1.5 border-0 bg-transparent px-0.5 text-xs transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB] ${
                isSelectionMode
                  ? 'font-bold text-[#1E45FB]'
                  : 'font-semibold text-[#0D0D10] hover:text-[#1E45FB]'
              }`}
            >
              <CheckSquare className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isSelectionMode ? 'Selesai' : 'Pilih'}</span>
            </button>
          )}

          {/* Toggle Grid / List — tanpa border & tanpa background kotak */}
          <div
            role="group"
            aria-label="Mode tampilan daftar"
            className="inline-flex items-center gap-2"
          >
            <button
              type="button"
              aria-pressed={viewMode === 'grid'}
              aria-label="Tampilan grid"
              title="Tampilan Grid"
              onClick={() => onViewModeChange('grid')}
              className={`inline-flex h-8 w-7 min-h-0 min-w-0 cursor-pointer items-center justify-center border-0 bg-transparent transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB] ${
                viewMode === 'grid'
                  ? 'text-[#1E45FB]'
                  : 'text-[#0D0D10]/55 hover:text-[#1E45FB]'
              }`}
            >
              <LayoutGrid className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-pressed={viewMode === 'list'}
              aria-label="Tampilan daftar"
              title="Tampilan Daftar"
              onClick={() => onViewModeChange('list')}
              className={`inline-flex h-8 w-7 min-h-0 min-w-0 cursor-pointer items-center justify-center border-0 bg-transparent transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB] ${
                viewMode === 'list'
                  ? 'text-[#1E45FB]'
                  : 'text-[#0D0D10]/55 hover:text-[#1E45FB]'
              }`}
            >
              <List className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {/* Bar Aksi Massal Kontekstual — hanya tampil saat Mode Pilih aktif */}
      {isSelectionMode && (
        <div
          role="region"
          aria-label="Aksi massal showcase terpilih"
          className="flex flex-wrap items-center justify-between gap-3 border-y border-zinc-200 py-2.5"
        >
          <div className="flex flex-wrap items-center gap-4">
            <span className="text-xs font-bold text-[#1E45FB]">{selectedCount} dipilih</span>

            <button
              type="button"
              onClick={selectAllProjects}
              disabled={isBulkUpdating || filteredCount === 0}
              className="inline-flex h-8 min-h-0 min-w-0 cursor-pointer items-center border-0 bg-transparent px-0.5 text-xs font-semibold text-[#0D0D10] transition-colors hover:text-[#1E45FB] disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB]"
            >
              {isAllSelected ? 'Kosongkan Pilihan' : 'Pilih Semua'}
            </button>

            <span className="h-4 w-px bg-zinc-200" aria-hidden="true" />

            <div className="flex flex-wrap items-center gap-3.5">
              <button
                type="button"
                onClick={() => handleBulkUpdate('publish')}
                disabled={isBulkUpdating || selectedCount === 0}
                className="inline-flex h-8 min-h-0 min-w-0 cursor-pointer items-center gap-1.5 border-0 bg-transparent px-0.5 text-xs font-semibold text-[#0D0D10] transition-colors hover:text-[#1E45FB] disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB]"
              >
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Publikasikan</span>
              </button>

              <button
                type="button"
                onClick={() => handleBulkUpdate('draft')}
                disabled={isBulkUpdating || selectedCount === 0}
                className="inline-flex h-8 min-h-0 min-w-0 cursor-pointer items-center gap-1.5 border-0 bg-transparent px-0.5 text-xs font-semibold text-[#0D0D10] transition-colors hover:text-[#1E45FB] disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB]"
              >
                <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Jadikan Draf</span>
              </button>

              <button
                type="button"
                onClick={() => handleBulkUpdate('delete')}
                disabled={isBulkUpdating || selectedCount === 0}
                className="inline-flex h-8 min-h-0 min-w-0 cursor-pointer items-center gap-1.5 border-0 bg-transparent px-0.5 text-xs font-semibold text-[#0D0D10] transition-colors hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB]"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Hapus</span>
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isBulkUpdating && (
              <Loader2 className="h-4 w-4 animate-spin text-[#1E45FB]" aria-label="Memproses" />
            )}
            <button
              type="button"
              onClick={onExitSelectionMode}
              disabled={isBulkUpdating}
              className="inline-flex h-8 min-h-0 min-w-0 cursor-pointer items-center border-0 bg-transparent px-1 text-xs font-semibold text-[#64646E] transition-colors hover:text-[#0D0D10] disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB]"
            >
              Selesai
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
