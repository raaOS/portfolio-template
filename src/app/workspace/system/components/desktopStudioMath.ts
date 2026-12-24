import type {
  DesktopIconPosition,
  DesktopIconSize,
  WindowPreference,
} from '@/types/about';
import type { NoteData } from '@/components/os/ui/elements/StickyNoteItem';
import type { Project } from '@/types/projects';

/** Dimensi layar referensi 16:10 — identik dengan panggung pratinjau desktop. */
export const STUDIO_REF_W = 1440;
export const STUDIO_REF_H = 900;

export const STUDIO_TOP_SAFE = 40;
export const STUDIO_BOTTOM_SAFE = 116;
export const STUDIO_SIDE_SAFE = 14;

export const MIN_WINDOW_W = 420;
export const MIN_WINDOW_H = 300;
export const MAX_WINDOW_W = 1360;
export const MAX_WINDOW_H = 740;

export const MIN_NOTE_W = 200;
export const MIN_NOTE_H = 160;
export const MAX_NOTE_W = 640;
export const MAX_NOTE_H = 640;

export const ICON_SIZE_HEIGHT: Record<DesktopIconSize, number> = {
  small: 64,
  medium: 80,
  large: 96,
};

export interface StudioIconItem {
  id: string;
  x: number;
  y: number;
  size: DesktopIconSize;
  zIndex: number;
}

export interface StudioWindowFrame {
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex: number;
  isOpenByDefault: boolean;
}

export interface StudioNoteFrame {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex: number;
}

