import { notFound } from 'next/navigation';
import { isOwnerMode } from '@/lib/ownerMode';
import { AdminHargaClient } from './AdminHargaClient';

export const dynamic = 'force-dynamic';

export default function AdminHargaPage() {
  if (!isOwnerMode()) {
    notFound();
  }
  return <AdminHargaClient />;
}
