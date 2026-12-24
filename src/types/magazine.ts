/**
 * LeafThrough Magazine — Tipe dokumen tata letak (editor majalah).
 *
 * Satu dokumen = satu majalah. Semua koordinat dalam satuan halaman
 * (744 x 1024), tidak terpengaruh zoom/ukuran layar. Dokumen disimpan di
 * `site_settings` sebagai JSON draft/published (lihat
 * `src/lib/services/magazineLayoutService.ts`).
 *
 * @module magazine
 */

/** Lebar halaman majalah dalam satuan desain. */
export const MAGAZINE_PAGE_WIDTH = 744;
/** Tinggi halaman majalah dalam satuan desain. */
export const MAGAZINE_PAGE_HEIGHT = 1024;
export const PAGE_WIDTH = MAGAZINE_PAGE_WIDTH;
export const PAGE_HEIGHT = MAGAZINE_PAGE_HEIGHT;
/** Rasio tinggi/lebar halaman — dipakai engine LeafThrough. */
export const MAGAZINE_PAGE_ASPECT = MAGAZINE_PAGE_HEIGHT / MAGAZINE_PAGE_WIDTH;

export const MAGAZINE_FORMAT = 'portrait-744x1024' as const;

/** Batas halaman: minimal 2 (cover + back cover), maksimal 24. */
export const MAGAZINE_MIN_PAGES = 2;
export const MAGAZINE_MAX_PAGES = 24;
/** Publish wajib genap supaya cover & back cover tampil sendiri. */
export const MAGAZINE_MAX_BLOCKS_PER_PAGE = 40;
export const MAGAZINE_MAX_TEXT_LENGTH = 2000;
/** Batas ukuran JSON dokumen (byte) — dicek di API sebelum parse. */
export const MAGAZINE_MAX_JSON_BYTES = 256 * 1024;
/** Ukuran minimum blok agar masih bisa diklik. */
export const MAGAZINE_MIN_BLOCK_SIZE = 4;
/** Margin halaman yang dipakai smart guides editor. */
export const MAGAZINE_MARGIN = 68;

export type MagazinePageRole = 'cover' | 'inner' | 'back';
export type MagazineSection = 'about' | 'work' | 'experience' | 'contact';

export type MagazineBlockType =
  | 'text'
  | 'heading'
  | 'image'
  | 'project'
  | 'quote'
  | 'contact'
  | 'divider'
  | 'shape';

export type MagazineBlockAlign = 'left' | 'center' | 'right';

export interface MagazineBlockStyle {
  fontFamily?: string;
  fontSize?: number;
  fontWeight?: number;
  lineHeight?: number;
  letterSpacing?: number;
  align?: MagazineBlockAlign;
  color?: string;
  background?: string;
  radius?: number;
  fit?: 'contain' | 'cover';
  borderWidth?: number;
  borderColor?: string;
  uppercase?: boolean;
}

export interface MagazineBlockContent {
  /** Teks plain (boleh line break). Tidak pernah HTML. */
  text?: string;
  /** Id media di `media_assets` milik site. */
  mediaId?: string;
  /** URL media yang sudah tersimpan (path site atau http/https). */
  mediaUrl?: string;
  /** Nama file/poster untuk alt bila tidak ada teks. */
  alt?: string;
  /** Project D1 yang di-bind; renderer membaca data terbaru. */
  projectId?: string;
}

export type MagazineBlockAction =
  | { kind: 'project'; value?: string }
  | { kind: 'url'; value?: string }
  | { kind: 'email'; value?: string }
  | { kind: 'page'; value?: number }
  | { kind: 'copy-email'; value?: string };

export type MagazineBlockEffectType = 'none' | 'fade' | 'slide-up' | 'pop';

export interface MagazineBlockEffect {
  type: MagazineBlockEffectType;
  /** Jeda animasi dalam milidetik (0 - 2000). */
  delayMs?: number;
}

export type MagazineBlockHover = 'none' | 'zoom' | 'lift' | 'accent';

export type MagazineStackDirection = 'vertical' | 'horizontal';
export type MagazineStackAlign = 'start' | 'center' | 'end';

export interface MagazineStack {
  id: string;
  direction: MagazineStackDirection;
  gap: number;
  align?: MagazineStackAlign;
}

export interface MagazineBlock {
  id: string;
  type: MagazineBlockType;
  /** Koordinat & ukuran dalam satuan halaman (bukan piksel layar). */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Urutan tumpuk; makin besar makin di atas. */
  z: number;
  style: MagazineBlockStyle;
  content: MagazineBlockContent;
  action?: MagazineBlockAction;
  /** Efek muncul (appear animation) saat halaman dibuka. */
  effect?: MagazineBlockEffect;
  /** Efek visual saat kursor menyentuh blok. */
  hover?: MagazineBlockHover;
  /** ID grup Stack (Auto-Layout) pada halaman yang sama. */
  stackId?: string;
}

export interface MagazinePageBackground {
  kind: 'paper' | 'solid' | 'image';
  value?: string;
}

export interface MagazinePage {
  id: string;
  role: MagazinePageRole;
  /** Target navigasi header; halaman pertama per section dipakai. */
  section?: MagazineSection;
  background?: MagazinePageBackground;
  blocks: MagazineBlock[];
  /** Daftar grup Stack (Auto-Layout) di halaman ini. */
  stacks?: MagazineStack[];
}

export interface MagazineTheme {
  ink: string;
  paper: string;
  accent: string;
  presetId?: string;
  headingFont?: string;
  bodyFont?: string;
}

export interface MagazineMaster {
  enabled: boolean;
  headerText?: string;
  footerText?: string;
  showPageNumbers?: boolean;
}

export interface MagazineDoc {
  version: 1;
  format: typeof MAGAZINE_FORMAT;
  theme: MagazineTheme;
  pages: MagazinePage[];
  /** Header & footer master yang otomatis tampil di semua halaman isi (`inner`). */
  master?: MagazineMaster;
}

/** Data project minimal untuk render blok `project` (dari D1). */
export interface MagazineProjectBinding {
  id: string;
  title: string;
  client?: string;
  year?: string | number;
  coverUrl?: string;
  description?: string;
  visibleTemplates?: string[];
}

/** Data kontak minimal untuk render blok `contact` (dari D1). */
export interface MagazineContactBinding {
  email?: string;
  phone?: string;
  address?: string;
  whatsapp?: string;
}

/** State lengkap yang dibaca editor/API. */
export interface MagazineState {
  draft: MagazineDoc;
  published: MagazineDoc | null;
  /** Versi dokumen untuk optimistic concurrency. */
  version: number;
}
