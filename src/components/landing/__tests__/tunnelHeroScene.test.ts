import { describe, expect, it } from 'vitest';
import { tunnelSpot, tunnelStreakAmount } from '../tunnelHeroScene';

describe('tunnelSpot', () => {
  it('menjaga tengah lorong kosong pada hollow 0,8', () => {
    for (let n = 0; n < 80; n++) {
      const [x, y] = tunnelSpot(n, 0.8);
      const radius = Math.hypot(x, y);
      expect(radius).toBeGreaterThanOrEqual(0.8 - 1e-9);
      expect(radius).toBeLessThanOrEqual(1 + 1e-9);
    }
  });

  it('titik yang sama untuk n yang sama', () => {
    expect(tunnelSpot(4, 0.8)).toEqual(tunnelSpot(4, 0.8));
  });
});

describe('tunnelStreakAmount', () => {
  it('diam saat tidak ada kecepatan, dan tidak melewati 3', () => {
    expect(tunnelStreakAmount(0, 40, 40, 1500)).toBe(0);
    expect(tunnelStreakAmount(500, 40, 40, 1500)).toBeGreaterThan(1);
    expect(tunnelStreakAmount(5000, 40, 120, 200)).toBe(3);
  });
});
