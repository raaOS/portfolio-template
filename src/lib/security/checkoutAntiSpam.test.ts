import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  MAX_TURNSTILE_TOKEN_LENGTH,
  normalizeWhatsappForLimit,
  validateAntiSpamFields,
  verifyTurnstileToken,
} from './checkoutAntiSpam';

describe('checkoutAntiSpam', () => {
  const originalSecret = process.env.TURNSTILE_SECRET_KEY;

  beforeEach(() => {
    delete process.env.TURNSTILE_SECRET_KEY;
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    if (originalSecret === undefined) {
      delete process.env.TURNSTILE_SECRET_KEY;
    } else {
      process.env.TURNSTILE_SECRET_KEY = originalSecret;
    }
  });

  describe('normalizeWhatsappForLimit', () => {
    it('menyamakan variasi 08xx, +62 8xx, 628xx, 00628xx, +6208xx, dan 8xx ke bentuk kanonik sama', () => {
      const variants = [
        '0812-3456-7890',
        '+62 812 3456 7890',
        '6281234567890',
        '006281234567890',
        '+62081234567890',
        '81234567890',
        '(0812) 3456 7890',
      ];
      for (const raw of variants) {
        expect(normalizeWhatsappForLimit(raw)).toEqual({
          canonical: '6281234567890',
          local: '081234567890',
        });
      }
    });
  });

  describe('validateAntiSpamFields', () => {
    it('menolak request jika honeypot mib_hp_code / website terisi atau bukan string', () => {
      expect(validateAntiSpamFields({ mib_hp_code: 'bot', formElapsedMs: 8000 })).toMatchObject({
        ok: false,
        status: 400,
      });
      expect(validateAntiSpamFields({ website: 'https://spam.example' })).toMatchObject({
        ok: false,
        status: 400,
      });
      expect(validateAntiSpamFields({ mib_hp_code: ['spam'] })).toMatchObject({
        ok: false,
        status: 400,
      });
    });

    it('menolak request jika pengisian terlalu cepat (< 2000 ms) atau tipe formElapsedMs salah', () => {
      expect(validateAntiSpamFields({ mib_hp_code: '', formElapsedMs: 450 })).toMatchObject({
        ok: false,
        status: 429,
      });
      expect(validateAntiSpamFields({ mib_hp_code: '', formElapsedMs: '9999' })).toMatchObject({
        ok: false,
        status: 429,
      });
    });

    it('meloloskan request manusia normal', () => {
      expect(validateAntiSpamFields({ mib_hp_code: '', formElapsedMs: 4500 })).toEqual({ ok: true });
    });

    it('menolak request tanpa formElapsedMs', () => {
      expect(validateAntiSpamFields({})).toMatchObject({
        ok: false,
        status: 429,
      });
    });
  });

  describe('verifyTurnstileToken', () => {
    it('meloloskan otomatis bila TURNSTILE_SECRET_KEY belum dikonfigurasi', async () => {
      delete process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
      expect(await verifyTurnstileToken('')).toEqual({ ok: true });
    });

    it('menolak checkout bila site key ada tetapi secret kosong', async () => {
      process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY = 'site-test';
      const res = await verifyTurnstileToken('tok');
      expect(res.ok).toBe(false);
      delete process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
    });

    it('menolak token kosong atau melebihi batas 2048 karakter tanpa memanggil fetch', async () => {
      process.env.TURNSTILE_SECRET_KEY = 'secret-test';
      const fetchSpy = vi.fn();
      vi.stubGlobal('fetch', fetchSpy);

      expect((await verifyTurnstileToken('')).ok).toBe(false);
      expect((await verifyTurnstileToken('A'.repeat(MAX_TURNSTILE_TOKEN_LENGTH + 1))).ok).toBe(
        false
      );
      expect(fetchSpy).not.toHaveBeenCalled();
    });

    it('menerima token valid dengan action checkout dan hostname cocok', async () => {
      process.env.TURNSTILE_SECRET_KEY = 'secret-test';
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          success: true,
          action: 'checkout',
          hostname: 'makeitbetter.my.id',
        }),
      });
      vi.stubGlobal('fetch', fetchMock);

      const res = await verifyTurnstileToken('tok-valid', '203.0.113.5', 'makeitbetter.my.id');
      expect(res).toEqual({ ok: true });
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it('menolak token bila action kosong/salah atau hostname tidak cocok', async () => {
      process.env.TURNSTILE_SECRET_KEY = 'secret-test';
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValueOnce({
          ok: true,
          json: async () => ({ success: true, hostname: 'makeitbetter.my.id' }),
        }).mockResolvedValueOnce({
          ok: true,
          json: async () => ({
            success: true,
            action: 'checkout',
            hostname: 'evil.example.com',
          }),
        })
      );

      expect((await verifyTurnstileToken('tok-no-action', '1.1.1.1', 'makeitbetter.my.id')).ok).toBe(
        false
      );
      expect((await verifyTurnstileToken('tok-wrong-host', '1.1.1.1', 'makeitbetter.my.id')).ok).toBe(
        false
      );
    });

    it('menolak (fail-closed) bila siteverify jaringan error', async () => {
      process.env.TURNSTILE_SECRET_KEY = 'secret-test';
      vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network down')));

      expect((await verifyTurnstileToken('tok-any')).ok).toBe(false);
    });
  });
});
