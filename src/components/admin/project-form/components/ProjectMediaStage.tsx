import { Loader2, Trash2, X } from 'lucide-react';
import type { GalleryItem } from '@/types/projects';
import type { ProjectFormData } from '@/hooks/useProjectForm';
import type { Comment } from '@/lib/magic';
import { isVideoLink } from '@/lib/media';
import { Compare } from '@/components/ui/compare';
import { ProjectInteractionBar } from '@/components/projects/project-detail/components';
import type {
  ProjectFormUpdateField,
  ProjectMediaFormat,
  SetComments,
} from '../types';
import MediaStageUrlInput from './MediaStageUrlInput';
import { MediaPreview } from './MediaPreview';
import { MediaStageToolbar } from './MediaStageToolbar';
import { BeforeUploadButton, CoverUploadButton } from './MediaStageUploadButtons';
import { CommentsOverlay } from './CommentsOverlay';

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
  isProjectLiked: boolean;
  setIsProjectLiked: (isLiked: boolean) => void;
  activeProjectSlug: string;
  pendingCoverFile: File | null;
  metrics: {
    likes: number;
    shares: number;
  };
  updateField: ProjectFormUpdateField;
  onDeleteMedia: (field: 'cover' | 'before' | 'after') => void | Promise<void>;
  onCoverFileSelect: (file: File) => void;
  onCoverDeferredUpload: (urls: string[]) => void;
  onCoverUrlChange: (value: string) => void;
  onNewUpload: (url: string) => void;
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
  isProjectLiked,
  setIsProjectLiked,
  activeProjectSlug,
  pendingCoverFile,
  metrics,
  updateField,
  onDeleteMedia,
  onCoverFileSelect,
  onCoverDeferredUpload,
  onCoverUrlChange,
  onNewUpload,
}: ProjectMediaStageProps) {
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

  const handleBeforeUploaded = (urls: string[]) => {
    if (urls.length > 0) {
      updateField('comparison', {
        ...formData.comparison,
        beforeImage: urls[0],
        beforeType: isVideoLink(urls[0]) ? 'video' : 'image',
      });
      onNewUpload(urls[0]);
    }
  };

  return (
    <div className="group relative flex min-h-[350px] flex-col overflow-hidden rounded-xl border border-slate-100 bg-slate-50/50 p-4 dark:border-slate-800 dark:bg-slate-900/10 lg:col-span-6">
      <MediaStageToolbar
        type={formData.type}
        onTypeChange={(value) => updateField('type', value)}
        mediaFormat={mediaFormat}
        onFormatChange={setMediaFormat}
      />

      <div className="relative mx-auto w-full max-w-[460px] sm:flex sm:max-w-[520px] sm:flex-row sm:items-center sm:justify-start">
        <div className="flex w-full max-w-[440px] flex-shrink-0 flex-col">
          <div
            className={`relative aspect-[4/5] w-full overflow-hidden rounded-[22px] border-2 bg-slate-100 shadow-sm transition-all duration-300 dark:bg-slate-950 ${errors.cover ? 'animate-pulse border-red-500 shadow-[0_0_15px_rgba(239,68,68,0.3)]' : 'border-slate-200 dark:border-slate-800'}`}
          >
            {mediaFormat === 'comparison' ? (
              <>
                {comparisonReady ? (
                  <Compare
                    firstImage={beforeSrc}
                    secondImage={afterSrc}
                    firstMediaType={beforeKind}
                    secondMediaType={afterKind}
                    className="h-full w-full rounded-[22px]"
                    firstImageClassName="rounded-[22px] object-cover object-center"
                    secondImageClassname="rounded-[22px] object-cover object-center"
                    slideMode="hover"
                    firstSlideLabel=""
                    secondSlideLabel=""
                  />
                ) : (
                  <div className="grid h-full grid-cols-2">
                    <div className="relative h-full overflow-hidden border-r border-white/60 bg-slate-100 dark:border-slate-800 dark:bg-slate-950">
                      {beforeSrc ? (
                        <MediaPreview src={beforeSrc} kind={beforeKind} alt="Before media" />
                      ) : (
                        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-slate-500">
                          <BeforeUploadButton
                            label="Upload Before"
                            slug={formData.slug}
                            onUploaded={handleBeforeUploaded}
                          />
                        </div>
                      )}
                    </div>
                    <div className="relative h-full overflow-hidden bg-slate-100 dark:bg-slate-950">
                      {afterSrc ? (
                        <MediaPreview src={afterSrc} kind={afterKind} alt="After media" />
                      ) : (
                        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-slate-500">
                          <CoverUploadButton
                            label="Upload Cover"
                            onUpload={onCoverDeferredUpload}
                            onFileSelect={onCoverFileSelect}
                          />
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {!isCommentsOpen && (
                  <div className="absolute left-3 top-3 z-40 flex items-center gap-1.5 drop-shadow-[0_1px_2.5px_rgba(0,0,0,0.85)]">
                    <span className="px-1.5 font-mono text-[8px] font-bold uppercase tracking-[0.2em] text-white/85">
                      Before
                    </span>
                    {beforeSrc && (
                      <>
                        <span className="h-3.5 w-px bg-white/35" aria-hidden="true" />
                        <BeforeUploadButton
                          label=""
                          compact={true}
                          slug={formData.slug}
                          onUploaded={handleBeforeUploaded}
                        />
                        <span className="h-3.5 w-px bg-white/35" aria-hidden="true" />
                        <button
                          type="button"
                          onClick={() => void onDeleteMedia('before')}
                          className="flex h-6 w-6 items-center justify-center rounded-md text-white/75 transition-colors hover:text-red-400"
                          title="Hapus Before"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </>
                    )}
                  </div>
                )}

                {!isCommentsOpen && (
                  <div className="absolute right-3 top-3 z-40 flex items-center gap-1.5 drop-shadow-[0_1px_2.5px_rgba(0,0,0,0.85)]">
                    <span className="px-1.5 font-mono text-[8px] font-bold uppercase tracking-[0.2em] text-white/85">
                      {afterOverrideSrc ? 'After Override' : 'Cover / After'}
                    </span>
                    {afterOverrideSrc ? (
                      <>
                        <span className="h-3.5 w-px bg-white/35" aria-hidden="true" />
                        <button
                          type="button"
                          onClick={() => void onDeleteMedia('after')}
                          className="flex h-6 w-6 items-center justify-center rounded-md text-white/75 transition-colors hover:text-red-400"
                          title="Pakai Cover Media"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </>
                    ) : (
                      <>
                        {hasCover && (
                          <>
                            <span className="h-3.5 w-px bg-white/35" aria-hidden="true" />
                            <CoverUploadButton
                              label=""
                              compact={true}
                              onUpload={onCoverDeferredUpload}
                              onFileSelect={onCoverFileSelect}
                            />
                            <span className="h-3.5 w-px bg-white/35" aria-hidden="true" />
                            <button
                              type="button"
                              onClick={() => void onDeleteMedia('cover')}
                              className="flex h-6 w-6 items-center justify-center rounded-md text-white/75 transition-colors hover:text-red-400"
                              title="Hapus Cover"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </>
                        )}
                      </>
                    )}
                  </div>
                )}

                {!isCommentsOpen && (
                  <div className="absolute bottom-3 left-3 right-3 z-20 grid gap-2 md:grid-cols-2">
                    <MediaStageUrlInput
                      value={beforeSrc}
                      placeholder="Before media URL..."
                      onValueChange={handleBeforeUrlChange}
                      label="Before URL"
                    />
                    <MediaStageUrlInput
                      value={afterOverrideSrc || formData.cover}
                      placeholder={afterOverrideSrc ? 'After override URL...' : 'Cover media URL...'}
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
                      label={afterOverrideSrc ? 'After URL' : 'Cover URL'}
                    />
                  </div>
                )}
              </>
            ) : (
              <>
                {hasCover ? (
                  <MediaPreview
                    src={formData.cover}
                    kind={coverKind}
                    alt={formData.title || 'Cover media'}
                  />
                ) : (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 text-slate-500">
                    <CoverUploadButton
                      label="Upload Cover"
                      onUpload={onCoverDeferredUpload}
                      onFileSelect={onCoverFileSelect}
                    />
                  </div>
                )}

                {hasCover && !isCommentsOpen && (
                  <div className="absolute right-3 top-3 z-40 flex items-center gap-1.5 drop-shadow-[0_1px_2.5px_rgba(0,0,0,0.85)]">
                    <CoverUploadButton
                      label=""
                      compact={true}
                      onUpload={onCoverDeferredUpload}
                      onFileSelect={onCoverFileSelect}
                    />
                    <span className="h-3.5 w-px bg-white/35" aria-hidden="true" />
                    <button
                      type="button"
                      onClick={() => void onDeleteMedia('cover')}
                      className="flex h-6 w-6 items-center justify-center rounded-md text-white/75 transition-colors hover:text-red-400"
                      title="Hapus Cover"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                )}

                {!isCommentsOpen && (
                  <div className="absolute bottom-3 left-3 right-3 z-20">
                    <MediaStageUrlInput
                      value={formData.cover}
                      placeholder="Cover media URL..."
                      onValueChange={onCoverUrlChange}
                      label="Cover URL"
                    />
                  </div>
                )}
              </>
            )}

            {mediaFormat === 'single' && (hasCover || isDetectingDimensions) && !isCommentsOpen && (
              <div className="absolute left-3 top-3 z-20 flex items-center gap-2 font-mono text-[9px] font-bold uppercase tracking-[0.18em] text-white drop-shadow-[0_1px_2.5px_rgba(0,0,0,0.85)]">
                {isDetectingDimensions ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <>
                    <span>{formData.coverWidth || '-'}w</span>
                    <span className="text-white/35">/</span>
                    <span>{formData.coverHeight || '-'}h</span>
                  </>
                )}
              </div>
            )}
          </div>

          {errors.cover && (
            <p className="mt-2 text-center text-[10px] font-medium text-red-500">
              {errors.cover}
            </p>
          )}
        </div>

        {formData.cover && !isCommentsOpen && (
          <div className="pointer-events-none absolute inset-y-0 right-2 z-30 flex items-center sm:relative sm:inset-y-auto sm:right-auto sm:flex sm:w-[80px] sm:flex-shrink-0 sm:justify-center">
            <div className="pointer-events-auto">
              <ProjectInteractionBar
                isProjectLiked={isProjectLiked}
                metrics={metrics}
                comments={comments}
                translations={null}
                translateLoading={false}
                likePending={false}
                onLike={() => setIsProjectLiked(!isProjectLiked)}
                onShare={() => {
                  updateField('shares', (formData.shares || 0) + 1);
                }}
                onTranslate={() => {}}
                onScrollToComments={() => setIsCommentsOpen(true)}
                orientation="vertical"
                projectSlug={activeProjectSlug}
              />
            </div>
          </div>
        )}
      </div>

      <CommentsOverlay
        isOpen={isCommentsOpen}
        onClose={() => setIsCommentsOpen(false)}
        totalCommentCount={totalCommentCount}
        activeProjectSlug={activeProjectSlug}
        comments={comments}
        setComments={setComments}
        allowComments={formData.allowComments}
      />
    </div>
  );
}
