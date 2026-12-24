import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useProjectForm } from '@/hooks/useProjectForm';
import type { CreateProjectData, Project, UpdateProjectData } from '@/types/projects';
import type { Label } from '@/types/labels';
import type { Comment } from '@/lib/magic';
import { useStorageUpload } from '@/app/workspace/components/file-upload/hooks/useStorageUpload';
import { useAdminAuth } from '@/hooks/useAdminAuth';
import { getWritableCsrfToken } from '@/lib/security/client-csrf';
import { useToast } from '@/contexts/ToastContext';
import { useConfirm } from '@/components/admin/ConfirmDialog';
import { useWorkspaceNavigationGuard } from '@/components/admin/WorkspaceNavigationGuard';
import { extractStoragePath } from '@/lib/media';
import ProjectEditorPanel from './components/ProjectEditorPanel';
import ProjectMediaStage from './components/ProjectMediaStage';
import ProjectStepActions from './components/ProjectStepActions';
import ProjectWindowModal from './components/ProjectWindowModal';
import { useProjectPurge } from './hooks/useProjectPurge';
import { useProjectWizard } from './hooks/useProjectWizard';
import { createPreviewSlug } from './projectFormUtils';
import type { ProjectFormTabId } from './types';

interface ProjectFormProps {
  project?: Project;
  allProjects?: Project[];
  labels?: Label[];
  onSubmit: (data: CreateProjectData | UpdateProjectData) => Promise<void>;
  onCancel: () => void;
  title: string;
}

