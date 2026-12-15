import { notFound } from 'next/navigation';
import { isOwnerMode } from '@/lib/ownerMode';
import { AdminHeroVideosClient } from './AdminHeroVideosClient';

export const dynamic = 'force-dynamic';

/**
 * Halaman admin Video Hero (v1.3.49) — upload rekaman demo untuk lembaran
 * hero halaman jualan storefront. Owner-only: app & route API disembunyikan
 * dari deployment klien (ownerOnly di registry + requireOwnerMode di page & API).
 */
export default function AdminHeroVideosPage() {
  if (!isOwnerMode()) {
    notFound();
  }
  return <AdminHeroVideosClient />;
}
