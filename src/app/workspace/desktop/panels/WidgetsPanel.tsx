'use client';

import { useState } from 'react';
import { StickyNote } from 'lucide-react';
import { useAdminAuth } from '@/hooks/useAdminAuth';
import { useAdminSystem } from '@/app/workspace/hooks/useAdminSystem';
import StickyNotesManager from '@/app/workspace/system/components/StickyNotesManager';
import AdminLoading from '@/components/admin/AdminLoading';

export default function WidgetsPanel() {
  const { csrfToken } = useAdminAuth();
  const { systemData, loading, error } = useAdminSystem(csrfToken);

  const [activeSubTab, setActiveSubTab] = useState<'sticky'>('sticky');

  if (loading && !systemData) return <AdminLoading size="default" />;

  if (!systemData) {
    return (
      <div className="flex items-center justify-center py-8">
        <p className="text-red-600">Gagal memuat data widget.</p>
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

      <div className="flex gap-1 border-b border-zinc-200" role="tablist" aria-label="Pengaturan widget">
        <button
          type="button"
          role="tab"
          aria-selected={activeSubTab === 'sticky'}
          onClick={() => setActiveSubTab('sticky')}
          className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-zinc-900 ${
            activeSubTab === 'sticky'
              ? 'border-zinc-900 text-zinc-950'
              : 'border-transparent text-zinc-500 hover:border-zinc-300 hover:text-zinc-900'
          }`}
        >
          <StickyNote className="h-4 w-4" aria-hidden="true" />
          Catatan Tempel
        </button>
      </div>

      <div className="min-h-[400px] w-full rounded-xl border border-zinc-200 bg-white p-6">
        <StickyNotesManager />
      </div>
    </div>
  );
}
