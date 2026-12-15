// Tabel isi folder Explorer (baris upload optimistis + daftar node).
// JSX dipindah apa adanya dari `AdminExplorerClient.tsx`.

import {
  Check,
  ChevronRight,
  File,
  Folder,
  FolderInput,
  Loader2,
  Pencil,
  Trash2,
  XCircle,
} from 'lucide-react';
import { m } from 'motion/react';
import { ExplorerFormatBadge } from '@/components/ui/ExplorerFormatBadge';
import { getExplorerActualFormat, getExplorerNodeDisplayName } from '@/lib/utils/explorerName';
import type { AnyExplorerNode } from '@/types/explorer';
import AdminLoading from '@/components/admin/AdminLoading';
import type { ActiveUpload } from './hooks/useExplorerUploadQueue';

interface ExplorerTableProps {
  activeUploads: Record<string, ActiveUpload>;
  isLoading: boolean;
  filteredNodes: AnyExplorerNode[];
  onNavigateTo: (id: string | null, addToHistory?: boolean) => void;
  onRenameNode: (node: AnyExplorerNode) => void;
  onOpenMoveDialog: (node: AnyExplorerNode) => void;
  onDeleteNode: (node: AnyExplorerNode) => void;
}

export function ExplorerTable({
  activeUploads,
  isLoading,
  filteredNodes,
  onNavigateTo,
  onRenameNode,
  onOpenMoveDialog,
  onDeleteNode,
}: ExplorerTableProps) {
  return (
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
              className="animate-in fade-in slide-in-from-left-2 border-l-2 border-l-blue-500 bg-blue-50/20 duration-300"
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
                        <File size={18} className="animate-pulse" />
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
                      className="h-full transition-all duration-300 ease-out"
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
                    className="flex cursor-pointer items-center gap-3 transition-colors group-hover:text-blue-600"
                    onClick={() => node.type === 'folder' && onNavigateTo(node.id)}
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
                      onClick={() => onRenameNode(node)}
                      className="inline-flex items-center justify-center rounded-lg p-2 text-gray-400 transition-all hover:bg-blue-50 hover:text-blue-600"
                      title="Rename"
                    >
                      <Pencil size={16} />
                    </button>
                    <button
                      onClick={() => onOpenMoveDialog(node)}
                      className="inline-flex items-center justify-center rounded-lg p-2 text-gray-400 transition-all hover:bg-emerald-50 hover:text-emerald-600"
                      title="Pindah"
                    >
                      <FolderInput size={16} />
                    </button>
                    <button
                      onClick={() => onDeleteNode(node)}
                      className="inline-flex items-center justify-center rounded-lg p-2 text-gray-400 transition-all hover:bg-red-50 hover:text-red-500"
                      title="Hapus"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
