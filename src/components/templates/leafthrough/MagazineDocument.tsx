import type { CSSProperties } from 'react';
import type {
  MagazineContactBinding,
  MagazineDoc,
  MagazineProjectBinding,
} from '@/types/magazine';
import MagazineSheet from './MagazineSheet';

export interface MagazineDocumentProps {
  doc: MagazineDoc;
  projectMap?: Record<string, MagazineProjectBinding>;
  contact?: MagazineContactBinding;
  /**
   * `true` (default) = panggung tersembunyi khusus rasterisasi.
   * Editor/uji menampilkan dokumen dengan `hidden={false}`.
   */
  hidden?: boolean;
  mode?: 'editor' | 'public';
  className?: string;
}

/**
 * Kumpulan seluruh `.lt-sheet` dari sebuah `MagazineDoc`.
 *
 * Default disembunyikan di luar layar (bukan `display:none`, karena
 * html-to-image butuh layout terukur) supaya renderer publik bisa
 * merasterisasi tiap halaman tanpa kilatan visual.
 */
export default function MagazineDocument({
  doc,
  projectMap,
  contact,
  hidden = true,
  mode = 'editor',
  className,
}: MagazineDocumentProps) {
  const hiddenStyle: CSSProperties = hidden
    ? {
        position: 'absolute',
        left: -100000,
        top: 0,
        pointerEvents: 'none',
      }
    : {};

  return (
    <div
      className={className ? `lt-document ${className}` : 'lt-document'}
      data-magazine-document
      data-magazine-format={doc.format}
      style={{ ...hiddenStyle, display: 'flex', flexDirection: 'column', gap: 24 }}
    >
      {doc.pages.map((page, index) => (
        <MagazineSheet
          key={page.id}
          page={page}
          pageNumber={index + 1}
          projectMap={projectMap}
          contact={contact}
          theme={doc.theme}
          master={doc.master}
          mode={mode}
        />
      ))}
    </div>
  );
}
