import { notFound } from 'next/navigation';
import { isOwnerMode } from '@/lib/ownerMode';
import { AdminOrdersClient } from './AdminOrdersClient';

export const dynamic = 'force-dynamic';

export default function AdminOrdersPage() {
  if (!isOwnerMode()) {
    notFound();
  }
  return <AdminOrdersClient />;
}
