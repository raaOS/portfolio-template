import { beforeEach, describe, expect, it, vi } from 'vitest';

const { queryD1Mock } = vi.hoisted(() => ({
  queryD1Mock: vi.fn(),
}));

vi.mock('@/lib/cloudflareD1', () => ({
  queryD1: queryD1Mock,
}));

import {
  clearVacationModeCache,
  DEFAULT_VACATION_MESSAGE,
  getVacationMode,
  sanitizeVacationMessage,
  setVacationMode,
} from './vacationModeService';

describe('vacationModeService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clearVacationModeCache();
  });

  it('mengembalikan nonaktif secara default saat belum ada baris di platform_settings', async () => {
    queryD1Mock.mockResolvedValueOnce([]);
    const cfg = await getVacationMode();
    expect(cfg).toEqual({ enabled: false, message: '' });
  });

  it('membaca konfigurasi aktif dari platform_settings dan membersihkan cache saat disimpan', async () => {
    queryD1Mock.mockResolvedValueOnce([
      {
        value: JSON.stringify({
          enabled: true,
          message: 'Libur s/d 25 Des, aktivasi mulai 26 Des.',
          updatedAt: '2026-12-18T16:00:00.000Z',
        }),
      },
    ]);

    const first = await getVacationMode();
    expect(first.enabled).toBe(true);
    expect(first.message).toBe('Libur s/d 25 Des, aktivasi mulai 26 Des.');
    expect(queryD1Mock).toHaveBeenCalledTimes(1);

    // Panggilan kedua memakai cache
    const cached = await getVacationMode();
    expect(cached).toEqual(first);
    expect(queryD1Mock).toHaveBeenCalledTimes(1);

    // Matikan mode cuti → upsert & hapus cache
    queryD1Mock.mockResolvedValueOnce([]);
    const res = await setVacationMode(false);
    expect(res.success).toBe(true);
    expect(res.config?.enabled).toBe(false);
    expect(res.config?.message).toBe('');
    expect(String(queryD1Mock.mock.calls[1][0])).toContain('INSERT INTO platform_settings');
  });

  it('memakai pesan default saat diaktifkan tanpa pesan khusus dan membatasi panjang 240 karakter', async () => {
    queryD1Mock.mockResolvedValueOnce([]);
    const res = await setVacationMode(true, '   ');
    expect(res.success).toBe(true);
    expect(res.config?.message).toBe(DEFAULT_VACATION_MESSAGE);

    const longText = `  halo\n\tdunia ${'x'.repeat(300)}`;
    expect(sanitizeVacationMessage(longText).length).toBe(240);
    expect(sanitizeVacationMessage(longText).startsWith('halo dunia ')).toBe(true);
  });

  it('tidak melempar saat D1 error (jatuh aman ke nonaktif)', async () => {
    queryD1Mock.mockRejectedValueOnce(new Error('D1 down'));
    const cfg = await getVacationMode();
    expect(cfg).toEqual({ enabled: false, message: '' });
  });
});
