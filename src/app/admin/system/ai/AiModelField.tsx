// Input nama model + rekomendasi model di halaman Pengaturan Asisten AI.
// JSX dipindah apa adanya dari `page.tsx`.

import type { ProviderMeta } from './aiProviderMeta';

interface AiModelFieldProps {
  meta: ProviderMeta;
  model: string;
  onModelChange: (value: string) => void;
}

export function AiModelField({ meta, model, onModelChange }: AiModelFieldProps) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <label className="text-sm font-semibold text-gray-900">Nama Model</label>
        <span className="text-xs text-gray-400 font-mono">default: {meta.defaultModel}</span>
      </div>
      <input
        type="text"
        value={model}
        onChange={(e) => onModelChange(e.target.value)}
        placeholder={meta.defaultModel}
        className="w-full rounded-lg border border-gray-300 px-3.5 py-2 text-sm focus:border-violet-500 focus:outline-none focus:ring-1 focus:ring-violet-500 font-mono text-xs"
      />
      <div className="flex flex-wrap items-center gap-1.5 pt-1">
        <span className="text-xs text-gray-400">Rekomendasi:</span>
        {meta.suggestedModels.map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => onModelChange(m)}
            className={`text-xs font-mono px-2 py-0.5 rounded border transition-colors ${
              model === m
                ? 'bg-violet-100 text-violet-800 border-violet-300'
                : 'bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100'
            }`}
          >
            {m}
          </button>
        ))}
      </div>
    </div>
  );
}
