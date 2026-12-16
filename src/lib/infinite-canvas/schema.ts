import { z } from 'zod';
import { CANVAS_BOARD_BOUNDS } from './layout';
import {
  CANVAS_DOC_MAX_ARROWS,
  CANVAS_DOC_MAX_CARDS,
  CANVAS_DOC_MAX_NOTES,
  CANVAS_DOC_MAX_PHOTOS,
  CANVAS_DOC_MAX_ZONES,
  type InfiniteCanvasDoc,
} from './types';
import { normalizeCanvasDoc } from './attachments';

const MAX_BOUNDS = CANVAS_BOARD_BOUNDS.extra;
const attachmentSchema = z.enum(['paperclip', 'tape', 'pin', 'none']);
const itemSizeSchema = z.enum(['sm', 'md', 'lg']);

const coordX = z.number().min(MAX_BOUNDS.minX).max(MAX_BOUNDS.maxX);
const coordY = z.number().min(MAX_BOUNDS.minY).max(MAX_BOUNDS.maxY);

const mediaUrlSchema = z
  .string()
  .max(2048)
  .refine((value) => {
    if (!value) return true;
    if (/["'\n\r\\]/.test(value)) return false;
    if (value.startsWith('/')) return !value.startsWith('//');
    try {
      const parsed = new URL(value);
      return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch {
      return false;
    }
  }, 'URL media tidak valid');

const cardSchema = z
  .object({
    projectId: z.string().trim().min(1).max(200),
    x: coordX,
    y: coordY,
    rotate: z.number().min(-180).max(180),
    attachment: attachmentSchema.optional(),
    size: itemSizeSchema.optional(),
  })
  .strict();

const noteSchema = z
  .object({
    id: z.string().trim().min(1).max(80),
    text: z.string().max(400),
    x: coordX,
    y: coordY,
    rotate: z.number().min(-180).max(180),
    tone: z.enum(['yellow', 'white', 'dark', 'lime']),
    attachment: attachmentSchema.optional(),
    width: z.number().min(160).max(360).optional(),
  })
  .strict();

const zoneSchema = z
  .object({
    id: z.string().trim().min(1).max(80),
    title: z.string().max(60),
    subtitle: z.string().max(120).optional(),
    x: coordX,
    y: coordY,
    rotate: z.number().min(-45).max(45).optional(),
    size: itemSizeSchema.optional(),
  })
  .strict();

const photoSchema = z
  .object({
    id: z.string().trim().min(1).max(80),
    mediaUrl: mediaUrlSchema,
    caption: z.string().max(120).optional(),
    x: coordX,
    y: coordY,
    rotate: z.number().min(-180).max(180),
    attachment: attachmentSchema.optional(),
    size: itemSizeSchema.optional(),
  })
  .strict();

const arrowSchema = z
  .object({
    id: z.string().trim().min(1).max(80),
    fromX: coordX,
    fromY: coordY,
    toX: coordX,
    toY: coordY,
    label: z.string().max(60).optional(),
    curved: z.boolean().optional(),
  })
  .strict();

export const canvasDocSchema = z
  .object({
    cards: z.array(cardSchema).max(CANVAS_DOC_MAX_CARDS),
    initialZoom: z.number().min(0.4).max(1.5),
    gridStyle: z.enum(['dots', 'grid', 'blank']),
    boardSize: z.enum(['compact', 'standard', 'extra']).optional(),
    surface: z.enum(['brutalist', 'paper', 'blueprint', 'studio-dark']).optional(),
    notes: z.array(noteSchema).max(CANVAS_DOC_MAX_NOTES).optional(),
    zones: z.array(zoneSchema).max(CANVAS_DOC_MAX_ZONES).optional(),
    photos: z.array(photoSchema).max(CANVAS_DOC_MAX_PHOTOS).optional(),
    arrows: z.array(arrowSchema).max(CANVAS_DOC_MAX_ARROWS).optional(),
  })
  .strict()
  .superRefine((doc, ctx) => {
    const seen = new Set<string>();
    doc.cards.forEach((card, index) => {
      if (seen.has(card.projectId)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['cards', index, 'projectId'],
          message: 'Project yang sama dipakai lebih dari satu kartu.',
        });
      }
      seen.add(card.projectId);
    });
  });

export function safeParseCanvasDoc(
  input: unknown
): { ok: true; doc: InfiniteCanvasDoc } | { ok: false; issues: string[] } {
  const parsed = canvasDocSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      issues: parsed.error.issues.map((issue) => {
        const path = issue.path.length ? `${issue.path.join('.')}: ` : '';
        return `${path}${issue.message}`;
      }),
    };
  }
  return { ok: true, doc: normalizeCanvasDoc(parsed.data as InfiniteCanvasDoc) };
}

export interface PublishProjectInfo {
  id: string;
  status?: string;
}

/**
 * Aturan publish: 1–20 kartu, semua project ada dan published.
 * Mengembalikan daftar issue (kosong = siap publish).
 */
export function checkCanvasPublishable(
  doc: InfiniteCanvasDoc,
  projects: PublishProjectInfo[]
): { ok: boolean; issues: string[] } {
  const issues: string[] = [];
  const projectMap = new Map(projects.map((project) => [project.id, project]));

  if (doc.cards.length === 0) {
    issues.push('Tambahkan minimal satu kartu karya sebelum publish.');
  }
  if (doc.cards.length > CANVAS_DOC_MAX_CARDS) {
    issues.push(`Maksimal ${CANVAS_DOC_MAX_CARDS} kartu.`);
  }

  doc.cards.forEach((card) => {
    const project = projectMap.get(card.projectId);
    if (!project) {
      issues.push(`Project "${card.projectId}" tidak ditemukan atau belum dipublikasikan.`);
    } else if (project.status && project.status !== 'published') {
      issues.push(`Project "${card.projectId}" masih draft. Publikasikan dulu project-nya.`);
    }
  });

  return { ok: issues.length === 0, issues };
}
