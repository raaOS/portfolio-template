import { notFound } from 'next/navigation';
import { SITE_ID } from '@/crud/shared/config';
import { canEditTemplate } from '@/lib/templates/previewAccess';
import { AdminAuthGuard } from '../../components/AdminAuthGuard';
import CanvasEditorPanel from '../../desktop/panels/CanvasEditorPanel';

export const dynamic = 'force-dynamic';

export default async function AdminCanvasPage() {
  if (!(await canEditTemplate(SITE_ID, 'infinite-canvas'))) {
    notFound();
  }

  return (
    <AdminAuthGuard>
      <div className="h-screen w-full overflow-hidden">
        <CanvasEditorPanel />
      </div>
    </AdminAuthGuard>
  );
}
