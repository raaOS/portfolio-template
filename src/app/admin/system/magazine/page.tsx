import { notFound } from 'next/navigation';
import { SITE_ID } from '@/crud/shared/config';
import { canEditTemplate } from '@/lib/templates/previewAccess';
import { AdminAuthGuard } from '../../components/AdminAuthGuard';
import MagazineEditorPanel from '../../desktop/panels/MagazineEditorPanel';

export const dynamic = 'force-dynamic';

export default async function AdminMagazinePage() {
  if (!(await canEditTemplate(SITE_ID, 'leafthrough'))) {
    notFound();
  }

  return (
    <AdminAuthGuard>
      <div className="h-screen w-full overflow-hidden">
        <MagazineEditorPanel />
      </div>
    </AdminAuthGuard>
  );
}
