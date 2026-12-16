'use client';

import { useState } from 'react';
import { MessageSquare, Bell } from 'lucide-react';
import { useAdminAuth } from '@/hooks/useAdminAuth';
import { useAdminSystem } from '@/app/workspace/hooks/useAdminSystem';
import AdminTestimonialClient from '@/app/workspace/communications/notifications/AdminTestimonialClient';
import NotificationsManager from '@/app/workspace/communications/components/NotificationsManager';
import AdminLoading from '@/components/admin/AdminLoading';

export default function NotificationsPanel() {
  const { csrfToken } = useAdminAuth();
  const { systemData, loading: systemLoading, handleUpdateSystem } = useAdminSystem(csrfToken);

  const [activeSubTab, setActiveSubTab] = useState<'whatsapp' | 'island'>('whatsapp');

  return (
    <div className="space-y-6 p-6">
      <div className="flex gap-1 border-b border-zinc-200" role="tablist" aria-label="Testimoni dan notifikasi">
        <button
          type="button"
          role="tab"
          aria-selected={activeSubTab === 'whatsapp'}
          onClick={() => setActiveSubTab('whatsapp')}
          className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-zinc-900 ${
            activeSubTab === 'whatsapp'
              ? 'border-zinc-900 text-zinc-950'
              : 'border-transparent text-zinc-500 hover:border-zinc-300 hover:text-zinc-900'
          }`}
        >
          <MessageSquare className="h-4 w-4" aria-hidden="true" />
          Testimoni &amp; Chat
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeSubTab === 'island'}
          onClick={() => setActiveSubTab('island')}
          className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-zinc-900 ${
            activeSubTab === 'island'
              ? 'border-zinc-900 text-zinc-950'
              : 'border-transparent text-zinc-500 hover:border-zinc-300 hover:text-zinc-900'
          }`}
        >
          <Bell className="h-4 w-4" aria-hidden="true" />
          Notifikasi Bar Atas
        </button>
      </div>

      {activeSubTab === 'whatsapp' ? (
        <AdminTestimonialClient />
      ) : (
        <div className="min-h-[400px] w-full rounded-xl border border-zinc-200 bg-white p-6">
          {systemLoading && !systemData ? (
            <AdminLoading size="default" />
          ) : systemData ? (
            <NotificationsManager
              notifications={systemData.islandNotifications || []}
              onUpdate={(data) => handleUpdateSystem({ islandNotifications: data })}
            />
          ) : (
            <p className="text-red-600">Gagal memuat notifikasi.</p>
          )}
        </div>
      )}
    </div>
  );
}
