import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isStorefrontDeployment } from '@/lib/storefront';
import { CaraPesanShowcaseClient } from '@/components/storefront/CaraPesanShowcaseClient';

export const metadata: Metadata = {
  title: 'Cara Pesan',
  description:
    'Lima langkah singkat memesan website portofolio: pilih gaya, bayar via QRIS, kami pasangkan sampai online, lalu kamu langsung bebas mengisi karya sendiri.',
};

export default function CaraPesanPage() {
  if (!isStorefrontDeployment()) notFound();
  return <CaraPesanShowcaseClient />;
}
