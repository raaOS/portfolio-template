/**
 * LeafThrough Magazine — Validasi & normalisasi dokumen.
 *
 * Semua input dari client lewat sini sebelum disimpan. Aturan:
 * - Zod strict: field tak dikenal ditolak (bukan disimpan diam-diam).
 * - Teks plain, maks 2.000 karakter, tidak ada HTML.
 * - URL aksi hanya `http:`, `https:`, atau email valid.
 * - Koordinat dinormalisasi (clamp ke halaman, id duplikat diperbaiki).
 * - Draft boleh ganjil; publish wajib genap (lihat `checkPublishable`).
 *
 * @module magazine/schema
 */
import { z } from 'zod';
import {
  MAGAZINE_FORMAT,
  MAGAZINE_MAX_BLOCKS_PER_PAGE,
  MAGAZINE_MAX_PAGES,
  MAGAZINE_MAX_TEXT_LENGTH,
  MAGAZINE_MIN_BLOCK_SIZE,
  MAGAZINE_MIN_PAGES,
  MAGAZINE_PAGE_HEIGHT,
  MAGAZINE_PAGE_WIDTH,
  type MagazineBlock,
  type MagazineDoc,
  type MagazinePage,
} from '@/types/magazine';

const COLOR_PATTERN =
  /^(#[0-9a-fA-F]{3,8}|transparent|rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*(,\s*(0|1|0?\.\d+)\s*)?\))$/;

const colorSchema = z
  .string()
  .max(64)
  .regex(COLOR_PATTERN, 'Warna harus hex, rgb(), rgba(), atau transparent');

const finiteNumber = z
  .number()
  .refine((value) => Number.isFinite(value), 'Angka harus finite');

const textSchema = z.string().max(MAGAZINE_MAX_TEXT_LENGTH, `Teks maks ${MAGAZINE_MAX_TEXT_LENGTH} karakter`);

const UNSAFE_CSS_URL_CHARS = /["'\n\r\\]/;

const mediaUrlSchema = z
  .string()
  .max(2048)
  .refine((value) => {
    if (!value || UNSAFE_CSS_URL_CHARS.test(value)) return false;
    if (value.startsWith('/')) {
      return !value.startsWith('//');
    }
    try {
      const parsed = new URL(value);
      return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch {
      return false;
    }
  }, 'URL media tidak valid');

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const blockActionSchema = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: z.literal('project'),
    value: z.string().max(128).optional(),
  }),
  z.strictObject({
    kind: z.literal('url'),
    value: z
      .string()
      .max(2048)
      .refine((value) => {
        try {
          const parsed = new URL(value);
          return parsed.protocol === 'http:' || parsed.protocol === 'https:';
        } catch {
          return false;
        }
      }, 'URL aksi hanya http atau https'),
  }),
  z.strictObject({
    kind: z.literal('email'),
    value: z.string().max(320).regex(EMAIL_PATTERN, 'Email tidak valid'),
  }),
  z.strictObject({
    kind: z.literal('page'),
    value: finiteNumber.int().min(1).max(MAGAZINE_MAX_PAGES).optional(),
  }),
  z.strictObject({
    kind: z.literal('copy-email'),
    value: z.string().max(320).regex(EMAIL_PATTERN, 'Email tidak valid'),
  }),
]);

const blockEffectSchema = z.strictObject({
  type: z.enum(['none', 'fade', 'slide-up', 'pop']),
  delayMs: finiteNumber.min(0).max(2000).optional(),
});

const blockHoverSchema = z.enum(['none', 'zoom', 'lift', 'accent']);

const stackSchema = z.strictObject({
  id: z.string().min(1).max(64),
  direction: z.enum(['vertical', 'horizontal']),
  gap: finiteNumber.min(0).max(120),
  align: z.enum(['start', 'center', 'end']).optional(),
});

const blockStyleSchema = z
  .strictObject({
    fontFamily: z.string().max(120).optional(),
    fontSize: finiteNumber.min(4).max(400).optional(),
    fontWeight: finiteNumber.min(100).max(900).optional(),
    lineHeight: finiteNumber.min(0.5).max(5).optional(),
    letterSpacing: finiteNumber.min(-20).max(100).optional(),
    align: z.enum(['left', 'center', 'right']).optional(),
    color: colorSchema.optional(),
    background: colorSchema.optional(),
    radius: finiteNumber.min(0).max(999).optional(),
    fit: z.enum(['contain', 'cover']).optional(),
    borderWidth: finiteNumber.min(0).max(40).optional(),
    borderColor: colorSchema.optional(),
    uppercase: z.boolean().optional(),
  })
  .default({});

const blockContentSchema = z
  .strictObject({
    text: textSchema.optional(),
    mediaId: z.string().max(128).optional(),
    mediaUrl: mediaUrlSchema.optional(),
    alt: z.string().max(300).optional(),
    projectId: z.string().max(128).optional(),
  })
  .default({});

