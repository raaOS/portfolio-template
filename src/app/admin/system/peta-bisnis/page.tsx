import { notFound } from 'next/navigation';
import { isOwnerMode } from '@/lib/ownerMode';
import { AdminPetaBisnisClient } from './AdminPetaBisnisClient';

export const dynamic = 'force-dynamic';

export default function AdminPetaBisnisPage() {
  if (!isOwnerMode()) {
    notFound();
  }
  return <AdminPetaBisnisClient />;
}
