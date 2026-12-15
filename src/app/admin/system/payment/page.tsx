import { notFound } from 'next/navigation';
import { isOwnerMode } from '@/lib/ownerMode';
import { AdminPaymentConfigClient } from './AdminPaymentConfigClient';

export const dynamic = 'force-dynamic';

export default function AdminPaymentConfigPage() {
  if (!isOwnerMode()) {
    notFound();
  }
  return <AdminPaymentConfigClient />;
}
