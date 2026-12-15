import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  cfApi,
  normalizeWhatsappDigits,
  parseOwnerWhatsappSetting,
  pickExactD1DatabaseUuid,
  seedDeferredR2Settings,
  validateOnboardInput,
} from './cf-api';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('cfApi (T-075: aman terhadap respons non-JSON)', () => {
  it('mengembalikan ok=true dan data saat JSON valid sukses', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ success: true, result: { id: 'abc' } }),
      })
    );

    const res = await cfApi('/user/tokens/verify', 'tok-123');
    expect(res.ok).toBe(true);
    expect(res.status).toBe(200);
    expect(res.data.result).toEqual({ id: 'abc' });
  });

  it('tidak melempar SyntaxError saat gateway membalas HTML non-JSON (HTTP 502)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 502,
        json: async () => {
          throw new SyntaxError('Unexpected token < in JSON');
        },
      })
    );

    const res = await cfApi('/accounts/acc/d1/database', 'tok-123');
    expect(res.ok).toBe(false);
    expect(res.status).toBe(502);
    expect(res.data.errors?.[0]?.message).toContain('HTTP 502');
  });

  it('menangani HTTP 204 No Content kosong dengan ok=true', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 204,
        json: async () => {
          throw new SyntaxError('Unexpected end of JSON input');
        },
      })
    );

    const res = await cfApi('/accounts/acc/workers/domains/dom-1', 'tok-123', {
      method: 'DELETE',
    });
    expect(res.ok).toBe(true);
    expect(res.status).toBe(204);
  });
});

describe('pickExactD1DatabaseUuid (T-039: exact match name === dbName)', () => {
  it('memilih database dengan nama persis meski hasil pertama adalah prefix/substring lain', () => {
    const result = [
      { name: 'db-budi-lama', uuid: 'uuid-lama' },
      { name: 'db-budiman', uuid: 'uuid-lain' },
      { name: 'db-budi', uuid: 'uuid-tepat' },
    ];
    expect(pickExactD1DatabaseUuid(result, 'db-budi')).toBe('uuid-tepat');
  });

  it('mengembalikan string kosong jika hanya ada kecocokan parsial', () => {
    const result = [{ name: 'db-budiman', uuid: 'uuid-lain' }];
    expect(pickExactD1DatabaseUuid(result, 'db-budi')).toBe('');
  });

  it('mengembalikan string kosong untuk input bukan array', () => {
    expect(pickExactD1DatabaseUuid(null, 'db-budi')).toBe('');
    expect(pickExactD1DatabaseUuid({}, 'db-budi')).toBe('');
  });
});

describe('normalizeWhatsappDigits & parseOwnerWhatsappSetting (T-036)', () => {
  it('menormalisasi nomor 08xx / +628xx dari JSON platform_settings', () => {
    expect(parseOwnerWhatsappSetting(JSON.stringify({ number: '081234567890' }))).toBe(
      '6281234567890'
    );
    expect(parseOwnerWhatsappSetting(JSON.stringify({ number: '+62 812-3456-7890' }))).toBe(
      '6281234567890'
    );
    expect(normalizeWhatsappDigits('628817472310')).toBe('628817472310');
  });

  it('mengembalikan kosong jika JSON rusak atau nomor terlalu pendek', () => {
    expect(parseOwnerWhatsappSetting('{bukan json')).toBe('');
    expect(parseOwnerWhatsappSetting(JSON.stringify({ number: '12345' }))).toBe('');
    expect(parseOwnerWhatsappSetting(null)).toBe('');
  });
});

describe('validateOnboardInput (T-038: validasi slug & template di awal)', () => {
  const base = {
    clientName: 'Budi Pratama',
    clientSlug: 'budi-pratama',
    templateKey: 'leafthrough',
    accountId: 'acc-123',
    apiToken: 'tok-123',
    adminEmail: 'budi@example.com',
  };

  it('menerima keempat template resmi termasuk leafthrough', () => {
    for (const key of ['os-desktop', 'infinite-canvas', 'spatial-gallery', 'leafthrough']) {
      const parsed = validateOnboardInput({ ...base, templateKey: key });
      expect(parsed.templateKey).toBe(key);
    }
  });

  it('menurunkan slug otomatis dari clientName saat allowAutoSlugFromName aktif', () => {
    const parsed = validateOnboardInput(
      { ...base, clientSlug: '' },
      { allowAutoSlugFromName: true }
    );
    expect(parsed.clientSlug).toBe('budi-pratama');
  });

  it('menolak template tidak dikenal sebelum menyentuh API', () => {
    expect(() => validateOnboardInput({ ...base, templateKey: 'blog-template' })).toThrow(
      /Template "blog-template" tidak dikenal/i
    );
  });

  it('menolak slug tidak aman seperti path traversal atau spasi', () => {
    expect(() => validateOnboardInput({ ...base, clientSlug: '../owner' })).toThrow(
      /Slug klien tidak valid/i
    );
    expect(() => validateOnboardInput({ ...base, clientSlug: 'budi pratama' })).toThrow(
      /Slug klien tidak valid/i
    );
    expect(() => validateOnboardInput({ ...base, clientSlug: '' })).toThrow(
      /Slug klien tidak valid/i
    );
  });

  it('menolak parameter wajib yang kosong', () => {
    expect(() => validateOnboardInput({ ...base, apiToken: '' })).toThrow(/Parameter tidak lengkap/i);
  });
});

describe('seedDeferredR2Settings', () => {
  it('menyimpan 3 kunci wizard + owner_whatsapp dan memverifikasi baca balik', async () => {
    const store = new Map<string, string>();
    const calls: string[] = [];

    const query = vi.fn(async (sql: string, params: Array<string | number | null> = []) => {
      calls.push(sql);
      if (sql.includes('INSERT INTO site_settings')) {
        store.set(String(params[2]), String(params[3]));
        return [];
      }
      if (sql.includes('SELECT setting_key, setting_value FROM site_settings')) {
        return [...store.entries()].map(([setting_key, setting_value]) => ({
          setting_key,
          setting_value,
        }));
      }
      if (sql.includes('INSERT INTO platform_settings')) {
        store.set('owner_whatsapp', String(params[0]));
        return [];
      }
      return [];
    });

    const out = await seedDeferredR2Settings({
      siteId: 'budi-site',
      query,
      ownerWhatsapp: '6281234567890',
      wizardToken: 'tok-fixed',
    });

    expect(out.wizardToken).toBe('tok-fixed');
    expect(JSON.parse(store.get('media_pending') || 'false')).toBe(true);
    expect(JSON.parse(store.get('owner_whatsapp') || '{}')).toMatchObject({
      number: '6281234567890',
    });
    expect(calls.some((s) => s.includes('platform_settings'))).toBe(true);
  });

  it('melempar error bila verifikasi baca balik tidak lengkap', async () => {
    const query = vi.fn(async (sql: string) => {
      if (sql.includes('SELECT setting_key')) return [];
      return [];
    });

    await expect(
      seedDeferredR2Settings({
        siteId: 'budi-site',
        query,
        ownerWhatsapp: '',
        wizardToken: 'tok-fixed',
      })
    ).rejects.toThrow(/Verifikasi STEP 4d gagal/);
  });
});
