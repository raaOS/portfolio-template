// Baris pilihan "Tipe" + "Format" media di `ProjectMediaStage`.
// JSX dipindah apa adanya dari `ProjectMediaStage.tsx`.

import { MEDIA_FORMAT_OPTIONS, PROJECT_TYPE_OPTIONS } from '../projectFormConstants';
import type { ProjectMediaFormat } from '../types';
import type { ProjectFormData } from '@/hooks/useProjectForm';

interface MediaStageToolbarProps {
  type: ProjectFormData['type'];
  onTypeChange: (value: ProjectFormData['type']) => void;
  mediaFormat: ProjectMediaFormat;
  onFormatChange: (format: ProjectMediaFormat) => void;
}

export function MediaStageToolbar({
  type,
  onTypeChange,
  mediaFormat,
  onFormatChange,
}: MediaStageToolbarProps) {
  return (
    <div className="dark:border-slate-850 scrollbar-none mb-4 flex w-full items-center gap-3 overflow-x-auto border-b border-slate-100 pb-4">
      <div className="flex flex-shrink-0 items-center gap-2.5">
        <span className="font-mono text-[9px] font-bold uppercase tracking-wider text-slate-400">
          Tipe
        </span>
        {PROJECT_TYPE_OPTIONS.map((option) => {
          const isSelected = type === option.value;
          return (
            <button
              key={option.value}
              type="button"
              onClick={() => onTypeChange(option.value)}
              className="group flex items-center gap-1.5 whitespace-nowrap text-[10px] font-bold uppercase tracking-wider text-slate-500 transition-colors hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100"
              aria-pressed={isSelected}
            >
              <span
                className={`flex h-3.5 w-3.5 items-center justify-center rounded-full border transition-colors ${
                  isSelected
                    ? 'border-emerald-500 bg-emerald-500'
                    : 'border-slate-300 bg-white group-hover:border-slate-500 dark:border-slate-700 dark:bg-slate-950 dark:group-hover:border-slate-400'
                }`}
                aria-hidden="true"
              >
                {isSelected && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
              </span>
              <span>{option.label}</span>
            </button>
          );
        })}
      </div>

      <span className="h-5 w-px flex-shrink-0 bg-slate-200 dark:bg-slate-800" aria-hidden="true" />

      <div className="flex flex-shrink-0 items-center gap-2.5">
        <span className="font-mono text-[9px] font-bold uppercase tracking-wider text-slate-400">
          Format
        </span>
        {MEDIA_FORMAT_OPTIONS.map((option) => {
          const isSelected = mediaFormat === option.id;
          return (
            <button
              key={option.id}
              type="button"
              onClick={() => onFormatChange(option.id)}
              className="group flex items-center gap-1.5 whitespace-nowrap text-[10px] font-bold uppercase tracking-wider text-slate-500 transition-colors hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100"
              aria-pressed={isSelected}
            >
              <span
                className={`flex h-3.5 w-3.5 items-center justify-center rounded-full border transition-colors ${
                  isSelected
                    ? 'border-emerald-500 bg-emerald-500'
                    : 'border-slate-300 bg-white group-hover:border-slate-500 dark:border-slate-700 dark:bg-slate-950 dark:group-hover:border-slate-400'
                }`}
                aria-hidden="true"
              >
                {isSelected && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
              </span>
              <span>{option.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