export default function ProjectForm({
  project,
  allProjects = [],
  labels = [],
  onSubmit,
  onCancel,
  title,
}: ProjectFormProps) {
  const {
    formData,
    errors,
    isDirty,
    isDetectingDimensions,
    updateField,
    addGalleryItem,
    removeGalleryItem,
    toggleGalleryItem,
    addGalleryGroup,
    removeGalleryGroup,
    addGalleryItemToGroup,
    removeGalleryItemFromGroup,
    toggleGalleryItemInGroup,
    updateGroupName,
    getSubmitData,
  } = useProjectForm(project);

  const { csrfToken } = useAdminAuth();
  const { upload } = useStorageUpload({ folder: 'projects', csrfToken: csrfToken || '' });
  const { showError } = useToast();
  const { confirm } = useConfirm();

  const [activeTab, setActiveTab] = useState<ProjectFormTabId>('ringkasan');
  const [isCommentsOpen, setIsCommentsOpen] = useState(false);
  const [comments, setComments] = useState<Comment[]>([]);
  const [pendingCoverFile, setPendingCoverFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isGalleryUploading, setIsGalleryUploading] = useState(false);
  const [isBeforeUploading, setIsBeforeUploading] = useState(false);
  const [isSavedSuccessfully, setIsSavedSuccessfully] = useState(false);
  const [submitUploadProgress, setSubmitUploadProgress] = useState<number | null>(null);
  const submittingRef = useRef(false);

  const { mediaFormat, setMediaFormat } = useProjectWizard(project);
  const {
    trackNewUpload,
    isSessionUpload,
    executeCleanup,
    handleCancelCleanup,
    purgeUrl,
    hasSessionUploads,
  } = useProjectPurge(project, csrfToken);

  const isAnyUploading = isUploading || isGalleryUploading || isBeforeUploading;

  const coverBlobUrlRef = useRef<string | null>(null);
  const descriptionRef = useRef<HTMLTextAreaElement>(null);

  const revokeCoverBlobUrl = useCallback((url = coverBlobUrlRef.current) => {
    if (url?.startsWith('blob:')) {
      URL.revokeObjectURL(url);
    }
    if (url === coverBlobUrlRef.current) {
      coverBlobUrlRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => revokeCoverBlobUrl();
  }, [revokeCoverBlobUrl]);

  useEffect(() => {
    const textarea = descriptionRef.current;
    if (textarea) {
      textarea.style.height = 'auto';
      textarea.style.height = `${textarea.scrollHeight}px`;
    }
  }, [formData.description]);

  useEffect(() => {
    const slug = project?.slug;
    if (!slug) return;

    const controller = new AbortController();
    fetch(`/api/comments?slug=${encodeURIComponent(slug)}`, { signal: controller.signal })
      .then((res) => res.json())
      .then((data) => {
        if (controller.signal.aborted) return;
        const loadedComments = data?.data?.comments ?? data?.comments;
        if (Array.isArray(loadedComments)) {
          setComments(loadedComments);
        }
      })
      .catch((err: unknown) => {
        if ((err as Error)?.name === 'AbortError') return;
        console.error('Failed to load comments', err);
      });

    return () => controller.abort();
  }, [project?.slug]);

  const totalCommentCount = useMemo(
    () => comments.reduce((acc, comment) => acc + 1 + (comment.replies?.length || 0), 0),
    [comments]
  );
  const activeProjectSlug = formData.slug || project?.slug || createPreviewSlug(formData.title);
  const hasUnsavedChanges = isDirty || pendingCoverFile !== null || hasSessionUploads;

  useEffect(() => {
    if ((!hasUnsavedChanges && !isAnyUploading) || isSavedSuccessfully) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [hasUnsavedChanges, isAnyUploading, isSavedSuccessfully]);

  useWorkspaceNavigationGuard(
    `project-form-${project?.id || 'new'}`,
    (hasUnsavedChanges || isAnyUploading) && !isSavedSuccessfully
      ? () =>
          isAnyUploading
            ? 'Unggahan media Showcase masih berjalan. Jika berpindah sekarang, berkas bisa tidak tersimpan.'
            : 'Ada perubahan Showcase yang belum disimpan dan akan hilang jika kamu berpindah menu.'
      : null
  );

  const deleteMedia = useCallback(
    async (path: string) => {
      try {
        const token = getWritableCsrfToken(csrfToken);
        const res = await fetch(`/api/admin/upload?path=${encodeURIComponent(path)}`, {
          method: 'DELETE',
          credentials: 'include',
          headers: token ? { 'x-csrf-token': token } : undefined,
        });
        return res.ok;
      } catch (e) {
        console.error('Delete failed', e);
        return false;
      }
    },
    [csrfToken]
  );

  const handleDeleteMedia = async (field: 'cover' | 'before' | 'after') => {
    let url = '';
    if (field === 'cover') url = formData.cover;
    else if (field === 'before') url = formData.comparison?.beforeImage || '';
    else if (field === 'after') url = formData.comparison?.afterImage || '';

    if (!url) return;

    const isBlob = url.startsWith('blob:');
    const uploadedThisSession = isSessionUpload(url);

    if (!isBlob) {
      const storagePath = extractStoragePath(url);
      if (storagePath && uploadedThisSession) {
        const confirmDelete = await confirm({
          title: 'Hapus berkas media baru ini?',
          message: 'Berkas yang baru diunggah ini akan dihapus dari penyimpanan.',
          confirmText: 'Hapus',
          cancelText: 'Batal',
          tone: 'danger',
        });
        if (!confirmDelete) return;
        const success = await deleteMedia(storagePath);
        if (!success) {
          showError('Gagal menghapus berkas dari penyimpanan. Silakan coba lagi.');
          return;
        }
      } else {
        const ok = await confirm({
          title: 'Lepas media ini dari showcase?',
          message:
            'Perubahan baru berlaku setelah kamu klik Simpan. Jika Batal, media tetap aman di situs publik.',
          confirmText: 'Lepas Media',
          cancelText: 'Batal',
        });
        if (!ok) return;
      }
    }

    if (field === 'cover') {
      updateField('cover', '');
      setPendingCoverFile(null);
      revokeCoverBlobUrl();
    } else {
      updateField('comparison', {
        ...formData.comparison,
        [field === 'before' ? 'beforeImage' : 'afterImage']: '',
      });
    }
  };

  const handleCoverFileSelect = (file: File) => {
    setPendingCoverFile(file);
  };

  const handleCoverUrlChange = (value: string) => {
    revokeCoverBlobUrl();
    setPendingCoverFile(null);
    updateField('cover', value);
  };

  const handleCoverDeferredUpload = (urls: string[]) => {
    const nextUrl = urls[0];
    if (!nextUrl?.startsWith('blob:')) return;

    revokeCoverBlobUrl();
    coverBlobUrlRef.current = nextUrl;
    updateField('cover', nextUrl);
  };

  const handleSubmit = async (
    eventOrStatus?: React.FormEvent | 'published' | 'draft'
  ) => {
    let overrideStatus: 'published' | 'draft' | undefined;
    if (eventOrStatus === 'published' || eventOrStatus === 'draft') {
      overrideStatus = eventOrStatus;
    } else if (eventOrStatus) {
      eventOrStatus.preventDefault();
    }

    if (submittingRef.current || isAnyUploading) {
      if (isGalleryUploading || isBeforeUploading) {
        showError('Tunggu unggahan media selesai sebelum menyimpan showcase.');
      }
      return;
    }

    const submitData = getSubmitData(overrideStatus);
    if (!submitData) {
      const hasBasicFieldError =
        !formData.title.trim() ||
        formData.title.trim().length < 2 ||
        !formData.client.trim() ||
        !formData.description.trim() ||
        formData.description.trim().length < 5;
      const hasEmptyGroup = formData.galleryGroups.some((g) => !g.name.trim());
      if (!hasBasicFieldError && hasEmptyGroup) {
        setActiveTab('galeri');
      } else if (activeTab !== 'ringkasan') {
        setActiveTab('ringkasan');
      }
      showError(
        !hasBasicFieldError && hasEmptyGroup
          ? 'Nama grup galeri tidak boleh kosong.'
          : 'Lengkapi kolom wajib yang ditandai merah terlebih dahulu.'
      );
      return;
    }

    submittingRef.current = true;
    let uploadedCoverUrl: string | null = null;
    let dbSaved = false;
    try {
      setIsUploading(true);

      if (pendingCoverFile) {
        setSubmitUploadProgress(0);
        const {
          url,
          success,
          error: uploadError,
        } = await upload(pendingCoverFile, {
          onUploadProgress: setSubmitUploadProgress,
        });
        if (!success || !url) {
          throw new Error(uploadError || 'Unggah cover gagal.');
        }
        uploadedCoverUrl = url;
        setSubmitUploadProgress(100);
        submitData.cover = url;
      }

      await onSubmit(submitData);
      dbSaved = true;

      setIsSavedSuccessfully(true);
      await new Promise((resolve) => setTimeout(resolve, 450));

      await executeCleanup(submitData);
      setPendingCoverFile(null);

      onCancel();
    } catch (error) {
      if (!dbSaved && uploadedCoverUrl && uploadedCoverUrl !== project?.cover) {
        await purgeUrl(uploadedCoverUrl);
      }
      console.error('Submit failed', error);
      if (!uploadedCoverUrl && pendingCoverFile) {
        const msg = error instanceof Error ? error.message : 'Unggah cover gagal. Silakan coba lagi.';
        showError(msg);
      }
    } finally {
      submittingRef.current = false;
      setIsUploading(false);
      setSubmitUploadProgress(null);
    }
  };

  const handleFormCancel = async () => {
    if (isAnyUploading) return;

    if (hasSessionUploads) {
      const canCancel = await handleCancelCleanup();
      if (canCancel) onCancel();
      return;
    }

    if (hasUnsavedChanges && !isSavedSuccessfully) {
      const discard = await confirm({
        title: 'Buang perubahan belum disimpan?',
        message: 'Perubahan yang sudah kamu tulis pada showcase ini belum disimpan.',
        confirmText: 'Buang Perubahan',
        cancelText: 'Lanjut Edit',
        tone: 'warning',
      });
      if (!discard) return;
    }

    onCancel();
  };

  return (
    <ProjectWindowModal
      onClose={handleFormCancel}
      title={title}
      status={formData.status}
      onStatusChange={(nextStatus) => updateField('status', nextStatus)}
      actions={
        <ProjectStepActions
          isUploading={isAnyUploading}
          isSuccess={isSavedSuccessfully}
          hasUnsavedChanges={hasUnsavedChanges}
          project={project}
          status={formData.status}
          uploadProgress={submitUploadProgress}
          onCancel={handleFormCancel}
          onSubmit={(overrideStatus) => void handleSubmit(overrideStatus)}
        />
      }
    >
      <form
        onSubmit={(event) => void handleSubmit(event)}
        className="project-form-container flex min-h-0 flex-col"
      >
        <div className="grid min-h-[520px] grid-cols-1 gap-6 lg:grid-cols-12">
          <ProjectMediaStage
            formData={formData}
            errors={errors}
            isDetectingDimensions={isDetectingDimensions}
            mediaFormat={mediaFormat}
            setMediaFormat={setMediaFormat}
            isCommentsOpen={isCommentsOpen}
            setIsCommentsOpen={setIsCommentsOpen}
            comments={comments}
            setComments={setComments}
            totalCommentCount={totalCommentCount}
            activeProjectSlug={activeProjectSlug}
            isExistingProject={Boolean(project?.id)}
            pendingCoverFile={pendingCoverFile}
            updateField={updateField}
            onDeleteMedia={handleDeleteMedia}
            onCoverFileSelect={handleCoverFileSelect}
            onCoverDeferredUpload={handleCoverDeferredUpload}
            onCoverUrlChange={handleCoverUrlChange}
            onNewUpload={trackNewUpload}
            onBeforeUploadingChange={setIsBeforeUploading}
          />

          <ProjectEditorPanel
            allProjects={allProjects}
            labels={labels}
            formData={formData}
            errors={errors}
            activeTab={activeTab}
            setActiveTab={setActiveTab}
            descriptionRef={descriptionRef}
            updateField={updateField}
            addGalleryItem={addGalleryItem}
            removeGalleryItem={removeGalleryItem}
            toggleGalleryItem={toggleGalleryItem}
            addGalleryGroup={addGalleryGroup}
            removeGalleryGroup={removeGalleryGroup}
            addGalleryItemToGroup={addGalleryItemToGroup}
            removeGalleryItemFromGroup={removeGalleryItemFromGroup}
            toggleGalleryItemInGroup={toggleGalleryItemInGroup}
            updateGroupName={updateGroupName}
            onNewUpload={trackNewUpload}
            onGalleryUploadingChange={setIsGalleryUploading}
          />
        </div>
      </form>
    </ProjectWindowModal>
  );
}
