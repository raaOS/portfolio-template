/**
 * Project Step Actions — Tombol aksi simpan & batal pada footer editor Showcase.
 * @module components/admin/project-form/components/ProjectStepActions
 */
import { Project } from '@/types/projects';
import { Check, Loader2 } from 'lucide-react';

interface ProjectStepActionsProps {
  isUploading: boolean;
  isSuccess?: boolean;
  hasUnsavedChanges?: boolean;
  project?: Project;
  status: 'published' | 'draft';
  uploadProgress?: number | null;
  onCancel: () => void;
  onSubmit: (overrideStatus?: 'published' | 'draft') => void;
}

export default function ProjectStepActions({
  isUploading,
  isSuccess = false,
  hasUnsavedChanges = false,
  project,
  status,
  uploadProgress,
  onCancel,
  onSubmit,
}: ProjectStepActionsProps) {
  const isBusy = isUploading || isSuccess;

  const primaryLabel = project
    ? 'Simpan Perubahan'
    : status === 'draft'
      ? 'Simpan Draf'
      : 'Simpan & Publikasikan';

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onCancel}
          disabled={isBusy}
          className="inline-flex h-9 min-h-0 min-w-0 cursor-pointer items-center justify-center border-0 bg-transparent px-2 text-xs font-semibold text-[#0D0D10] transition-colors hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB]"
        >
          Batal
        </button>

        {hasUnsavedChanges && !isSuccess && (
          <span className="hidden text-xs font-medium text-[#64646E] sm:inline">
            Perubahan belum disimpan
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {uploadProgress !== null && uploadProgress !== undefined && (
          <div
            className="flex w-28 flex-col gap-1"
            aria-label={`Progres unggah ${uploadProgress}%`}
          >
            <div className="flex items-center justify-between font-mono text-[11px] font-semibold text-[#2E2E35]">
              <span>Mengunggah</span>
              <span>{uploadProgress}%</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-200">
              <div
                className="h-full origin-left rounded-full bg-[#1E45FB] transition-transform duration-200"
                style={{ transform: `scaleX(${Math.max(0.02, uploadProgress / 100)})` }}
              />
            </div>
          </div>
        )}

        {!project && (
          <button
            type="button"
            onClick={() => onSubmit('draft')}
            disabled={isBusy}
            className="inline-flex h-9 min-h-0 min-w-0 cursor-pointer items-center justify-center border-0 bg-transparent px-2 text-xs font-semibold text-[#0D0D10] transition-colors hover:text-[#1E45FB] disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB]"
          >
            Simpan sebagai Draf
          </button>
        )}

        <button
          type="button"
          onClick={() => onSubmit(project ? undefined : status)}
          disabled={isBusy}
          className={`inline-flex h-9 min-h-0 min-w-[132px] cursor-pointer items-center justify-center gap-1.5 rounded-md px-4 text-xs font-semibold transition-colors disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0D0D10] ${
            isSuccess
              ? 'bg-emerald-600 text-white'
              : isUploading
                ? 'bg-[#0D0D10] text-white opacity-85'
                : 'bg-[#1E45FB] text-white hover:bg-[#1637D8]'
          }`}
        >
          {isSuccess ? (
            <>
              <Check className="h-4 w-4 stroke-[2.5]" aria-hidden="true" />
              <span>Tersimpan</span>
            </>
          ) : isUploading ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              <span>Menyimpan...</span>
            </>
          ) : (
            <span>{primaryLabel}</span>
          )}
        </button>
      </div>
    </div>
  );
}
