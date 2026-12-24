import { notFound } from 'next/navigation';
import { isStorefrontDeployment } from '@/lib/storefront';
import { getVacationMode } from '@/lib/services/vacationModeService';
import CheckoutForm from './CheckoutForm';

/**
 * Gerbang checkout (v1.3.82).
 *
 * Middleware sudah mem-404-kan `/checkout` di deployment klien
 * (`STOREFRONT_ONLY_PREFIXES`), tapi halaman ini dulu komponen client murni
 * sehingga tidak punya penjaga sendiri. Sekarang penjaganya ada di server:
 * satu-satunya jalur yang boleh merender form adalah deployment toko.
 *
 * `searchParams` membuat rute ini dirender saat request (bukan HTML statis
 * yang bisa disajikan langsung dari asset binding tanpa melewati Worker),
 * sekaligus memungkinkan tautan `?template=os-desktop` dari demo hero
 * langsung memilih template di form.
 */
export default async function CheckoutPage({
  searchParams,
}: {
  searchParams: Promise<{ template?: string | string[]; templates?: string | string[] }>;
}) {
  if (!isStorefrontDeployment()) notFound();

  const { template, templates } = await searchParams;
  const rawTemplates = Array.isArray(templates) ? templates.join(',') : templates;
  const parsedFromBundle = (rawTemplates ?? '')
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean);
  const parsedFromSingle = (Array.isArray(template) ? template : template ? [template] : [])
    .map((id) => id.trim())
    .filter(Boolean);
  const initialTemplateIds = Array.from(new Set([...parsedFromBundle, ...parsedFromSingle]));
  const initialTemplateId = parsedFromSingle[0] ?? initialTemplateIds[0];
  const vacationMode = await getVacationMode().catch(() => null);

  return (
    <CheckoutForm
      initialTemplateId={initialTemplateId}
      initialTemplateIds={initialTemplateIds.length > 0 ? initialTemplateIds : undefined}
      vacationMode={vacationMode}
    />
  );
}
