import type { Metadata } from 'next';
import { generateMetadata as generateSEOMetadata } from '@/lib/seo';
import AdminEventPagesClient from './AdminEventPagesClient';

export const metadata: Metadata = generateSEOMetadata({
  title: 'Workspace - Event Page Manager',
  description: 'Manage folder-based event landing pages',
  path: '/workspace/projects/event-pages',
});

export default function AdminEventPagesPage() {
  return <AdminEventPagesClient />;
}
