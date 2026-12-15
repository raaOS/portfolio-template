'use client';

import { Clapperboard } from 'lucide-react';
import { AdminAuthGuard } from '../components/AdminAuthGuard';
import { AdminHeader } from '../components/components/AdminHeader';
import HeroVideosPanel from '../desktop/panels/HeroVideosPanel';

export function AdminHeroVideosClient() {
  return (
    <AdminAuthGuard>
      <AdminHeader
        title="Video Hero"
        titleIcon={<Clapperboard className="h-5 w-5" aria-hidden />}
        titleAccent="bg-rose-100 text-rose-700"
      />
      <div className="flex min-h-0 flex-1 flex-col">
        <HeroVideosPanel />
      </div>
    </AdminAuthGuard>
  );
}
