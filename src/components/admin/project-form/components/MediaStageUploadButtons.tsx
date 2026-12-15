// Tombol upload cover & before di `ProjectMediaStage`.
// JSX dipindah apa adanya dari `ProjectMediaStage.tsx`.

import AdminFileUpload from '@/app/admin/components/AdminFileUpload';

interface MediaStageUploadButtonProps {
  label: string;
  compact?: boolean;
}

export function CoverUploadButton({
  label,
  compact = false,
  onUpload,
  onFileSelect,
}: MediaStageUploadButtonProps & {
  onUpload: (urls: string[]) => void;
  onFileSelect: (file: File) => void;
}) {
  return (
    <div
      className={`flex flex-col items-center gap-2 ${compact ? 'cover-overlay-upload' : 'scale-110'}`}
    >
      <AdminFileUpload
        variant="button"
        onUpload={onUpload}
        onFileSelect={onFileSelect}
        autoUpload={false}
        multiple={false}
        accept="image/*,video/*"
        maxSize={500}
        enableCrop={true}
        enableVideoTrim={true}
      />
      {!compact && (
        <span className="font-mono text-[10px] font-bold uppercase tracking-[0.24em] text-slate-500 dark:text-slate-300">
          {label}
        </span>
      )}
    </div>
  );
}

export function BeforeUploadButton({
  label,
  compact = false,
  slug,
  onUploaded,
}: MediaStageUploadButtonProps & {
  slug?: string;
  onUploaded: (urls: string[]) => void;
}) {
  return (
    <div
      className={`flex flex-col items-center gap-2 ${compact ? 'cover-overlay-upload' : 'scale-110'}`}
    >
      <AdminFileUpload
        variant="button"
        onUpload={onUploaded}
        autoUpload={true}
        multiple={false}
        accept="image/*,video/*"
        maxSize={500}
        folder="comparisons"
        customFilename={slug ? `${slug}-before` : undefined}
      />
      {!compact && (
        <span className="font-mono text-[10px] font-bold uppercase tracking-[0.24em] text-slate-500 dark:text-slate-300">
          {label}
        </span>
      )}
    </div>
  );
}
