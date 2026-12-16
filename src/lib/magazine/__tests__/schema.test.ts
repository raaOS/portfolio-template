import { describe, expect, it } from 'vitest';
import {
  MAGAZINE_MAX_BLOCKS_PER_PAGE,
  MAGAZINE_MAX_PAGES,
  MAGAZINE_MAX_TEXT_LENGTH,
  MAGAZINE_MIN_BLOCK_SIZE,
  MAGAZINE_PAGE_HEIGHT,
  MAGAZINE_PAGE_WIDTH,
  type MagazineDoc,
} from '@/types/magazine';
import {
  checkPublishable,
  normalizeMagazineDoc,
  parseMagazineDoc,
  safeParseMagazineDoc,
} from '../schema';
import { createScaffoldDoc } from '../scaffold';

function validDoc(overrides: Partial<MagazineDoc> = {}): MagazineDoc {
  return {
    ...createScaffoldDoc({ siteName: 'Studio Uji', year: 2026 }),
    ...overrides,
  };
}

describe('magazine/schema', () => {
  it('menerima scaffold valid dan mempertahankan ukuran halaman 744x1024', () => {
    const doc = validDoc();
    const parsed = parseMagazineDoc(doc);
    expect(parsed.format).toBe('portrait-744x1024');
    expect(parsed.pages).toHaveLength(4);
  });

  it('menolak field tak dikenal (Zod strict)', () => {
    const doc = validDoc() as unknown as Record<string, unknown>;
    doc.extraField = 'tidak-boleh';
    const result = safeParseMagazineDoc(doc);
    expect(result.ok).toBe(false);
  });

  it('menolak teks melebihi 2.000 karakter', () => {
    const doc = validDoc();
    doc.pages[0].blocks[0].content.text = 'a'.repeat(MAGAZINE_MAX_TEXT_LENGTH + 1);
    const result = safeParseMagazineDoc(doc);
    expect(result.ok).toBe(false);
  });

  it('menolak halaman > 24 dan blok > 40 per halaman', () => {
    const docTooManyPages = validDoc({
      pages: Array.from({ length: MAGAZINE_MAX_PAGES + 1 }, (_, i) => ({
        id: `p-${i}`,
        role: i === 0 ? 'cover' : i === MAGAZINE_MAX_PAGES ? 'back' : 'inner',
        blocks: [],
      })),
    });
    expect(safeParseMagazineDoc(docTooManyPages).ok).toBe(false);

    const docTooManyBlocks = validDoc();
    docTooManyBlocks.pages[1].blocks = Array.from(
      { length: MAGAZINE_MAX_BLOCKS_PER_PAGE + 1 },
      (_, i) => ({
        id: `b-${i}`,
        type: 'shape',
        x: 10,
        y: 10,
        w: 20,
        h: 20,
        z: 1,
        style: {},
        content: {},
      })
    );
    expect(safeParseMagazineDoc(docTooManyBlocks).ok).toBe(false);
  });

  it('menolak URL aksi berbahaya (javascript:, data:) dan menerima http/https/email', () => {
    const badJs = validDoc();
    badJs.pages[0].blocks[0].action = { kind: 'url', value: 'javascript:alert(1)' };
    expect(safeParseMagazineDoc(badJs).ok).toBe(false);

    const badData = validDoc();
    badData.pages[0].blocks[0].action = { kind: 'url', value: 'data:text/html,<script>' };
    expect(safeParseMagazineDoc(badData).ok).toBe(false);

    const goodHttps = validDoc();
    goodHttps.pages[0].blocks[0].action = { kind: 'url', value: 'https://example.com/work' };
    expect(safeParseMagazineDoc(goodHttps).ok).toBe(true);

    const goodEmail = validDoc();
    goodEmail.pages[0].blocks[0].action = { kind: 'email', value: 'halo@studio.id' };
    expect(safeParseMagazineDoc(goodEmail).ok).toBe(true);
  });

  it('menolak URL media atau latar tidak aman (protocol-relative, CSS breakout)', () => {
    const protocolRelative = validDoc();
    protocolRelative.pages[1].blocks.push({
      id: 'img-1',
      type: 'image',
      x: 10,
      y: 10,
      w: 100,
      h: 100,
      z: 1,
      style: {},
      content: { mediaUrl: '//evil.com/x.png' },
    });
    expect(safeParseMagazineDoc(protocolRelative).ok).toBe(false);

    const bgInjection = validDoc();
    bgInjection.pages[1].background = {
      kind: 'image',
      value: 'https://example.com/a.jpg");background:url(x',
    };
    expect(safeParseMagazineDoc(bgInjection).ok).toBe(false);

    const badSolid = validDoc();
    badSolid.pages[1].background = { kind: 'solid', value: 'expression(alert(1))' };
    expect(safeParseMagazineDoc(badSolid).ok).toBe(false);
  });

  it('meng-clamp koordinat ke batas 744x1024 dan memperbaiki id duplikat tanpa tabrakan', () => {
    const doc = validDoc();
    doc.pages[1].id = 'page-1';
    doc.pages[2].id = 'page-1';
    doc.pages[1].blocks = [
      {
        id: 'block-1',
        type: 'shape',
        x: -40,
        y: 2000,
        w: 900,
        h: 2,
        z: 1,
        style: {},
        content: {},
      },
      {
        id: 'block-1',
        type: 'shape',
        x: 900,
        y: -10,
        w: 200,
        h: 200,
        z: 2,
        style: {},
        content: {},
      },
      {
        id: '   ',
        type: 'shape',
        x: 10,
        y: 10,
        w: 20,
        h: 20,
        z: 3,
        style: {},
        content: {},
      },
    ];

    const normalized = normalizeMagazineDoc(doc);
    const pageIds = normalized.pages.map((p) => p.id);
    expect(new Set(pageIds).size).toBe(pageIds.length);

    const blockIds = normalized.pages[1].blocks.map((b) => b.id);
    expect(new Set(blockIds).size).toBe(blockIds.length);

    const [first, second] = normalized.pages[1].blocks;
    expect(first.x).toBe(0);
    expect(first.w).toBe(MAGAZINE_PAGE_WIDTH);
    expect(first.y).toBe(MAGAZINE_PAGE_HEIGHT - MAGAZINE_MIN_BLOCK_SIZE);
    expect(first.h).toBe(MAGAZINE_MIN_BLOCK_SIZE);
    expect(second.x + second.w).toBeLessThanOrEqual(MAGAZINE_PAGE_WIDTH);
  });

  it('checkPublishable menolak halaman ganjil dan blok project kosong, menerima scaffold genap', () => {
    const evenDoc = validDoc();
    expect(checkPublishable(evenDoc).ok).toBe(true);

    const oddDoc = validDoc({ pages: evenDoc.pages.slice(0, 3) });
    const oddCheck = checkPublishable(oddDoc);
    expect(oddCheck.ok).toBe(false);
    expect(oddCheck.issues.some((issue) => issue.includes('genap'))).toBe(true);

    const missingProjectDoc = validDoc();
    missingProjectDoc.pages[1].blocks.push({
      id: 'proj-empty',
      type: 'project',
      x: 68,
      y: 68,
      w: 200,
      h: 240,
      z: 1,
      style: {},
      content: {},
    });
    const projectCheck = checkPublishable(missingProjectDoc);
    expect(projectCheck.ok).toBe(false);
    expect(projectCheck.issues.some((issue) => issue.includes('project'))).toBe(true);
  });

  it('menerima properti Framer baru (effect, hover, page/copy-email action, stack, theme fonts, master) dan membersihkan stack yatim', () => {
    const doc = validDoc({
      master: {
        enabled: true,
        headerText: 'STUDIO UJI — 2026',
        footerText: 'PORTOFOLIO',
        showPageNumbers: true,
      },
    });
    doc.theme.presetId = 'minimal-brutalism';
    doc.theme.headingFont = '"Helvetica Neue", Arial, sans-serif';
    doc.theme.bodyFont = 'system-ui, -apple-system, sans-serif';

    doc.pages[1].stacks = [
      { id: 'stk-valid', direction: 'vertical', gap: 20, align: 'start' },
      { id: 'stk-orphan', direction: 'horizontal', gap: 12 },
    ];
    doc.pages[1].blocks.push(
      {
        id: 'b-stk-1',
        type: 'heading',
        x: 68,
        y: 100,
        w: 400,
        h: 80,
        z: 10,
        style: {},
        content: { text: 'Judul Stack' },
        effect: { type: 'slide-up', delayMs: 150 },
        hover: 'lift',
        action: { kind: 'page', value: 4 },
        stackId: 'stk-valid',
      },
      {
        id: 'b-stk-2',
        type: 'text',
        x: 68,
        y: 200,
        w: 400,
        h: 80,
        z: 20,
        style: {},
        content: { text: 'Isi Stack' },
        effect: { type: 'fade', delayMs: 300 },
        hover: 'accent',
        action: { kind: 'copy-email', value: 'halo@studio.id' },
        stackId: 'stk-valid',
      },
      {
        id: 'b-single-orphan',
        type: 'shape',
        x: 68,
        y: 340,
        w: 100,
        h: 100,
        z: 30,
        style: {},
        content: {},
        stackId: 'stk-orphan',
      }
    );

    const parsed = safeParseMagazineDoc(doc);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    expect(parsed.doc.master?.headerText).toBe('STUDIO UJI — 2026');
    expect(parsed.doc.pages[1].stacks).toHaveLength(1);
    expect(parsed.doc.pages[1].stacks?.[0].id).toBe('stk-valid');
    const orphanBlock = parsed.doc.pages[1].blocks.find((b) => b.id === 'b-single-orphan');
    expect(orphanBlock?.stackId).toBeUndefined();

    // Tolak delayMs > 2000 dan target page > 24
    const badDelay = structuredClone(doc);
    badDelay.pages[1].blocks[0].effect = { type: 'pop', delayMs: 5000 };
    expect(safeParseMagazineDoc(badDelay).ok).toBe(false);

    const badPageJump = structuredClone(doc);
    badPageJump.pages[1].blocks[0].action = { kind: 'page', value: 99 };
    expect(safeParseMagazineDoc(badPageJump).ok).toBe(false);
  });
});
