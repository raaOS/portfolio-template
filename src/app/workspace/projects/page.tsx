import type { Metadata } from 'next';
import { Suspense } from 'react';
import { generateMetadata as generateSEOMetadata } from '@/lib/seo';
import AdminProjectsClient from './AdminProjectsClient';
import { AdminHeader } from '../components/components/AdminHeader';
import { FolderKanban } from 'lucide-react';

export const metadata: Metadata = generateSEOMetadata({
  title: 'Workspace - Showcase',
  description: 'Kelola daftar hasil kerja dan showcase portofolio',
  path: '/workspace/projects',
});

export default function AdminProjectsPage() {
  return (
    <>
      <AdminHeader
        title="Showcase"
        titleIcon={<FolderKanban className="h-5 w-5" aria-hidden />}
        titleAccent="bg-[#CDF22B] text-[#0D0D10]"
      />
      <div className="flex-1">
        {/* Data dimuat di client oleh React Query tanpa fallback seed demo. */}
        <Suspense fallback={null}>
          <AdminProjectsClient />
        </Suspense>
      </div>
    </>
  );
}
