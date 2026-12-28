'use client';

import { lazy, Suspense } from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { useAdminAuth } from '@/hooks/useAdminAuth';
import { useAdminSystem } from '@/app/workspace/hooks/useAdminSystem';
import { useActiveTemplate } from '@/app/workspace/desktop/useActiveTemplate';
import WallpaperManager from '@/app/workspace/system/components/WallpaperManager';
import AdminLoading from '@/components/admin/AdminLoading';

const SpatialModelManager = lazy(
  () => import('@/app/workspace/system/components/SpatialModelManager')
);

export default function AppearancePanel() {
  const { csrfToken } = useAdminAuth();
  const { viewTemplate } = useActiveTemplate();
  const { systemData, loading, error, isPlaceholderData, saveSystem, handleUpdateSystem } =
    useAdminSystem(csrfToken);

  const isSpatialView = viewTemplate === 'spatial-gallery';

  if (loading && !systemData) {
    return (
      <div className="p-4 md:p-6">
        <AdminLoading size="default" />
      </div>
    );
  }

  if (!systemData) {
    return (
      <div className="p-4 md:p-6">
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-red-700"
        >
          <div className="flex items-center gap-2 text-xs font-semibold">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Gagal memuat pengaturan tampilan. Periksa koneksi lalu muat ulang.</span>
          </div>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex h-8 min-h-0 min-w-0 cursor-pointer items-center gap-1.5 border-0 bg-transparent px-1 text-xs font-semibold text-red-700 hover:text-red-900 focus-visible:underline"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Muat ulang</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="ws-modal-root mx-auto max-w-5xl space-y-6 p-4 md:p-6">
      <header className="space-y-1">
        <h2
          className="text-xl font-bold tracking-tight text-[#0D0D10]"
          title={
            isSpatialView
              ? 'Ganti model 3D di tengah pameran silinder template Spatial Gallery (.glb atau preset bawaan).'
              : 'Atur gambar atau video latar belakang (wallpaper) yang tampil di layar utama desktop macOS portofoliomu.'
          }
        >
          {isSpatialView ? 'Objek 3D Spatial' : 'Wallpaper'}
        </h2>
        <p className="sr-only">
          {isSpatialView
            ? 'Ganti model 3D di tengah pameran silinder template Spatial Gallery (.glb atau preset bawaan).'
            : 'Atur gambar atau video latar belakang (wallpaper) yang tampil di layar utama desktop macOS portofoliomu.'}
        </p>
      </header>

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {isSpatialView ? (
        <Suspense fallback={<AdminLoading size="default" />}>
          <SpatialModelManager
            data={systemData.spatialGalleryConfig}
            onUpdate={(cfg) => handleUpdateSystem({ spatialGalleryConfig: cfg })}
            csrfToken={csrfToken}
            isLoading={isPlaceholderData}
          />
        </Suspense>
      ) : (
        <WallpaperManager
          data={systemData.wallpaperConfig}
          onUpdate={(data) => saveSystem({ wallpaperConfig: data })}
          isLoading={isPlaceholderData}
        />
      )}
    </div>
  );
}
