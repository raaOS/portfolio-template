import { notFound } from 'next/navigation';
import { isOwnerMode } from '@/lib/ownerMode';
import { AdminCouponsClient } from './AdminCouponsClient';

export const dynamic = 'force-dynamic';

export default function AdminCouponsPage() {
  if (!isOwnerMode()) {
    notFound();
  }
  return <AdminCouponsClient />;
}
