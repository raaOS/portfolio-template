import type { Metadata } from 'next';
import { Suspense } from 'react';
import { generateMetadata as generateSEOMetadata } from '@/lib/seo';
import AdminContactClient from '@/app/workspace/communications/contacts/AdminContactClient';

export const metadata: Metadata = generateSEOMetadata({
  title: 'Workspace - Contacts Management',
  description: 'Manage client contact links and social media accounts',
  path: '/workspace/communications/contacts',
});

export default function AdminContactsPage() {
  return (
    <Suspense fallback={null}>
      <AdminContactClient />
    </Suspense>
  );
}
