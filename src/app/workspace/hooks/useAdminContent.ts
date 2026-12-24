'use client';

import { useCallback, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AboutData, UpdateAboutData } from '@/types/about';
import { Project } from '@/types/projects';
import { Label } from '@/types/labels';
import { useToast } from '@/contexts/ToastContext';
import { getWritableCsrfToken } from '@/lib/security/client-csrf';
import {
  extractApiErrorMessage,
  formatSaveError,
  type SaveResult,
} from '@/lib/admin/saveFeedback';
import {
  ADMIN_DATA_GC_TIME,
  ADMIN_DATA_STALE_TIME,
  ADMIN_QUERY_KEYS,
  fetchAdminAbout,
  fetchAdminAboutFresh,
  fetchAdminLabels,
  fetchAdminProjects,
} from '../lib/adminQueries';

export function useAdminContent(csrfToken: string | null) {
  const queryClient = useQueryClient();
  const { showSuccess, showError } = useToast();
  const [error, setError] = useState<string | null>(null);

  const aboutQuery = useQuery({
    queryKey: ADMIN_QUERY_KEYS.about,
    queryFn: fetchAdminAbout,
    staleTime: ADMIN_DATA_STALE_TIME,
    gcTime: ADMIN_DATA_GC_TIME,
    refetchOnMount: 'always',
  });

  const labelsQuery = useQuery({
    queryKey: ADMIN_QUERY_KEYS.labels,
    queryFn: fetchAdminLabels,
    staleTime: ADMIN_DATA_STALE_TIME,
    gcTime: ADMIN_DATA_GC_TIME,
  });

  const projectsQuery = useQuery({
    queryKey: ADMIN_QUERY_KEYS.projects,
    queryFn: fetchAdminProjects,
    staleTime: ADMIN_DATA_STALE_TIME,
    gcTime: ADMIN_DATA_GC_TIME,
  });

  const refreshAboutData = useCallback(async () => {
    const data = await fetchAdminAboutFresh();
    queryClient.setQueryData(ADMIN_QUERY_KEYS.about, data);
    return data;
  }, [queryClient]);

  /**
   * Simpan data konten ke `/api/about` tanpa spam toast — mengembalikan `SaveResult`
   * lengkap dengan alasan gagal berbahasa Indonesia untuk `SaveActionBar`.
   */
  const saveContent = useCallback(
    async (updateData: UpdateAboutData): Promise<SaveResult> => {
      try {
        const token = getWritableCsrfToken(csrfToken);
        const response = await fetch('/api/about', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'x-csrf-token': token,
          },
          credentials: 'include',
          body: JSON.stringify(updateData),
        });

        if (response.ok) {
          const result = await response.json();
          if (result?.data) {
            queryClient.setQueryData(ADMIN_QUERY_KEYS.about, result.data as AboutData);
          } else {
            await refreshAboutData();
          }
          setError(null);
          return { ok: true, status: response.status };
        }

        const msg = await extractApiErrorMessage(response);
        return { ok: false, error: msg, status: response.status };
      } catch (err) {
        const msg = formatSaveError(err);
        return { ok: false, error: msg };
      }
    },
    [csrfToken, queryClient, refreshAboutData]
  );

  const handleUpdateContent = useCallback(
    async (
      updateData: UpdateAboutData,
      options?: { silent?: boolean }
    ): Promise<boolean> => {
      const result = await saveContent(updateData);
      if (result.ok) {
        if (!options?.silent) {
          showSuccess('Perubahan berhasil disimpan.');
        }
        return true;
      }
      if (!options?.silent && result.error) {
        showError(result.error);
      }
      return false;
    },
    [saveContent, showError, showSuccess]
  );

  const handleUpdateLabels = async (newLabels: Label[]) => {
    try {
      const token = getWritableCsrfToken(csrfToken);
      const response = await fetch('/api/about/labels', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'x-csrf-token': token,
        },
        credentials: 'include',
        body: JSON.stringify(newLabels),
      });

      if (response.ok) {
        queryClient.setQueryData(ADMIN_QUERY_KEYS.labels, newLabels);
        showSuccess('Label berhasil disimpan.');
        return true;
      }

      showError(await extractApiErrorMessage(response));
      return false;
    } catch (err) {
      showError(formatSaveError(err));
      return false;
    }
  };

  return {
    contentData: aboutQuery.data ?? null,
    loading: aboutQuery.isLoading,
    isPlaceholderData: aboutQuery.isPlaceholderData,
    error,
    projects: (projectsQuery.data?.data?.projects || []) as Project[],
    labels: labelsQuery.data || [],
    labelsLoading: labelsQuery.isLoading,
    saveContent,
    handleUpdateContent,
    handleUpdateLabels,
  };
}
