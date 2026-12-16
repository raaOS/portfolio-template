'use client';

import { useState } from 'react';
import { Brain, Settings } from 'lucide-react';
import { useAdminAuth } from '@/hooks/useAdminAuth';
import { useAdminContent } from '@/app/workspace/hooks/useAdminContent';
import SoftSkillsSectionForm from '@/app/workspace/content/components/SoftSkillsSectionForm';
import HardSkillsManager from '@/app/workspace/content/components/HardSkillsManager';
import AdminLoading from '@/components/admin/AdminLoading';

export default function SkillsPanel() {
  const { csrfToken } = useAdminAuth();
  const { contentData, loading, error, handleUpdateContent } = useAdminContent(csrfToken);

  const [activeSubTab, setActiveSubTab] = useState<'soft' | 'hard'>('soft');

  if (loading && !contentData) return <AdminLoading size="default" />;

  if (!contentData) {
    return (
      <div className="flex items-center justify-center py-8">
        <p className="text-red-600">Gagal memuat data skills.</p>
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

      <div className="flex gap-1 border-b border-zinc-200" role="tablist" aria-label="Kategori keahlian">
        <button
          type="button"
          role="tab"
          aria-selected={activeSubTab === 'soft'}
          onClick={() => setActiveSubTab('soft')}
          className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-zinc-900 ${
            activeSubTab === 'soft'
              ? 'border-zinc-900 text-zinc-950'
              : 'border-transparent text-zinc-500 hover:border-zinc-300 hover:text-zinc-900'
          }`}
        >
          <Brain className="h-4 w-4" aria-hidden="true" />
          Soft Skills
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeSubTab === 'hard'}
          onClick={() => setActiveSubTab('hard')}
          className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-zinc-900 ${
            activeSubTab === 'hard'
              ? 'border-zinc-900 text-zinc-950'
              : 'border-transparent text-zinc-500 hover:border-zinc-300 hover:text-zinc-900'
          }`}
        >
          <Settings className="h-4 w-4" aria-hidden="true" />
          Hard Skills &amp; Tools
        </button>
      </div>

      <div className="min-h-[400px] w-full rounded-xl border border-zinc-200 bg-white p-6">
        {activeSubTab === 'soft' ? (
          <SoftSkillsSectionForm
            data={contentData.softSkills || {}}
            onUpdate={(data) => handleUpdateContent({ softSkills: data })}
          />
        ) : (
          <HardSkillsManager />
        )}
      </div>
    </div>
  );
}
