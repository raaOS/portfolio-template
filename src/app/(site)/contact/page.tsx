import { redirect } from 'next/navigation';
import { SITE_ID } from '@/crud/shared/config';
import { queryD1 } from '@/lib/cloudflareD1';
import { isStorefrontDeployment } from '@/lib/storefront';

export const dynamic = 'force-dynamic';

export default async function ContactPage() {
  if (isStorefrontDeployment()) {
    redirect('/');
  }

  let activeTemplateKey = 'os-desktop';
  try {
    const rows = await queryD1<{ active_template_key: string | null }>(
      'SELECT active_template_key FROM sites WHERE id = ? LIMIT 1',
      [SITE_ID]
    );
    activeTemplateKey = rows[0]?.active_template_key || 'os-desktop';
  } catch (error) {
    console.warn('[contact] Gagal membaca template aktif (fallback os-desktop):', error);
  }

  if (activeTemplateKey === 'os-desktop') {
    redirect('/?app=contact');
  }

  redirect('/');
}
