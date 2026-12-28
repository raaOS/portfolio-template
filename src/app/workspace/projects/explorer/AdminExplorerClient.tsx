// ═══════════════════════════════════════════════════════════════════
// SECTION MAP (AdminExplorerClient.tsx — Folder Project)
// Antrean upload & kompresi FFmpeg → hooks/useExplorerUploadQueue.ts
// File ini: navigasi folder/history, CRUD node, move dialog, list UI.
// ═══════════════════════════════════════════════════════════════════
'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Image from 'next/image';
import {
  Folder,
  File,
  FileText,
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
  ExternalLink,
  AlertTriangle,
  X,
} from 'lucide-react';
import { ExplorerFormatBadge } from '@/components/ui/ExplorerFormatBadge';
import { useToast } from '@/contexts/ToastContext';
import { getExplorerActualFormat, getExplorerNodeDisplayName } from '@/lib/utils/explorerName';
import { AnyExplorerNode, ExplorerFolder } from '@/types/explorer';
import { m } from 'motion/react';
import { useAdminAuth } from '@/hooks/useAdminAuth';
import { getWritableCsrfToken } from '@/lib/security/client-csrf';
import { useConfirm } from '@/components/admin/ConfirmDialog';
import AdminLoading from '@/components/admin/AdminLoading';
import MoveDialog, { type MoveTarget } from './components/MoveDialog';
import { useExplorerUploadQueue } from './hooks/useExplorerUploadQueue';

