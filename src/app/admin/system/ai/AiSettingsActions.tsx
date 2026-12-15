// Baris tombol aksi bawah (Tes Koneksi / Reset / Simpan) halaman AI.
// JSX dipindah apa adanya dari `page.tsx`.

import { Loader2, RotateCcw, Save, Zap } from 'lucide-react';

interface AiSettingsActionsProps {
  testing: boolean;
  saving: boolean;
  showReset: boolean;
  onTestConnection: () => void;
  onReset: () => void;
  onSave: () => void;
}

export function AiSettingsActions({
  testing,
  saving,
  showReset,
  onTestConnection,
  onReset,
  onSave,
}: AiSettingsActionsProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-gray-100">
      <button
        type="button"
        onClick={onTestConnection}
        disabled={testing}
        className="inline-flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2 text-xs font-semibold text-gray-700 shadow-sm hover:bg-gray-50 focus:outline-none disabled:opacity-50"
      >
        {testing ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin text-violet-600" />
            Sedang Menguji...
          </>
        ) : (
          <>
            <Zap className="h-4 w-4 text-amber-500" />
            Tes Koneksi AI
          </>
        )}
      </button>

      <div className="flex items-center gap-2">
        {showReset && (
          <button
            type="button"
            onClick={onReset}
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-medium text-gray-600 hover:bg-gray-50 disabled:opacity-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset ke Server
          </button>
        )}

        <button
          type="button"
          onClick={onSave}
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-violet-700 focus:outline-none disabled:opacity-50 transition-colors"
        >
          {saving ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Menyimpan...
            </>
          ) : (
            <>
              <Save className="h-4 w-4" />
              Simpan Pengaturan
            </>
          )}
        </button>
      </div>
    </div>
  );
}
