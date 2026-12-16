/**
 * Admin Loading — Komponen loading state untuk halaman Workspace.
 *
 * @module components/admin/AdminLoading
 */
import React from 'react';
import { Loader2 } from 'lucide-react';

interface AdminLoadingProps {
  /** Pesan yang muncul di samping spinner. Default "Memuat data". */
  label?: string;
  size?: 'inline' | 'default' | 'page';
  className?: string;
}

const sizeMap = {
  inline: { wrapper: 'py-6', icon: 'w-4 h-4', text: 'text-sm' },
  default: { wrapper: 'py-12', icon: 'w-5 h-5', text: 'text-sm' },
  page: { wrapper: 'py-24', icon: 'w-5 h-5', text: 'text-sm' },
} as const;

export default function AdminLoading({
  label = 'Memuat data',
  size = 'default',
  className = '',
}: AdminLoadingProps) {
  const cls = sizeMap[size];

  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex items-center justify-center gap-2.5 text-zinc-500 ${cls.wrapper} ${className}`}
    >
      <Loader2
        className={`${cls.icon} animate-spin text-zinc-400 motion-reduce:animate-none`}
        aria-hidden="true"
      />
      <span className={`${cls.text} font-medium tracking-tight`}>{label}…</span>
    </div>
  );
}
