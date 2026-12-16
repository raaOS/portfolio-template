import { describe, expect, it } from 'vitest';
import {
  MAGAZINE_MARGIN,
  MAGAZINE_PAGE_HEIGHT,
  MAGAZINE_PAGE_WIDTH,
  type MagazineBlock,
} from '@/types/magazine';
import {
  boxesIntersect,
  computeDistanceGuides,
  computeResizeBox,
  computeSnapPosition,
  EDITOR_MIN_BLOCK_SIZE,
} from '../snapGuides';

function makeBlock(id: string, x: number, y: number, w: number, h: number): MagazineBlock {
  return {
    id,
    type: 'shape',
    x,
    y,
    w,
    h,
    z: 10,
    style: {},
    content: {},
  };
}

describe('magazine-editor/snapGuides', () => {
  it('snaps ke margin 68 px, tengah halaman, dan tepi blok lain dalam threshold 6 px', () => {
    const marginSnap = computeSnapPosition({
      x: MAGAZINE_MARGIN + 4,
      y: MAGAZINE_MARGIN - 5,
      w: 120,
      h: 80,
      otherBlocks: [],
    });
    expect(marginSnap.x).toBe(MAGAZINE_MARGIN);
    expect(marginSnap.y).toBe(MAGAZINE_MARGIN);
    expect(marginSnap.guides.map((g) => g.axis).sort()).toEqual(['x', 'y']);

    const other = makeBlock('other', 300, 240, 100, 100);
    const siblingSnap = computeSnapPosition({
      x: 404,
      y: 237,
      w: 80,
      h: 80,
      otherBlocks: [other],
    });
    expect(siblingSnap.x).toBe(400);
    expect(siblingSnap.y).toBe(240);
  });

  it('tidak keluar dari kanvas 744x1024 saat drag', () => {
    const clamped = computeSnapPosition({
      x: -50,
      y: 2000,
      w: 200,
      h: 150,
      otherBlocks: [],
    });
    expect(clamped.x).toBe(0);
    expect(clamped.y).toBe(MAGAZINE_PAGE_HEIGHT - 150);
  });

  it('computeResizeBox menjaga min 24x24, batas halaman, dan mengunci rasio saat Shift', () => {
    const small = computeResizeBox({
      handle: 'se',
      startBox: { x: 100, y: 100, w: 60, h: 60 },
      dx: -55,
      dy: -55,
      blockType: 'shape',
    });
    expect(small.box.w).toBe(EDITOR_MIN_BLOCK_SIZE);
    expect(small.box.h).toBe(EDITOR_MIN_BLOCK_SIZE);

    const aspect = computeResizeBox({
      handle: 'se',
      startBox: { x: 100, y: 100, w: 200, h: 100 },
      dx: 100,
      dy: 10,
      keepAspect: true,
      blockType: 'image',
    });
    expect(aspect.box.w).toBe(300);
    expect(aspect.box.h).toBe(150);

    const bounded = computeResizeBox({
      handle: 'nw',
      startBox: { x: 20, y: 20, w: 100, h: 100 },
      dx: -100,
      dy: -100,
      blockType: 'shape',
    });
    expect(bounded.box.x).toBe(0);
    expect(bounded.box.y).toBe(0);
    expect(bounded.box.x + bounded.box.w).toBeLessThanOrEqual(MAGAZINE_PAGE_WIDTH);
  });

  it('computeDistanceGuides menghitung jarak Alt+Hover antar-blok & ke tepi halaman serta boxesIntersect akurat', () => {
    const a = { x: 100, y: 120, w: 150, h: 80 };
    const b = { x: 290, y: 260, w: 120, h: 90 };

    const between = computeDistanceGuides(a, b);
    expect(between).toEqual([
      expect.objectContaining({ axis: 'x', from: 250, to: 290, distance: 40 }),
      expect.objectContaining({ axis: 'y', from: 200, to: 260, distance: 60 }),
    ]);

    const toPage = computeDistanceGuides(a, 'page');
    expect(toPage).toHaveLength(4);
    expect(toPage.find((g) => g.axis === 'x' && g.from === 0)?.distance).toBe(100);
    expect(toPage.find((g) => g.axis === 'y' && g.from === 0)?.distance).toBe(120);

    expect(boxesIntersect(a, { x: 200, y: 150, w: 40, h: 40 })).toBe(true);
    expect(boxesIntersect(a, b)).toBe(false);
  });
});
