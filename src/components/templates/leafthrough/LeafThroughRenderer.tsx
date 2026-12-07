import type { PortfolioTemplateData } from '@/types/template';
import type { MagazineDoc } from '@/types/magazine';
import LeafThroughSite from './LeafThroughSite';

interface LeafThroughRendererProps {
  data: PortfolioTemplateData;
  doc: MagazineDoc | null;
}

/**
 * Wrapper komponen server-to-client untuk template LeafThrough.
 * Digunakan oleh homepage (`/`) pada Fase 4 dan preview publik.
 */
export default function LeafThroughRenderer({ data, doc }: LeafThroughRendererProps) {
  return (
    <LeafThroughSite
      doc={doc}
      siteName={data.site.title || data.site.slug}
      projects={data.projects}
      about={data.about}
      contact={data.contact}
    />
  );
}
