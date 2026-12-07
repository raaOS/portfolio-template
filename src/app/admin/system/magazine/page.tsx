'use client';

import { AdminAuthGuard } from '../../components/AdminAuthGuard';
import MagazineEditorPanel from '../../desktop/panels/MagazineEditorPanel';

export default function AdminMagazinePage() {
  return (
    <AdminAuthGuard>
      <div className="h-screen w-full overflow-hidden">
        <MagazineEditorPanel />
      </div>
    </AdminAuthGuard>
  );
}