const blockSchema = z.strictObject({
  id: z.string().min(1).max(128),
  type: z.enum([
    'text',
    'heading',
    'image',
    'project',
    'quote',
    'contact',
    'divider',
    'shape',
  ]),
  // Rentang longgar: normalisasi yang meng-clamp ke halaman (bukan 400).
  x: finiteNumber.min(-10_000).max(10_000),
  y: finiteNumber.min(-10_000).max(10_000),
  w: finiteNumber.min(-10_000).max(10_000),
  h: finiteNumber.min(-10_000).max(10_000),
  z: finiteNumber.min(-1000).max(1000).default(0),
  style: blockStyleSchema,
  content: blockContentSchema,
  action: blockActionSchema.optional(),
  effect: blockEffectSchema.optional(),
  hover: blockHoverSchema.optional(),
  stackId: z.string().min(1).max(64).optional(),
});

const pageBackgroundSchema = z
  .strictObject({
    kind: z.enum(['paper', 'solid', 'image']),
    value: z.string().max(2048).optional(),
  })
  .superRefine((bg, ctx) => {
    if (bg.kind === 'solid' && bg.value !== undefined) {
      const res = colorSchema.safeParse(bg.value);
      if (!res.success) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['value'],
          message: res.error.issues[0]?.message ?? 'Warna latar tidak valid',
        });
      }
    }
    if (bg.kind === 'image' && bg.value !== undefined) {
      const res = mediaUrlSchema.safeParse(bg.value);
      if (!res.success) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['value'],
          message: res.error.issues[0]?.message ?? 'URL latar tidak valid',
        });
      }
    }
  });

const pageSchema = z.strictObject({
  id: z.string().min(1).max(128),
  role: z.enum(['cover', 'inner', 'back']),
  section: z.enum(['about', 'work', 'experience', 'contact']).optional(),
  background: pageBackgroundSchema.optional(),
  blocks: z.array(blockSchema).max(MAGAZINE_MAX_BLOCKS_PER_PAGE),
  stacks: z.array(stackSchema).max(20).optional(),
});

const themeSchema = z.strictObject({
  ink: colorSchema,
  paper: colorSchema,
  accent: colorSchema,
  presetId: z.string().max(64).optional(),
  headingFont: z.string().max(120).optional(),
  bodyFont: z.string().max(120).optional(),
});

const masterSchema = z.strictObject({
  enabled: z.boolean(),
  headerText: z.string().max(120).optional(),
  footerText: z.string().max(120).optional(),
  showPageNumbers: z.boolean().optional(),
});

export const magazineDocSchema = z.strictObject({
  version: z.literal(1),
  format: z.literal(MAGAZINE_FORMAT),
  theme: themeSchema,
  pages: z.array(pageSchema).min(MAGAZINE_MIN_PAGES).max(MAGAZINE_MAX_PAGES),
  master: masterSchema.optional(),
});

export type MagazineDocInput = z.input<typeof magazineDocSchema>;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function makeIdFactory() {
  let counter = 0;
  return (prefix: string) => {
    counter += 1;
    return `${prefix}-${counter}`;
  };
}

function allocateUniqueId(
  candidate: string,
  prefix: string,
  used: Set<string>,
  nextId: (prefix: string) => string
): string {
  let id = candidate.trim();
  while (!id || used.has(id)) {
    id = nextId(prefix);
  }
  used.add(id);
  return id;
}

function normalizeBlock(block: MagazineBlock): MagazineBlock {
  const maxX = MAGAZINE_PAGE_WIDTH - MAGAZINE_MIN_BLOCK_SIZE;
  const maxY = MAGAZINE_PAGE_HEIGHT - MAGAZINE_MIN_BLOCK_SIZE;
  const x = Math.round(clamp(block.x, 0, maxX));
  const y = Math.round(clamp(block.y, 0, maxY));
  const w = Math.round(
    clamp(block.w, MAGAZINE_MIN_BLOCK_SIZE, MAGAZINE_PAGE_WIDTH - x)
  );
  const h = Math.round(
    clamp(block.h, MAGAZINE_MIN_BLOCK_SIZE, MAGAZINE_PAGE_HEIGHT - y)
  );
  const z = Math.round(clamp(block.z, -1000, 1000));
  return {
    ...block,
    x,
    y,
    w,
    h,
    z,
  };
}

