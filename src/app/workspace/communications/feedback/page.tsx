import type { Metadata } from 'next';
import { Suspense } from 'react';
import { generateMetadata as generateSEOMetadata } from '@/lib/seo';
import AdminFeedbackClient from '@/app/workspace/communications/feedback/AdminFeedbackClient';

export const metadata: Metadata = generateSEOMetadata({
  title: 'Workspace - Feedback Moderation',
  description: 'Moderate client rating feedbacks',
  path: '/workspace/communications/feedback',
});

export default function AdminFeedbackPage() {
  return (
    <Suspense fallback={null}>
      <div className="flex-1 space-y-6 p-6">
        <AdminFeedbackClient />
      </div>
    </Suspense>
  );
}
