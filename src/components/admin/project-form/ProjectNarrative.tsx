/**
 * Project Narrative — Form cerita proses Showcase.
 *
 * Menampilkan 3 bagian cerita secara vertikal (tanpa nested tab)
 * dengan label adaptif sesuai tipe Showcase (Komersial vs Karya Visual).
 *
 * @module components/admin/project-form/ProjectNarrative
 */
import { ProjectFormData } from '@/hooks/useProjectForm';

interface ProjectNarrativeProps {
  formData: ProjectFormData;
  updateField: <K extends keyof ProjectFormData>(field: K, value: ProjectFormData[K]) => void;
  errors?: Record<string, string>;
}

export default function ProjectNarrative({ formData, updateField, errors }: ProjectNarrativeProps) {
  const handleNarrativeChange = (field: keyof ProjectFormData['narrative'], value: string) => {
    updateField('narrative', {
      ...formData.narrative,
      [field]: value,
    });
  };

  const isVisualArt = formData.type === 'visual_art';
  const isCommercial = !isVisualArt;

  const sections = isCommercial
    ? [
        {
          id: 'narrative-challenge',
          field: 'challenge' as const,
          errorKey: 'narrative.challenge',
          step: '01',
          label: 'Tantangan & Latar Belakang',
          placeholder: 'Apa masalah bisnis atau kebutuhan klien yang ingin dipecahkan?',
        },
        {
          id: 'narrative-solution',
          field: 'solution' as const,
          errorKey: 'narrative.solution',
          step: '02',
          label: 'Solusi & Pendekatan',
          placeholder: 'Bagaimana pendekatan desain, strategi, atau eksekusi yang kamu lakukan?',
        },
        {
          id: 'narrative-impact',
          field: 'impact' as const,
          errorKey: 'narrative.impact',
          step: '03',
          label: 'Dampak & Hasil',
          placeholder: 'Hasil nyata setelah selesai (mis. konversi naik, respons klien, pencapaian).',
        },
      ]
    : [
        {
          id: 'narrative-concept',
          field: 'concept' as const,
          errorKey: 'narrative.concept',
          step: '01',
          label: 'Konsep & Ide Utama',
          placeholder: 'Apa gagasan, inspirasi, atau pesan di balik karya visual ini?',
        },
        {
          id: 'narrative-process',
          field: 'process' as const,
          errorKey: 'narrative.process',
          step: '02',
          label: 'Proses & Teknik',
          placeholder: 'Bagaimana alur pembuatannya? Teknik, eksplorasi, atau tools yang dipakai.',
        },
        {
          id: 'narrative-detail',
          field: 'detail' as const,
          errorKey: 'narrative.detail',
          step: '03',
          label: 'Hasil & Catatan Tambahan',
          placeholder: 'Publikasi, pameran, penghargaan, atau detail teknis yang ingin disorot.',
        },
      ];

  return (
    <div className="space-y-4">
      <p className="text-xs leading-relaxed text-[#64646E]">
        {isCommercial
          ? 'Opsional — ceritakan alur studi kasus komersial agar pengunjung memahami nilai kerjamu.'
          : 'Opsional — ceritakan konsep dan proses kreatif di balik karya visual ini.'}
      </p>

      <div className="space-y-4">
        {sections.map((section) => {
          const errorMessage = errors?.[section.errorKey];
          return (
            <div key={section.id} className="space-y-1.5">
              <label
                htmlFor={section.id}
                className="flex items-center gap-2 text-xs font-bold text-[#0D0D10]"
              >
                <span className="font-mono text-xs font-semibold text-[#64646E]">
                  {section.step}
                </span>
                <span>{section.label}</span>
              </label>
              <textarea
                id={section.id}
                value={formData.narrative[section.field] || ''}
                onChange={(event) => handleNarrativeChange(section.field, event.target.value)}
                rows={4}
                placeholder={section.placeholder}
                className="w-full resize-y rounded-md border border-zinc-300 bg-white px-3 py-2.5 text-xs leading-relaxed text-[#0D0D10] placeholder:text-[#64646E] transition-colors hover:border-[#0D0D10] focus:border-[#1E45FB] focus:outline-none"
              />
              {errorMessage && (
                <p className="text-xs font-medium text-red-700">{errorMessage}</p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
