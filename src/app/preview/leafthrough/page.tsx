import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { loadHomepageData } from '@/lib/loaders';
import { loadAboutData } from '@/lib/about';
import { createScaffoldDoc } from '@/lib/magazine/scaffold';
import { getPublishedMagazineSafe } from '@/lib/services/magazineLayoutService';
import { canRenderPreviewTemplate } from '@/lib/templates/previewAccess';
import { filterProjectsForTemplate } from '@/lib/templates/projectVisibility';
import { SITE_ID } from '@/crud/shared/config';
import HomepageLoaderGate from '@/components/shared/HomepageLoaderGate';
import LeafThroughSite from '@/components/templates/leafthrough/LeafThroughSite';
import { PreviewDeviceFrame } from '@/components/templates/PreviewDeviceFrame';

export const revalidate = 300;

export const metadata: Metadata = {
  title: 'LeafThrough — Demo Majalah Portofolio 3D',
  description: 'Portofolio majalah 3D dengan halaman yang bisa dibalik dan mode baca teks.',
  robots: { index: false, follow: false },
};

export default async function LeafThroughPreviewPage() {
  if (!(await canRenderPreviewTemplate(SITE_ID, 'leafthrough'))) {
    notFound();
  }

  const [published, homepageData, aboutData] = await Promise.all([
    getPublishedMagazineSafe(),
    loadHomepageData(SITE_ID),
    loadAboutData(SITE_ID),
  ]);
  const siteName = homepageData.aboutData.hero?.title?.trim() || 'Portfolio';
  const doc = published ?? createScaffoldDoc({ siteName });
  const visibleProjects = filterProjectsForTemplate(homepageData.projects || [], 'leafthrough');
  const leafLoader = aboutData?.loaderConfig?.perTemplate?.leafthrough;

  return (
    <PreviewDeviceFrame templateTitle="LeafThrough">
      {leafLoader?.enabled && (
        <HomepageLoaderGate
          config={leafLoader}
          projects={visibleProjects}
          activeTemplateKey="leafthrough"
          alwaysPlay
        />
      )}
      <LeafThroughSite
        doc={doc}
        siteName={siteName}
        projects={visibleProjects}
        about={homepageData.aboutData}
        contact={homepageData.contactData}
      />
    </PreviewDeviceFrame>
  );
}
