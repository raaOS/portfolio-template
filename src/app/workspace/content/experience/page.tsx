import type { Metadata } from 'next';
import { Suspense } from 'react';
import { generateMetadata as generateSEOMetadata } from '@/lib/seo';
import AdminExperienceClient from '@/app/workspace/content/experience/AdminExperienceClient';

export const metadata: Metadata = generateSEOMetadata({
  title: 'Workspace - Pengalaman & CV',
  description: 'Kelola riwayat pengalaman kerja yang tampil di tab CV portofolio',
  path: '/workspace/content/experience',
});

export default function AdminExperiencePage() {
  return (
    <Suspense fallback={null}>
      <AdminExperienceClient />
    </Suspense>
  );
}
