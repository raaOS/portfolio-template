// Banner penjelasan + status kunci AI di halaman Pengaturan Asisten AI.
// JSX dipindah apa adanya dari `page.tsx`.

import { AlertCircle, CheckCircle2, Radio, Sparkles } from 'lucide-react';

interface AiStatusBannerProps {
  isCustom: boolean;
  hasServerFallback: boolean;
}

export function AiStatusBanner({ isCustom, hasServerFallback }: AiStatusBannerProps) {
  return (
    <div className="rounded-xl border border-violet-100 bg-gradient-to-r from-violet-50 to-indigo-50 p-5">
      <div className="flex items-start gap-4">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-violet-600 text-white shadow-sm">
          <Sparkles className="h-5 w-5" />
        </div>
        <div>
          <h3 className="font-semibold text-gray-900">Asisten AI Portofolio Anda</h3>
          <p className="text-sm text-gray-600 mt-1 leading-relaxed">
            Asisten AI membantu Anda menulis deskripsi karya, menyusun balasan percakapan pesan, hingga
            memberikan rekomendasi keahlian teknis secara otomatis. Pilih provider AI favorit Anda atau gunakan
            layanan pihak ketiga yang Anda miliki.
          </p>
          {isCustom ? (
            <span className="inline-flex items-center gap-1.5 mt-2.5 text-xs font-medium text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Menggunakan Kunci Kustom Anda
            </span>
          ) : hasServerFallback ? (
            <span className="inline-flex items-center gap-1.5 mt-2.5 text-xs font-medium text-blue-700 bg-blue-50 px-2.5 py-1 rounded-full border border-blue-200">
              <Radio className="h-3.5 w-3.5" />
              Menggunakan Kunci Server Bawaan
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 mt-2.5 text-xs font-medium text-amber-700 bg-amber-50 px-2.5 py-1 rounded-full border border-amber-200">
              <AlertCircle className="h-3.5 w-3.5" />
              Kunci AI Belum Diatur (Fitur AI Nonaktif)
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
