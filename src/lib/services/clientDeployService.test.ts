import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const queryD1Mock = vi.fn();
vi.mock('@/lib/cloudflareD1', () => ({
  queryD1: (...args: unknown[]) => queryD1Mock(...args),
}));

vi.mock('@/lib/database', () => ({
  db: {
    ref: () => ({
      once: async () => ({ val: () => null }),
    }),
  },
}));

import {
  buildHandoverMessage,
  checkAccountIdSafety,
  recordDeployCallback,
  resetClientDeployTableCacheForTest,
  triggerGithubDeployWorkflow,
  verifyCloudflareClientToken,
  verifyDeployCallbackSecret,
  verifyOwnerPin,
} from './clientDeployService';

const VALID_ACCT = 'a1b2c3d4e5f60718293a4b5c6d7e8f90';
const OWNER_ACCT = '11111111111111111111111111111111';
const VALID_TOKEN = 'cf_token_123456789012345678901234567890';

describe('clientDeployService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetClientDeployTableCacheForTest();
    vi.stubEnv('OWNER_CLOUDFLARE_ACCOUNT_ID', OWNER_ACCT);
    vi.stubEnv('CLOUDFLARE_ACCOUNT_ID', OWNER_ACCT);
    vi.stubEnv('ADMIN_PIN', '4321');
    vi.stubEnv('DEPLOY_CALLBACK_SECRET', 'cb-secret-123');
    vi.stubEnv('GITHUB_DEPLOY_REPO', 'owner/template-repo');
    vi.stubEnv('GITHUB_DEPLOY_TOKEN', 'ghp_test_token');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  describe('verifyCloudflareClientToken (pre-flight 5 izin)', () => {
    it('lolos bila semua 5 izin merespons 200', async () => {
      vi.spyOn(globalThis, 'fetch').mockResolvedValue(
        new Response(JSON.stringify({ success: true, result: [] }), { status: 200 })
      );
      const res = await verifyCloudflareClientToken(VALID_ACCT, VALID_TOKEN);
      expect(res.ok).toBe(true);
      expect(res.checks).toHaveLength(5);
      expect(res.checks.every((c) => c.ok)).toBe(true);
    });

    it('lolos bila R2 membalas error code 10042 (Deferred R2) dan 4 izin lain 200', async () => {
      vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
        const url = String(input);
        if (url.includes('/r2/buckets')) {
          return new Response(
            JSON.stringify({
              success: false,
              errors: [{ code: 10042, message: 'Please enable R2 through the Cloudflare Dashboard.' }],
            }),
            { status: 403 }
          );
        }
        return new Response(JSON.stringify({ success: true, result: [] }), { status: 200 });
      });

      const res = await verifyCloudflareClientToken(VALID_ACCT, VALID_TOKEN);
      expect(res.ok).toBe(true);
      const r2 = res.checks.find((c) => c.key === 'r2');
      expect(r2?.ok).toBe(true);
      expect(r2?.note).toContain('Deferred R2');
    });

    it('menolak bila R2 membalas 403 biasa (izin Workers R2 Storage tidak dicentang)', async () => {
      vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
        const url = String(input);
        if (url.includes('/r2/buckets')) {
          return new Response(
            JSON.stringify({ success: false, errors: [{ code: 10000, message: 'Authentication error' }] }),
            { status: 403 }
          );
        }
        return new Response(JSON.stringify({ success: true, result: [] }), { status: 200 });
      });

      const res = await verifyCloudflareClientToken(VALID_ACCT, VALID_TOKEN);
      expect(res.ok).toBe(false);
      expect(res.checks.find((c) => c.key === 'r2')?.ok).toBe(false);
    });

    it('menolak bila D1 membalas 403 (izin D1 Edit tidak dicentang)', async () => {
      vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
        const url = String(input);
        if (url.includes('/d1/database')) {
          return new Response(
            JSON.stringify({ success: false, errors: [{ code: 10000, message: 'Forbidden' }] }),
            { status: 403 }
          );
        }
        return new Response(JSON.stringify({ success: true, result: [] }), { status: 200 });
      });

      const res = await verifyCloudflareClientToken(VALID_ACCT, VALID_TOKEN);
      expect(res.ok).toBe(false);
      expect(res.checks.find((c) => c.key === 'd1')?.ok).toBe(false);
    });
  });

  describe('checkAccountIdSafety (pagar anti akun owner & duplikat)', () => {
    it('menolak format Account ID tidak valid', async () => {
      const res = await checkAccountIdSafety('bukan-hex-32', 'budi');
      expect(res.ok).toBe(false);
    });

    it('menolak Account ID milik owner', async () => {
      const res = await checkAccountIdSafety(OWNER_ACCT, 'budi');
      expect(res.ok).toBe(false);
      if (!res.ok) expect(res.error).toContain('OWNER');
    });

    it('menolak Account ID yang sudah dipakai klien lain di D1', async () => {
      queryD1Mock.mockImplementation(async (sql: string) => {
        if (sql.includes('SELECT slug, order_id')) {
          return [{ slug: 'klien-lama', order_id: 'ORD-1' }];
        }
        return [];
      });
      const res = await checkAccountIdSafety(VALID_ACCT, 'klien-baru');
      expect(res.ok).toBe(false);
      if (!res.ok) expect(res.error).toContain('klien-lama');
    });

    it('meloloskan Account ID klien yang unik', async () => {
      queryD1Mock.mockResolvedValue([]);
      const res = await checkAccountIdSafety(VALID_ACCT, 'klien-baru');
      expect(res.ok).toBe(true);
    });
  });

  describe('PIN, callback secret, GitHub dispatch, & pesan serah terima', () => {
    it('memverifikasi ADMIN_PIN dan callback secret secara timing-safe', async () => {
      expect(await verifyOwnerPin('4321')).toBe(true);
      expect(await verifyOwnerPin('0000')).toBe(false);
      expect(verifyDeployCallbackSecret('cb-secret-123')).toBe(true);
      expect(verifyDeployCallbackSecret('salah')).toBe(false);
      expect(verifyDeployCallbackSecret(null)).toBe(false);
    });

    it('memicu GitHub Actions workflow dispatch dengan payload benar', async () => {
      const fetchSpy = vi
        .spyOn(globalThis, 'fetch')
        .mockResolvedValue(new Response(null, { status: 204 }));
      const res = await triggerGithubDeployWorkflow({
        actionType: 'onboard_client',
        slug: 'budi-pratama',
        orderId: 'ORD-99',
        clientName: 'Budi',
        templateKey: 'os-desktop',
        adminEmail: 'budi@example.com',
      });
      expect(res.ok).toBe(true);
      expect(fetchSpy).toHaveBeenCalledWith(
        'https://api.github.com/repos/owner/template-repo/actions/workflows/pengelola-klien.yml/dispatches',
        expect.objectContaining({ method: 'POST' })
      );
    });

    it('recordDeployCallback online menerbitkan tautan serah terima & update Telegram', async () => {
      vi.stubEnv('TELEGRAM_BOT_TOKEN', 'tg-tok');
      queryD1Mock.mockImplementation(async (sql: string) => {
        if (sql.includes('SELECT * FROM client_deploy_jobs')) {
          return [
            {
              order_id: 'ORD-77',
              slug: 'budi-pratama',
              telegram_chat_id: '12345',
              telegram_message_id: 99,
            },
          ];
        }
        return [];
      });
      const fetchSpy = vi
        .spyOn(globalThis, 'fetch')
        .mockResolvedValue(new Response(JSON.stringify({ ok: true }), { status: 200 }));

      const res = await recordDeployCallback({
        slug: 'budi-pratama',
        orderId: 'ORD-77',
        status: 'online',
        siteUrl: 'https://budi-pratama.workers.dev',
        appVersion: '1.6.47',
        commitSha: 'abcdef123456',
        r2Pending: true,
        siteOrigin: 'https://makeitbetter.my.id',
      });
      expect(res.ok).toBe(true);
      expect(res.handoverUrl).toMatch(
        /^https:\/\/makeitbetter\.my\.id\/deploy-klien\/serah-terima\?t=[a-f0-9]+$/
      );
      expect(fetchSpy).toHaveBeenCalledWith(
        'https://api.telegram.org/bottg-tok/editMessageText',
        expect.objectContaining({ method: 'POST' })
      );
    });

    it('buildHandoverMessage menyertakan link /?onboard= saat r2Pending=true', () => {
      const msg = buildHandoverMessage({
        buyerName: 'Budi',
        siteUrl: 'https://budi.workers.dev',
        adminEmail: 'budi@mail.com',
        adminPassword: 'Porto123!',
        r2Pending: true,
        wizardToken: 'wiz-xyz',
        cfAccountEmail: 'cf-budi@makeitbetter.my.id',
      });
      expect(msg).toContain('https://budi.workers.dev/?onboard=wiz-xyz');
      expect(msg).toContain('cf-budi@makeitbetter.my.id');
      expect(msg).toContain('OTP');
    });
  });
});
