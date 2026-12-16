import type { CardAttachmentStyle } from '@/types/about';

export const CANVAS_DOC_MAX_CARDS = 20;
export const CANVAS_DOC_MAX_NOTES = 30;
export const CANVAS_DOC_MAX_ZONES = 16;
export const CANVAS_DOC_MAX_PHOTOS = 20;
export const CANVAS_DOC_MAX_ARROWS = 20;
export const CANVAS_DOC_MAX_JSON_BYTES = 256 * 1024;

export type CanvasGridStyle = 'dots' | 'grid' | 'blank';
export type CanvasBoardSize = 'compact' | 'standard' | 'extra';
export type CanvasSurfacePreset = 'brutalist' | 'paper' | 'blueprint' | 'studio-dark';
export type CanvasItemSize = 'sm' | 'md' | 'lg';
export type CanvasNoteTone = 'yellow' | 'white' | 'dark' | 'lime';

export interface CanvasCardDoc {
  projectId: string;
  x: number;
  y: number;
  rotate: number;
  /** Override tempelan; kosong = otomatis dari hash project id. */
  attachment?: CardAttachmentStyle;
  /** Ukuran tampilan kartu di kanvas (`sm` | `md` | `lg`). */
  size?: CanvasItemSize;
}

export interface CanvasNoteItem {
  id: string;
  text: string;
  x: number;
  y: number;
  rotate: number;
  tone: CanvasNoteTone;
  attachment?: CardAttachmentStyle;
  width?: number;
}

export interface CanvasZoneItem {
  id: string;
  title: string;
  subtitle?: string;
  x: number;
  y: number;
  rotate?: number;
  size?: CanvasItemSize;
}

export interface CanvasPhotoItem {
  id: string;
  mediaUrl: string;
  caption?: string;
  x: number;
  y: number;
  rotate: number;
  attachment?: CardAttachmentStyle;
  size?: CanvasItemSize;
}

export interface CanvasArrowItem {
  id: string;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  label?: string;
  curved?: boolean;
}

export interface InfiniteCanvasDoc {
  /** Urutan array = z-index (belakang → depan). */
  cards: CanvasCardDoc[];
  /** Zoom awal pengunjung (0.4–1.5). */
  initialZoom: number;
  gridStyle: CanvasGridStyle;
  /** Ukuran area papan kanvas (`compact` 2400×2000 | `standard` 3600×2800 | `extra` 4800×3600). */
  boardSize?: CanvasBoardSize;
  /** Tema warna & suasana permukaan meja kanvas. */
  surface?: CanvasSurfacePreset;
  /** Sticky notes / memo kertas bebas di kanvas. */
  notes?: CanvasNoteItem[];
  /** Label zona / judul area di lantai kanvas. */
  zones?: CanvasZoneItem[];
  /** Foto lepas bergaya Polaroid / kliping di kanvas. */
  photos?: CanvasPhotoItem[];
  /** Panah / garis petunjuk antar-item di kanvas. */
  arrows?: CanvasArrowItem[];
}

export interface InfiniteCanvasState {
  draft: InfiniteCanvasDoc;
  published: InfiniteCanvasDoc | null;
  version: number;
  /** true bila draft belum pernah disimpan dan berasal dari data lama/scaffold. */
  migrated: boolean;
}

export const EMPTY_CANVAS_DOC: InfiniteCanvasDoc = {
  cards: [],
  initialZoom: 0.85,
  gridStyle: 'dots',
  boardSize: 'standard',
  surface: 'brutalist',
};
