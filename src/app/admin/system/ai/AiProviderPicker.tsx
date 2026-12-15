// Grid pilihan provider AI di halaman Pengaturan Asisten AI.
// JSX dipindah apa adanya dari `page.tsx`.

import type { AiProviderType } from '@/lib/services/aiGatewayService';
import { PROVIDERS } from './aiProviderMeta';

interface AiProviderPickerProps {
  provider: AiProviderType;
  onSelectProvider: (provider: AiProviderType) => void;
}

export function AiProviderPicker({ provider, onSelectProvider }: AiProviderPickerProps) {
  return (
    <div>
      <label className="block text-sm font-semibold text-gray-900 mb-3">
        Pilih Mesin AI (Provider)
      </label>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {PROVIDERS.map((p) => {
          const Icon = p.icon;
          const isSelected = provider === p.id;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => onSelectProvider(p.id)}
              className={`text-left p-4 rounded-xl border transition-all flex flex-col justify-between ${
                isSelected
                  ? 'border-violet-500 bg-violet-50/50 shadow-sm ring-1 ring-violet-500'
                  : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
              }`}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div
                    className={`flex h-9 w-9 items-center justify-center rounded-lg ${
                      isSelected ? 'bg-violet-600 text-white' : 'bg-gray-100 text-gray-700'
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${p.badgeColor}`}>
                    {p.badge}
                  </span>
                </div>
                <div>
                  <h4 className="font-semibold text-sm text-gray-900">{p.name}</h4>
                  <p className="text-xs text-gray-500 line-clamp-2 mt-1">{p.description}</p>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
