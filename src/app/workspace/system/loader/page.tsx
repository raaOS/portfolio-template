'use client';

import { MonitorPlay } from 'lucide-react';
import { AdminAuthGuard } from '../../components/AdminAuthGuard';
import { AdminHeader } from '../../components/components/AdminHeader';
import LoaderPanel from '@/app/workspace/desktop/panels/LoaderPanel';

export default function AdminLoaderPage() {
  return (
    <AdminAuthGuard>
      <AdminHeader
        title="Loader Animasi"
        titleIcon={<MonitorPlay className="h-5 w-5" aria-hidden />}
      />
      <div className="flex-1">
        <LoaderPanel />
      </div>
    </AdminAuthGuard>
  );
}
