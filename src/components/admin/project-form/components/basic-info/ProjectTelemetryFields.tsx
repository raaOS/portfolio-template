import { ProjectFormData } from '@/hooks/useProjectForm';
import type { ProjectBasicInfoUpdateField } from './types';

interface ProjectTelemetryFieldsProps {
  formData: ProjectFormData;
  updateField: ProjectBasicInfoUpdateField;
}

export default function ProjectTelemetryFields({
  formData,
  updateField,
}: ProjectTelemetryFieldsProps) {
  const isEnabled = formData.allowComments !== false;

  return (
    <section className="border-t border-zinc-200 pt-5" aria-label="Pengaturan komentar pengunjung">
      <div className="flex items-center justify-between gap-4">
        <div>
          <span
            id="showcase-allow-comments-label"
            className="block text-xs font-bold text-[#0D0D10]"
          >
            Izinkan Komentar Pengunjung
          </span>
          <p className="mt-0.5 text-xs text-[#64646E]">
            Pengunjung dapat meninggalkan komentar pada halaman detail showcase ini.
          </p>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={isEnabled}
          aria-labelledby="showcase-allow-comments-label"
          onClick={() => updateField('allowComments', !isEnabled)}
          className={`relative inline-flex h-5 w-9 min-h-0 min-w-0 flex-shrink-0 cursor-pointer items-center rounded-full border-0 p-0.5 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB] ${
            isEnabled ? 'bg-[#1E45FB]' : 'bg-zinc-300'
          }`}
        >
          <span
            aria-hidden="true"
            className={`h-4 w-4 rounded-full bg-white transition-transform ${
              isEnabled ? 'translate-x-4' : 'translate-x-0'
            }`}
          />
        </button>
      </div>
    </section>
  );
}
