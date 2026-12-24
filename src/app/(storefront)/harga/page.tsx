import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isStorefrontDeployment } from '@/lib/storefront';
import { getBasePrice, getBundleTiers } from '@/lib/services/pricingConfigService';
import { getVacationMode } from '@/lib/services/vacationModeService';
import { BASE_PRICE } from '@/constants/pricing';
import { DEFAULT_BUNDLE_TIERS } from '@/lib/services/checkoutPricing';
import { HargaShowcaseClient } from '@/components/storefront/HargaShowcaseClient';

export const metadata: Metadata = {
  title: 'Harga',
  description:
    'Bayar sekali tanpa langganan bulanan untuk website portofolio interaktif, ruang kelola mandiri, dan pemasangan sampai online.',
};

// Harga & diskon bundel dibaca dari panel Harga Jual (platform_settings) — bukan hardcode.
export const revalidate = 300;

export default async function HargaPage() {
  if (!isStorefrontDeployment()) notFound();

  const [price, bundleTiers, vacationMode] = await Promise.all([
    getBasePrice().catch(() => BASE_PRICE),
    getBundleTiers().catch(() => DEFAULT_BUNDLE_TIERS),
    getVacationMode().catch(() => null),
  ]);

  return (
    <HargaShowcaseClient
      basePrice={price || BASE_PRICE}
      bundleTiers={bundleTiers}
      vacationMode={vacationMode}
    />
  );
}
