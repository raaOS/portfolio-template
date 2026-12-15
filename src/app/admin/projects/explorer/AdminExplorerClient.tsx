// ═══════════════════════════════════════════════════════════════════
// SECTION MAP (AdminExplorerClient.tsx)
// Antrean upload & kompresi FFmpeg → hooks/useExplorerUploadQueue.ts
// Breadcrumb + pencarian → ExplorerBreadcrumbs.tsx
// Tabel isi folder → ExplorerTable.tsx
// Daftar tujuan pindah → explorerMoveTargets.ts
// File ini: state navigasi, CRUD node, move dialog.
// ═══════════════════════════════════════════════════════════════════
'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { FolderPlus, RefreshCw, Upload } from 'lucide-react';
import { AdminHeader } from '../../components/components/AdminHeader';
import { useToast } from '@/contexts/ToastContext';
import { getExplorerNodeDisplayName } from '@/lib/utils/explorerName';
import { AnyExplorerNode, ExplorerFolder } from '@/types/explorer';
import AdminButton from '@/app/admin/components/AdminButton';
import { useAdminAuth } from '@/hooks/useAdminAuth';
import { getWritableCsrfToken } from '@/lib/security/client-csrf';
import { useConfirm } from '@/components/admin/ConfirmDialog';
import MoveDialog, { type MoveTarget } from './components/MoveDialog';
import { useExplorerUploadQueue } from './hooks/useExplorerUploadQueue';
import { ExplorerBreadcrumbs } from './ExplorerBreadcrumbs';
import { ExplorerTable } from './ExplorerTable';
import { buildMoveTargets } from './explorerMoveTargets';

