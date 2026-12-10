import { describe, it, expect } from 'vitest';

import { shouldPlayVideoWallpaper } from '../wallpaperPlayback';

const desktop = {
  smallViewport: false,
  hardwareConcurrency: 8,
  deviceMemory: 8,
};

describe('shouldPlayVideoWallpaper', () => {
  it('plays the video on a desktop-class client', () => {
    expect(shouldPlayVideoWallpaper(desktop)).toBe(true);
  });

  it('falls back to the poster when the user opted into data saving', () => {
    expect(shouldPlayVideoWallpaper({ ...desktop, saveData: true })).toBe(false);
  });

  it('falls back on 2g/slow-2g connections', () => {
    expect(shouldPlayVideoWallpaper({ ...desktop, effectiveType: '2g' })).toBe(false);
    expect(shouldPlayVideoWallpaper({ ...desktop, effectiveType: 'slow-2g' })).toBe(false);
  });

  it('keeps the video on 3g/4g', () => {
    expect(shouldPlayVideoWallpaper({ ...desktop, effectiveType: '4g' })).toBe(true);
  });

  it('falls back on devices with two cores or fewer', () => {
    expect(shouldPlayVideoWallpaper({ ...desktop, hardwareConcurrency: 2 })).toBe(false);
    expect(shouldPlayVideoWallpaper({ ...desktop, hardwareConcurrency: 4 })).toBe(true);
  });

  it('falls back on 4GB-or-less devices', () => {
    expect(shouldPlayVideoWallpaper({ ...desktop, deviceMemory: 4 })).toBe(false);
    expect(shouldPlayVideoWallpaper({ ...desktop, deviceMemory: 8 })).toBe(true);
  });

  it('falls back below the 1024px viewport gate (phones, portrait tablets)', () => {
    expect(shouldPlayVideoWallpaper({ ...desktop, smallViewport: true })).toBe(false);
  });

  it('does not treat unknown metrics (Safari/Firefox) as low-end', () => {
    expect(shouldPlayVideoWallpaper({ smallViewport: false })).toBe(true);
  });
});
