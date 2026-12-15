/**
 * Tempelan fisik kartu karya (paperclip / tape / pin).
 *
 * Gaya default ditentukan otomatis dari hash `projectId` supaya setiap kartu
 * beda tanpa admin harus mengatur satu per satu. Editor tetap bisa override.
 */
import type { CardAttachmentStyle } from '@/types/about';
import { normalizeAngle, clampCanvasPosition, clampNumber } from './layout';
import type { CanvasCardDoc, InfiniteCanvasDoc, CanvasGridStyle } from './types';
import { CANVAS_DOC_MAX_CARDS } from './types';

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

export function normalizeCanvasDoc(doc: InfiniteCanvasDoc): InfiniteCanvasDoc {
  const seen = new Set<string>();
  const cards: CanvasCardDoc[] = [];

  for (const card of doc.cards) {
    if (!card.projectId || seen.has(card.projectId)) continue;
    seen.add(card.projectId);
    const position = clampCanvasPosition(card.x, card.y);
    cards.push({
      projectId: card.projectId,
      x: position.x,
      y: position.y,
      rotate: normalizeAngle(card.rotate),
      ...(card.attachment ? { attachment: card.attachment } : {}),
    });
    if (cards.length >= CANVAS_DOC_MAX_CARDS) break;
  }

  return {
    cards,
    initialZoom: clampNumber(doc.initialZoom, 0.4, 1.5),
    gridStyle: GRID_STYLES.includes(doc.gridStyle) ? doc.gridStyle : 'dots',
  };
}
