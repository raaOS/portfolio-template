import type { Metadata } from 'next';
import dynamic from 'next/dynamic';
import { loadHomepageData } from '@/lib/loaders';
import { getPublishedMagazine } from '@/lib/services/magazineLayoutService';
import { SITE_ID } from '@/crud/shared/config';
import LeafThroughSite from '@/components/templates/leafthrough/LeafThroughSite';

export const revalidate = 300;

const LeafThroughDemo = dynamic(() => import('@/components/templates/leafthrough/LeafThroughDemo'));

export const metadata: Metadata = {
  title: 'LeafThrough — Demo Majalah Portofolio 3D',
  description: 'Portofolio majalah 3D dengan halaman yang bisa dibalik dan mode baca teks.',
  robots: { index: false, follow: false },
};

export default async function LeafThroughPreviewPage() {
  let payload: {
    doc: NonNullable<Awaited<ReturnType<typeof getPublishedMagazine>>>;
    siteName: string;
    homepageData: Awaited<ReturnType<typeof loadHomepageData>>;
  } | null = null;

  try {
    const published = await getPublishedMagazine();
    if (published) {
      const homepageData = await loadHomepageData(SITE_ID);
      const siteName = homepageData.aboutData.hero?.title?.trim() || 'Portfolio';
      payload = { doc: published, siteName, homepageData };
    }
  } catch (error) {
    console.warn('[preview/leafthrough] Fallback ke demo statis:', error);
  }

  if (payload) {
    return (
      <LeafThroughSite
        doc={payload.doc}
        siteName={payload.siteName}
        projects={payload.homepageData.projects || []}
        about={payload.homepageData.aboutData}
        contact={payload.homepageData.contactData}
      />
    );
  }

  return <LeafThroughDemo />;
}
