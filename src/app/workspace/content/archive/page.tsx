'use client';

import { AdminAuthGuard } from '../../components/AdminAuthGuard';
import ArchivePanel from '../../desktop/panels/ArchivePanel';

export default function AdminArchivePage() {
  return (
    <AdminAuthGuard>
      <ArchivePanel />
    </AdminAuthGuard>
  );
}
