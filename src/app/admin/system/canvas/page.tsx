'use client';

import { AdminAuthGuard } from '../../components/AdminAuthGuard';
import CanvasEditorPanel from '../../desktop/panels/CanvasEditorPanel';

export default function AdminCanvasPage() {
  return (
    <AdminAuthGuard>
      <div className="h-screen w-full overflow-hidden">
        <CanvasEditorPanel />
      </div>
    </AdminAuthGuard>
  );
}
