import { describe, expect, it } from 'vitest';
import { updateAboutSchema } from '../adminCrud';

describe('updateAboutSchema — Infinite Canvas', () => {
  it('menerima rotasi kartu di iconPositions', () => {
    const result = updateAboutSchema.safeParse({
      desktopPreferences: {
        iconPositions: {
          'canvas-1': { x: 10, y: -20, rotate: 12.5 },
        },
      },
    });

    expect(result.success).toBe(true);
  });

  it('menerima attachment tempelan kartu', () => {
    const result = updateAboutSchema.safeParse({
      desktopPreferences: {
        iconPositions: {
          'canvas-1': { x: 0, y: 0, attachment: 'tape' },
        },
      },
    });

    expect(result.success).toBe(true);
  });

  it('menolak attachment yang tidak dikenal', () => {
    const result = updateAboutSchema.safeParse({
      desktopPreferences: {
        iconPositions: {
          'canvas-1': { x: 0, y: 0, attachment: 'sticky' },
        },
      },
    });

    expect(result.success).toBe(false);
  });

  it('menerima initialZoom di dalam rentang', () => {
    const result = updateAboutSchema.safeParse({
      infiniteCanvasConfig: { initialZoom: 0.85 },
    });

    expect(result.success).toBe(true);
  });

  it('menolak initialZoom di luar rentang', () => {
    const result = updateAboutSchema.safeParse({
      infiniteCanvasConfig: { initialZoom: 3 },
    });

    expect(result.success).toBe(false);
  });
});