function isFiniteNum(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function getIconDimensions(
  size: DesktopIconSize,
  project?: Project
): { width: number; height: number } {
  const height = ICON_SIZE_HEIGHT[size] ?? ICON_SIZE_HEIGHT.medium;
  if (!project) {
    // Folder "My Projects"
    return { width: Math.round(height * 1.15), height };
  }
  const ratio =
    project.coverWidth && project.coverHeight && project.coverHeight > 0
      ? project.coverWidth / project.coverHeight
      : 0.85;
  const clampedRatio = Math.max(0.65, Math.min(1.85, ratio));
  return {
    width: Math.max(56, Math.min(168, Math.round(height * clampedRatio))),
    height,
  };
}

export function clampIconPosition(
  x: number,
  y: number,
  width = 88,
  height = 80
): { x: number; y: number } {
  const maxX = Math.max(STUDIO_SIDE_SAFE, STUDIO_REF_W - width - STUDIO_SIDE_SAFE);
  const maxY = Math.max(STUDIO_TOP_SAFE, STUDIO_REF_H - STUDIO_BOTTOM_SAFE - height);
  return {
    x: Math.round(Math.max(STUDIO_SIDE_SAFE, Math.min(x, maxX))),
    y: Math.round(Math.max(STUDIO_TOP_SAFE, Math.min(y, maxY))),
  };
}

export function clampWindowFrame(frame: StudioWindowFrame): StudioWindowFrame {
  const width = Math.round(Math.max(MIN_WINDOW_W, Math.min(frame.width, MAX_WINDOW_W)));
  const height = Math.round(Math.max(MIN_WINDOW_H, Math.min(frame.height, MAX_WINDOW_H)));
  const maxX = Math.max(STUDIO_SIDE_SAFE, STUDIO_REF_W - width - STUDIO_SIDE_SAFE);
  const maxY = Math.max(STUDIO_TOP_SAFE, STUDIO_REF_H - STUDIO_BOTTOM_SAFE - height + 32);
  return {
    ...frame,
    width,
    height,
    x: Math.round(Math.max(STUDIO_SIDE_SAFE, Math.min(frame.x, maxX))),
    y: Math.round(Math.max(STUDIO_TOP_SAFE, Math.min(frame.y, maxY))),
    zIndex: Math.max(1, Math.min(790, Math.round(frame.zIndex))),
  };
}

export function clampNoteFrame(frame: StudioNoteFrame): StudioNoteFrame {
  const width = Math.round(Math.max(MIN_NOTE_W, Math.min(frame.width, MAX_NOTE_W)));
  const height = Math.round(Math.max(MIN_NOTE_H, Math.min(frame.height, MAX_NOTE_H)));
  const maxX = Math.max(STUDIO_SIDE_SAFE, STUDIO_REF_W - width - STUDIO_SIDE_SAFE);
  const maxY = Math.max(STUDIO_TOP_SAFE, STUDIO_REF_H - STUDIO_BOTTOM_SAFE - height + 24);
  return {
    ...frame,
    width,
    height,
    x: Math.round(Math.max(STUDIO_SIDE_SAFE, Math.min(frame.x, maxX))),
    y: Math.round(Math.max(STUDIO_TOP_SAFE, Math.min(frame.y, maxY))),
    zIndex: Math.max(1, Math.min(790, Math.round(frame.zIndex))),
  };
}

/** Hitung posisi slot grid standar (kolom dari atas ke bawah, kiri ke kanan). */
export function computeGridSlot(index: number): { x: number; y: number } {
  const gridX = 128;
  const gridY = 148;
  const margin = 32;
  const topOffset = 60;
  const rows = Math.max(1, Math.floor((STUDIO_REF_H - topOffset - STUDIO_BOTTOM_SAFE) / gridY));
  const col = Math.floor(index / rows);
  const row = index % rows;
  return clampIconPosition(margin + col * gridX, topOffset + 12 + row * gridY);
}

/** Cari slot kosong pertama yang tidak menabrak ikon aktif lainnya. */
export function findOpenIconSlot(existing: StudioIconItem[]): { x: number; y: number } {
  for (let i = 0; i < 48; i += 1) {
    const candidate = computeGridSlot(i);
    const collides = existing.some(
      (item) => Math.abs(item.x - candidate.x) < 76 && Math.abs(item.y - candidate.y) < 76
    );
    if (!collides) return candidate;
  }
  const offset = (existing.length % 8) * 28;
  return clampIconPosition(220 + offset, 120 + offset);
}

export function resolveIconItem(
  id: string,
  saved: DesktopIconPosition | undefined,
  fallbackIndex: number,
  project?: Project
): StudioIconItem {
  const size: DesktopIconSize =
    saved?.size === 'small' || saved?.size === 'medium' || saved?.size === 'large'
      ? saved.size
      : 'medium';
  const dims = getIconDimensions(size, project);

  let rawX: number | null = null;
  let rawY: number | null = null;

  if (saved) {
    if (isFiniteNum(saved.xPct) && isFiniteNum(saved.yPct)) {
      rawX = (saved.xPct / 100) * STUDIO_REF_W;
      rawY = (saved.yPct / 100) * STUDIO_REF_H;
    } else if (
      isFiniteNum(saved.x) &&
      isFiniteNum(saved.y) &&
      isFiniteNum(saved.refScreenWidth) &&
      isFiniteNum(saved.refScreenHeight) &&
      saved.refScreenWidth > 0 &&
      saved.refScreenHeight > 0
    ) {
      rawX = (saved.x / saved.refScreenWidth) * STUDIO_REF_W;
      rawY = (saved.y / saved.refScreenHeight) * STUDIO_REF_H;
    } else if (isFiniteNum(saved.x) && isFiniteNum(saved.y)) {
      rawX = saved.x;
      rawY = saved.y;
    }
  }

  const slot =
    rawX !== null && rawY !== null
      ? clampIconPosition(rawX, rawY, dims.width, dims.height)
      : computeGridSlot(fallbackIndex);

  return {
    id,
    x: slot.x,
    y: slot.y,
    size,
    zIndex: isFiniteNum(saved?.zIndex) ? Math.max(1, Math.min(790, Math.round(saved.zIndex))) : 20 + fallbackIndex,
  };
}

export function resolveAboutWindowFrame(pref: WindowPreference | undefined): StudioWindowFrame {
  const defaultFrame: StudioWindowFrame = {
    x: 100,
    y: 80,
    width: 900,
    height: 600,
    zIndex: 10,
    isOpenByDefault: true,
  };
  if (!pref) return defaultFrame;

  const width = isFiniteNum(pref.widthPct)
    ? (pref.widthPct / 100) * STUDIO_REF_W
    : isFiniteNum(pref.width)
      ? pref.width
      : defaultFrame.width;
  const height = isFiniteNum(pref.heightPct)
    ? (pref.heightPct / 100) * STUDIO_REF_H
    : isFiniteNum(pref.height)
      ? pref.height
      : defaultFrame.height;
  const x = isFiniteNum(pref.xPct)
    ? (pref.xPct / 100) * STUDIO_REF_W
    : isFiniteNum(pref.x)
      ? pref.x
      : defaultFrame.x;
  const y = isFiniteNum(pref.yPct)
    ? (pref.yPct / 100) * STUDIO_REF_H
    : isFiniteNum(pref.y)
      ? pref.y
      : defaultFrame.y;

  return clampWindowFrame({
    x,
    y,
    width,
    height,
    zIndex: isFiniteNum(pref.zIndex) ? pref.zIndex : defaultFrame.zIndex,
    isOpenByDefault: pref.isOpenByDefault ?? true,
  });
}

export function resolveNoteFrame(note: NoteData, index: number): StudioNoteFrame {
  const defaultW = 280;
  const defaultH = 280;
  const width = isFiniteNum(note.widthPct)
    ? (note.widthPct / 100) * STUDIO_REF_W
    : isFiniteNum(note.width)
      ? note.width
      : defaultW;
  const height = isFiniteNum(note.heightPct)
    ? (note.heightPct / 100) * STUDIO_REF_H
    : isFiniteNum(note.height)
      ? note.height
      : defaultH;
  const x = isFiniteNum(note.xPct)
    ? (note.xPct / 100) * STUDIO_REF_W
    : isFiniteNum(note.x)
      ? note.x
      : Math.max(40, STUDIO_REF_W - width - 60 - index * 24);
  const y = isFiniteNum(note.yPct)
    ? (note.yPct / 100) * STUDIO_REF_H
    : isFiniteNum(note.y)
      ? note.y
      : 90 + index * 24;

  return clampNoteFrame({
    id: note.id,
    x,
    y,
    width,
    height,
    zIndex: isFiniteNum(note.zIndex) ? note.zIndex : 100 + index,
  });
}

export function serializeIconPosition(
  item: StudioIconItem,
  existing?: DesktopIconPosition
): DesktopIconPosition {
  return {
    ...(existing?.rotate !== undefined ? { rotate: existing.rotate } : {}),
    ...(existing?.attachment !== undefined ? { attachment: existing.attachment } : {}),
    x: Math.round(item.x),
    y: Math.round(item.y),
    xPct: round2((item.x / STUDIO_REF_W) * 100),
    yPct: round2((item.y / STUDIO_REF_H) * 100),
    refScreenWidth: STUDIO_REF_W,
    refScreenHeight: STUDIO_REF_H,
    size: item.size,
    zIndex: Math.round(item.zIndex),
  };
}

export function serializeWindowFrame(frame: StudioWindowFrame): WindowPreference {
  const clamped = clampWindowFrame(frame);
  return {
    x: clamped.x,
    y: clamped.y,
    width: clamped.width,
    height: clamped.height,
    xPct: round2((clamped.x / STUDIO_REF_W) * 100),
    yPct: round2((clamped.y / STUDIO_REF_H) * 100),
    widthPct: round2((clamped.width / STUDIO_REF_W) * 100),
    heightPct: round2((clamped.height / STUDIO_REF_H) * 100),
    refScreenWidth: STUDIO_REF_W,
    refScreenHeight: STUDIO_REF_H,
    zIndex: clamped.zIndex,
    isOpenByDefault: clamped.isOpenByDefault,
  };
}

export function applyNoteFrameToNote(note: NoteData, frame: StudioNoteFrame): NoteData {
  const clamped = clampNoteFrame(frame);
  return {
    ...note,
    x: clamped.x,
    y: clamped.y,
    width: clamped.width,
    height: clamped.height,
    xPct: round2((clamped.x / STUDIO_REF_W) * 100),
    yPct: round2((clamped.y / STUDIO_REF_H) * 100),
    widthPct: round2((clamped.width / STUDIO_REF_W) * 100),
    heightPct: round2((clamped.height / STUDIO_REF_H) * 100),
    refScreenWidth: STUDIO_REF_W,
    refScreenHeight: STUDIO_REF_H,
    zIndex: clamped.zIndex,
  };
}

/** Konversi HTML catatan tempel menjadi teks biasa aman untuk pratinjau panggung (tanpa innerHTML). */
export function stripHtmlPreview(html: string): string {
  return (html || '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(div|p|li|h[1-6])>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
