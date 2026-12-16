/**
 * Tempelan fisik kartu karya (paperclip / tape / pin).
 *
 * Gaya default ditentukan otomatis dari hash `projectId` supaya setiap kartu
 * beda tanpa admin harus mengatur satu per satu. Editor tetap bisa override.
 */
import type { CardAttachmentStyle } from '@/types/about';
import {
  normalizeAngle,
  clampCanvasPosition,
  clampNumber,
  getCanvasWorldBounds,
} from './layout';
import type {
  CanvasArrowItem,
  CanvasBoardSize,
  CanvasCardDoc,
  CanvasGridStyle,
  CanvasNoteItem,
  CanvasPhotoItem,
  CanvasSurfacePreset,
  CanvasZoneItem,
  InfiniteCanvasDoc,
} from './types';
import {
  CANVAS_DOC_MAX_ARROWS,
  CANVAS_DOC_MAX_CARDS,
  CANVAS_DOC_MAX_NOTES,
  CANVAS_DOC_MAX_PHOTOS,
  CANVAS_DOC_MAX_ZONES,
} from './types';

export type CardAttachmentSide = 'left' | 'right';

const AUTO_STYLES: CardAttachmentStyle[] = ['paperclip', 'tape', 'pin'];

const OVERRIDE_ORDER: Array<CardAttachmentStyle | undefined> = [
  undefined, // otomatis
  'paperclip',
  'tape',
  'pin',
  'none',
];

export const ATTACHMENT_LABELS: Record<CardAttachmentStyle, string> = {
  paperclip: 'Paperclip',
  tape: 'Tape',
  pin: 'Pin',
  none: 'Tanpa tempelan',
};

function hashId(value: string): number {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) {
    hash = (Math.imul(hash, 31) + value.charCodeAt(i)) >>> 0;
  }
  return hash;
}

export function isCardAttachmentStyle(value: unknown): value is CardAttachmentStyle {
  return value === 'paperclip' || value === 'tape' || value === 'pin' || value === 'none';
}

export function autoAttachment(
  projectId: string,
  previous?: CardAttachmentStyle
): CardAttachmentStyle {
  const index = hashId(projectId) % AUTO_STYLES.length;
  const style = AUTO_STYLES[index];
  if (previous && style === previous) {
    return AUTO_STYLES[(index + 1) % AUTO_STYLES.length];
  }
  return style;
}

/** Siklus override: auto → paperclip → tape → pin → none → auto. */
export function cycleAttachment(
  current?: CardAttachmentStyle
): CardAttachmentStyle | undefined {
  const index = OVERRIDE_ORDER.indexOf(current);
  const nextIndex = index >= 0 ? (index + 1) % OVERRIDE_ORDER.length : 1;
  return OVERRIDE_ORDER[nextIndex];
}

export function attachmentSide(projectId: string): CardAttachmentSide {
  return hashId(projectId) % 2 === 0 ? 'left' : 'right';
}

export function attachmentLabel(style: CardAttachmentStyle | undefined): string {
  return style ? ATTACHMENT_LABELS[style] : 'Otomatis';
}

/** Gaya efektif untuk seluruh kartu, menjaga tetangga tidak kembar. */
export function resolveEffectiveAttachments(
  cards: CanvasCardDoc[]
): Record<string, CardAttachmentStyle> {
  const map: Record<string, CardAttachmentStyle> = {};
  let previous: CardAttachmentStyle | undefined;

  cards.forEach((card) => {
    const style = card.attachment ?? autoAttachment(card.projectId, previous);
    map[card.projectId] = style;
    previous = style;
  });

  return map;
}

const GRID_STYLES: CanvasGridStyle[] = ['dots', 'grid', 'blank'];
const BOARD_SIZES: CanvasBoardSize[] = ['compact', 'standard', 'extra'];
const SURFACES: CanvasSurfacePreset[] = ['brutalist', 'paper', 'blueprint', 'studio-dark'];

export function normalizeCanvasDoc(doc: InfiniteCanvasDoc): InfiniteCanvasDoc {
  const boardSize = doc.boardSize && BOARD_SIZES.includes(doc.boardSize) ? doc.boardSize : undefined;
  const bounds = getCanvasWorldBounds(boardSize);
  const seen = new Set<string>();
  const cards: CanvasCardDoc[] = [];

  for (const card of doc.cards) {
    if (!card.projectId || seen.has(card.projectId)) continue;
    seen.add(card.projectId);
    const position = clampCanvasPosition(card.x, card.y, bounds);
    cards.push({
      projectId: card.projectId,
      x: position.x,
      y: position.y,
      rotate: normalizeAngle(card.rotate),
      ...(card.attachment ? { attachment: card.attachment } : {}),
      ...(card.size ? { size: card.size } : {}),
    });
    if (cards.length >= CANVAS_DOC_MAX_CARDS) break;
  }

  const notes: CanvasNoteItem[] | undefined = doc.notes?.slice(0, CANVAS_DOC_MAX_NOTES).map((n) => {
    const pos = clampCanvasPosition(n.x, n.y, bounds);
    return {
      ...n,
      x: pos.x,
      y: pos.y,
      rotate: normalizeAngle(n.rotate),
      ...(typeof n.width === 'number' ? { width: Math.round(clampNumber(n.width, 160, 360)) } : {}),
    };
  });

  const zones: CanvasZoneItem[] | undefined = doc.zones?.slice(0, CANVAS_DOC_MAX_ZONES).map((z) => {
    const pos = clampCanvasPosition(z.x, z.y, bounds);
    return {
      ...z,
      x: pos.x,
      y: pos.y,
      ...(typeof z.rotate === 'number' ? { rotate: normalizeAngle(z.rotate) } : {}),
    };
  });

  const photos: CanvasPhotoItem[] | undefined = doc.photos
    ?.slice(0, CANVAS_DOC_MAX_PHOTOS)
    .map((p) => {
      const pos = clampCanvasPosition(p.x, p.y, bounds);
      return {
        ...p,
        x: pos.x,
        y: pos.y,
        rotate: normalizeAngle(p.rotate),
      };
    });

  const arrows: CanvasArrowItem[] | undefined = doc.arrows
    ?.slice(0, CANVAS_DOC_MAX_ARROWS)
    .map((a) => {
      const from = clampCanvasPosition(a.fromX, a.fromY, bounds);
      const to = clampCanvasPosition(a.toX, a.toY, bounds);
      return {
        ...a,
        fromX: from.x,
        fromY: from.y,
        toX: to.x,
        toY: to.y,
      };
    });

  const surface = doc.surface && SURFACES.includes(doc.surface) ? doc.surface : undefined;

  return {
    cards,
    initialZoom: clampNumber(doc.initialZoom, 0.4, 1.5),
    gridStyle: GRID_STYLES.includes(doc.gridStyle) ? doc.gridStyle : 'dots',
    ...(boardSize ? { boardSize } : {}),
    ...(surface ? { surface } : {}),
    ...(notes && notes.length > 0 ? { notes } : {}),
    ...(zones && zones.length > 0 ? { zones } : {}),
    ...(photos && photos.length > 0 ? { photos } : {}),
    ...(arrows && arrows.length > 0 ? { arrows } : {}),
  };
}
