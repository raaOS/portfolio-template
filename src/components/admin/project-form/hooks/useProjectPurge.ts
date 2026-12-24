import { useState } from 'react';
import { CreateProjectData, Project } from '@/types/projects';
import { extractStoragePath } from '@/lib/media';
import { getWritableCsrfToken } from '@/lib/security/client-csrf';
import { useConfirm } from '@/components/admin/ConfirmDialog';

export function useProjectPurge(project?: Project, csrfToken?: string | null) {
  const [sessionUploads, setSessionUploads] = useState<string[]>([]);
  const { confirm } = useConfirm();

  const trackNewUpload = (url: string) => {
    setSessionUploads((prev) => (prev.includes(url) ? prev : [...prev, url]));
  };

  const isSessionUpload = (url: string) => sessionUploads.includes(url);

  const purgeUrl = async (url: string) => {
    try {
      const path = extractStoragePath(url);
      if (path && !url.startsWith('blob:')) {
        const token = getWritableCsrfToken(csrfToken);
        const response = await fetch(`/api/admin/upload?path=${encodeURIComponent(path)}`, {
          method: 'DELETE',
          credentials: 'include',
          headers: token ? { 'x-csrf-token': token } : undefined,
        });
        if (!response.ok) {
          throw new Error(`Delete failed with status ${response.status}`);
        }
      }
    } catch (e) {
      console.error('Purge failed for', url, e);
    }
  };

  const getAllUrls = (
    data: Partial<Omit<CreateProjectData, 'comparison'>> & {
      comparison?: CreateProjectData['comparison'] | null;
    }
  ) => {
    const urls = new Set<string>();
    if (data.cover) urls.add(data.cover);
    if (data.comparison?.beforeImage) urls.add(data.comparison.beforeImage);
    if (data.comparison?.afterImage) urls.add(data.comparison.afterImage);
    data.galleryItems?.forEach((item) => urls.add(item.src));
    data.galleryGroups?.forEach((g) => g.items.forEach((item) => urls.add(item.src)));
    return urls;
  };

  const executeCleanup = async (
    submitData: Partial<Omit<CreateProjectData, 'comparison'>> & {
      comparison?: CreateProjectData['comparison'] | null;
    }
  ) => {
    const usedUrls = getAllUrls(submitData);
    // Hanya bersihkan file upload baru sesi ini yang batal dipakai.
    // Media asli D1 yang dilepas wajib dibersihkan server (`updateProjectSql`) dengan cek `retainedKeys`.
    const ghostSessionUrls = sessionUploads.filter((url) => !usedUrls.has(url));

    if (ghostSessionUrls.length > 0) {
      await Promise.allSettled(ghostSessionUrls.map(purgeUrl));
    }
  };

  const handleCancelCleanup = async () => {
    if (sessionUploads.length > 0) {
      const ok = await confirm({
        title: 'Batalkan dan hapus upload?',
        message:
          'Membatalkan form akan menghapus permanen semua file ' +
          'media baru yang sudah kamu upload di sesi ini. Lanjutkan?',
        confirmText: 'Hapus & Tutup',
        cancelText: 'Lanjut Edit',
        tone: 'danger',
      });
      if (!ok) return false;

      await Promise.allSettled(sessionUploads.map(purgeUrl));
    }
    return true;
  };

  return {
    trackNewUpload,
    isSessionUpload,
    executeCleanup,
    handleCancelCleanup,
    purgeUrl,
    hasSessionUploads: sessionUploads.length > 0,
  };
}
