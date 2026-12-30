'use client';

import { AlertCircle, RefreshCw } from 'lucide-react';
import { useAdminAuth } from '@/hooks/useAdminAuth';
import { useAdminSystem } from '@/app/workspace/hooks/useAdminSystem';
import { useAdminContent } from '@/app/workspace/hooks/useAdminContent';
import DesktopLayoutStudio from '@/app/workspace/system/components/DesktopLayoutStudio';
import AdminLoading from '@/components/admin/AdminLoading';

export default function DesktopIconsPanel() {
  const { csrfToken } = useAdminAuth();
  const { systemData, loading, error, saveSystem } = useAdminSystem(csrfToken);
  const { projects } = useAdminContent(csrfToken);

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
            <span>Gagal memuat tata letak desktop. Periksa koneksi lalu muat ulang.</span>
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
    <div className="ws-modal-root mx-auto max-w-6xl space-y-5 p-4 md:p-6">
      <header className="space-y-1">
        <h2
          className="text-xl font-bold tracking-tight text-[#0D0D10]"
          title="Atur posisi, ukuran, dan tumpukan ikon Showcase, catatan tempel, serta jendela About Me langsung di pratinjau desktop macOS. Halaman publik berjalan murni sebagai tampilan pengunjung."
        >
          Tata Letak Desktop
        </h2>
        <p className="sr-only">
          Atur posisi, ukuran, dan tumpukan ikon Showcase, catatan tempel, serta jendela About Me
          langsung di pratinjau desktop macOS. Halaman publik berjalan murni sebagai tampilan
          pengunjung.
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

      <DesktopLayoutStudio
        projects={projects}
        data={systemData.desktopPreferences}
        wallpaperConfig={systemData.wallpaperConfig}
        dockConfig={systemData.dockConfig}
        windowPreferences={systemData.windowPreferences}
        heroTitle={systemData.hero?.title}
        heroName={systemData.hero?.name}
        heroRole={systemData.hero?.role}
        csrfToken={csrfToken}
        onSaveAbout={saveSystem}
      />
    </div>
  );
}
