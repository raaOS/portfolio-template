import { Plus, X } from 'lucide-react';
import { ProjectFormData } from '@/hooks/useProjectForm';
import { getIconMap } from '@/constants/skillIcons';
import type { ProjectBasicInfoUpdateField } from './types';

interface ProjectSoftwareSectionProps {
  formData: ProjectFormData;
  updateField: ProjectBasicInfoUpdateField;
  onOpenModal: () => void;
}

function formatSoftwareName(tool: string) {
  return tool
    .replace('affinity_', '')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

export default function ProjectSoftwareSection({
  formData,
  updateField,
  onOpenModal,
}: ProjectSoftwareSectionProps) {
  const selectedSoftware = formData.software || [];

  const removeSoftware = (tool: string) => {
    updateField(
      'software',
      selectedSoftware.filter((t) => t !== tool)
    );
  };

  return (
    <section className="space-y-2.5 border-t border-zinc-200 pt-5" aria-label="Perangkat lunak dan alat">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-bold text-[#0D0D10]">Perangkat Lunak & Alat</h3>
        <button
          type="button"
          onClick={onOpenModal}
          className="inline-flex h-7 min-h-0 min-w-0 cursor-pointer items-center gap-1 border-0 bg-transparent px-0.5 text-xs font-semibold text-[#0D0D10] transition-colors hover:text-[#1E45FB] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB]"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Pilih Alat</span>
        </button>
      </div>

      {selectedSoftware.length > 0 ? (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          {selectedSoftware.map((tool) => {
            const iconNode = getIconMap(
              'h-4 w-4 !rounded-sm !text-[8px] !font-bold tracking-normal'
            )[tool];
            const label = formatSoftwareName(tool);

            return (
              <span
                key={tool}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D0D10]"
              >
                <span className="flex h-4 w-4 flex-shrink-0 items-center justify-center">
                  {iconNode || (
                    <span className="flex h-4 w-4 items-center justify-center rounded bg-zinc-200 text-[9px] font-bold uppercase text-[#2E2E35]">
                      {tool.slice(0, 2)}
                    </span>
                  )}
                </span>
                <span>{label}</span>
                <button
                  type="button"
                  onClick={() => removeSoftware(tool)}
                  aria-label={`Hapus ${label}`}
                  title={`Hapus ${label}`}
                  className="flex h-5 w-5 min-h-0 min-w-0 cursor-pointer items-center justify-center border-0 bg-transparent text-[#0D0D10]/55 transition-colors hover:text-red-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#1E45FB]"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </span>
            );
          })}
        </div>
      ) : (
        <p className="text-xs text-[#64646E]">
          Opsional — pilih aplikasi atau tools yang dipakai untuk membuat showcase ini.
        </p>
      )}
    </section>
  );
}
