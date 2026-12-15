// Blok Custom Base URL (khusus provider custom / 9router) di halaman AI.
// JSX dipindah apa adanya dari `page.tsx`.

interface AiCustomBaseUrlFieldProps {
  baseUrl: string;
  onBaseUrlChange: (value: string) => void;
  onQuickFill: (baseUrl: string, model: string) => void;
}

export function AiCustomBaseUrlField({
  baseUrl,
  onBaseUrlChange,
  onQuickFill,
}: AiCustomBaseUrlFieldProps) {
  return (
    <div className="space-y-2 rounded-lg border border-indigo-100 bg-indigo-50/50 p-4">
      <div className="flex items-center justify-between">
        <label className="text-sm font-semibold text-gray-900">Custom Base URL</label>
        <span className="text-xs text-gray-500">Mendukung protokol OpenAI Chat</span>
      </div>
      <input
        type="url"
        value={baseUrl}
        onChange={(e) => onBaseUrlChange(e.target.value)}
        placeholder="https://api.9router.com/v1"
        className="w-full rounded-lg border border-gray-300 px-3.5 py-2 text-sm focus:border-violet-500 focus:outline-none focus:ring-1 focus:ring-violet-500 bg-white"
      />
      <div className="flex flex-wrap items-center gap-1.5 pt-1 text-xs text-gray-600">
        <span className="text-gray-400">Pilihan Cepat:</span>
        <button
          type="button"
          onClick={() => onQuickFill('https://api.9router.com/v1', 'deepseek-chat')}
          className="px-2 py-0.5 rounded bg-white border border-gray-200 hover:bg-gray-50"
        >
          9router (api.9router.com/v1)
        </button>
        <button
          type="button"
          onClick={() => onQuickFill('https://api.deepseek.com/v1', 'deepseek-chat')}
          className="px-2 py-0.5 rounded bg-white border border-gray-200 hover:bg-gray-50"
        >
          DeepSeek Direct (api.deepseek.com/v1)
        </button>
        <button
          type="button"
          onClick={() => onQuickFill('http://localhost:11434/v1', 'llama3')}
          className="px-2 py-0.5 rounded bg-white border border-gray-200 hover:bg-gray-50"
        >
          Ollama Lokal (localhost:11434/v1)
        </button>
      </div>
    </div>
  );
}
