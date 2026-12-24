'use client';

import { AdminAuthGuard } from '@/app/workspace/components/AdminAuthGuard';
import AdminTestimonialClient from '@/app/workspace/communications/notifications/AdminTestimonialClient';

export default function AdminNotificationsPage() {
  return (
    <AdminAuthGuard>
      <div className="flex h-dvh min-h-0 flex-col">
        <AdminTestimonialClient />
      </div>
    </AdminAuthGuard>
  );
}
