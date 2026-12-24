import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Cpu, Search, X } from 'lucide-react';
import { ProjectFormData } from '@/hooks/useProjectForm';
import { ALL_SOFTWARE_CATEGORIES } from './constants';
import SoftwareToolCard from './SoftwareToolCard';
import type { ProjectBasicInfoUpdateField } from './types';

interface ProjectSoftwarePickerModalProps {
  activeCategory: string;
  formData: ProjectFormData;
  searchQuery: string;
  onActiveCategoryChange: (category: string) => void;
  onClose: () => void;
  onSearchChange: (query: string) => void;
  updateField: ProjectBasicInfoUpdateField;
}

function getFilteredSoftwareItems(searchQuery: string) {
  const allItems = ALL_SOFTWARE_CATEGORIES.flatMap((category) => category.items);
  return Array.from(new Set(allItems)).filter((item) =>
    item.replace(/_/g, ' ').toLowerCase().includes(searchQuery.toLowerCase())
  );
}

export default function ProjectSoftwarePickerModal({
  activeCategory,
  formData,
  searchQuery,
  onActiveCategoryChange,
  onClose,
  onSearchChange,
  updateField,
}: ProjectSoftwarePickerModalProps) {
  const selectedSoftware = formData.software || [];

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown, true);
    return () => document.removeEventListener('keydown', handleKeyDown, true);
  }, [onClose]);

  const toggleSoftware = (tool: string) => {
    if (selectedSoftware.includes(tool)) {
      updateField(
        'software',
        selectedSoftware.filter((t) => t !== tool)
      );
    } else {
      updateField('software', [...selectedSoftware, tool]);
    }
  };

  const renderSoftwareGrid = () => {
    if (searchQuery.trim()) {
      const filteredItems = getFilteredSoftwareItems(searchQuery.trim());

      if (filteredItems.length === 0) {
        return (
          <div className="flex flex-col items-center justify-center py-10 text-center">
            <Cpu className="mb-2 h-7 w-7 text-[#64646E]" aria-hidden="true" />
            <p className="text-xs font-medium text-[#64646E]">
              Tidak ada perangkat lunak yang cocok dengan &ldquo;{searchQuery}&rdquo;
            </p>
          </div>
        );
      }

      return (
        <div className="space-y-2.5">
          <p className="text-xs font-semibold text-[#64646E]">
            Hasil pencarian ({filteredItems.length})
          </p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {filteredItems.map((tool) => (
              <SoftwareToolCard
                key={tool}
                tool={tool}
                isSelected={selectedSoftware.includes(tool)}
                variant="picker"
                onToggle={toggleSoftware}
              />
            ))}
          </div>
        </div>
      );
    }

    const category = ALL_SOFTWARE_CATEGORIES.find((item) => item.title === activeCategory);
    if (!category) return null;

    return (
      <div className="grid grid-cols-2 gap-2 pt-1 sm:grid-cols-3">
        {category.items.map((tool) => (
          <SoftwareToolCard
            key={tool}
            tool={tool}
            isSelected={selectedSoftware.includes(tool)}
            variant="picker"
            onToggle={toggleSoftware}
          />
        ))}
      </div>
    );
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div className="ws-modal-root fixed inset-0 z-[10050] flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Tutup pemilih perangkat lunak"
        onClick={onClose}
        className="fixed inset-0 cursor-default border-0 bg-[#0D0D10]/50 p-0"
      />

      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="software-picker-title"
        className="relative z-10 flex max-h-[82vh] w-full max-w-lg flex-col rounded-lg border border-zinc-300 bg-white p-5"
      >
        <div className="mb-4 flex items-center justify-between border-b border-zinc-200 pb-3">
          <div>
            <h3 id="software-picker-title" className="text-sm font-bold text-[#0D0D10]">
              Pilih Perangkat Lunak & Alat
            </h3>
            <p className="mt-0.5 text-xs text-[#64646E]">
              {selectedSoftware.length > 0
                ? `${selectedSoftware.length} alat terpilih`
                : 'Pilih aplikasi yang dipakai pada showcase ini'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="flex h-8 w-8 min-h-0 min-w-0 cursor-pointer items-center justify-center border-0 bg-transparent text-[#0D0D10] transition-colors hover:text-red-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="relative mb-3">
          <label htmlFor="software-search-input" className="sr-only">
            Cari perangkat lunak
          </label>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64646E]"
            aria-hidden="true"
          />
          <input
            id="software-search-input"
            type="search"
            placeholder="Cari aplikasi (contoh: Figma, Blender, After Effects)..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            className="h-9 w-full rounded-md border border-zinc-300 bg-white pl-9 pr-3 text-xs font-medium text-[#0D0D10] placeholder:text-[#64646E] transition-colors hover:border-[#0D0D10] focus:border-[#1E45FB] focus:outline-none"
          />
        </div>

        {!searchQuery.trim() && (
          <div className="mb-3 flex flex-nowrap gap-4 overflow-x-auto border-b border-zinc-200 pb-2">
            {ALL_SOFTWARE_CATEGORIES.map((category) => {
              const isActive = activeCategory === category.title;
              return (
                <button
                  key={category.title}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => onActiveCategoryChange(category.title)}
                  className={`flex-shrink-0 min-h-0 min-w-0 cursor-pointer border-0 bg-transparent pb-1 text-xs transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#1E45FB] ${
                    isActive
                      ? 'font-bold text-[#1E45FB]'
                      : 'font-medium text-[#0D0D10] hover:text-[#1E45FB]'
                  }`}
                >
                  {category.title}
                </button>
              );
            })}
          </div>
        )}

        <div className="flex-1 overflow-y-auto pr-1">{renderSoftwareGrid()}</div>

        <div className="mt-4 flex justify-end border-t border-zinc-200 pt-3">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 min-h-0 min-w-0 cursor-pointer items-center rounded-md bg-[#1E45FB] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#1637D8] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0D0D10]"
          >
            Selesai
          </button>
        </div>
      </section>
    </div>,
    document.body
  );
}
