'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ExperienceData, WorkExperience } from '@/types/experience';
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
  fetchAdminExperience,
} from '../lib/adminQueries';

export function useAdminExperience(csrfToken: string | null) {
  const queryClient = useQueryClient();

  const experienceQuery = useQuery({
    queryKey: ADMIN_QUERY_KEYS.experience,
    queryFn: fetchAdminExperience,
    staleTime: ADMIN_DATA_STALE_TIME,
    gcTime: ADMIN_DATA_GC_TIME,
  });

  const refreshData = async () => {
    const data = await queryClient.fetchQuery({
      queryKey: ADMIN_QUERY_KEYS.experience,
      queryFn: fetchAdminExperience,
      staleTime: 0,
      gcTime: ADMIN_DATA_GC_TIME,
    });
    queryClient.setQueryData(ADMIN_QUERY_KEYS.experience, data);
    return data;
  };

  const updateExperience = async (
    updateData: Partial<ExperienceData>
  ): Promise<SaveResult> => {
    try {
      const token = getWritableCsrfToken(csrfToken);
      const response = await fetch('/api/experience', {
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
          queryClient.setQueryData(ADMIN_QUERY_KEYS.experience, result.data as ExperienceData);
        } else {
          await refreshData();
        }
        return { ok: true, status: response.status };
      }

      return {
        ok: false,
        status: response.status,
        error: await extractApiErrorMessage(response),
      };
    } catch (error) {
      return { ok: false, error: formatSaveError(error) };
    }
  };

  const handleUpdateWorkHistory = async (
    workHistory: WorkExperience[]
  ): Promise<SaveResult> => {
    return updateExperience({ workExperience: workHistory });
  };

  const getLatestWorkHistory = () => {
    const cached = queryClient.getQueryData<ExperienceData>(ADMIN_QUERY_KEYS.experience);
    return cached?.workExperience ?? experienceQuery.data?.workExperience ?? [];
  };

  return {
    experienceData: experienceQuery.data ?? null,
    loading: experienceQuery.isLoading,
    error: experienceQuery.error ? 'Gagal memuat data pengalaman kerja.' : null,
    handleUpdateWorkHistory,
    getLatestWorkHistory,
    refreshData,
  };
}
