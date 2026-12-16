import type { CSSProperties } from 'react';
import {
  MAGAZINE_MARGIN,
  MAGAZINE_PAGE_HEIGHT,
  MAGAZINE_PAGE_WIDTH,
  type MagazineBlock,
  type MagazineBlockAction,
  type MagazineContactBinding,
  type MagazineMaster,
  type MagazinePage,
  type MagazineProjectBinding,
  type MagazineTheme,
} from '@/types/magazine';
import MagazineBlockView from './MagazineBlock';

export interface MagazineSheetProps {
  page: MagazinePage;
  projectMap?: Record<string, MagazineProjectBinding>;
  contact?: MagazineContactBinding;
  theme?: MagazineTheme;
  master?: MagazineMaster;
  /** Halaman ke-berapa (1-based) untuk atribut data/aksesibilitas. */
  pageNumber?: number;
  mode?: 'editor' | 'public';
  animateEffects?: boolean;
  effectReplayKey?: number;
  interactiveActions?: boolean;
  onBlockAction?: (action: MagazineBlockAction, block: MagazineBlock) => void;
}

function isSafeBackgroundImageUrl(url: string): boolean {
  if (!url || /["'\n\r\\]/.test(url)) return false;
  return (url.startsWith('/') && !url.startsWith('//')) || /^https?:\/\//i.test(url);
}

function backgroundStyle(page: MagazinePage, theme?: MagazineTheme): CSSProperties {
  const defaultPaper = theme?.paper || '#f4f0e6';
  const background = page.background;
  if (!background) return { backgroundColor: defaultPaper };

  if (background.kind === 'solid') {
    return { backgroundColor: background.value || defaultPaper };
  }
  if (background.kind === 'image' && background.value && isSafeBackgroundImageUrl(background.value)) {
    return {
      backgroundColor: defaultPaper,
      backgroundImage: `url("${background.value}")`,
      backgroundSize: 'cover',
      backgroundPosition: 'center',
    };
  }
  return { backgroundColor: defaultPaper };
}

/**
 * Satu halaman majalah berukuran tetap 744x1024. Komponen yang sama dipakai
 * editor (datar), renderer publik, dan pratinjau 3D sebelum dirasterisasi.
 */
export default function MagazineSheet({
  page,
  projectMap,
  contact,
  theme,
  master,
  pageNumber,
  mode = 'editor',
  animateEffects = false,
  effectReplayKey = 0,
  interactiveActions = false,
  onBlockAction,
}: MagazineSheetProps) {
  const sorted = page.blocks
    .map((block, index) => ({ block, index }))
    .sort((a, b) => a.block.z - b.block.z || a.index - b.index);

  const showMaster = Boolean(master?.enabled && page.role === 'inner');
  const headerText = master?.headerText?.trim() || '';
  const footerText = master?.footerText?.trim() || '';
  const showPageNum = Boolean(master?.showPageNumbers && typeof pageNumber === 'number');
  const masterColor = theme?.ink || '#1c1a17';
  const masterFont = theme?.bodyFont || '"Helvetica Neue", Arial, sans-serif';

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
        color: masterColor,
        fontFamily: masterFont,
        ...backgroundStyle(page, theme),
      }}
    >
      {showMaster && headerText ? (
        <header
          data-magazine-master-header
          style={{
            position: 'absolute',
            top: 26,
            left: MAGAZINE_MARGIN,
            right: MAGAZINE_MARGIN,
            zIndex: 0,
            pointerEvents: 'none',
            fontSize: 11,
            letterSpacing: '0.12em',
            textTransform: 'uppercase',
            color: masterColor,
            opacity: 0.62,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {headerText}
        </header>
      ) : null}

      {sorted.map(({ block }) => (
        <MagazineBlockView
          key={animateEffects ? `${block.id}:${effectReplayKey}` : block.id}
          block={block}
          project={block.content.projectId ? projectMap?.[block.content.projectId] : undefined}
          contact={contact}
          theme={theme}
          mode={mode}
          animateEffects={animateEffects}
          interactiveActions={interactiveActions}
          onBlockAction={onBlockAction}
        />
      ))}

      {showMaster && (footerText || showPageNum) ? (
        <footer
          data-magazine-master-footer
          style={{
            position: 'absolute',
            bottom: 26,
            left: MAGAZINE_MARGIN,
            right: MAGAZINE_MARGIN,
            zIndex: 0,
            pointerEvents: 'none',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 16,
            fontSize: 11,
            letterSpacing: '0.08em',
            color: masterColor,
            opacity: 0.62,
          }}
        >
          <span
            style={{
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {footerText}
          </span>
          {showPageNum ? (
            <span style={{ fontVariantNumeric: 'tabular-nums', flexShrink: 0 }}>
              {String(pageNumber).padStart(2, '0')}
            </span>
          ) : null}
        </footer>
      ) : null}
    </article>
  );
}
