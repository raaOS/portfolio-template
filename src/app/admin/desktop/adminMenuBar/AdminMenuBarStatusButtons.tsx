// Tombol status kanan menubar admin (DB, network, uploads, waktu, aksi).
// JSX dipindah apa adanya dari `AdminMenuBar.tsx`.

import React from 'react';
import { CloudUpload, Database, Eye, LogOut, Settings, Wifi } from 'lucide-react';

export type OpenPopout = 'db' | 'net' | 'settings' | 'uploads' | null;

interface AdminMenuBarStatusButtonsProps {
  openPopout: OpenPopout;
  onToggle: (which: Exclude<OpenPopout, null>) => void;
  dbAnchorRef: React.RefObject<HTMLButtonElement | null>;
  netAnchorRef: React.RefObject<HTMLButtonElement | null>;
  uploadsAnchorRef: React.RefObject<HTMLButtonElement | null>;
  settingsAnchorRef: React.RefObject<HTMLButtonElement | null>;
  dbColorClass: string;
  netColorClass: string;
  cloudIconColorClass: string;
  uploadTooltip: string;
  taskCount: number;
  completedUploadCount: number;
  totalUploadCount: number;
  erroredUploadCount: number;
  inFlightUploadProgress: number;
  hasActiveUploads: boolean;
  time: string;
  onShowWebsite: () => void;
  onLogout: () => void;
}

export function AdminMenuBarStatusButtons({
  openPopout,
  onToggle,
  dbAnchorRef,
  netAnchorRef,
  uploadsAnchorRef,
  settingsAnchorRef,
  dbColorClass,
  netColorClass,
  cloudIconColorClass,
  uploadTooltip,
  taskCount,
  completedUploadCount,
  totalUploadCount,
  erroredUploadCount,
  inFlightUploadProgress,
  hasActiveUploads,
  time,
  onShowWebsite,
  onLogout,
}: AdminMenuBarStatusButtonsProps) {
  return (
    <>
      <button
        ref={dbAnchorRef}
        type="button"
        onClick={() => onToggle('db')}
        className={`admin-menubar-status-btn ${
          openPopout === 'db' ? 'admin-menubar-status-btn-active' : ''
        }`}
        title="Cloudflare D1 status"
        aria-label="Cloudflare D1 status"
        aria-expanded={openPopout === 'db'}
      >
        <Database className={`h-3.5 w-3.5 transition-colors ${dbColorClass}`} />
      </button>

      <button
        ref={netAnchorRef}
        type="button"
        onClick={() => onToggle('net')}
        className={`admin-menubar-status-btn ${
          openPopout === 'net' ? 'admin-menubar-status-btn-active' : ''
        }`}
        title="Network status"
        aria-label="Network status"
        aria-expanded={openPopout === 'net'}
      >
        <Wifi className={`h-3.5 w-3.5 transition-colors ${netColorClass}`} />
      </button>

      <button
        ref={uploadsAnchorRef}
        type="button"
        onClick={() => onToggle('uploads')}
        className={`admin-menubar-status-btn relative ${cloudIconColorClass} ${
          openPopout === 'uploads' ? 'admin-menubar-status-btn-active' : ''
        }`}
        title={uploadTooltip || 'Background uploads — tidak ada task aktif'}
        aria-label={
          taskCount === 0
            ? 'Background uploads, no active tasks. Click to view panel.'
            : `Uploads ${completedUploadCount} of ${totalUploadCount} complete${
                erroredUploadCount > 0 ? `, ${erroredUploadCount} failed` : ''
              }, ${inFlightUploadProgress} percent average. Click to view details.`
        }
        aria-expanded={openPopout === 'uploads'}
      >
        <CloudUpload className={`h-3.5 w-3.5 ${hasActiveUploads ? 'animate-pulse' : ''}`} />
        {erroredUploadCount > 0 && (
          <span
            className="absolute right-0.5 top-0.5 h-1.5 w-1.5 rounded-full bg-rose-500 ring-1 ring-white"
            aria-hidden="true"
          />
        )}
      </button>

      <span className="admin-menubar-time">{time}</span>

      <button onClick={onShowWebsite} className="admin-menubar-btn" title="Lihat Website">
        <Eye className="h-3.5 w-3.5" />
      </button>
      <button
        ref={settingsAnchorRef}
        type="button"
        onClick={() => onToggle('settings')}
        className={`admin-menubar-btn ${
          openPopout === 'settings' ? 'admin-menubar-status-btn-active' : ''
        }`}
        title="Pengaturan"
      >
        <Settings className="h-3.5 w-3.5" />
      </button>

      <button
        onClick={onLogout}
        className="admin-menubar-btn admin-menubar-btn-danger"
        title="Logout"
      >
        <LogOut className="h-3.5 w-3.5" />
      </button>
    </>
  );
}
