import type { CSSProperties } from 'react';
import {
  MAGAZINE_PAGE_HEIGHT,
  MAGAZINE_PAGE_WIDTH,
  type MagazineContactBinding,
  type MagazinePage,
  type MagazineProjectBinding,
} from '@/types/magazine';
import MagazineBlockView from './MagazineBlock';

export interface MagazineSheetProps {
  page: MagazinePage;
  projectMap?: Record<string, MagazineProjectBinding>;
  contact?: MagazineContactBinding;
  /** Halaman ke-berapa (1-based) untuk atribut data/aksesibilitas. */
  pageNumber?: number;
  mode?: 'editor' | 'public';
}

function isSafeBackgroundImageUrl(url: string): boolean {
  if (!url || /["'\n\r\\]/.test(url)) return false;
  return (url.startsWith('/') && !url.startsWith('//')) || /^https?:\/\//i.test(url);
}

function backgroundStyle(page: MagazinePage): CSSProperties {
  const background = page.background;
  if (!background) return { backgroundColor: '#f4f0e6' };

  if (background.kind === 'solid') {
    return { backgroundColor: background.value || '#f4f0e6' };
  }
  if (background.kind === 'image' && background.value && isSafeBackgroundImageUrl(background.value)) {
    return {
      backgroundColor: '#f4f0e6',
      backgroundImage: `url("${background.value}")`,
      backgroundSize: 'cover',
      backgroundPosition: 'center',
    };
  }
  return { backgroundColor: '#f4f0e6' };
}

/**
 * Satu halaman majalah berukuran tetap 744x1024. Komponen yang sama dipakai
 * editor (datar), renderer publik, dan pratinjau 3D sebelum dirasterisasi.
 */
export default function MagazineSheet({
  page,
  projectMap,
  contact,
  pageNumber,
  mode = 'editor',
}: MagazineSheetProps) {
  const sorted = page.blocks
    .map((block, index) => ({ block, index }))
    .sort((a, b) => a.block.z - b.block.z || a.index - b.index);

  return (
    <article
      className={`lt-sheet lt-sheet--${page.role}`}
      data-magazine-sheet
      data-magazine-page-id={page.id}
      data-magazine-page-role={page.role}
      data-magazine-page-number={pageNumber}
      aria-label={
        pageNumber ? `Halaman ${pageNumber}${page.section ? ` — ${page.section}` : ''}` : undefined
      }
      style={{
        position: 'relative',
        width: MAGAZINE_PAGE_WIDTH,
        height: MAGAZINE_PAGE_HEIGHT,
        overflow: 'hidden',
        ...backgroundStyle(page),
      }}
    >
      {sorted.map(({ block }) => (
        <MagazineBlockView
          key={block.id}
          block={block}
          project={block.content.projectId ? projectMap?.[block.content.projectId] : undefined}
          contact={contact}
          mode={mode}
        />
      ))}
    </article>
  );
}
