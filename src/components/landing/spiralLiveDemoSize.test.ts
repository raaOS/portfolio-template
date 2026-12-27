import { describe, expect, it } from 'vitest';
import {
  spiralLiveDemoBox,
  spiralLiveDemoSize,
  spiralLiveReservesSidePanel,
} from './spiralLiveDemoSize';

describe('spiralLiveDemoSize', () => {
  it('desktop dengan panel info memakai kotak 16:9 yang sama dengan Live Web', () => {
    const size = spiralLiveDemoSize({
      viewportW: 1920,
      viewportH: 1080,
      compact: false,
      reserveSidePanel: true,
    });
    expect(size.demoW).toBe(1557);
    expect(size.demoH).toBe(876);
    expect(size.demoW / size.demoH).toBeCloseTo(16 / 9, 2);
  });

  it('HP menjaga rasio 16:9 di dalam layar', () => {
    const size = spiralLiveDemoSize({
      viewportW: 390,
      viewportH: 844,
      compact: true,
      reserveSidePanel: false,
    });
    expect(size.demoW).toBe(390);
    expect(size.demoH).toBe(219);
  });

  it('desktop menaruh pusat demo di bawah header, bukan di tengah layar', () => {
    const box = spiralLiveDemoBox({
      viewportW: 1920,
      viewportH: 1080,
      compact: false,
      reserveSidePanel: false,
    });
    expect(box.demoW).toBe(1780);
    expect(box.demoH).toBe(1001);
    expect(box.demoCx).toBeCloseTo(960.5, 1);
    expect(box.demoCy).toBeCloseTo(560, 1);
    expect(box.demoCy).toBeGreaterThan(540);
  });

  it('HP menaruh pusat kartu 16:9 di area bawah header', () => {
    const box = spiralLiveDemoBox({
      viewportW: 390,
      viewportH: 844,
      compact: true,
      reserveSidePanel: false,
    });
    expect(box.demoW).toBe(390);
    expect(box.demoH).toBe(219);
    expect(box.demoCx).toBe(195);
    expect(box.demoCy).toBe(446);
  });

  it('panel samping hanya di desktop lebar yang punya detail', () => {
    expect(
      spiralLiveReservesSidePanel({
        compact: false,
        hasDetails: true,
        viewportW: 1920,
      })
    ).toBe(true);
    expect(
      spiralLiveReservesSidePanel({
        compact: true,
        hasDetails: true,
        viewportW: 390,
      })
    ).toBe(false);
  });
});
