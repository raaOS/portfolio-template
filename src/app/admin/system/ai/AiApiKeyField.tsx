// Input API key + tautan bantuan di halaman Pengaturan Asisten AI.
// JSX dipindah apa adanya dari `page.tsx`.

import { ExternalLink, Eye, EyeOff } from 'lucide-react';
import type { ProviderMeta } from './aiProviderMeta';

interface AiApiKeyFieldProps {
  meta: ProviderMeta;
  apiKey: string;
  showApiKey: boolean;
  onApiKeyChange: (value: string) => void;
  onToggleShowApiKey: () => void;
}

export function AiApiKeyField({
  meta,
  apiKey,
  showApiKey,
  onApiKeyChange,
  onToggleShowApiKey,
}: AiApiKeyFieldProps) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <label className="text-sm font-semibold text-gray-900">Kunci API ({meta.name})</label>
        {meta.keyHelpUrl && (
          <a
            href={meta.keyHelpUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs text-violet-600 hover:text-violet-700 hover:underline"
          >
            {meta.keyHelpLabel}
            <ExternalLink className="h-3 w-3" />
          </a>
        )}
      </div>
      <div className="relative">
        <input
          type={showApiKey ? 'text' : 'password'}
          value={apiKey}
          onChange={(e) => onApiKeyChange(e.target.value)}
          placeholder={`Masukkan API key ${meta.name}...`}
          className="w-full rounded-lg border border-gray-300 px-3.5 py-2 pr-10 text-sm focus:border-violet-500 focus:outline-none focus:ring-1 focus:ring-violet-500"
        />
        <button
          type="button"
          onClick={onToggleShowApiKey}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
          title={showApiKey ? 'Sembunyikan' : 'Tampilkan'}
        >
          {showApiKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
      <p className="text-xs text-gray-500">
        Kunci Anda tersimpan aman di database Cloudflare terisolasi dan tidak pernah dibagikan ke publik.
      </p>
    </div>
  );
}
