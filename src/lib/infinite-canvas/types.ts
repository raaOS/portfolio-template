import type { CardAttachmentStyle } from '@/types/about';

export const CANVAS_DOC_MAX_CARDS = 10;
export const CANVAS_DOC_MAX_JSON_BYTES = 256 * 1024;

export type CanvasGridStyle = 'dots' | 'grid' | 'blank';

export interface CanvasCardDoc {
  projectId: string;
  x: number;
  y: number;
  rotate: number;
  /** Override tempelan; kosong = otomatis dari hash project id. */
  attachment?: CardAttachmentStyle;
}

export interface InfiniteCanvasDoc {
  /** Urutan array = z-index (belakang → depan). */
  cards: CanvasCardDoc[];
  /** Zoom awal pengunjung (0.4–1.5). */
  initialZoom: number;
  gridStyle: CanvasGridStyle;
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
};
