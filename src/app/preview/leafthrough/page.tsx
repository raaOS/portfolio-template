import type { Metadata } from 'next';
import dynamic from 'next/dynamic';

const LeafThroughDemo = dynamic(() => import('@/components/templates/leafthrough/LeafThroughDemo'));

export const metadata: Metadata = {
  title: 'LeafThrough — Interactive Flipbook Demo',
  description: 'Explore a 3D magazine flipbook inspired by LeafThrough.',
  robots: { index: false, follow: false },
};

export default function LeafThroughPreviewPage() {
  return <LeafThroughDemo />;
}
