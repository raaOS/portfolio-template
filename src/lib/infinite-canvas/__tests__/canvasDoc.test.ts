import { describe, expect, it } from 'vitest';
import { checkCanvasPublishable, safeParseCanvasDoc } from '../schema';
import { buildMigratedCanvasDoc, buildScaffoldCanvasDoc } from '../migrate';
import type { AboutData } from '@/types/about';

const validDoc = {
  initialZoom: 0.85,
  gridStyle: 'dots' as const,
  cards: [
    { projectId: 'p1', x: 100, y: -50, rotate: 7, attachment: 'tape' as const },
    { projectId: 'p2', x: -200, y: 150, rotate: -4 },
  ],
};

describe('safeParseCanvasDoc', () => {
  it('menerima dokumen valid', () => {
    const result = safeParseCanvasDoc(validDoc);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.doc.cards).toHaveLength(2);
      expect(result.doc.cards[0].attachment).toBe('tape');
    }
  });

  it('menolak project duplikat', () => {
    const result = safeParseCanvasDoc({
      ...validDoc,
      cards: [validDoc.cards[0], validDoc.cards[0]],
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.issues.join(' ')).toMatch(/lebih dari satu/i);
    }
  });

  it('menolak posisi di luar ruang kerja', () => {
    const result = safeParseCanvasDoc({
      ...validDoc,
      cards: [{ projectId: 'p1', x: 9999, y: 0, rotate: 0 }],
    });
    expect(result.ok).toBe(false);
  });

  it('menolak lebih dari 10 kartu', () => {
    const cards = Array.from({ length: 11 }, (_, index) => ({
      projectId: `p${index}`,
      x: 0,
      y: 0,
      rotate: 0,
    }));
    expect(safeParseCanvasDoc({ ...validDoc, cards }).ok).toBe(false);
  });
});

describe('checkCanvasPublishable', () => {
  it('menolak dokumen kosong', () => {
    const result = checkCanvasPublishable(
      { ...validDoc, cards: [] },
      [{ id: 'p1', status: 'published' }]
    );
    expect(result.ok).toBe(false);
  });

  it('menolak project yang tidak ada / masih draft', () => {
    const missing = checkCanvasPublishable(validDoc, [{ id: 'p1', status: 'published' }]);
    expect(missing.ok).toBe(false);

    const draft = checkCanvasPublishable(validDoc, [
      { id: 'p1', status: 'published' },
      { id: 'p2', status: 'draft' },
    ]);
    expect(draft.ok).toBe(false);
  });

  it('menerima semua project published', () => {
    expect(
      checkCanvasPublishable(validDoc, [
        { id: 'p1', status: 'published' },
        { id: 'p2', status: 'published' },
      ]).ok
    ).toBe(true);
  });
});

describe('migrasi data lama', () => {
  const projects = Array.from({ length: 12 }, (_, index) => ({
    id: `project-${index + 1}`,
    status: 'published',
  }));

  const about = {
    desktopPreferences: {
      iconPositions: {
        'canvas-project-1': { x: 3400, y: -9000, rotate: 20, attachment: 'pin' },
        'canvas-project-2': { x: 120, y: 80, rotate: -30 },
      },
    },
    infiniteCanvasConfig: { initialZoom: 0.6 },
  } as unknown as AboutData;

  it('mengimpor maksimal 10 kartu dan meng-clamp posisi liar', () => {
    const doc = buildMigratedCanvasDoc(projects, about);
    expect(doc.cards).toHaveLength(10);
    expect(doc.cards[0]).toMatchObject({
      projectId: 'project-1',
      x: 1200,
      y: -1000,
      rotate: 20,
      attachment: 'pin',
    });
    expect(doc.cards[1]).toMatchObject({
      projectId: 'project-2',
      x: 120,
      y: 80,
      rotate: -30,
    });
    expect(doc.initialZoom).toBe(0.6);
  });

  it('scaffold memakai formasi kanonis dan zoom default', () => {
    const doc = buildScaffoldCanvasDoc(projects);
    expect(doc.cards).toHaveLength(10);
    expect(doc.initialZoom).toBe(0.85);
    expect(doc.gridStyle).toBe('dots');
    expect(doc.cards[0].attachment).toBeUndefined();
  });
});
