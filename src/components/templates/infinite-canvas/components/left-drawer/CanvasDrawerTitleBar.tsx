// Title bar macOS (traffic light) di `CanvasLeftDrawer`.
// JSX dipindah apa adanya dari `CanvasLeftDrawer.tsx`.

import React from 'react';
import { Minus, Plus, X } from 'lucide-react';

interface CanvasDrawerTitleBarProps {
  onClose: () => void;
  icon: React.ReactNode;
  title: string;
}

export function CanvasDrawerTitleBar({ onClose, icon, title }: CanvasDrawerTitleBarProps) {
  return (
    <div className="flex items-center justify-between px-4 py-3 border-b border-black/10 dark:border-white/10 bg-gray-100/90 dark:bg-neutral-800/90 backdrop-blur-md select-none shrink-0">
      {/* macOS Window Title Bar */}
      <div className="group/traffic flex items-center gap-[7px] shrink-0">
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup panel"
          style={{ width: 12, height: 12, minWidth: 12, minHeight: 12, maxWidth: 12, maxHeight: 12 }}
          className="relative p-0 m-0 border-0 rounded-full bg-[#FF5F57] hover:brightness-95 active:brightness-90 flex items-center justify-center cursor-pointer outline-none ring-1 ring-black/15 shrink-0"
        >
          <X className="w-2 h-2 text-black/60 opacity-0 group-hover/traffic:opacity-100 transition-opacity stroke-[3]" />
        </button>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup panel"
          style={{ width: 12, height: 12, minWidth: 12, minHeight: 12, maxWidth: 12, maxHeight: 12 }}
          className="relative p-0 m-0 border-0 rounded-full bg-[#FEBC2E] hover:brightness-95 active:brightness-90 flex items-center justify-center cursor-pointer outline-none ring-1 ring-black/15 shrink-0"
        >
          <Minus className="w-2 h-2 text-black/60 opacity-0 group-hover/traffic:opacity-100 transition-opacity stroke-[3]" />
        </button>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup panel"
          style={{ width: 12, height: 12, minWidth: 12, minHeight: 12, maxWidth: 12, maxHeight: 12 }}
          className="relative p-0 m-0 border-0 rounded-full bg-[#28C840] hover:brightness-95 active:brightness-90 flex items-center justify-center cursor-pointer outline-none ring-1 ring-black/15 shrink-0"
        >
          <Plus className="w-2 h-2 text-black/60 opacity-0 group-hover/traffic:opacity-100 transition-opacity stroke-[3]" />
        </button>
        <div className="ml-2.5 flex items-center gap-2">
          {icon}
          <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-200">
            {title}
          </span>
        </div>
      </div>

      <button
        type="button"
        onClick={onClose}
        className="p-1.5 rounded-lg text-neutral-500 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-200/60 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
        title="Tutup (Esc)"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
