import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isStorefrontDeployment } from '@/lib/storefront';
import { FiturShowcaseClient } from '@/components/storefront/FiturShowcaseClient';

export const metadata: Metadata = {
  title: 'Fitur',
  description:
    'Lihat 4 gaya portofolio interaktif dan semua isi website yang bisa kamu ubah sendiri dari browser tanpa koding: karya, profil, tampilan, kontak, hingga cadangan data.',
};

export default function FiturPage() {
  if (!isStorefrontDeployment()) notFound();
  return <FiturShowcaseClient />;
}
