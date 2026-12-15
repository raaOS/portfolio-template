// Kartu pilihan "Isi Manual / Buat Otomatis (AI)" di `ProjectEditorPanel`.
// JSX dipindah apa adanya dari `ProjectEditorPanel.tsx`.

import { motion } from 'motion/react';
import { BookOpen, Sparkles } from 'lucide-react';

interface ProjectCreationModeChooserProps {
  onManual: () => void;
  onAuto: () => void;
}

export function ProjectCreationModeChooser({
  onManual,
  onAuto,
}: ProjectCreationModeChooserProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -15 }}
      className="flex flex-col space-y-5 rounded-2xl border border-slate-200/80 bg-white/50 p-6 shadow-lg backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-950/50"
    >
      <div className="space-y-2 text-center">
        <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">
          Pilih Metode Pengisian Proyek
        </h3>
        <p className="mx-auto max-w-sm text-[11px] leading-relaxed text-slate-400">
          Pilih apakah Anda ingin mengisi data detail proyek secara manual atau secara otomatis
          menggunakan AI asisten.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4">
        <button
          type="button"
          onClick={onManual}
          className="group flex items-start gap-4 rounded-xl border border-slate-200 bg-slate-50/50 p-4 text-left transition-all hover:border-indigo-500 hover:bg-indigo-50/5 dark:border-slate-800 dark:bg-slate-900/10 dark:hover:border-indigo-500/50"
        >
          <div className="rounded-lg bg-slate-200/60 p-2.5 text-slate-600 transition-colors group-hover:bg-indigo-100 group-hover:text-indigo-600 dark:bg-slate-800 dark:text-slate-400 dark:group-hover:bg-indigo-950/40">
            <BookOpen className="h-5 w-5" />
          </div>
          <div className="flex-1 space-y-1">
            <h4 className="text-xs font-bold text-slate-800 group-hover:text-indigo-600 dark:text-slate-200 dark:group-hover:text-indigo-400">
              Isi Manual
            </h4>
            <p className="text-[10px] leading-relaxed text-slate-400">
              Tulis deskripsi, cerita proses narasi, dan pilih galeri media secara manual dari
              awal.
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={onAuto}
          className="group flex items-start gap-4 rounded-xl border border-slate-200 bg-slate-50/50 p-4 text-left transition-all hover:border-indigo-500 hover:bg-indigo-50/5 dark:border-slate-800 dark:bg-slate-900/10 dark:hover:border-indigo-500/50"
        >
          <div className="rounded-lg bg-slate-200/60 p-2.5 text-slate-600 transition-colors group-hover:bg-indigo-100 group-hover:text-indigo-600 dark:bg-slate-800 dark:text-slate-400 dark:group-hover:bg-indigo-950/40">
            <Sparkles className="h-5 w-5" />
          </div>
          <div className="flex-1 space-y-1">
            <h4 className="text-xs font-bold text-slate-800 group-hover:text-indigo-600 dark:text-slate-200 dark:group-hover:text-indigo-400">
              Buat Otomatis (AI)
            </h4>
            <p className="text-[10px] leading-relaxed text-slate-400">
              Gunakan kecerdasan buatan untuk menghasilkan draf detail proyek &
              statistik viral berdasarkan cover media.
            </p>
          </div>
        </button>
      </div>
    </motion.div>
  );
}
