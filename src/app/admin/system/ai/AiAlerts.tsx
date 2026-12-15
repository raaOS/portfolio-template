// Notifikasi hasil simpan/reset + hasil tes koneksi AI.
// JSX dipindah apa adanya dari `page.tsx`.

import { AlertCircle, CheckCircle2 } from 'lucide-react';

export function AiFeedbackAlert({
  type,
  text,
}: {
  type: 'success' | 'error';
  text: string;
}) {
  return (
    <div
      className={`rounded-lg border p-4 text-sm flex items-center gap-3 ${
        type === 'success'
          ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
          : 'border-red-200 bg-red-50 text-red-800'
      }`}
    >
      {type === 'success' ? (
        <CheckCircle2 className="h-5 w-5 shrink-0" />
      ) : (
        <AlertCircle className="h-5 w-5 shrink-0" />
      )}
      <span>{text}</span>
    </div>
  );
}

export function AiTestResultAlert({
  success,
  message,
}: {
  success: boolean;
  message: string;
}) {
  return (
    <div
      className={`rounded-lg border p-4 text-sm flex items-start gap-3 transition-all ${
        success
          ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
          : 'border-red-200 bg-red-50 text-red-800'
      }`}
    >
      {success ? (
        <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 mt-0.5" />
      ) : (
        <AlertCircle className="h-5 w-5 shrink-0 text-red-600 mt-0.5" />
      )}
      <div className="space-y-1">
        <p className="font-semibold">{success ? 'Koneksi Berhasil!' : 'Koneksi Gagal'}</p>
        <p className="text-xs">{message}</p>
      </div>
    </div>
  );
}
