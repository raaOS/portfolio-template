'use client';

import { useState } from 'react';
import dynamic from 'next/dynamic';
import { User, Compass } from 'lucide-react';
import { useAdminAuth } from '@/hooks/useAdminAuth';
import { useAdminContent } from '@/app/workspace/hooks/useAdminContent';
import ProfessionalSectionForm from '@/app/workspace/content/components/ProfessionalSectionForm';
import AdminLoading from '@/components/admin/AdminLoading';

const DesignPhilosophyForm = dynamic(
  () => import('@/components/admin/about/DesignPhilosophyForm'),
  { loading: () => <AdminLoading size="default" /> }
);

export default function ProfilePanel({
  variant = 'default',
}: {
  variant?: 'default' | 'canvas';
}) {
  const { csrfToken } = useAdminAuth();
  const { contentData, loading, error, projects, handleUpdateContent } = useAdminContent(csrfToken);

  const [activeSubTab, setActiveSubTab] = useState<'info' | 'philosophy'>('info');

  if (loading && !contentData) {
    return <AdminLoading size="default" />;
  }

  if (!contentData) {
    return (
      <div className="flex items-center justify-center py-8">
        <p className="text-red-600">Gagal memuat data profil.</p>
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

      <div className="flex gap-1 border-b border-zinc-200" role="tablist" aria-label="Bagian profil">
        <button
          type="button"
          role="tab"
          aria-selected={activeSubTab === 'info'}
          onClick={() => setActiveSubTab('info')}
          className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-zinc-900 ${
            activeSubTab === 'info'
              ? 'border-zinc-900 text-zinc-950'
              : 'border-transparent text-zinc-500 hover:border-zinc-300 hover:text-zinc-900'
          }`}
        >
          <User className="h-4 w-4" aria-hidden="true" />
          Info Utama &amp; Status
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeSubTab === 'philosophy'}
          onClick={() => setActiveSubTab('philosophy')}
          className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-zinc-900 ${
            activeSubTab === 'philosophy'
              ? 'border-zinc-900 text-zinc-950'
              : 'border-transparent text-zinc-500 hover:border-zinc-300 hover:text-zinc-900'
          }`}
        >
          <Compass className="h-4 w-4" aria-hidden="true" />
          Filosofi Desain
        </button>
      </div>

      <div className="min-h-[400px] w-full rounded-lg border border-gray-200 bg-white p-6">
        {activeSubTab === 'info' ? (
          <ProfessionalSectionForm
            data={contentData.professional}
            heroData={contentData.hero}
            projects={projects}
            onUpdate={handleUpdateContent}
            canvasMode={variant === 'canvas'}
            csrfToken={csrfToken}
          />
        ) : (
          <DesignPhilosophyForm />
        )}
      </div>
    </div>
  );
}
