'use client';

import { useState, useCallback, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Project, CreateProjectData, UpdateProjectData } from '@/types/projects';
import { useToast } from '@/contexts/ToastContext';
import { useConfirm } from '@/components/admin/ConfirmDialog';
import { useAdminAuth } from '@/hooks/useAdminAuth';
import { useRealtimeSync } from '@/lib/services/realtimeSync';
import { getWritableCsrfToken } from '@/lib/security/client-csrf';
import {
  ADMIN_DATA_GC_TIME,
  ADMIN_DATA_STALE_TIME,
  ADMIN_QUERY_KEYS,
  fetchAdminCommentCounts,
  fetchAdminLabels,
  fetchAdminProjects,
  fetchAdminProjectsFresh,
} from '../lib/adminQueries';

const SESSION_EXPIRED_MESSAGE =
  'Sesi login berakhir. Silakan login ulang di tab baru lalu coba lagi.';

export function useAdminProjects() {
  const queryClient = useQueryClient();
  const { showSuccess, showError } = useToast();
  const { confirm } = useConfirm();
  const { csrfToken } = useAdminAuth();

  // Optimistic ordering override. Hanya berisi nilai saat user aktif drag-
  // and-drop / reorder. Otherwise null → ambil dari query data langsung.
  // Pattern ini menggantikan "mirror state" lama yang setState saat render
  // (atau setState dalam effect) → keduanya picu cascade re-render saat
  // navigasi antar menu CRUD.
  const [pendingOrder, setPendingOrder] = useState<Project[] | null>(null);
  const [selectedProjectIds, setSelectedProjectIds] = useState<Set<string>>(new Set());
  const [isBulkUpdating, setIsBulkUpdating] = useState(false);
  const reorderSeqRef = useRef(0);

  const {
    data: projectsData,
    isLoading,
    error,
  } = useQuery({
    queryKey: ADMIN_QUERY_KEYS.projects,
    queryFn: fetchAdminProjects,
    staleTime: ADMIN_DATA_STALE_TIME,
    gcTime: ADMIN_DATA_GC_TIME,
  });

  // 1.5 Fetch Labels
  const { data: labels = [] } = useQuery({
    queryKey: ADMIN_QUERY_KEYS.labels,
    queryFn: fetchAdminLabels,
    staleTime: ADMIN_DATA_STALE_TIME,
    gcTime: ADMIN_DATA_GC_TIME,
  });

  const projects = (projectsData?.data?.projects || []) as Project[];
  const orderedProjects = pendingOrder ?? projects;

  // 2. Fetch Comment Counts
  const { data: commentCounts } = useQuery({
    queryKey: ADMIN_QUERY_KEYS.commentCounts,
    queryFn: fetchAdminCommentCounts,
    staleTime: ADMIN_DATA_STALE_TIME,
    gcTime: ADMIN_DATA_GC_TIME,
    initialData: {},
  });

  const refreshProjects = useCallback(
    async (fresh = false) => {
      const data = fresh
        ? await fetchAdminProjectsFresh()
        : await queryClient.fetchQuery({
            queryKey: ADMIN_QUERY_KEYS.projects,
            queryFn: fetchAdminProjects,
            staleTime: ADMIN_DATA_STALE_TIME,
            gcTime: ADMIN_DATA_GC_TIME,
          });

      queryClient.setQueryData(ADMIN_QUERY_KEYS.projects, data);
      // Selesai sync dengan server, lepas optimistic order override
      // (kalau ada) supaya next render kembali pakai data dari query.
      setPendingOrder(null);
      return data;
    },
    [queryClient]
  );

  const refreshCommentCounts = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: ADMIN_QUERY_KEYS.commentCounts });
  }, [queryClient]);

  // 3. Mutations
  const createMutation = useMutation({
    mutationFn: async (data: CreateProjectData | UpdateProjectData) => {
      const token = getWritableCsrfToken(csrfToken);
      const response = await fetch('/api/projects', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-csrf-token': token,
        },
        credentials: 'include',
        body: JSON.stringify(data),
      });
      if (response.status === 401) {
        throw new Error(SESSION_EXPIRED_MESSAGE);
      }
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(`${errorData.error || response.statusText} (${response.status})`);
      }
      return response.json();
    },
    onSuccess: async () => {
      try {
        await queryClient.invalidateQueries({ queryKey: ['projects'], refetchType: 'none' });
        await refreshProjects(true);
        await refreshCommentCounts();
      } catch (refreshErr) {
        console.warn('[useAdminProjects] Refresh pasca-simpan gagal (non-fatal):', refreshErr);
      }
      showSuccess('Showcase berhasil dibuat');
    },
    onError: (err: Error) => showError(err.message || 'Gagal membuat showcase'),
  });

  const updateMutation = useMutation({
    mutationFn: async (data: UpdateProjectData) => {
      const token = getWritableCsrfToken(csrfToken);
      const response = await fetch(`/api/projects/${data.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'x-csrf-token': token,
        },
        credentials: 'include',
        body: JSON.stringify(data),
      });
      if (response.status === 401) {
        throw new Error(SESSION_EXPIRED_MESSAGE);
      }
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(`${errorData.error || response.statusText} (${response.status})`);
      }
      const responseData = await response.json();
      // Surface warning kalau komentar gagal persist (tidak menggagalkan mutation).
      if (responseData?.commentsWarning) {
        console.warn(responseData.commentsWarning);
        // Tidak throw: project sudah tersimpan, kita tidak mau re-run mutation.
        // User dapat warning lewat query invalidation (UI akan refetch comments).
      }
      return responseData;
    },
    onSuccess: async () => {
      try {
        await queryClient.invalidateQueries({ queryKey: ['projects'], refetchType: 'none' });
        await refreshProjects(true);
        await refreshCommentCounts();
      } catch (refreshErr) {
        console.warn('[useAdminProjects] Refresh pasca-update gagal (non-fatal):', refreshErr);
      }
      showSuccess('Showcase berhasil diperbarui');
    },
    onError: (err: Error) => showError(err.message || 'Gagal memperbarui showcase'),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const token = getWritableCsrfToken(csrfToken);
      const response = await fetch(`/api/projects/${id}`, {
        method: 'DELETE',
        headers: {
          'x-csrf-token': token,
        },
        credentials: 'include',
      });
      if (response.status === 401) {
        throw new Error(SESSION_EXPIRED_MESSAGE);
      }
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(`${errorData.error || response.statusText} (${response.status})`);
      }
      return id;
    },
    onSuccess: async () => {
      try {
        await queryClient.invalidateQueries({ queryKey: ['projects'], refetchType: 'none' });
        await refreshProjects(true);
        await refreshCommentCounts();
      } catch (refreshErr) {
        console.warn('[useAdminProjects] Refresh pasca-hapus gagal (non-fatal):', refreshErr);
      }
      showSuccess('Showcase berhasil dihapus');
    },
    onError: (err: Error) => showError(err.message || 'Gagal menghapus showcase'),
  });

  const handleReorder = useCallback(
    async (newItems: Project[]) => {
      const seq = ++reorderSeqRef.current;
      // Optimistic UI: tampilkan urutan baru langsung sambil request bulk
      // reorder ke server berjalan.
      setPendingOrder(newItems);
      try {
        const token = getWritableCsrfToken(csrfToken);
        const res = await fetch('/api/projects/bulk', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-csrf-token': token,
          },
          credentials: 'include',
          body: JSON.stringify({ action: 'reorder', ids: newItems.map((p) => p.id) }),
        });
        if (res.status === 401) {
          throw new Error(SESSION_EXPIRED_MESSAGE);
        }
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error || 'Failed to reorder');
        }
        if (seq === reorderSeqRef.current) {
          queryClient.setQueryData(ADMIN_QUERY_KEYS.projects, (prev: unknown) => {
            const current = prev as { data?: { projects?: Project[]; lastUpdated?: string } } | undefined;
            if (!current?.data) return prev;
            return {
              ...current,
              data: {
                ...current.data,
                projects: newItems.map((item, idx) => ({ ...item, order: idx + 1 })),
                lastUpdated: new Date().toISOString(),
              },
            };
          });
          setPendingOrder(null);
        }
      } catch (e: unknown) {
        if (seq !== reorderSeqRef.current) return;
        const errorMsg = e instanceof Error ? e.message : 'Unknown error';
        showError(
          errorMsg === SESSION_EXPIRED_MESSAGE
            ? errorMsg
            : `Gagal memperbarui urutan: ${errorMsg}`
        );
        // Rollback optimistic order ke data dari server.
        setPendingOrder(null);
        queryClient.invalidateQueries({ queryKey: ADMIN_QUERY_KEYS.projects });
      }
    },
    [csrfToken, queryClient, showError]
  );

  const handleBulkUpdate = async (action: 'publish' | 'draft' | 'delete'): Promise<boolean> => {
    const count = selectedProjectIds.size;
    if (count === 0) return false;

    if (action === 'delete') {
      const confirmed = await confirm({
        title: `Hapus ${count} showcase terpilih?`,
        message:
          'Showcase yang dipilih beserta media dan komentarnya akan dihapus permanen. Tindakan ini tidak bisa dibatalkan.',
        confirmText: `Hapus ${count} Showcase`,
        cancelText: 'Batal',
        tone: 'danger',
      });
      if (!confirmed) return false;
    }

    setIsBulkUpdating(true);
    try {
      const token = getWritableCsrfToken(csrfToken);
      const res = await fetch('/api/projects/bulk', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-csrf-token': token,
        },
        credentials: 'include',
        body: JSON.stringify({
          action,
          ids: Array.from(selectedProjectIds),
        }),
      });

      if (res.status === 401) {
        showError(SESSION_EXPIRED_MESSAGE);
        return false;
      }
      if (!res.ok) throw new Error('Aksi massal gagal diproses');

      setSelectedProjectIds(new Set());
      const successMessage =
        action === 'publish'
          ? `${count} showcase dipublikasikan`
          : action === 'draft'
            ? `${count} showcase disimpan sebagai draf`
            : `${count} showcase dihapus`;
      showSuccess(successMessage);
      try {
        await queryClient.invalidateQueries({ queryKey: ['projects'], refetchType: 'none' });
        await refreshProjects(true);
        await refreshCommentCounts();
      } catch {
        // Non-fatal post-bulk refresh
      }
      return true;
    } catch {
      const errorMessage =
        action === 'publish'
          ? 'Gagal mempublikasikan showcase terpilih'
          : action === 'draft'
            ? 'Gagal menyimpan showcase terpilih sebagai draf'
            : 'Gagal menghapus showcase terpilih';
      showError(errorMessage);
      return false;
    } finally {
      setIsBulkUpdating(false);
    }
  };

  const toggleProjectSelection = (id: string) => {
    const newSelected = new Set(selectedProjectIds);
    if (newSelected.has(id)) {
      newSelected.delete(id);
    } else {
      newSelected.add(id);
    }
    setSelectedProjectIds(newSelected);
  };

  const selectAllProjects = (allIds: string[]) => {
    const allSelected = allIds.length > 0 && allIds.every((id) => selectedProjectIds.has(id));
    if (allSelected) {
      setSelectedProjectIds(new Set());
    } else {
      setSelectedProjectIds(new Set(allIds));
    }
  };

  const clearSelection = () => {
    setSelectedProjectIds(new Set());
  };

  useRealtimeSync({
    onUpdate: () => {
      void refreshProjects(true);
      void refreshCommentCounts();
    },
    onUnavailable: () => {},
    enabled: typeof window !== 'undefined',
  });

  return {
    projects,
    orderedProjects,
    isLoading,
    error,
    commentCounts,
    createMutation,
    updateMutation,
    deleteMutation,
    handleReorder,
    handleBulkUpdate,
    isBulkUpdating,
    selectedProjectIds,
    toggleProjectSelection,
    selectAllProjects,
    clearSelection,
    labels,
    csrfToken,
    refreshProjects,
  };
}