function normalizePage(page: MagazinePage): MagazinePage {
  const validStackIds = new Set((page.stacks ?? []).map((s) => s.id));
  const normalizedBlocks: MagazineBlock[] = page.blocks.map((raw): MagazineBlock => {
    const block = normalizeBlock(raw);
    if (block.stackId && !validStackIds.has(block.stackId)) {
      const { stackId: _unused, ...rest } = block;
      return rest;
    }
    return block;
  });

  const activeStacks = page.stacks?.filter((stack) => {
    const count = normalizedBlocks.filter((b) => b.stackId === stack.id).length;
    return count >= 2;
  });
  const keptIds = new Set((activeStacks ?? []).map((s) => s.id));
  const cleanedBlocks: MagazineBlock[] = normalizedBlocks.map((block): MagazineBlock => {
    if (block.stackId && !keptIds.has(block.stackId)) {
      const { stackId: _unused, ...rest } = block;
      return rest;
    }
    return block;
  });

  const { stacks: _oldStacks, ...pageBase } = page;
  if (activeStacks && activeStacks.length > 0) {
    return {
      ...pageBase,
      blocks: cleanedBlocks,
      stacks: activeStacks,
    };
  }
  return {
    ...pageBase,
    blocks: cleanedBlocks,
  };
}

/**
 * Perbaiki id duplikat dan clamp koordinat. Dipanggil setelah `schema.parse`,
 * jadi bentuk data sudah dijamin valid.
 */
export function normalizeMagazineDoc(doc: MagazineDoc): MagazineDoc {
  const nextId = makeIdFactory();
  const usedPageIds = new Set<string>();
  const usedBlockIds = new Set<string>();

  const pages = doc.pages.map((page) => {
    const normalized = normalizePage(page);
    normalized.id = allocateUniqueId(normalized.id, 'page', usedPageIds, nextId);

    normalized.blocks = normalized.blocks.map((block) => ({
      ...block,
      id: allocateUniqueId(block.id, 'block', usedBlockIds, nextId),
    }));

    return normalized;
  });

  return { ...doc, pages };
}

/** Parse + normalisasi. Melempar `ZodError` bila bentuk data salah. */
export function parseMagazineDoc(input: unknown): MagazineDoc {
  const parsed = magazineDocSchema.parse(input) as MagazineDoc;
  return normalizeMagazineDoc(parsed);
}

/** Versi aman: `{ ok: true, doc }` atau `{ ok: false, issues }`. */
export function safeParseMagazineDoc(
  input: unknown
): { ok: true; doc: MagazineDoc } | { ok: false; issues: string[] } {
  const result = magazineDocSchema.safeParse(input);
  if (!result.success) {
    return {
      ok: false,
      issues: result.error.issues.map((issue) => {
        const path = issue.path.length ? `${issue.path.join('.')}: ` : '';
        return `${path}${issue.message}`;
      }),
    };
  }
  return { ok: true, doc: normalizeMagazineDoc(result.data as MagazineDoc) };
}

export interface PublishCheck {
  ok: boolean;
  /** Masalah yang memblokir publish. */
  issues: string[];
  /** Catatan yang tidak memblokir publish. */
  warnings: string[];
}

/**
 * Aturan publish: jumlah halaman genap, cover di halaman pertama, back cover
 * di halaman terakhir, blok project sudah memilih karya, blok gambar punya
 * sumber. Draft ganjil tetap boleh disimpan.
 */
export function checkPublishable(doc: MagazineDoc): PublishCheck {
  const issues: string[] = [];
  const warnings: string[] = [];

  if (doc.pages.length < MAGAZINE_MIN_PAGES || doc.pages.length > MAGAZINE_MAX_PAGES) {
    issues.push(
      `Jumlah halaman harus ${MAGAZINE_MIN_PAGES}–${MAGAZINE_MAX_PAGES}.`
    );
  }

  if (doc.pages.length % 2 !== 0) {
    issues.push('Jumlah halaman harus genap — tambah 1 atau hapus 1 halaman.');
  }

  if (doc.pages[0]?.role !== 'cover') {
    warnings.push('Halaman pertama sebaiknya ber-role cover.');
  }
  if (doc.pages[doc.pages.length - 1]?.role !== 'back') {
    warnings.push('Halaman terakhir sebaiknya ber-role back cover.');
  }

  doc.pages.forEach((page, pageIndex) => {
    if (page.blocks.length > MAGAZINE_MAX_BLOCKS_PER_PAGE) {
      issues.push(`Halaman ${pageIndex + 1}: maksimal ${MAGAZINE_MAX_BLOCKS_PER_PAGE} blok.`);
    }
    page.blocks.forEach((block) => {
      if (block.type === 'project' && !block.content.projectId) {
        issues.push(`Halaman ${pageIndex + 1}: blok karya belum memilih project.`);
      }
      if (block.type === 'image' && !block.content.mediaUrl) {
        warnings.push(`Halaman ${pageIndex + 1}: blok gambar belum punya media.`);
      }
      if (block.type === 'text' || block.type === 'heading' || block.type === 'quote') {
        if (!block.content.text?.trim()) {
          warnings.push(`Halaman ${pageIndex + 1}: ada blok teks kosong.`);
        }
      }
    });
  });

  return { ok: issues.length === 0, issues, warnings };
}
