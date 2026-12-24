import { useEffect, useState } from 'react';
import { ChevronDown, Loader2, MessageSquare, Trash2, X } from 'lucide-react';
import type { GalleryItem } from '@/types/projects';
import type { ProjectFormData } from '@/hooks/useProjectForm';
import type { Comment } from '@/lib/magic';
import { isVideoLink } from '@/lib/media';
import AdminFileUpload from '@/app/workspace/components/AdminFileUpload';
import Media from '@/components/shared/Media';
import { Compare } from '@/components/ui/compare';
import { ProjectComments } from '@/components/projects/project-detail/components';
import { MEDIA_FORMAT_OPTIONS } from '../projectFormConstants';
import type { ProjectFormUpdateField, ProjectMediaFormat, SetComments } from '../types';
import MediaStageUrlInput from './MediaStageUrlInput';

interface ProjectMediaStageProps {
  formData: ProjectFormData;
  errors: Record<string, string>;
  isDetectingDimensions: boolean;
  mediaFormat: ProjectMediaFormat;
  setMediaFormat: (format: ProjectMediaFormat) => void;
  isCommentsOpen: boolean;
  setIsCommentsOpen: (isOpen: boolean) => void;
  comments: Comment[];
  setComments: SetComments;
  totalCommentCount: number;
  activeProjectSlug: string;
  isExistingProject: boolean;
  pendingCoverFile: File | null;
  updateField: ProjectFormUpdateField;
  onDeleteMedia: (field: 'cover' | 'before' | 'after') => void | Promise<void>;
  onCoverFileSelect: (file: File) => void;
  onCoverDeferredUpload: (urls: string[]) => void;
  onCoverUrlChange: (value: string) => void;
  onNewUpload: (url: string) => void;
  onBeforeUploadingChange?: (isUploading: boolean) => void;
}

function MediaPreview({
  src,
  kind,
  alt,
}: {
  src: string;
  kind: GalleryItem['kind'];
  alt: string;
}) {
  if (!src) return null;

  if (kind === 'video') {
    return (
      <Media
        key={src}
        kind="video"
        src={src}
        alt={alt}
        width={900}
        height={1125}
        className="h-full w-full"
        autoplay={true}
        muted={true}
        loop={true}
        playsInline={true}
        controls={false}
        objectFit="cover"
      />
    );
  }

  if (src.startsWith('blob:')) {
    return <img src={src} alt={alt} className="h-full w-full object-cover" draggable={false} />;
  }

  return (
    <Media
      key={src}
      kind="image"
      src={src}
      alt={alt}
      width={900}
      height={1125}
      priority={true}
      className="h-full w-full"
      objectFit="cover"
    />
  );
}

