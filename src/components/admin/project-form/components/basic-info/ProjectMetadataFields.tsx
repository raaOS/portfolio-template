import { ProjectFormData } from '@/hooks/useProjectForm';
import type { ProjectBasicInfoUpdateField } from './types';

interface ProjectMetadataFieldsProps {
  formData: ProjectFormData;
  errors: Record<string, string>;
  updateField: ProjectBasicInfoUpdateField;
}

export default function ProjectMetadataFields({
  formData,
  errors,
  updateField,
}: ProjectMetadataFieldsProps) {
  const inputBase =
    'h-9 w-full rounded-md border bg-white px-3 text-xs font-medium text-[#0D0D10] placeholder:text-[#64646E] transition-colors focus:outline-none';

  return (
    <section className="space-y-3 border-t border-zinc-200 pt-5" aria-label="Informasi utama showcase">
      <h3 className="text-xs font-bold text-[#0D0D10]">Informasi Utama</h3>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        <div className="space-y-1">
          <label htmlFor="showcase-client" className="block text-xs font-semibold text-[#2E2E35]">
            Klien <span className="text-red-700">*</span>
          </label>
          <input
            id="showcase-client"
            type="text"
            value={formData.client}
            onChange={(e) => updateField('client', e.target.value)}
            className={`${inputBase} ${
              errors.client
                ? 'border-red-700 bg-red-50/40'
                : 'border-zinc-300 hover:border-[#0D0D10] focus:border-[#1E45FB]'
            }`}
            placeholder="Contoh: PT Nusantara atau Karya Pribadi"
          />
          {errors.client && <p className="text-xs font-semibold text-red-700">{errors.client}</p>}
        </div>

        <div className="space-y-1">
          <label htmlFor="showcase-year" className="block text-xs font-semibold text-[#2E2E35]">
            Tahun <span className="text-red-700">*</span>
          </label>
          <input
            id="showcase-year"
            type="number"
            value={formData.year || ''}
            onChange={(e) => {
              const val = e.target.value;
              if (val === '') {
                updateField('year', 0);
              } else {
                const num = parseInt(val, 10);
                if (!Number.isNaN(num)) updateField('year', num);
              }
            }}
            className={`${inputBase} font-mono ${
              errors.year
                ? 'border-red-700 bg-red-50/40'
                : 'border-zinc-300 hover:border-[#0D0D10] focus:border-[#1E45FB]'
            }`}
            min="2000"
            max={new Date().getFullYear() + 1}
          />
          {errors.year && <p className="text-xs font-semibold text-red-700">{errors.year}</p>}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        <div className="space-y-1">
          <label htmlFor="showcase-role" className="block text-xs font-semibold text-[#2E2E35]">
            Peran
          </label>
          <input
            id="showcase-role"
            type="text"
            value={formData.role || ''}
            onChange={(e) => updateField('role', e.target.value)}
            className={`${inputBase} border-zinc-300 hover:border-[#0D0D10] focus:border-[#1E45FB]`}
            placeholder="Contoh: Lead Designer"
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="showcase-timeline" className="block text-xs font-semibold text-[#2E2E35]">
            Durasi
          </label>
          <input
            id="showcase-timeline"
            type="text"
            value={formData.timeline || ''}
            onChange={(e) => updateField('timeline', e.target.value)}
            className={`${inputBase} border-zinc-300 hover:border-[#0D0D10] focus:border-[#1E45FB]`}
            placeholder="Contoh: 3 Minggu"
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="showcase-team" className="block text-xs font-semibold text-[#2E2E35]">
            Tim
          </label>
          <input
            id="showcase-team"
            type="text"
            value={formData.team || ''}
            onChange={(e) => updateField('team', e.target.value)}
            className={`${inputBase} border-zinc-300 hover:border-[#0D0D10] focus:border-[#1E45FB]`}
            placeholder="Contoh: Solo / 4 Orang"
          />
        </div>
      </div>
    </section>
  );
}
