// ═══════════════════════════════════════════════════════════════════
// SECTION MAP (AdminExplorerClient.tsx)
// Antrean upload & kompresi FFmpeg → hooks/useExplorerUploadQueue.ts
// File ini: navigasi folder/history, CRUD node, move dialog, JSX table.
// ═══════════════════════════════════════════════════════════════════
'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Folder,
  File,
  Trash2,
  ChevronRight,
  ChevronLeft,
  RefreshCw,
  Search,
  Home,
  FolderPlus,
  Upload,
  Check,
  Loader2,
  XCircle,
  Pencil,
  FolderInput,
} from 'lucide-react';
import { AdminHeader } from '../../components/components/AdminHeader';
import { ExplorerFormatBadge } from '@/components/ui/ExplorerFormatBadge';
import { useToast } from '@/contexts/ToastContext';
import { getExplorerActualFormat, getExplorerNodeDisplayName } from '@/lib/utils/explorerName';
import { AnyExplorerNode, ExplorerFolder } from '@/types/explorer';
import AdminButton from '@/app/workspace/components/AdminButton';
import { m } from 'motion/react';
import { useAdminAuth } from '@/hooks/useAdminAuth';
import { getWritableCsrfToken } from '@/lib/security/client-csrf';
import { useConfirm } from '@/components/admin/ConfirmDialog';
import AdminLoading from '@/components/admin/AdminLoading';
import MoveDialog, { type MoveTarget } from './components/MoveDialog';
import { useExplorerUploadQueue } from './hooks/useExplorerUploadQueue';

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
  const [isMoving, setIsMoving] = useState(false);
  const { showError, showSuccess } = useToast();
  const { csrfToken } = useAdminAuth();
  const { confirm, prompt } = useConfirm();
  const historyIndexRef = React.useRef(-1);
  const fetchAbortRef = React.useRef<AbortController | null>(null);
  const fetchRequestIdRef = React.useRef(0);

  useEffect(() => {
    historyIndexRef.current = historyIndex;
  }, [historyIndex]);

  // Fetch nodes
  const fetchNodes = useCallback(
    async (parentId: string | null): Promise<void> => {
      fetchAbortRef.current?.abort();
      const controller = new AbortController();
      fetchAbortRef.current = controller;
      const requestId = ++fetchRequestIdRef.current;

      setIsLoading(true);
      try {
        const res = await fetch(
          `/api/explorer?parentId=${parentId || ''}&path=true&_t=${Date.now()}`,
          { signal: controller.signal }
        );
        const result = await res.json();
        if (controller.signal.aborted || requestId !== fetchRequestIdRef.current) return;
        if (result.success && result.data?.nodes) {
          setNodes(result.data.nodes);
          setPathNodes(result.data.path || []);
        }
      } catch (error) {
        if ((error as Error)?.name === 'AbortError' || requestId !== fetchRequestIdRef.current) {
          return;
        }
        console.error('[AdminExplorer] Fetch error:', error);
        showError('Gagal mengambil data explorer');
      } finally {
        if (requestId === fetchRequestIdRef.current && !controller.signal.aborted) {
          setIsLoading(false);
        }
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
      void fetchNodes(currentParentId);
    });
    return () => {
      fetchAbortRef.current?.abort();
    };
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

  const buildMoveTargets = useCallback(
    (allNodes: AnyExplorerNode[], nodeToMove: AnyExplorerNode) => {
      const folders = allNodes.filter((node): node is ExplorerFolder => node.type === 'folder');
      const folderMap = new Map(folders.map((folder) => [folder.id, folder]));

      const isDescendant = (folderId: string) => {
        let current = folderMap.get(folderId);
        let depth = 0;
        while (current && depth < 100) {
          if (current.parentId === nodeToMove.id) return true;
          current = current.parentId ? folderMap.get(current.parentId) : undefined;
          depth++;
        }
        return false;
      };

      const labelFor = (folder: ExplorerFolder) => {
        const parts = [folder.name];
        let current = folder.parentId ? folderMap.get(folder.parentId) : undefined;
        let depth = 0;
        while (current && depth < 100) {
          parts.unshift(current.name);
          current = current.parentId ? folderMap.get(current.parentId) : undefined;
          depth++;
        }
        return parts.join(' / ');
      };

      return [
        { id: null, label: 'Root' },
        ...folders
          .filter((folder) => {
            if (folder.id === nodeToMove.id) return false;
            if (nodeToMove.type === 'folder' && isDescendant(folder.id)) return false;
            return true;
          })
          .map((folder) => ({ id: folder.id, label: labelFor(folder) }))
          .sort((a, b) => a.label.localeCompare(b.label)),
      ];
    },
    []
  );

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
    if (!moveDialog || isMoving) return;

    setIsMoving(true);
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
      void fetchNodes(currentParentId);
    } catch (error) {
      console.error(error);
      showError(error instanceof Error ? error.message : 'Gagal memindahkan');
    } finally {
      setIsMoving(false);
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
      <AdminButton
        variant="ghost"
        onClick={() => fetchNodes(currentParentId)}
        aria-label="Segarkan daftar explorer"
      >
        <RefreshCw size={16} className={isLoading ? 'animate-spin' : ''} aria-hidden="true" />
      </AdminButton>
    </div>
  );

  return (
    <>
      <AdminHeader title="Explorer Manager" actions={toolbarActions} />
      <div className="flex-1 space-y-6 p-6">
        <div className="space-y-4">
          {/* Search & Breadcrumbs */}
          <div className="flex flex-col justify-between gap-4 rounded-lg border border-gray-100 bg-white p-4 shadow-sm sm:flex-row sm:items-center">
            <div className="flex items-center gap-2 overflow-hidden text-sm text-gray-500">
              <button
                type="button"
                onClick={goBack}
                disabled={historyIndex <= 0}
                aria-label="Kembali ke folder sebelumnya"
                title="Kembali"
                className="inline-flex items-center justify-center rounded-md p-1.5 transition-colors hover:bg-gray-100 disabled:opacity-30"
              >
                <ChevronLeft size={16} aria-hidden="true" />
              </button>
              <button
                onClick={() => navigateTo(null)}
                className="flex shrink-0 items-center gap-1.5 transition-colors hover:text-blue-600"
              >
                <Home size={14} /> Root
              </button>
              {pathNodes.map((folder) => (
                <React.Fragment key={folder.id}>
                  <ChevronRight size={14} className="text-gray-300" />
                  <button
                    onClick={() => navigateTo(folder.id)}
                    className={`truncate transition-colors hover:text-blue-600 ${
                      folder.id === currentParentId ? 'font-medium text-gray-900' : ''
                    }`}
                  >
                    {folder.name}
                  </button>
                </React.Fragment>
              ))}
            </div>

            <div className="relative">
              <Search
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                size={16}
              />
              <input
                type="text"
                placeholder="Cari folder atau file..."
                className="w-full rounded-lg border border-gray-100 bg-gray-50 py-2 pl-10 pr-4 text-sm transition focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 sm:w-64"
                value={searchQuery} aria-label="Cari folder atau file"
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </div>

          {/* Content Table */}
          <div className="overflow-x-auto rounded-lg border border-gray-100 bg-white shadow-sm">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                    Item
                  </th>
                  <th className="px-6 py-3 text-center text-xs font-medium uppercase tracking-wider text-gray-500">
                    Type
                  </th>
                  <th className="px-6 py-3 text-center text-xs font-medium uppercase tracking-wider text-gray-500">
                    Date Created
                  </th>
                  <th className="px-6 py-4 text-right text-xs font-medium uppercase tracking-wider text-gray-500">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 bg-white">
                {/* Optimistic Upload Rows */}
                {Object.values(activeUploads).map((upload) => (
                  <tr
                    key={upload.id}
                    className="animate-in motion-reduce:animate-none fade-in slide-in-from-left-2 border-l-2 border-l-blue-500 bg-blue-50/20 duration-300"
                  >
                    <td className="whitespace-nowrap px-6 py-4">
                      <div className="flex max-w-xs flex-col gap-2">
                        <div className="flex items-center gap-3">
                          <div
                            className={`rounded-lg p-2 ${upload.status === 'success' ? 'bg-green-100 text-green-600' : upload.status === 'error' ? 'bg-red-100 text-red-600' : 'bg-blue-100 text-blue-600'}`}
                          >
                            {upload.status === 'success' ? (
                              <Check size={18} />
                            ) : upload.status === 'error' ? (
                              <XCircle size={18} />
                            ) : (
                              <File size={18} className="" />
                            )}
                          </div>
                          <div className="flex min-w-0 flex-col">
                            <span className="truncate text-sm font-semibold text-gray-900">
                              {upload.name}
                            </span>
                            <span
                              className={`text-[10px] ${upload.status === 'error' ? 'font-medium text-red-500' : 'text-gray-400'}`}
                            >
                              {upload.status === 'compressing'
                                ? `Optimizing video... ${upload.progress}%`
                                : upload.status === 'uploading'
                                  ? `Uploading... ${upload.progress}%`
                                  : upload.status === 'registering'
                                    ? 'Mendaftarkan file...'
                                    : upload.status === 'success'
                                      ? 'Selesai!'
                                      : upload.error}
                            </span>
                          </div>
                        </div>
                        {/* Progress Bar Container */}
                        <div className="h-1 w-full overflow-hidden rounded-full bg-gray-200">
                          <m.div
                            initial={{ width: 0 }}
                            animate={{
                              width: `${upload.progress}%`,
                            }}
                            style={{
                              backgroundColor:
                                upload.status === 'success'
                                  ? '#10b981'
                                  : upload.status === 'error'
                                    ? '#ef4444'
                                    : '#3b82f6',
                            }}
                            className="h-full transition-[width] duration-300 ease-out"
                          />
                        </div>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 text-center">
                      <div className="inline-flex items-center gap-1.5 rounded-full bg-blue-100 px-2.5 py-1 text-[10px] font-bold uppercase text-blue-700">
                        {(upload.status === 'uploading' || upload.status === 'compressing') && (
                          <Loader2 size={10} className="animate-spin" />
                        )}
                        {upload.status === 'success' ? 'COMPLETE' : 'PENDING'}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 text-center font-mono text-xs italic text-gray-500">
                      uploading...
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 text-right">
                      <div className="flex items-center justify-end">
                        {upload.status === 'uploading' || upload.status === 'compressing' ? (
                          <Loader2 size={16} className="animate-spin text-blue-400 opacity-50" />
                        ) : upload.status === 'success' ? (
                          <Check size={16} className="text-green-500" />
                        ) : upload.status === 'error' ? (
                          <XCircle size={16} className="text-red-500" />
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
                {isLoading ? (
                  <tr>
                    <td colSpan={4} className="px-6 py-20 text-center">
                      <AdminLoading size="page" />
                    </td>
                  </tr>
                ) : filteredNodes.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-6 py-20 text-center">
                      <div className="flex flex-col items-center gap-3 text-gray-400">
                        <Folder size={48} strokeWidth={1} />
                        <p className="text-sm font-medium">Folder ini kosong</p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredNodes.map((node) => (
                    <tr key={node.id} className="group transition-colors hover:bg-gray-50">
                      <td className="whitespace-nowrap px-6 py-4">
                        <div
                          role="button"
                          tabIndex={node.type === 'folder' ? 0 : -1}
                          aria-disabled={node.type !== 'folder'}
                          className="flex cursor-pointer items-center gap-3 transition-colors group-hover:text-blue-600 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-blue-600"
                          onClick={() => node.type === 'folder' && navigateTo(node.id)}
                          onKeyDown={(event) => {
                            if (
                              (event.key === 'Enter' || event.key === ' ') &&
                              node.type === 'folder'
                            ) {
                              event.preventDefault();
                              navigateTo(node.id);
                            }
                          }}
                        >
                          <div
                            className={`rounded-lg p-2 ${node.type === 'folder' ? 'bg-blue-50 text-blue-500' : 'bg-gray-50 text-gray-500'}`}
                          >
                            {node.type === 'folder' ? <Folder size={18} /> : <File size={18} />}
                          </div>
                          <div className="min-w-0">
                            <div className="flex min-w-0 items-center gap-2">
                              <span className="truncate text-sm font-medium">
                                {getExplorerNodeDisplayName(node)}
                              </span>
                              {node.type === 'file' && (
                                <ExplorerFormatBadge format={getExplorerActualFormat(node)} />
                              )}
                            </div>
                          </div>
                          {node.type === 'folder' && (
                            <ChevronRight
                              size={14}
                              className="text-gray-300 opacity-0 transition-opacity group-hover:opacity-100"
                            />
                          )}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-6 py-4 text-center">
                        <span className="rounded-full bg-gray-100 px-2.5 py-1 text-[10px] font-bold uppercase text-gray-600">
                          {node.type}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-6 py-4 text-center font-mono text-xs text-gray-500">
                        {new Date(node.createdAt).toLocaleDateString()}
                      </td>
                      <td className="whitespace-nowrap px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => handleRenameNode(node)}
                            className="inline-flex items-center justify-center rounded-lg p-2 text-gray-400 transition hover:bg-blue-50 hover:text-blue-600"
                            title="Rename"
                            aria-label={`Ubah nama ${getExplorerNodeDisplayName(node)}`}
                          >
                            <Pencil size={16} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenMoveDialog(node)}
                            className="inline-flex items-center justify-center rounded-lg p-2 text-gray-400 transition hover:bg-emerald-50 hover:text-emerald-600"
                            title="Pindah"
                            aria-label={`Pindahkan ${getExplorerNodeDisplayName(node)}`}
                          >
                            <FolderInput size={16} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteNode(node)}
                            className="inline-flex items-center justify-center rounded-lg p-2 text-gray-400 transition hover:bg-red-50 hover:text-red-500"
                            title="Hapus"
                            aria-label={`Hapus ${getExplorerNodeDisplayName(node)}`}
                          >
                            <Trash2 size={16} aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
        {moveDialog && (
          <MoveDialog
            node={moveDialog.node}
            targets={moveDialog.targets}
            selectedParentId={moveDialog.selectedParentId}
            isSubmitting={isMoving}
            onChangeSelectedParentId={(parentId) =>
              setMoveDialog((current) =>
                current ? { ...current, selectedParentId: parentId } : null
              )
            }
            onClose={() => {
              if (!isMoving) setMoveDialog(null);
            }}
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
          accept="image/*,video/*,audio/*"
        />
      </div>
    </>
  );
}