export default function AdminExplorerClient() {
  const [currentParentId, setCurrentParentId] = useState<string | null>(null);
  const [history, setHistory] = useState<(string | null)[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [nodes, setNodes] = useState<AnyExplorerNode[]>([]);
  const [pathNodes, setPathNodes] = useState<ExplorerFolder[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [moveDialog, setMoveDialog] = useState<{
    node: AnyExplorerNode;
    targets: MoveTarget[];
    selectedParentId: string | null;
  } | null>(null);
  const { showError, showSuccess } = useToast();
  const { csrfToken } = useAdminAuth();
  const { confirm, prompt } = useConfirm();
  const historyIndexRef = React.useRef(-1);

  useEffect(() => {
    historyIndexRef.current = historyIndex;
  }, [historyIndex]);

  // Fetch nodes
  const fetchNodes = useCallback(
    async (parentId: string | null): Promise<void> => {
      setIsLoading(true);
      try {
        const res = await fetch(
          `/api/explorer?parentId=${parentId || ''}&path=true&_t=${Date.now()}`
        );
        const result = await res.json();
        if (result.success && result.data?.nodes) {
          setNodes(result.data.nodes);
          setPathNodes(result.data.path || []);
        }
      } catch (error) {
        console.error('[AdminExplorer] Fetch error:', error);
        showError('Gagal mengambil data explorer');
      } finally {
        setIsLoading(false);
      }
    },
    [showError]
  );

  // Antrean upload & kompresi — state, refs, dan serialisasi FFmpeg
  // (compressChainRef + currentParentIdRef) hidup di dalam hook.
  const { fileInputRef, isUploading, activeUploads, handleUploadFile, handleFileChange } =
    useExplorerUploadQueue({ currentParentId, fetchNodes, setNodes });

  useEffect(() => {
    Promise.resolve().then(() => {
      fetchNodes(currentParentId);
    });
  }, [currentParentId, fetchNodes]);

  // Navigation logic
  const navigateTo = useCallback((id: string | null, addToHistory = true) => {
    if (addToHistory) {
      setHistory((prev) => {
        const newHistory = prev.slice(0, (historyIndexRef.current ?? -1) + 1);
        newHistory.push(id);
        return newHistory;
      });
      setHistoryIndex((prev) => {
        historyIndexRef.current = prev + 1;
        return prev + 1;
      });
    }
    setCurrentParentId(id);
  }, []);

  const goBack = useCallback(() => {
    if (historyIndex > 0) {
      const newIndex = historyIndex - 1;
      setHistoryIndex(newIndex);
      setCurrentParentId(history[newIndex]);
    }
  }, [history, historyIndex]);

  // CRUD Handlers
  const handleCreateFolder = async () => {
    const name = await prompt({
      title: 'Buat folder baru',
      message: 'Beri nama untuk folder explorer baru.',
      placeholder: 'Nama folder',
      confirmText: 'Buat',
      maxLength: 80,
    });
    if (!name) return;

    try {
      const token = getWritableCsrfToken(csrfToken);
      const res = await fetch('/api/explorer', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-csrf-token': token,
        },
        body: JSON.stringify({
          name,
          type: 'folder',
          parentId: currentParentId,
        }),
      });
      if (res.ok) {
        const result = await res.json();
        const newFolder = result.data;
        showSuccess(`Folder "${name}" berhasil dibuat`);

        // Auto-navigate to the new folder
        if (newFolder && newFolder.id) {
          navigateTo(newFolder.id);
        } else {
          fetchNodes(currentParentId);
        }
      } else {
        showError('Gagal membuat folder');
      }
    } catch (err) {
      console.error(err);
      showError('Terjadi kesalahan sistem');
    }
  };

  const handleDeleteNode = async (node: AnyExplorerNode) => {
    const nodeLabel = getExplorerNodeDisplayName(node);
    const ok = await confirm({
      title: `Hapus ${node.type === 'folder' ? 'folder' : 'file'}?`,
      message:
        node.type === 'folder'
          ? `"${nodeLabel}" dan semua isi foldernya akan dihapus permanen dari D1 dan storage Explorer.`
          : `"${nodeLabel}" akan dihapus permanen dari D1 dan storage Explorer.`,
      confirmText: 'Hapus',
      cancelText: 'Batal',
      tone: 'danger',
    });
    if (!ok) return;

    try {
      const token = getWritableCsrfToken(csrfToken);
      const res = await fetch(`/api/explorer?id=${node.id}`, {
        method: 'DELETE',
        headers: {
          'x-csrf-token': token,
        },
      });
      if (res.ok) {
        showSuccess('Berhasil dihapus');
        fetchNodes(currentParentId);
      } else {
        showError('Gagal menghapus');
      }
    } catch (err) {
      console.error(err);
      showError('Terjadi kesalahan sistem');
    }
  };

  const handleRenameNode = async (node: AnyExplorerNode) => {
    const currentLabel = getExplorerNodeDisplayName(node);
    const name = await prompt({
      title: `Rename ${node.type === 'folder' ? 'folder' : 'file'}`,
      message:
        node.type === 'file'
          ? 'Nama file dan key storage Explorer akan disinkronkan.'
          : 'Nama folder di Explorer akan diperbarui.',
      defaultValue: currentLabel,
      placeholder: 'Nama baru',
      confirmText: 'Simpan',
      maxLength: 120,
      validate: (value) => {
        if (/[\\/]/.test(value)) return 'Nama tidak boleh berisi slash';
        return null;
      },
    });
    if (!name || name === currentLabel) return;

    try {
      const res = await fetch('/api/explorer', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-csrf-token': getWritableCsrfToken(csrfToken),
        },
        body: JSON.stringify({
          action: 'rename',
          id: node.id,
          name,
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Gagal rename');
      }

      showSuccess('Nama berhasil diperbarui');
      fetchNodes(currentParentId);
    } catch (error) {
      console.error(error);
      showError(error instanceof Error ? error.message : 'Gagal rename');
    }
  };

  const handleOpenMoveDialog = async (node: AnyExplorerNode) => {
    try {
      const res = await fetch(`/api/explorer?all=true&_t=${Date.now()}`);
      const result = await res.json();
      if (!res.ok || !result.success) {
        throw new Error(result.error || 'Gagal memuat daftar folder');
      }
      setMoveDialog({
        node,
        targets: buildMoveTargets(result.data.nodes || [], node),
        selectedParentId: node.parentId || null,
      });
    } catch (error) {
      console.error(error);
      showError(error instanceof Error ? error.message : 'Gagal membuka pemindahan');
    }
  };

  const handleSubmitMove = async () => {
    if (!moveDialog) return;

    try {
      const res = await fetch('/api/explorer', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-csrf-token': getWritableCsrfToken(csrfToken),
        },
        body: JSON.stringify({
          action: 'move',
          id: moveDialog.node.id,
          parentId: moveDialog.selectedParentId,
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Gagal memindahkan');
      }

      showSuccess('Item berhasil dipindahkan');
      setMoveDialog(null);
      fetchNodes(currentParentId);
    } catch (error) {
      console.error(error);
      showError(error instanceof Error ? error.message : 'Gagal memindahkan');
    }
  };

  // Filtered nodes
  const filteredNodes = useMemo(() => {
    return nodes.filter((node) =>
      getExplorerNodeDisplayName(node).toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [nodes, searchQuery]);

  const toolbarActions = (
    <div className="flex items-center gap-2">
      <AdminButton variant="primary" icon={<FolderPlus size={16} />} onClick={handleCreateFolder}>
        Folder Baru
      </AdminButton>
      <AdminButton
        variant="secondary"
        icon={isUploading ? <RefreshCw size={16} className="animate-spin" /> : <Upload size={16} />}
        onClick={handleUploadFile}
        disabled={isUploading}
      >
        {isUploading ? 'Uploading...' : 'Upload File'}
      </AdminButton>
      <AdminButton variant="ghost" onClick={() => fetchNodes(currentParentId)}>
        <RefreshCw size={16} className={isLoading ? 'animate-spin' : ''} />
      </AdminButton>
    </div>
  );

  return (
    <>
      <AdminHeader title="Explorer Manager" actions={toolbarActions} />
      <div className="flex-1 space-y-6 p-6">
        <div className="space-y-4">
          {/* Search & Breadcrumbs */}
          <ExplorerBreadcrumbs
            historyIndex={historyIndex}
            pathNodes={pathNodes}
            currentParentId={currentParentId}
            searchQuery={searchQuery}
            onSearchQueryChange={setSearchQuery}
            onGoBack={goBack}
            onNavigateTo={navigateTo}
          />

          {/* Content Table */}
          <ExplorerTable
            activeUploads={activeUploads}
            isLoading={isLoading}
            filteredNodes={filteredNodes}
            onNavigateTo={navigateTo}
            onRenameNode={handleRenameNode}
            onOpenMoveDialog={handleOpenMoveDialog}
            onDeleteNode={handleDeleteNode}
          />
        </div>
        {moveDialog && (
          <MoveDialog
            node={moveDialog.node}
            targets={moveDialog.targets}
            selectedParentId={moveDialog.selectedParentId}
            onChangeSelectedParentId={(parentId) =>
              setMoveDialog((current) =>
                current ? { ...current, selectedParentId: parentId } : null
              )
            }
            onClose={() => setMoveDialog(null)}
            onSubmit={handleSubmitMove}
          />
        )}
        {/* Hidden File Input */}
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileChange}
          className="hidden"
          multiple
          accept="image/*,video/*,application/pdf,text/*"
        />
      </div>
    </>
  );
}
