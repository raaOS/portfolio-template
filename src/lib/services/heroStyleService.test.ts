/**
 * Test heroStyleService (v1.6.25) — pilihan gaya hero di D1 dengan fallback
 * aman ke `stack`.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/cloudflareD1', () => ({
  queryD1: vi.fn(),
}));

import { queryD1 } from '@/lib/cloudflareD1';
import {
  clearHeroStyleCache,
  DEFAULT_HERO_STYLE,
  getHeroStyle,
  HERO_STYLES,
  isHeroStyle,
  updateHeroStyle,
  validateHeroStyle,
  DEFAULT_HERO_SPIRAL,
  DEFAULT_HERO_TUNNEL,
  normalizeHeroSpiral,
  normalizeHeroTunnel,
  validateHeroSpiral,
  validateHeroTunnel,
  updateHeroAppearance,
} from './heroStyleService';

const queryMock = vi.mocked(queryD1);

beforeEach(() => {
  vi.clearAllMocks();
  clearHeroStyleCache();
});

describe('validateHeroStyle / isHeroStyle', () => {
  it('hanya menerima stack, spiral, dan tunnel', () => {
    expect(HERO_STYLES).toEqual(['stack', 'spiral', 'tunnel']);
    expect(isHeroStyle('stack')).toBe(true);
    expect(isHeroStyle('spiral')).toBe(true);
    expect(isHeroStyle('tunnel')).toBe(true);
    expect(isHeroStyle('grid')).toBe(false);
    expect(isHeroStyle('')).toBe(false);
    expect(isHeroStyle(undefined)).toBe(false);
    expect(isHeroStyle(null)).toBe(false);
  });

  it('nilai tidak dikenal ditolak dengan pesan jelas', () => {
    const res = validateHeroStyle('bogus');
    expect(res.valid).toBe(false);
    expect(res.error).toMatch(/stack.*spiral/i);
  });
});

describe('getHeroStyle', () => {
  it('membaca key hero_style dari platform_settings', async () => {
    queryMock.mockResolvedValueOnce([
      { value: JSON.stringify({ style: 'spiral' }) },
    ]);
    await expect(getHeroStyle()).resolves.toBe('spiral');
    expect(queryMock).toHaveBeenCalledWith(
      expect.stringContaining('platform_settings'),
      ['hero_style']
    );
  });

  it('fallback stack saat tabel kosong, JSON rusak, nilai invalid, atau D1 mati', async () => {
    queryMock.mockResolvedValueOnce([]);
    await expect(getHeroStyle()).resolves.toBe(DEFAULT_HERO_STYLE);

    clearHeroStyleCache();
    queryMock.mockResolvedValueOnce([{ value: '{rusak' }]);
    await expect(getHeroStyle()).resolves.toBe('stack');

    clearHeroStyleCache();
    queryMock.mockResolvedValueOnce([{ value: JSON.stringify({ style: 'acak' }) }]);
    await expect(getHeroStyle()).resolves.toBe('stack');

    clearHeroStyleCache();
    queryMock.mockRejectedValueOnce(new Error('d1 down'));
    await expect(getHeroStyle()).resolves.toBe('stack');
  });

  it('meng-cache hasil baca 60 detik', async () => {
    queryMock.mockResolvedValueOnce([
      { value: JSON.stringify({ style: 'spiral' }) },
    ]);
    await getHeroStyle();
    await getHeroStyle();
    expect(queryMock).toHaveBeenCalledTimes(1);
  });
});

describe('updateHeroStyle', () => {
  it('menolak nilai invalid tanpa menyentuh D1', async () => {
    const res = await updateHeroStyle('bogus');
    expect(res.success).toBe(false);
    expect(queryMock).not.toHaveBeenCalled();
  });

  it('upsert { style, updatedAt } dan membersihkan cache', async () => {
    queryMock.mockResolvedValueOnce([{ value: JSON.stringify({ style: 'stack' }) }]);
    await getHeroStyle();

    queryMock.mockResolvedValueOnce([{ value: JSON.stringify({ style: 'stack' }) }]);
    queryMock.mockResolvedValueOnce([]);
    const res = await updateHeroStyle('spiral');
    expect(res).toEqual({ success: true, style: 'spiral' });
    expect(queryMock).toHaveBeenLastCalledWith(
      expect.stringContaining('ON CONFLICT(key)'),
      expect.arrayContaining(['hero_style', expect.stringContaining('"spiral"'), expect.any(String)])
    );

    queryMock.mockResolvedValueOnce([
      { value: JSON.stringify({ style: 'spiral' }) },
    ]);
    await expect(getHeroStyle()).resolves.toBe('spiral');
  });

  it('mengembalikan error aman saat D1 gagal', async () => {
    queryMock.mockRejectedValueOnce(new Error('d1 down'));
    const res = await updateHeroStyle('spiral');
    expect(res.success).toBe(false);
    expect(res.error).toBe('Gagal menyimpan gaya hero.');
    expect(res.error).not.toContain('d1 down');
  });
});

describe('hero spiral settings', () => {
  it('nilai rusak jatuh ke default lorong', () => {
    expect(normalizeHeroSpiral(null)).toEqual(DEFAULT_HERO_SPIRAL);
    expect(normalizeHeroSpiral({ height: 999, lockPointer: true }).height).toBe(90);
    expect(normalizeHeroSpiral({ lockPointer: true }).lockPointer).toBe(true);
    expect(normalizeHeroSpiral({ poseX: -4 }).poseX).toBe(-1);
    expect(normalizeHeroSpiral({ lockPointer: true }).poseX).toBe(0);
  });

  it('PUT menolak setting di luar batas', () => {
    expect(validateHeroSpiral({ ...DEFAULT_HERO_SPIRAL, steer: 2 }).valid).toBe(
      false
    );
    expect(validateHeroSpiral({ ...DEFAULT_HERO_SPIRAL, poseX: 2 }).valid).toBe(
      false
    );
    expect(validateHeroSpiral(DEFAULT_HERO_SPIRAL).valid).toBe(true);
  });

  it('menyimpan setting lorong tanpa mengubah gaya', async () => {
    queryMock.mockResolvedValueOnce([
      { value: JSON.stringify({ style: 'spiral' }) },
    ]);
    queryMock.mockResolvedValueOnce([]);
    const res = await updateHeroAppearance({
      spiral: {
        ...DEFAULT_HERO_SPIRAL,
        lockPointer: true,
        height: 60,
        poseX: -0.8,
        poseY: 0.2,
      },
    });
    expect(res.success).toBe(true);
    expect(res.style).toBe('spiral');
    expect(res.spiral?.lockPointer).toBe(true);
    expect(res.spiral?.height).toBe(60);
    expect(res.spiral?.poseX).toBe(-0.8);
    expect(res.spiral?.poseY).toBe(0.2);
  });
});

describe('hero tunnel settings', () => {
  it('mengembalikan nilai demo, ukuran 20, dan menolak di luar batas', () => {
    expect(normalizeHeroTunnel(null)).toEqual(DEFAULT_HERO_TUNNEL);
    expect(DEFAULT_HERO_TUNNEL.size).toBe(20);
    expect(normalizeHeroTunnel({ size: 999, depth: 1 }).size).toBe(80);
    expect(normalizeHeroTunnel({ depth: 1 }).depth).toBe(20);
    expect(validateHeroTunnel({ ...DEFAULT_HERO_TUNNEL, boost: 2000 }).valid).toBe(
      false
    );
    expect(validateHeroTunnel(DEFAULT_HERO_TUNNEL).valid).toBe(true);
  });
});
