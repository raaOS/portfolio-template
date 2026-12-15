import { describe, expect, it } from 'vitest';
import {
  CANONICAL_CANVAS_SEED,
  createScatteredLayout,
  CANVAS_WORLD_BOUNDS,
  resolveCardDesktopWidthPx,
} from '@/lib/infinite-canvas/layout';

describe('createScatteredLayout', () => {
  it('deterministik untuk seed yang sama', () => {
    const a = createScatteredLayout(10, CANONICAL_CANVAS_SEED);
    const b = createScatteredLayout(10, CANONICAL_CANVAS_SEED);

    expect(a).toEqual(b);
    expect(a).toHaveLength(10);
  });

  it('berada di dalam ruang kerja dan tidak menutup centerpiece/dock', () => {
    const layout = createScatteredLayout(10, CANONICAL_CANVAS_SEED);

    for (const p of layout) {
      expect(p.offsetX).toBeGreaterThanOrEqual(CANVAS_WORLD_BOUNDS.minX);
      expect(p.offsetX).toBeLessThanOrEqual(CANVAS_WORLD_BOUNDS.maxX);
      expect(p.offsetY).toBeGreaterThanOrEqual(CANVAS_WORLD_BOUNDS.minY);
      expect(p.offsetY).toBeLessThanOrEqual(CANVAS_WORLD_BOUNDS.maxY);

      const coversCenter = Math.abs(p.offsetX) < 380 && Math.abs(p.offsetY) < 300;
      expect(coversCenter).toBe(false);

      const coversDock = Math.abs(p.offsetX) < 320 && p.offsetY > 330;
      expect(coversDock).toBe(false);
    }
  });

  it('tidak membuat dua kartu bertumpuk dan rotasinya bervariasi', () => {
    const layout = createScatteredLayout(10, CANONICAL_CANVAS_SEED);

    for (let i = 0; i < layout.length; i += 1) {
      for (let j = i + 1; j < layout.length; j += 1) {
        const dx = Math.abs(layout[i].offsetX - layout[j].offsetX);
        const dy = Math.abs(layout[i].offsetY - layout[j].offsetY);
        expect(dx >= 335 || dy >= 470).toBe(true);
      }
    }

    const rotations = layout.map((p) => Math.abs(p.rotate));
    expect(Math.min(...rotations)).toBeGreaterThanOrEqual(4);
    expect(Math.max(...rotations)).toBeLessThanOrEqual(12);
    expect(new Set(layout.map((p) => p.rotate)).size).toBeGreaterThan(3);
  });
});

describe('resolveCardDesktopWidthPx', () => {
  it('menghasilkan lebar kartu sesuai breakpoint rasio CanvasProject', () => {
    expect(resolveCardDesktopWidthPx('9 / 16')).toBe(224);
    expect(resolveCardDesktopWidthPx('4 / 5')).toBe(288);
    expect(resolveCardDesktopWidthPx('16 / 9')).toBe(320);
  });
});