export default function ProjectMediaStage({
  formData,
  errors,
  isDetectingDimensions,
  mediaFormat,
  setMediaFormat,
  isCommentsOpen,
  setIsCommentsOpen,
  comments,
  setComments,
  totalCommentCount,
  activeProjectSlug,
  isExistingProject,
  pendingCoverFile,
  updateField,
  onDeleteMedia,
  onCoverFileSelect,
  onCoverDeferredUpload,
  onCoverUrlChange,
  onNewUpload,
  onBeforeUploadingChange,
}: ProjectMediaStageProps) {
  const [showManualUrl, setShowManualUrl] = useState(false);

  // Tangkap Escape saat drawer komentar terbuka agar tidak menutup seluruh modal Showcase.
  useEffect(() => {
    if (!isCommentsOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation();
        setIsCommentsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [isCommentsOpen, setIsCommentsOpen]);

  const coverKind: GalleryItem['kind'] =
    pendingCoverFile && formData.cover.startsWith('blob:')
      ? pendingCoverFile.type.startsWith('video/')
        ? 'video'
        : 'image'
      : isVideoLink(formData.cover)
        ? 'video'
        : 'image';
  const beforeSrc = formData.comparison?.beforeImage || '';
  const beforeKind: GalleryItem['kind'] =
    formData.comparison?.beforeType || (isVideoLink(beforeSrc) ? 'video' : 'image');
  const afterOverrideSrc = formData.comparison?.afterImage || '';
  const afterSrc = afterOverrideSrc || formData.cover;
  const afterKind: GalleryItem['kind'] = afterOverrideSrc
    ? formData.comparison?.afterType || (isVideoLink(afterOverrideSrc) ? 'video' : 'image')
    : coverKind;
  const hasCover = Boolean(formData.cover);
  const comparisonReady = Boolean(beforeSrc && afterSrc);

  const handleBeforeUrlChange = (value: string) => {
    updateField('comparison', {
      ...formData.comparison,
      beforeImage: value,
      beforeType: isVideoLink(value) ? 'video' : 'image',
    });
  };

  const renderCoverUploader = (buttonLabel?: string) => (
    <AdminFileUpload
      variant="button"
      buttonLabel={buttonLabel}
      onUpload={onCoverDeferredUpload}
      onFileSelect={onCoverFileSelect}
      autoUpload={false}
      multiple={false}
      accept="image/*,video/*"
      maxSize={500}
      enableCrop={true}
      enableVideoTrim={true}
    />
  );

  const renderBeforeUploader = (buttonLabel?: string) => (
    <AdminFileUpload
      variant="button"
      buttonLabel={buttonLabel}
      onUpload={(urls) => {
        if (urls.length > 0) {
          updateField('comparison', {
            ...formData.comparison,
            beforeImage: urls[0],
            beforeType: isVideoLink(urls[0]) ? 'video' : 'image',
          });
          onNewUpload(urls[0]);
        }
      }}
      autoUpload={true}
      multiple={false}
      accept="image/*,video/*"
      maxSize={500}
      folder="comparisons"
      customFilename={formData.slug ? `${formData.slug}-before` : undefined}
      onUploadStart={() => onBeforeUploadingChange?.(true)}
      onUploadEnd={() => onBeforeUploadingChange?.(false)}
    />
  );

  return (
    <div className="relative flex flex-col gap-4 rounded-lg border border-zinc-200 bg-[#F8F8F6] p-4 lg:col-span-5">
      {/* Header Format Media — borderless text switch, tanpa kotak & tanpa overlap */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-bold text-[#0D0D10]">Media Utama</span>

        <div
          role="group"
          aria-label="Format tampilan media utama"
          className="inline-flex items-center gap-3"
        >
          {MEDIA_FORMAT_OPTIONS.map((option) => {
            const isSelected = mediaFormat === option.id;
            return (
              <button
                key={option.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => {
                  setMediaFormat(option.id);
                  if (option.id === 'single' && formData.comparison.beforeImage) {
                    updateField('comparison', {
                      ...formData.comparison,
                      beforeImage: '',
                    });
                  }
                }}
                className={`inline-flex h-7 min-h-0 min-w-0 cursor-pointer items-center border-0 bg-transparent px-0.5 text-xs leading-none transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB] ${
                  isSelected
                    ? 'font-bold text-[#1E45FB]'
                    : 'font-medium text-[#0D0D10] hover:text-[#1E45FB]'
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Preview Box Bersih */}
      <div className="mx-auto w-full max-w-[380px]">
        <div
          className={`relative aspect-[4/5] w-full overflow-hidden rounded-lg border bg-white transition-colors ${
            errors.cover ? 'border-red-600' : 'border-zinc-300'
          }`}
        >
          {mediaFormat === 'comparison' ? (
            <>
              {comparisonReady ? (
                <Compare
                  firstImage={beforeSrc}
                  secondImage={afterSrc}
                  firstMediaType={beforeKind}
                  secondMediaType={afterKind}
                  className="h-full w-full rounded-none"
                  firstImageClassName="object-cover object-center"
                  secondImageClassname="object-cover object-center"
                  slideMode="hover"
                  firstSlideLabel=""
                  secondSlideLabel=""
                />
              ) : (
                <div className="grid h-full grid-cols-2 divide-x divide-zinc-200">
                  <div className="relative h-full overflow-hidden bg-[#F8F8F6]">
                    {beforeSrc ? (
                      <MediaPreview src={beforeSrc} kind={beforeKind} alt="Media sebelum" />
                    ) : (
                      <div className="flex h-full flex-col items-center justify-center gap-2 p-3 text-center">
                        {renderBeforeUploader('Unggah Before')}
                      </div>
                    )}
                  </div>
                  <div className="relative h-full overflow-hidden bg-[#F8F8F6]">
                    {afterSrc ? (
                      <MediaPreview src={afterSrc} kind={afterKind} alt="Media sesudah" />
                    ) : (
                      <div className="flex h-full flex-col items-center justify-center gap-2 p-3 text-center">
                        {renderCoverUploader('Unggah Cover')}
                      </div>
                    )}
                  </div>
                </div>
              )}

              <span className="pointer-events-none absolute left-2 top-2 z-20 rounded bg-white/90 px-2 py-0.5 text-[11px] font-bold text-[#0D0D10]">
                Before
              </span>
              <span className="pointer-events-none absolute right-2 top-2 z-20 rounded bg-white/90 px-2 py-0.5 text-[11px] font-bold text-[#0D0D10]">
                {afterOverrideSrc ? 'After Khusus' : 'Cover / After'}
              </span>
            </>
          ) : (
            <>
              {hasCover ? (
                <MediaPreview
                  src={formData.cover}
                  kind={coverKind}
                  alt={formData.title || 'Preview media cover'}
                />
              ) : (
                <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center">
                  {renderCoverUploader('Unggah Media Cover')}
                  <p className="text-xs text-[#64646E]">Gambar atau video (maks. 500 MB)</p>
                </div>
              )}

              {(hasCover || isDetectingDimensions) && (
                <div className="absolute left-2 top-2 z-20 flex items-center gap-1.5 rounded bg-white/90 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#0D0D10]">
                  {isDetectingDimensions ? (
                    <>
                      <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                      <span>Mendeteksi...</span>
                    </>
                  ) : (
                    <span>
                      {formData.coverWidth || '-'} × {formData.coverHeight || '-'} px
                    </span>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        {errors.cover && (
          <p className="mt-2 text-xs font-semibold text-red-700">{errors.cover}</p>
        )}

        {/* Kontrol Media di Bawah Preview — borderless, default hitam, hover sesuai warna */}
        {mediaFormat === 'single' ? (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            {renderCoverUploader(hasCover ? 'Ganti media cover' : 'Pilih dari perangkat')}

            {hasCover && (
              <button
                type="button"
                onClick={() => void onDeleteMedia('cover')}
                className="inline-flex h-8 min-h-0 min-w-0 cursor-pointer items-center gap-1.5 border-0 bg-transparent px-1 text-xs font-semibold text-[#0D0D10] transition-colors hover:text-red-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB]"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Hapus Cover</span>
              </button>
            )}
          </div>
        ) : (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5">
              {renderBeforeUploader('Before')}
              {beforeSrc && (
                <button
                  type="button"
                  onClick={() => void onDeleteMedia('before')}
                  aria-label="Hapus media Before"
                  title="Hapus Before"
                  className="flex h-7 w-7 min-h-0 min-w-0 cursor-pointer items-center justify-center border-0 bg-transparent text-[#0D0D10] transition-colors hover:text-red-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB]"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              {!afterOverrideSrc ? (
                renderCoverUploader('Cover / After')
              ) : (
                <span className="text-xs font-semibold text-[#0D0D10]">After Khusus</span>
              )}
              {(afterOverrideSrc || hasCover) && (
                <button
                  type="button"
                  onClick={() => void onDeleteMedia(afterOverrideSrc ? 'after' : 'cover')}
                  aria-label={afterOverrideSrc ? 'Pakai cover sebagai After' : 'Hapus Cover'}
                  title={afterOverrideSrc ? 'Pakai Cover' : 'Hapus Cover'}
                  className="flex h-7 w-7 min-h-0 min-w-0 cursor-pointer items-center justify-center border-0 bg-transparent text-[#0D0D10] transition-colors hover:text-red-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB]"
                >
                  {afterOverrideSrc ? (
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </button>
              )}
            </div>
          </div>
        )}

        {/* Disclosure: Pakai Tautan URL Manual */}
        <div className="mt-3 border-t border-zinc-200 pt-3">
          <button
            type="button"
            aria-expanded={showManualUrl}
            onClick={() => setShowManualUrl((prev) => !prev)}
            className="flex w-full min-h-0 min-w-0 cursor-pointer items-center justify-between border-0 bg-transparent py-1 text-left text-xs font-semibold text-[#0D0D10] transition-colors hover:text-[#1E45FB] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB]"
          >
            <span>Pakai tautan URL manual</span>
            <ChevronDown
              className={`h-4 w-4 transition-transform ${showManualUrl ? 'rotate-180' : ''}`}
              aria-hidden="true"
            />
          </button>

          {showManualUrl && (
            <div className="mt-2.5 space-y-2.5">
              {mediaFormat === 'comparison' ? (
                <>
                  <MediaStageUrlInput
                    value={beforeSrc}
                    placeholder="https://... atau /r2/..."
                    onValueChange={handleBeforeUrlChange}
                    label="Tautan Media Before"
                  />
                  <MediaStageUrlInput
                    value={afterOverrideSrc || formData.cover}
                    placeholder="https://... atau /r2/..."
                    onValueChange={
                      afterOverrideSrc
                        ? (value) =>
                            updateField('comparison', {
                              ...formData.comparison,
                              afterImage: value,
                              afterType: isVideoLink(value) ? 'video' : 'image',
                            })
                        : onCoverUrlChange
                    }
                    label={afterOverrideSrc ? 'Tautan After Khusus' : 'Tautan Cover / After'}
                  />
                </>
              ) : (
                <MediaStageUrlInput
                  value={formData.cover}
                  placeholder="https://... atau /r2/..."
                  onValueChange={onCoverUrlChange}
                  label="Tautan Media Cover"
                />
              )}
            </div>
          )}
        </div>

        {/* Tombol Kelola Komentar Pengunjung — borderless */}
        {(isExistingProject || totalCommentCount > 0) && (
          <div className="mt-3 border-t border-zinc-200 pt-3">
            <button
              type="button"
              onClick={() => setIsCommentsOpen(true)}
              className="inline-flex h-8 w-full min-h-0 min-w-0 cursor-pointer items-center justify-between border-0 bg-transparent px-0.5 text-xs font-semibold text-[#0D0D10] transition-colors hover:text-[#1E45FB] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB]"
            >
              <span className="inline-flex items-center gap-2">
                <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Kelola Komentar Pengunjung</span>
              </span>
              <span className="font-mono text-xs font-bold">{totalCommentCount}</span>
            </button>
          </div>
        )}
      </div>

      {/* Drawer Moderasi Komentar */}
      {isCommentsOpen && (
        <div
          role="region"
          aria-label="Daftar komentar pengunjung"
          className="absolute inset-0 z-30 flex flex-col rounded-lg border border-zinc-300 bg-white p-4"
        >
          <div className="flex flex-shrink-0 items-center justify-between border-b border-zinc-200 pb-3">
            <div className="flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-[#1E45FB]" aria-hidden="true" />
              <h3 className="text-xs font-bold text-[#0D0D10]">
                Komentar Pengunjung ({totalCommentCount})
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setIsCommentsOpen(false)}
              aria-label="Tutup panel komentar"
              className="flex h-8 w-8 min-h-0 min-w-0 cursor-pointer items-center justify-center border-0 bg-transparent text-[#0D0D10] transition-colors hover:text-red-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="flex-1 select-text overflow-y-auto pr-1 pt-3">
            {activeProjectSlug ? (
              <ProjectComments
                slug={activeProjectSlug}
                comments={comments}
                setComments={setComments}
                allowComments={formData.allowComments}
                withDivider={false}
                isVisible={true}
                animated={false}
                isAdmin={true}
              />
            ) : (
              <div className="flex flex-col items-center justify-center py-12 text-center text-[#64646E]">
                <p className="text-xs leading-relaxed">
                  Simpan showcase terlebih dahulu untuk melihat dan mengelola komentar pengunjung.
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
