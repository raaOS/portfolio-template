'use client';

import { useState } from 'react';
import { Image as ImageIcon, Monitor } from 'lucide-react';
import { useAdminAuth } from '@/hooks/useAdminAuth';
import { useAdminSystem } from '@/app/workspace/hooks/useAdminSystem';
import { useAdminContent } from '@/app/workspace/hooks/useAdminContent';
import WallpaperManager from '@/app/workspace/system/components/WallpaperManager';
import DesktopProjectsForm from '@/app/workspace/system/components/DesktopProjectsForm';
import AdminLoading from '@/components/admin/AdminLoading';

export default function AppearancePanel() {
  const { csrfToken } = useAdminAuth();
  const { systemData, loading, error, isPlaceholderData, handleUpdateSystem } =
    useAdminSystem(csrfToken);
  const { projects } = useAdminContent(csrfToken);

  const [activeSubTab, setActiveSubTab] = useState<'wallpaper' | 'desktop'>('wallpaper');

  if (loading && !systemData) return <AdminLoading size="default" />;

  if (!systemData) {
    return (
      <div className="flex items-center justify-center py-8">
        <p className="text-red-600">Gagal memuat data sistem.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-6">
      {error && (
        <div className="rounded border border-red-400 bg-red-100 px-4 py-3 text-red-700">
          {error}
        </div>
      )}

      <div className="flex gap-1 border-b border-zinc-200" role="tablist" aria-label="Pengaturan tampilan">
        <button
          type="button"
          role="tab"
          aria-selected={activeSubTab === 'wallpaper'}
          onClick={() => setActiveSubTab('wallpaper')}
          className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-zinc-900 ${
            activeSubTab === 'wallpaper'
              ? 'border-zinc-900 text-zinc-950'
              : 'border-transparent text-zinc-500 hover:border-zinc-300 hover:text-zinc-900'
          }`}
        >
          <ImageIcon className="h-4 w-4" aria-hidden="true" />
          Wallpaper &amp; Tema
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeSubTab === 'desktop'}
          onClick={() => setActiveSubTab('desktop')}
          className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-zinc-900 ${
            activeSubTab === 'desktop'
              ? 'border-zinc-900 text-zinc-950'
              : 'border-transparent text-zinc-500 hover:border-zinc-300 hover:text-zinc-900'
          }`}
        >
          <Monitor className="h-4 w-4" aria-hidden="true" />
          Ikon Desktop
        </button>
      </div>

      <div className="min-h-[400px] w-full rounded-xl border border-zinc-200 bg-white p-6">
        {activeSubTab === 'wallpaper' ? (
          <WallpaperManager
            data={systemData.wallpaperConfig}
            onUpdate={(data) => handleUpdateSystem({ wallpaperConfig: data })}
            isLoading={isPlaceholderData}
          />
        ) : (
          <DesktopProjectsForm
            projects={projects}
            data={systemData.desktopPreferences}
            onUpdate={(data) => handleUpdateSystem({ desktopPreferences: data })}
          />
        )}
      </div>
    </div>
  );
}
