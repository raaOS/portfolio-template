'use client';

import { CheckCircle2, Circle } from 'lucide-react';
import { useActiveTemplate } from '@/app/workspace/desktop/useActiveTemplate';
import { TEMPLATE_NAMES, type ActiveTemplateKey } from '@/app/workspace/desktop/templateScope';
import type { ProjectFormData } from '@/hooks/useProjectForm';
import type { ProjectBasicInfoUpdateField } from './types';

interface ProjectTemplateVisibilityProps {
  formData: ProjectFormData;
  updateField: ProjectBasicInfoUpdateField;
}

export default function ProjectTemplateVisibility({
  formData,
  updateField,
}: ProjectTemplateVisibilityProps) {
  const { ownedTemplates } = useActiveTemplate();

  const selected = formData.visibleTemplates ?? [];
  const isAllTemplates = selected.length === 0;

  if (ownedTemplates.length <= 1 && isAllTemplates) {
    return null;
  }

  const handleToggleAll = () => {
    updateField('visibleTemplates', []);
  };

  const handleToggleTemplate = (key: ActiveTemplateKey) => {
    const current = new Set(selected);
    if (current.has(key)) {
      current.delete(key);
    } else {
      current.add(key);
    }

    const next = ownedTemplates.filter((id) => current.has(id));
    if (next.length === 0 || next.length === ownedTemplates.length) {
      updateField('visibleTemplates', []);
      return;
    }
    updateField('visibleTemplates', next);
  };

  return (
    <fieldset className="space-y-2.5 border-t border-zinc-200 pt-5">
      <legend className="text-xs font-bold text-[#0D0D10]">Tampilkan di Template</legend>

      <div className="flex flex-wrap gap-x-5 gap-y-2">
        <button
          type="button"
          role="checkbox"
          aria-checked={isAllTemplates}
          onClick={handleToggleAll}
          className={`inline-flex h-7 min-h-0 min-w-0 cursor-pointer items-center gap-1.5 border-0 bg-transparent p-0 text-xs transition-colors focus-visible:outline-none ${
            isAllTemplates
              ? 'font-bold text-[#1E45FB]'
              : 'font-medium text-[#0D0D10] hover:text-[#1E45FB]'
          }`}
        >
          {isAllTemplates ? (
            <CheckCircle2 className="h-4 w-4 flex-shrink-0" aria-hidden="true" />
          ) : (
            <Circle className="h-4 w-4 flex-shrink-0 opacity-45" aria-hidden="true" />
          )}
          <span>Semua template (default)</span>
        </button>

        {ownedTemplates.map((key) => {
          const checked = !isAllTemplates && selected.includes(key);
          return (
            <button
              key={key}
              type="button"
              role="checkbox"
              aria-checked={checked}
              onClick={() => handleToggleTemplate(key)}
              className={`inline-flex h-7 min-h-0 min-w-0 cursor-pointer items-center gap-1.5 border-0 bg-transparent p-0 text-xs transition-colors focus-visible:outline-none ${
                checked
                  ? 'font-bold text-[#1E45FB]'
                  : 'font-medium text-[#0D0D10] hover:text-[#1E45FB]'
              }`}
            >
              {checked ? (
                <CheckCircle2 className="h-4 w-4 flex-shrink-0" aria-hidden="true" />
              ) : (
                <Circle className="h-4 w-4 flex-shrink-0 opacity-45" aria-hidden="true" />
              )}
              <span>{TEMPLATE_NAMES[key]}</span>
            </button>
          );
        })}
      </div>

      <p className="text-xs leading-relaxed text-[#64646E]">
        {isAllTemplates
          ? 'Tampil di semua gaya template yang kamu miliki.'
          : `Hanya tampil di: ${selected
              .map((id) => TEMPLATE_NAMES[id as ActiveTemplateKey] || id)
              .join(', ')}.`}
      </p>
    </fieldset>
  );
}
