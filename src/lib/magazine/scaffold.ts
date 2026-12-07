/**
 * LeafThrough Magazine — Scaffold dokumen kosong.
 *
 * Saat klien pertama kali membuka editor, majalah tidak boleh benar-benar
 * kosong (situs publik tanpa cover). Scaffold minimal 4 halaman:
 *
 * 1. cover  — judul situs + edisi
 * 2. inner  — kosong (section work)
 * 3. inner  — kosong (section about)
 * 4. back   — kontak terikat data
 *
 * Tidak ada auto-fill katalog / about / skill dari D1.
 *
 * @module magazine/scaffold
 */
import {
  MAGAZINE_FORMAT,
  MAGAZINE_MAX_TEXT_LENGTH,
  type MagazineContactBinding,
  type MagazineDoc,
  type MagazinePage,
} from '@/types/magazine';

export const MAGAZINE_SCAFFOLD_PAGE_COUNT = 4;

const THEME = {
  ink: '#1c1a17',
  paper: '#f4f0e6',
  accent: '#a9b79a',
};

function safeText(value: string | undefined): string {
  const text = (value || '').trim() || 'Portfolio';
  return text.slice(0, MAGAZINE_MAX_TEXT_LENGTH);
}

export interface ScaffoldOptions {
  siteName?: string;
  contact?: MagazineContactBinding;
  year?: number;
}

/** Buat dokumen awal 4 halaman (cover, 2 kosong, back cover). */
export function createScaffoldDoc(options: ScaffoldOptions = {}): MagazineDoc {
  const siteName = safeText(options.siteName);
  const year = options.year ?? new Date().getFullYear();

  const pages: MagazinePage[] = [
    {
      id: 'page-cover',
      role: 'cover',
      background: { kind: 'paper' },
      blocks: [
        {
          id: 'block-cover-kicker',
          type: 'text',
          x: 68,
          y: 120,
          w: 608,
          h: 28,
          z: 30,
          style: {
            fontFamily: '"Helvetica Neue", Arial, sans-serif',
            fontSize: 12,
            fontWeight: 600,
            letterSpacing: 3,
            uppercase: true,
            color: '#6f675b',
          },
          content: { text: `Portfolio · Edisi ${String(year)}` },
        },
        {
          id: 'block-cover-title',
          type: 'heading',
          x: 68,
          y: 196,
          w: 608,
          h: 200,
          z: 30,
          style: {
            fontFamily: 'Georgia, "Times New Roman", serif',
            fontSize: 76,
            fontWeight: 700,
            lineHeight: 0.95,
            color: THEME.ink,
          },
          content: { text: siteName },
        },
        {
          id: 'block-cover-rule',
          type: 'divider',
          x: 68,
          y: 430,
          w: 120,
          h: 6,
          z: 20,
          style: { background: THEME.ink },
          content: {},
        },
        {
          id: 'block-cover-subtitle',
          type: 'text',
          x: 68,
          y: 462,
          w: 420,
          h: 64,
          z: 20,
          style: {
            fontFamily: 'Georgia, "Times New Roman", serif',
            fontSize: 18,
            lineHeight: 1.5,
            color: '#4d473e',
          },
          content: { text: 'Kumpulan karya, proses, dan cerita.' },
        },
        {
          id: 'block-cover-shape',
          type: 'shape',
          x: 496,
          y: 704,
          w: 180,
          h: 180,
          z: 10,
          style: { background: THEME.accent, radius: 999 },
          content: {},
        },
      ],
    },
    {
      id: 'page-inner-1',
      role: 'inner',
      section: 'work',
      background: { kind: 'paper' },
      blocks: [],
    },
    {
      id: 'page-inner-2',
      role: 'inner',
      section: 'about',
      background: { kind: 'paper' },
      blocks: [],
    },
    {
      id: 'page-back',
      role: 'back',
      section: 'contact',
      background: { kind: 'solid', value: THEME.ink },
      blocks: [
        {
          id: 'block-back-title',
          type: 'heading',
          x: 68,
          y: 180,
          w: 520,
          h: 90,
          z: 20,
          style: {
            fontFamily: 'Georgia, "Times New Roman", serif',
            fontSize: 52,
            fontWeight: 700,
            lineHeight: 1,
            color: '#f4f0e6',
          },
          content: { text: 'Mari terhubung.' },
        },
        {
          id: 'block-back-contact',
          type: 'contact',
          x: 68,
          y: 300,
          w: 520,
          h: 200,
          z: 20,
          style: {
            fontFamily: '"Helvetica Neue", Arial, sans-serif',
            fontSize: 16,
            lineHeight: 1.7,
            color: '#f4f0e6',
          },
          content: {},
        },
        {
          id: 'block-back-thanks',
          type: 'text',
          x: 68,
          y: 880,
          w: 608,
          h: 40,
          z: 10,
          style: {
            fontFamily: '"Helvetica Neue", Arial, sans-serif',
            fontSize: 12,
            letterSpacing: 1,
            color: '#8d8578',
          },
          content: { text: `© ${year} ${siteName}` },
        },
      ],
    },
  ];

  return {
    version: 1,
    format: MAGAZINE_FORMAT,
    theme: THEME,
    pages,
  };
}
