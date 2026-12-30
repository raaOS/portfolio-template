'use client';

import { AlertCircle, RefreshCw } from 'lucide-react';
import { useAdminAuth } from '@/hooks/useAdminAuth';
import { useAdminContent } from '@/app/workspace/hooks/useAdminContent';
import HardSkillsManager from '@/app/workspace/content/components/HardSkillsManager';
import SoftSkillsSectionForm from '@/app/workspace/content/components/SoftSkillsSectionForm';
import AdminLoading from '@/components/admin/AdminLoading';

export default function SkillsPanel() {
  const { csrfToken } = useAdminAuth();
  const { contentData, loading, error, saveContent } = useAdminContent(csrfToken);

  if (loading && !contentData) {
    return (
      <div className="p-4 md:p-6">
        <AdminLoading size="default" />
      </div>
    );
  }

  if (!contentData) {
    return (
      <div className="p-4 md:p-6">
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-red-700"
        >
          <div className="flex items-center gap-2 text-xs font-semibold">
            <AlertCircle className="h-4 w-4 flex-shrink-0" aria-hidden="true" />
            <span>Gagal memuat data keahlian. Periksa koneksi lalu muat ulang halaman.</span>
          </div>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex h-8 min-h-0 min-w-0 cursor-pointer items-center gap-1.5 border-0 bg-transparent px-1 text-xs font-semibold text-red-700 transition-colors hover:text-red-900 focus-visible:underline"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Muat ulang</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="ws-modal-root mx-auto max-w-4xl space-y-10 p-4 md:p-6">
      <header className="space-y-1">
        <h2
          className="text-xl font-bold tracking-tight text-[#0D0D10]"
          title="Kelola keahlian teknis (Hard Skills) dan interpersonal (Soft Skills) yang tampil di tab Skillset pada jendela About Me serta panel Keahlian situs portofoliomu."
        >
          Keahlian
        </h2>
        <p className="sr-only">
          Kelola keahlian teknis (Hard Skills) dan interpersonal (Soft Skills) yang tampil di tab
          Skillset pada jendela About Me serta panel Keahlian situs portofoliomu.
        </p>
      </header>

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700"
        >
          <AlertCircle className="h-4 w-4 flex-shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {/* Bagian 1: Keahlian Teknis & Alat (urutan sama dengan tampilan publik) */}
      <HardSkillsManager />

      {/* Bagian 2: Keahlian Interpersonal */}
      <div className="border-t border-zinc-200 pt-8">
        <SoftSkillsSectionForm
          data={contentData.softSkills || {}}
          onUpdate={(data) => saveContent({ softSkills: data })}
        />
      </div>
    </div>
  );
}
