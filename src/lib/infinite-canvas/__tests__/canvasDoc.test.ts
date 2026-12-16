import { describe, expect, it } from 'vitest';
import { CANVAS_DOC_MAX_CARDS } from '../types';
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

  it('menolak lebih dari 20 kartu', () => {
    const cards = Array.from({ length: CANVAS_DOC_MAX_CARDS + 1 }, (_, index) => ({
      projectId: `p${index}`,
      x: 0,
      y: 0,
      rotate: 0,
    }));
    expect(safeParseCanvasDoc({ ...validDoc, cards }).ok).toBe(false);
  });

  it('menerima properti perluasan kanvas (boardSize, surface, card size, notes, zones, photos, arrows)', () => {
    const parsed = safeParseCanvasDoc({
      ...validDoc,
      boardSize: 'extra',
      surface: 'studio-dark',
      cards: [{ projectId: 'p1', x: 2100, y: -1500, rotate: 5, size: 'lg' }],
      notes: [{ id: 'n1', text: 'Halo', x: 400, y: -200, rotate: -3, tone: 'lime' }],
      zones: [{ id: 'z1', title: 'BRANDING', x: -800, y: -600, size: 'lg' }],
      photos: [{ id: 'ph1', mediaUrl: '/r2/foto.jpg', caption: 'BTS', x: 600, y: 300, rotate: 4 }],
      arrows: [{ id: 'a1', fromX: 400, fromY: -200, toX: 2100, toY: -1500, label: 'Favorit' }],
    });
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.doc.boardSize).toBe('extra');
      expect(parsed.doc.surface).toBe('studio-dark');
      expect(parsed.doc.cards[0].x).toBe(2100);
      expect(parsed.doc.cards[0].size).toBe('lg');
      expect(parsed.doc.notes).toHaveLength(1);
      expect(parsed.doc.zones).toHaveLength(1);
      expect(parsed.doc.photos).toHaveLength(1);
      expect(parsed.doc.arrows).toHaveLength(1);
    }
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
