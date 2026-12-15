// Baris breadcrumb + kotak pencarian di `AdminExplorerClient`.
// JSX dipindah apa adanya dari `AdminExplorerClient.tsx`.

import React from 'react';
import { ChevronLeft, ChevronRight, Home, Search } from 'lucide-react';
import type { ExplorerFolder } from '@/types/explorer';

interface ExplorerBreadcrumbsProps {
  historyIndex: number;
  pathNodes: ExplorerFolder[];
  currentParentId: string | null;
  searchQuery: string;
  onSearchQueryChange: (value: string) => void;
  onGoBack: () => void;
  onNavigateTo: (id: string | null, addToHistory?: boolean) => void;
}

export function ExplorerBreadcrumbs({
  historyIndex,
  pathNodes,
  currentParentId,
  searchQuery,
  onSearchQueryChange,
  onGoBack,
  onNavigateTo,
}: ExplorerBreadcrumbsProps) {
  return (
    <div className="flex flex-col justify-between gap-4 rounded-lg border border-gray-100 bg-white p-4 shadow-sm sm:flex-row sm:items-center">
      <div className="flex items-center gap-2 overflow-hidden text-sm text-gray-500">
        <button
          onClick={onGoBack}
          disabled={historyIndex <= 0}
          className="inline-flex items-center justify-center rounded-md p-1.5 transition-colors hover:bg-gray-100 disabled:opacity-30"
        >
          <ChevronLeft size={16} />
        </button>
        <button
          onClick={() => onNavigateTo(null)}
          className="flex shrink-0 items-center gap-1.5 transition-colors hover:text-blue-600"
        >
          <Home size={14} /> Root
        </button>
        {pathNodes.map((folder) => (
          <React.Fragment key={folder.id}>
            <ChevronRight size={14} className="text-gray-300" />
            <button
              onClick={() => onNavigateTo(folder.id)}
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
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
        <input
          type="text"
          placeholder="Cari folder atau file..."
          className="w-full rounded-lg border border-gray-100 bg-gray-50 py-2 pl-10 pr-4 text-sm transition-all focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 sm:w-64"
          value={searchQuery}
          onChange={(e) => onSearchQueryChange(e.target.value)}
        />
      </div>
    </div>
  );
}