function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function AdminExplorerClient() {
  const [currentParentId, setCurrentParentId] = useState<string | null>(null);
  const [history, setHistory] = useState<(string | null)[]>([null]);
  const [historyIndex, setHistoryIndex] = useState(0);
  const [nodes, setNodes] = useState<AnyExplorerNode[]>([]);
  const [pathNodes, setPathNodes] = useState<ExplorerFolder[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busyNodeIds, setBusyNodeIds] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState('');
  const [isDragOver, setIsDragOver] = useState(false);
  const dragDepthRef = React.useRef(0);
  const [moveDialog, setMoveDialog] = useState<{
    node: AnyExplorerNode;
    targets: MoveTarget[];
    selectedParentId: string | null;
  } | null>(null);
  const [isMoving, setIsMoving] = useState(false);
  const { showError, showSuccess } = useToast();
  const { csrfToken } = useAdminAuth();
  const { confirm, prompt } = useConfirm();
  const historyIndexRef = React.useRef(0);
  const moveSeqRef = React.useRef(0);
  const fetchAbortRef = React.useRef<AbortController | null>(null);
  const fetchRequestIdRef = React.useRef(0);

  useEffect(() => {
    historyIndexRef.current = historyIndex;
  }, [historyIndex]);

  const fetchNodes = useCallback(
    async (parentId: string | null): Promise<void> => {
      fetchAbortRef.current?.abort();
      const controller = new AbortController();
      fetchAbortRef.current = controller;
      const requestId = ++fetchRequestIdRef.current;

      setIsLoading(true);
      setLoadError(null);
      try {
        const res = await fetch(
          `/api/explorer?parentId=${parentId || ''}&path=true&_t=${Date.now()}`,
          { signal: controller.signal }
        );
        const result = (await res.json().catch(() => null)) as {
          success?: boolean;
          error?: string;
          data?: { nodes?: AnyExplorerNode[]; path?: ExplorerFolder[] };
        } | null;
        if (controller.signal.aborted || requestId !== fetchRequestIdRef.current) return;
        if (!res.ok || !result?.success || !result.data?.nodes) {
          const msg =
            res.status === 401
              ? 'Sesi login berakhir. Login ulang lalu muat ulang halaman.'
              : result?.error || `Gagal memuat isi folder (HTTP ${res.status}).`;
          setLoadError(msg);
          showError(msg);
          return;
        }
        setNodes(result.data.nodes);
        setPathNodes(result.data.path || []);
      } catch (error) {
        if ((error as Error)?.name === 'AbortError' || requestId !== fetchRequestIdRef.current) {
          return;
        }
        console.error('[AdminExplorer] Fetch error:', error);
        const msg = 'Gagal mengambil data Folder Project. Periksa koneksi internet.';
        setLoadError(msg);
        showError(msg);
      } finally {
        if (requestId === fetchRequestIdRef.current && !controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    },
    [showError]
  );

  // Antrean upload & kompresi — state, refs, dan serialisasi FFmpeg hidup di hook ini.
  const {
    fileInputRef,
    isUploading,
    activeUploads,
    interruptedUploads,
    dismissInterruptedUploads,
    handleUploadFile,
    handleFileChange,
    processFiles,
  } = useExplorerUploadQueue({ currentParentId, fetchNodes, setNodes });

  useEffect(() => {
    Promise.resolve().then(() => {
      void fetchNodes(currentParentId);
    });
    return () => {
      fetchAbortRef.current?.abort();
    };
  }, [currentParentId, fetchNodes]);

  const navigateTo = useCallback((id: string | null, addToHistory = true) => {
    setCurrentParentId((current) => {
      if (id === current) return current;
      if (addToHistory) {
        const nextIndex = historyIndexRef.current + 1;
        historyIndexRef.current = nextIndex;
        setHistory((prev) => [...prev.slice(0, nextIndex), id]);
        setHistoryIndex(nextIndex);
      }
      return id;
    });
  }, []);

  const goBack = useCallback(() => {
    if (historyIndex > 0) {
      const newIndex = historyIndex - 1;
      historyIndexRef.current = newIndex;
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
        { id: null, label: 'Folder Utama (Root)' },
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

  const handleCreateFolder = async () => {
    const existingNames = new Set(
      nodes
        .filter((n) => n.type === 'folder')
        .map((n) => getExplorerNodeDisplayName(n).trim().toLowerCase())
    );
    const rawName = await prompt({
      title: 'Buat folder baru',
      message: 'Beri nama folder baru untuk mengelompokkan berkas proyek.',
      placeholder: 'Contoh: Brand Guidelines 2026',
      confirmText: 'Buat Folder',
      maxLength: 80,
      validate: (value) => {
        const trimmed = value.trim();
        if (!trimmed) return 'Nama folder tidak boleh kosong.';
        if (/[\\/]/.test(trimmed)) return 'Nama tidak boleh berisi karakter slash (/ atau \\).';
        if (existingNames.has(trimmed.toLowerCase())) {
          return 'Folder dengan nama ini sudah ada di lokasi ini.';
        }
        return null;
      },
    });
    const name = rawName?.trim();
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
        showSuccess(`Folder "${name}" berhasil dibuat.`);

        if (newFolder && newFolder.id) {
          navigateTo(newFolder.id);
        } else {
          void fetchNodes(currentParentId);
        }
      } else if (res.status === 401) {
        showError('Sesi login berakhir. Silakan login ulang di tab baru lalu coba lagi.');
      } else {
        showError('Gagal membuat folder.');
      }
    } catch (err) {
      console.error(err);
      showError('Terjadi kesalahan sistem saat membuat folder.');
    }
  };

  const handleDeleteNode = async (node: AnyExplorerNode) => {
    if (busyNodeIds.has(node.id)) return;
    const nodeLabel = getExplorerNodeDisplayName(node);
    const ok = await confirm({
      title: `Hapus ${node.type === 'folder' ? 'folder' : 'berkas'}?`,
      message:
        node.type === 'folder'
          ? `"${nodeLabel}" dan seluruh isinya akan dihapus permanen.`
          : `"${nodeLabel}" akan dihapus permanen dari Folder Project.`,
      confirmText: 'Hapus',
      cancelText: 'Batal',
      tone: 'danger',
    });
    if (!ok) return;

    setBusyNodeIds((prev) => new Set(prev).add(node.id));
    try {
      const token = getWritableCsrfToken(csrfToken);
      const res = await fetch(`/api/explorer?id=${node.id}`, {
        method: 'DELETE',
        headers: {
          'x-csrf-token': token,
        },
      });
      if (res.ok) {
        showSuccess(`"${nodeLabel}" berhasil dihapus.`);
        void fetchNodes(currentParentId);
      } else if (res.status === 401) {
        showError('Sesi login berakhir. Silakan login ulang di tab baru lalu coba lagi.');
      } else {
        showError('Gagal menghapus item.');
      }
    } catch (err) {
      console.error(err);
      showError('Terjadi kesalahan sistem saat menghapus.');
    } finally {
      setBusyNodeIds((prev) => {
        const next = new Set(prev);
        next.delete(node.id);
        return next;
      });
    }
  };

  const handleRenameNode = async (node: AnyExplorerNode) => {
    const currentLabel = getExplorerNodeDisplayName(node);
    const rawName = await prompt({
      title: `Ubah nama ${node.type === 'folder' ? 'folder' : 'berkas'}`,
      message: 'Masukkan nama baru yang rapi dan mudah dikenali pengunjung.',
      defaultValue: currentLabel,
      placeholder: 'Nama baru',
      confirmText: 'Simpan',
      maxLength: 120,
      validate: (value) => {
        const trimmed = value.trim();
        if (!trimmed) return 'Nama tidak boleh kosong.';
        if (/[\\/]/.test(trimmed)) return 'Nama tidak boleh berisi karakter slash (/ atau \\)';
        return null;
      },
    });
    const name = rawName?.trim();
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
        throw new Error(data.error || 'Gagal mengubah nama');
      }

      showSuccess('Nama berhasil diperbarui.');
      void fetchNodes(currentParentId);
    } catch (error) {
      console.error(error);
      showError(error instanceof Error ? error.message : 'Gagal mengubah nama');
    }
  };

  const handleOpenMoveDialog = async (node: AnyExplorerNode) => {
    const seq = ++moveSeqRef.current;
    try {
      const res = await fetch(`/api/explorer?all=true&_t=${Date.now()}`);
      const result = (await res.json().catch(() => null)) as {
        success?: boolean;
        error?: string;
        data?: { nodes?: AnyExplorerNode[] };
      } | null;
      if (seq !== moveSeqRef.current) return;
      if (!res.ok || !result?.success || !result.data) {
        throw new Error(
          res.status === 401
            ? 'Sesi login berakhir. Silakan login ulang di tab baru.'
            : result?.error || `Gagal memuat daftar folder (HTTP ${res.status})`
        );
      }
      setMoveDialog({
        node,
        targets: buildMoveTargets(result.data.nodes || [], node),
        selectedParentId: node.parentId || null,
      });
    } catch (error) {
      if (seq !== moveSeqRef.current) return;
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

      showSuccess('Item berhasil dipindahkan.');
      setMoveDialog(null);
      void fetchNodes(currentParentId);
    } catch (error) {
      console.error(error);
      showError(error instanceof Error ? error.message : 'Gagal memindahkan');
    } finally {
      setIsMoving(false);
    }
  };

  const filteredNodes = useMemo(() => {
    return nodes.filter((node) =>
      getExplorerNodeDisplayName(node).toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [nodes, searchQuery]);

  const folderCount = nodes.filter((n) => n.type === 'folder').length;
  const fileCount = nodes.length - folderCount;
  const activeUploadList = Object.values(activeUploads);

  const handleDragEnter = (e: React.DragEvent) => {
    if (!e.dataTransfer?.types?.includes('Files')) return;
    e.preventDefault();
    dragDepthRef.current += 1;
    setIsDragOver(true);
  };

  const handleDragOver = (e: React.DragEvent) => {
    if (!e.dataTransfer?.types?.includes('Files')) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
  };

  const handleDragLeave = (e: React.DragEvent) => {
    if (!e.dataTransfer?.types?.includes('Files')) return;
    e.preventDefault();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      setIsDragOver(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    dragDepthRef.current = 0;
    setIsDragOver(false);
    const dropped = Array.from(e.dataTransfer?.files || []);
    if (dropped.length > 0) {
      void processFiles(dropped);
    }
  };

  return (
    <div
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`ws-modal-root relative mx-auto max-w-5xl space-y-6 p-4 transition-colors md:p-6 ${
        isDragOver ? 'rounded-xl bg-[#1E45FB]/[0.03] ring-2 ring-dashed ring-[#1E45FB]' : ''
      }`}
    >
      {isDragOver && (
        <div className="pointer-events-none fixed inset-6 z-40 flex items-center justify-center rounded-xl border-2 border-dashed border-[#1E45FB] bg-white/85 backdrop-blur-sm">
          <div className="flex flex-col items-center gap-2 text-center">
            <Upload className="h-7 w-7 text-[#1E45FB]" aria-hidden="true" />
            <p className="text-sm font-bold text-[#0D0D10]">
              Lepaskan berkas untuk mengunggah ke folder ini
            </p>
            <p className="text-xs text-[#64646E]">
              Mendukung Gambar (JPG, PNG, WebP) dan dokumen PDF (maks 30 MB)
            </p>
          </div>
        </div>
      )}

      {/* Banner Recovery Pasca Crash / Restart OS */}
      {interruptedUploads.length > 0 && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-amber-900"
        >
          <div className="flex items-start gap-2 text-xs">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
            <span>
              Unggahan sebelumnya terhenti sebelum selesai (mis. tab tertutup atau perangkat
              restart): <strong>{interruptedUploads.join(', ')}</strong>. Silakan unggah ulang
              berkas tersebut — data yang sudah tersimpan tetap aman.
            </span>
          </div>
          <button
            type="button"
            onClick={dismissInterruptedUploads}
            aria-label="Tutup pemberitahuan unggahan terhenti"
            className="inline-flex h-7 w-7 min-h-0 min-w-0 cursor-pointer items-center justify-center border-0 bg-transparent text-amber-800 hover:text-amber-950 focus-visible:underline"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}
      {/* Header Halaman + Aksi Utama */}
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h2
              className="text-xl font-bold tracking-tight text-[#0D0D10]"
              title="Susun folder dan unggah gambar atau dokumen PDF yang tampil di jendela Finder desktop macOS."
            >
              Folder Project
            </h2>
            <span className="font-mono text-xs text-[#64646E]">
              {folderCount} folder · {fileCount} berkas
            </span>
          </div>
          <p
            className="sr-only"
            title="Susun folder dan unggah gambar atau dokumen PDF (presentasi, brand guidelines, katalog) yang tampil di jendela Finder desktop macOS. Dokumen PDF otomatis mendukung macOS Preview & Mode Buku 3D."
          >
            Susun folder dan unggah gambar atau dokumen PDF (presentasi, brand guidelines, katalog)
            yang tampil di jendela Finder desktop macOS. Dokumen PDF otomatis mendukung macOS
            Preview &amp; Mode Buku 3D.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <button
            type="button"
            onClick={() => void fetchNodes(currentParentId)}
            aria-label="Segarkan daftar folder"
            title="Segarkan"
            className="inline-flex h-9 w-8 min-h-0 min-w-0 cursor-pointer items-center justify-center border-0 bg-transparent text-[#0D0D10] transition-colors hover:text-[#1E45FB] focus-visible:underline"
          >
            <RefreshCw
              className={`h-4 w-4 ${isLoading ? 'animate-spin text-[#1E45FB]' : ''}`}
              aria-hidden="true"
            />
          </button>

          <button
            type="button"
            onClick={() => void handleCreateFolder()}
            className="inline-flex h-9 min-h-0 min-w-0 cursor-pointer items-center gap-1.5 border-0 bg-transparent px-0.5 text-xs font-semibold text-[#0D0D10] transition-colors hover:text-[#1E45FB] focus-visible:underline"
          >
            <FolderPlus className="h-4 w-4" aria-hidden="true" />
            <span>Folder Baru</span>
          </button>

          <button
            type="button"
            onClick={handleUploadFile}
            disabled={isUploading}
            className="inline-flex h-9 min-h-0 min-w-0 cursor-pointer items-center gap-1.5 rounded-md bg-[#1E45FB] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#1637D8] disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB]"
          >
            {isUploading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{isUploading ? 'Mengunggah...' : 'Unggah Gambar / PDF'}</span>
          </button>
        </div>
      </header>

      {/* Toolbar: Breadcrumb + Pencarian */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-y border-zinc-200 py-3">
        <nav aria-label="Lokasi folder saat ini" className="flex min-w-0 items-center gap-1.5 text-xs">
          <button
            type="button"
            onClick={goBack}
            disabled={historyIndex <= 0}
            aria-label="Kembali ke folder sebelumnya"
            title="Kembali"
            className="inline-flex h-7 w-7 min-h-0 min-w-0 cursor-pointer items-center justify-center border-0 bg-transparent text-[#0D0D10] transition-colors hover:text-[#1E45FB] disabled:cursor-not-allowed disabled:opacity-30 focus-visible:underline"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => navigateTo(null)}
            className={`inline-flex h-7 min-h-0 min-w-0 shrink-0 cursor-pointer items-center gap-1.5 border-0 bg-transparent px-0.5 text-xs transition-colors focus-visible:underline ${
              currentParentId === null
                ? 'font-bold text-[#1E45FB]'
                : 'font-semibold text-[#0D0D10] hover:text-[#1E45FB]'
            }`}
          >
            <Home className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Root</span>
          </button>

          {pathNodes.map((folder) => {
            const isCurrent = folder.id === currentParentId;
            return (
              <React.Fragment key={folder.id}>
                <ChevronRight className="h-3.5 w-3.5 shrink-0 text-zinc-300" aria-hidden="true" />
                <button
                  type="button"
                  onClick={() => navigateTo(folder.id)}
                  className={`inline-flex h-7 min-h-0 min-w-0 max-w-[160px] cursor-pointer items-center truncate border-0 bg-transparent px-0.5 text-xs transition-colors focus-visible:underline ${
                    isCurrent
                      ? 'font-bold text-[#1E45FB]'
                      : 'font-semibold text-[#0D0D10] hover:text-[#1E45FB]'
                  }`}
                >
                  {folder.name}
                </button>
              </React.Fragment>
            );
          })}
        </nav>

        <div className="relative w-full sm:w-64">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#64646E]"
            aria-hidden="true"
          />
          <input
            type="text"
            placeholder="Cari folder atau berkas..."
            aria-label="Cari folder atau berkas"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="h-9 w-full rounded-md border border-zinc-300 bg-white pl-9 pr-3 text-xs font-medium text-[#0D0D10] placeholder:text-[#64646E] transition-colors hover:border-[#0D0D10] focus:border-[#1E45FB] focus:outline-none"
          />
        </div>
      </div>

      {/* Antrean Unggah Aktif */}
      {activeUploadList.length > 0 && (
        <div className="space-y-2 border-b border-zinc-200 pb-4">
          {activeUploadList.map((upload) => (
            <div key={upload.id} className="space-y-1.5 py-1">
              <div className="flex items-center justify-between gap-3 text-xs">
                <div className="flex min-w-0 items-center gap-2">
                  {upload.status === 'success' ? (
                    <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
                  ) : upload.status === 'error' ? (
                    <XCircle className="h-3.5 w-3.5 shrink-0 text-red-600" aria-hidden="true" />
                  ) : (
                    <Loader2
                      className="h-3.5 w-3.5 shrink-0 animate-spin text-[#1E45FB]"
                      aria-hidden="true"
                    />
                  )}
                  <span className="truncate font-semibold text-[#0D0D10]">{upload.name}</span>
                </div>
                <span
                  className={`shrink-0 font-mono text-[11px] ${
                    upload.status === 'error'
                      ? 'font-semibold text-red-600'
                      : upload.status === 'success'
                        ? 'font-semibold text-emerald-700'
                        : 'text-[#64646E]'
                  }`}
                >
                  {upload.status === 'compressing'
                    ? `Mengompres ${upload.progress}%`
                    : upload.status === 'uploading'
                      ? `Mengunggah ${upload.progress}%`
                      : upload.status === 'registering'
                        ? 'Menyimpan...'
                        : upload.status === 'success'
                          ? 'Selesai'
                          : upload.error || 'Gagal'}
                </span>
              </div>
              <div className="h-1 w-full overflow-hidden rounded-full bg-zinc-200">
                <m.div
                  initial={{ width: 0 }}
                  animate={{ width: `${upload.progress}%` }}
                  style={{
                    backgroundColor:
                      upload.status === 'success'
                        ? '#059669'
                        : upload.status === 'error'
                          ? '#DC2626'
                          : '#1E45FB',
                  }}
                  className="h-full transition-[width] duration-300 ease-out"
                />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Daftar Folder & Berkas */}
      {isLoading ? (
        <div className="py-16">
          <AdminLoading size="default" />
        </div>
      ) : loadError ? (
        <div
          role="alert"
          className="flex flex-col items-center justify-center gap-3 rounded-lg border border-red-200 bg-red-50 px-6 py-12 text-center text-red-700"
        >
          <XCircle className="h-6 w-6" aria-hidden="true" />
          <p className="text-xs font-semibold">{loadError}</p>
          <button
            type="button"
            onClick={() => void fetchNodes(currentParentId)}
            className="inline-flex h-8 cursor-pointer items-center rounded-md bg-red-600 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-red-700"
          >
            Coba Lagi
          </button>
        </div>
      ) : filteredNodes.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 border-b border-zinc-200 py-14 text-center">
          <Folder className="h-7 w-7 text-zinc-400" aria-hidden="true" />
          <div className="space-y-1">
            <p className="text-sm font-bold text-[#0D0D10]">
              {searchQuery ? 'Tidak ada item yang cocok' : 'Folder ini masih kosong'}
            </p>
            <p className="text-xs text-[#64646E]">
              {searchQuery
                ? 'Coba kata kunci pencarian lain.'
                : 'Buat folder baru atau unggah gambar & dokumen PDF (maks 30 MB).'}
            </p>
          </div>
          {!searchQuery && (
            <div className="mt-1 flex flex-wrap items-center justify-center gap-4">
              <button
                type="button"
                onClick={handleUploadFile}
                disabled={isUploading}
                className="inline-flex h-9 min-h-0 min-w-0 cursor-pointer items-center gap-1.5 rounded-md bg-[#1E45FB] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#1637D8] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Unggah Gambar / PDF</span>
              </button>
              <button
                type="button"
                onClick={() => void handleCreateFolder()}
                className="inline-flex h-9 min-h-0 min-w-0 cursor-pointer items-center gap-1.5 border-0 bg-transparent px-1 text-xs font-semibold text-[#0D0D10] hover:text-[#1E45FB] focus-visible:underline"
              >
                <FolderPlus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Buat Folder</span>
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="divide-y divide-zinc-200 border-b border-zinc-200">
          {filteredNodes.map((node) => {
            const displayName = getExplorerNodeDisplayName(node);
            const isFolder = node.type === 'folder';
            const isImage = node.type === 'file' && node.fileType === 'image';
            const isPdf = node.type === 'file' && node.fileType === 'pdf';
            const format = node.type === 'file' ? getExplorerActualFormat(node) : null;

            return (
              <div
                key={node.id}
                className="group flex items-center justify-between gap-3 py-3 transition-colors"
              >
                {/* Kiri: Ikon/Thumbnail + Nama */}
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  {isFolder ? (
                    <button
                      type="button"
                      onClick={() => navigateTo(node.id)}
                      className="flex min-w-0 flex-1 min-h-0 cursor-pointer items-center gap-3 border-0 bg-transparent p-0 text-left focus-visible:underline"
                    >
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 text-[#0D0D10] transition-colors group-hover:text-[#1E45FB]">
                        <Folder className="h-4 w-4" aria-hidden="true" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-sm font-bold text-[#0D0D10] transition-colors group-hover:text-[#1E45FB]">
                            {displayName}
                          </span>
                          <ChevronRight
                            className="h-3.5 w-3.5 shrink-0 text-[#64646E] opacity-0 transition-opacity group-hover:opacity-100"
                            aria-hidden="true"
                          />
                        </div>
                        <span className="block font-mono text-[11px] text-[#64646E]">
                          Folder · {new Date(node.createdAt).toLocaleDateString('id-ID')}
                        </span>
                      </div>
                    </button>
                  ) : (
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <div className="relative flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-zinc-200 bg-zinc-50 text-[#0D0D10]">
                        {isImage && node.url ? (
                          <Image
                            src={node.url}
                            alt={displayName}
                            fill
                            sizes="36px"
                            className="object-cover"
                            unoptimized
                          />
                        ) : isPdf ? (
                          <FileText className="h-4 w-4 text-red-600" aria-hidden="true" />
                        ) : (
                          <File className="h-4 w-4 text-[#64646E]" aria-hidden="true" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="truncate text-sm font-semibold text-[#0D0D10]">
                            {displayName}
                          </span>
                          {format && <ExplorerFormatBadge format={format} />}
                        </div>
                        <span className="block font-mono text-[11px] text-[#64646E]">
                          {formatBytes(node.size)} ·{' '}
                          {new Date(node.createdAt).toLocaleDateString('id-ID')}
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Kanan: Aksi Borderless */}
                <div className="flex shrink-0 items-center gap-3">
                  {node.type === 'file' && node.url && (
                    <a
                      href={node.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Buka berkas di tab baru"
                      aria-label={`Buka ${displayName} di tab baru`}
                      className="inline-flex h-7 w-7 min-h-0 min-w-0 items-center justify-center text-[#0D0D10] transition-colors hover:text-[#1E45FB] focus-visible:underline"
                    >
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleRenameNode(node)}
                    title="Ubah nama"
                    aria-label={`Ubah nama ${displayName}`}
                    className="inline-flex h-7 w-7 min-h-0 min-w-0 cursor-pointer items-center justify-center border-0 bg-transparent text-[#0D0D10] transition-colors hover:text-[#1E45FB] focus-visible:underline"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleOpenMoveDialog(node)}
                    title="Pindahkan"
                    aria-label={`Pindahkan ${displayName}`}
                    className="inline-flex h-7 w-7 min-h-0 min-w-0 cursor-pointer items-center justify-center border-0 bg-transparent text-[#0D0D10] transition-colors hover:text-emerald-700 focus-visible:underline"
                  >
                    <FolderInput className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteNode(node)}
                    title="Hapus"
                    aria-label={`Hapus ${displayName}`}
                    className="inline-flex h-7 w-7 min-h-0 min-w-0 cursor-pointer items-center justify-center border-0 bg-transparent text-[#0D0D10] transition-colors hover:text-red-600 focus-visible:underline"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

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
          onSubmit={() => void handleSubmitMove()}
        />
      )}

      {/* Hidden File Input — Gambar & PDF (plus video/audio lama) */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        className="hidden"
        multiple
        accept="image/*,application/pdf,.pdf,video/*,audio/*"
      />
    </div>
  );
}
