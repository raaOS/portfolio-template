'use client';

import { useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { HardSkill } from '@/types/hardSkill';
import { useConfirm } from '@/components/admin/ConfirmDialog';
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
  fetchAdminHardSkills,
} from '../lib/adminQueries';

export function useHardSkills(csrfToken: string | undefined) {
  const queryClient = useQueryClient();
  const { confirm } = useConfirm();

  const { data: skills = [], isLoading: loading, error: loadError } = useQuery({
    queryKey: ADMIN_QUERY_KEYS.hardSkills,
    queryFn: fetchAdminHardSkills,
    staleTime: ADMIN_DATA_STALE_TIME,
    gcTime: ADMIN_DATA_GC_TIME,
  });

  const getLatestSkills = useCallback(() => {
    return queryClient.getQueryData<HardSkill[]>(ADMIN_QUERY_KEYS.hardSkills) ?? skills;
  }, [queryClient, skills]);

  const refresh = useCallback(async () => {
    const data = await queryClient.fetchQuery({
      queryKey: ADMIN_QUERY_KEYS.hardSkills,
      queryFn: fetchAdminHardSkills,
      staleTime: 0,
      gcTime: ADMIN_DATA_GC_TIME,
    });
    queryClient.setQueryData(ADMIN_QUERY_KEYS.hardSkills, data);
    return data;
  }, [queryClient]);

  const saveSkills = useCallback(
    async (newSkills: HardSkill[]): Promise<SaveResult> => {
      const normalized = newSkills.map((skill, idx) => ({ ...skill, order: idx + 1 }));
      queryClient.setQueryData(ADMIN_QUERY_KEYS.hardSkills, normalized);
      try {
        const response = await fetch('/api/hard-skills', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-csrf-token': getWritableCsrfToken(csrfToken ?? null),
          },
          credentials: 'include',
          body: JSON.stringify(normalized),
        });

        if (!response.ok) {
          const msg = await extractApiErrorMessage(response);
          await refresh();
          return { ok: false, status: response.status, error: msg };
        }
        return { ok: true, status: response.status };
      } catch (err) {
        await refresh();
        return { ok: false, error: formatSaveError(err) };
      }
    },
    [csrfToken, queryClient, refresh]
  );

  const reorderSkills = useCallback(
    async (reordered: HardSkill[]): Promise<SaveResult> => saveSkills(reordered),
    [saveSkills]
  );

  const toggleSkillStatus = useCallback(
    async (id: string): Promise<SaveResult> => {
      const latest = getLatestSkills();
      const target = latest.find((s) => s.id === id);
      if (!target) return { ok: false, error: 'Item keahlian tidak ditemukan.' };
      const nextActive = target.isActive === false;
      const updated = latest.map((s) =>
        s.id === id ? { ...s, isActive: nextActive, updatedAt: new Date().toISOString() } : s
      );
      return saveSkills(updated);
    },
    [getLatestSkills, saveSkills]
  );

  const deleteSkill = useCallback(
    async (id: string): Promise<SaveResult> => {
      const latest = getLatestSkills();
      const newSkills = latest.filter((s) => s.id !== id);
      return saveSkills(newSkills);
    },
    [getLatestSkills, saveSkills]
  );

  const confirmDeleteSkill = useCallback(
    async (id: string): Promise<boolean> => {
      const target = getLatestSkills().find((s) => s.id === id);
      return confirm({
        title: 'Hapus keahlian teknis?',
        message: target
          ? `"${target.name}" akan dihapus permanen dari daftar keahlian teknis.`
          : 'Keahlian ini akan dihapus dari daftar keahlian teknis.',
        confirmText: 'Hapus',
        cancelText: 'Batal',
        tone: 'danger',
      });
    },
    [getLatestSkills, confirm]
  );

  const addOrUpdateSkill = useCallback(
    async (skill: HardSkill, isAdding: boolean): Promise<SaveResult> => {
      const latest = getLatestSkills();
      const newSkills = isAdding
        ? [skill, ...latest]
        : latest.map((s) => (s.id === skill.id ? skill : s));
      return saveSkills(newSkills);
    },
    [getLatestSkills, saveSkills]
  );

  return {
    skills,
    loading,
    loadError: loadError ? 'Gagal memuat keahlian teknis.' : null,
    reorderSkills,
    toggleSkillStatus,
    deleteSkill,
    confirmDeleteSkill,
    addOrUpdateSkill,
    refresh,
  };
}
