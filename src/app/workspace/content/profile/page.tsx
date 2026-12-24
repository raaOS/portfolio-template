'use client';

import { User } from 'lucide-react';
import { AdminAuthGuard } from '../../components/AdminAuthGuard';
import { AdminHeader } from '../../components/components/AdminHeader';
import ProfilePanel from '../../desktop/panels/ProfilePanel';

export default function AdminProfilePage() {
  return (
    <AdminAuthGuard>
      <AdminHeader
        title="Info Profil"
        titleIcon={<User className="h-5 w-5" aria-hidden />}
        titleAccent="bg-[#F8F8F6] text-[#0D0D10]"
      />
      <div className="flex-1">
        <ProfilePanel />
      </div>
    </AdminAuthGuard>
  );
}
