'use client';

import { useCallback, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AboutData, UpdateAboutData } from '@/types/about';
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
} from '../lib/adminQueries';

export function useAdminSystem(csrfToken: string | null) {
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

  const refreshAboutData = useCallback(async () => {
    const data = await fetchAdminAboutFresh();
    queryClient.setQueryData(ADMIN_QUERY_KEYS.about, data);
    return data;
  }, [queryClient]);

  /**
   * Simpan data sistem ke `/api/about` tanpa spam toast — mengembalikan `SaveResult`
   * dengan pesan alasan gagal berbahasa Indonesia yang terstruktur untuk `SaveActionBar`.
   */
  const saveSystem = useCallback(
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

  const handleUpdateSystem = useCallback(
    async (
      updateData: UpdateAboutData,
      options?: { silent?: boolean }
    ): Promise<boolean> => {
      const result = await saveSystem(updateData);
      if (result.ok) {
        if (!options?.silent) {
          showSuccess('Pengaturan berhasil disimpan.');
        }
        return true;
      }
      if (!options?.silent && result.error) {
        showError(result.error);
      }
      return false;
    },
    [saveSystem, showError, showSuccess]
  );

  return {
    systemData: aboutQuery.data ?? null,
    loading: aboutQuery.isLoading,
    isPlaceholderData: aboutQuery.isPlaceholderData,
    error,
    saveSystem,
    handleUpdateSystem,
  };
}
