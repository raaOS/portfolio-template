import { z } from 'zod';
import { CANVAS_WORLD_BOUNDS } from './layout';
import {
  CANVAS_DOC_MAX_CARDS,
  type InfiniteCanvasDoc,
} from './types';
import { normalizeCanvasDoc } from './attachments';

const attachmentSchema = z.enum(['paperclip', 'tape', 'pin', 'none']);

const cardSchema = z
  .object({
    projectId: z.string().trim().min(1).max(200),
    x: z.number().min(CANVAS_WORLD_BOUNDS.minX).max(CANVAS_WORLD_BOUNDS.maxX),
    y: z.number().min(CANVAS_WORLD_BOUNDS.minY).max(CANVAS_WORLD_BOUNDS.maxY),
    rotate: z.number().min(-180).max(180),
    attachment: attachmentSchema.optional(),
  })
  .strict();

export const canvasDocSchema = z
  .object({
    cards: z.array(cardSchema).max(CANVAS_DOC_MAX_CARDS),
    initialZoom: z.number().min(0.4).max(1.5),
    gridStyle: z.enum(['dots', 'grid', 'blank']),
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
 * Aturan publish: 1–10 kartu, semua project ada dan published.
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
