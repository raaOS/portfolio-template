import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const queryD1Mock = vi.fn();
vi.mock('@/lib/cloudflareD1', () => ({
  queryD1: (...args: unknown[]) => queryD1Mock(...args),
}));

vi.mock('@/lib/security/request', () => ({
  enforceRequestRateLimit: vi.fn(async () => ({ allowed: true, retryAfter: 0 })),
}));

const serviceMocks = vi.hoisted(() => ({
  findDeployTicketByToken: vi.fn(),
  findHandoverByToken: vi.fn(),
  verifyOwnerPin: vi.fn(),
  checkAccountIdSafety: vi.fn(),
  verifyCloudflareClientToken: vi.fn(),
  readClientVaultOnServer: vi.fn(),
  writeClientVaultOnServer: vi.fn(),
  triggerGithubDeployWorkflow: vi.fn(),
  verifyDeployCallbackSecret: vi.fn(),
  recordDeployCallback: vi.fn(),
  buildHandoverMessage: vi.fn(() => 'Pesan WA siap kirim'),
}));

vi.mock('@/lib/services/clientDeployService', () => serviceMocks);

import { GET as submitGet, POST as submitPost } from './submit/route';
import { POST as callbackPost } from './callback/route';
import { POST as handoverPost } from './handover/route';

describe('API /api/owner/client-deploy/*', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('OWNER_MODE', 'true');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('membalas 404 pada semua rute bila OWNER_MODE mati (situs klien)', async () => {
    vi.stubEnv('OWNER_MODE', 'false');
    const r1 = await submitGet(new NextRequest('https://klien.id/api/owner/client-deploy/submit?t=abc'));
    const r2 = await submitPost(
      new NextRequest('https://klien.id/api/owner/client-deploy/submit', { method: 'POST' })
    );
    const r3 = await callbackPost(
      new NextRequest('https://klien.id/api/owner/client-deploy/callback', { method: 'POST' })
    );
    const r4 = await handoverPost(
      new NextRequest('https://klien.id/api/owner/client-deploy/handover', { method: 'POST' })
    );
    expect(r1.status).toBe(404);
    expect(r2.status).toBe(404);
    expect(r3.status).toBe(404);
    expect(r4.status).toBe(404);
  });

  it('callback menolak secret salah (401) dan menerima secret valid (200)', async () => {
    serviceMocks.verifyDeployCallbackSecret.mockReturnValueOnce(false);
    const bad = await callbackPost(
      new NextRequest('https://makeitbetter.my.id/api/owner/client-deploy/callback', {
        method: 'POST',
        body: JSON.stringify({ slug: 'budi', status: 'building' }),
      })
    );
    expect(bad.status).toBe(401);

    serviceMocks.verifyDeployCallbackSecret.mockReturnValueOnce(true);
    serviceMocks.recordDeployCallback.mockResolvedValueOnce({ ok: true });
    const ok = await callbackPost(
      new NextRequest('https://makeitbetter.my.id/api/owner/client-deploy/callback', {
        method: 'POST',
        headers: { 'x-deploy-callback-secret': 'secret-ok' },
        body: JSON.stringify({ slug: 'budi', status: 'building' }),
      })
    );
    expect(ok.status).toBe(200);
  });

  it('submit menyimpan brankas, memicu GitHub Actions, dan menghanguskan tiket sekali pakai', async () => {
    serviceMocks.findDeployTicketByToken.mockResolvedValueOnce({
      job: { order_id: 'ORD-1', slug: 'budi', status: 'pending_token' },
      order: {
        id: 'ORD-1',
        desired_slug: 'budi',
        buyer_name: 'Budi',
        buyer_email: 'budi@mail.com',
        buyer_whatsapp: '08123',
        template_id: 'os-desktop',
        status: 'activated',
      },
    });
    serviceMocks.verifyOwnerPin.mockResolvedValueOnce(true);
    serviceMocks.checkAccountIdSafety.mockResolvedValueOnce({ ok: true });
    serviceMocks.verifyCloudflareClientToken.mockResolvedValueOnce({ ok: true, checks: [] });
    serviceMocks.readClientVaultOnServer.mockResolvedValueOnce(null);
    serviceMocks.writeClientVaultOnServer.mockResolvedValueOnce(undefined);
    serviceMocks.triggerGithubDeployWorkflow.mockResolvedValueOnce({ ok: true });
    queryD1Mock.mockResolvedValueOnce([]);

    const res = await submitPost(
      new NextRequest('https://makeitbetter.my.id/api/owner/client-deploy/submit', {
        method: 'POST',
        body: JSON.stringify({
          token: 'tiket-valid-1234567890',
          pin: '4321',
          accountId: 'a1b2c3d4e5f60718293a4b5c6d7e8f90',
          apiToken: 'cf_tok_12345678901234567890',
        }),
      })
    );
    expect(res.status).toBe(200);
    expect(serviceMocks.writeClientVaultOnServer).toHaveBeenCalledTimes(1);
    expect(serviceMocks.triggerGithubDeployWorkflow).toHaveBeenCalledTimes(1);
    expect(queryD1Mock).toHaveBeenCalledWith(
      expect.stringContaining('token_hash = NULL'),
      expect.any(Array)
    );
  });

  it('handover mengembalikan pesan serah terima & menghanguskan token sekali baca', async () => {
    serviceMocks.findHandoverByToken.mockResolvedValueOnce({
      job: {
        order_id: 'ORD-1',
        slug: 'budi',
        site_url: 'https://budi.workers.dev',
        r2_pending: 1,
        commit_sha: 'abc1234',
        app_version: '1.6.47',
      },
      order: {
        id: 'ORD-1',
        buyer_name: 'Budi',
        buyer_email: 'budi@mail.com',
        buyer_whatsapp: '08123456789',
      },
    });
    serviceMocks.verifyOwnerPin.mockResolvedValueOnce(true);
    serviceMocks.readClientVaultOnServer.mockResolvedValueOnce({
      slug: 'budi',
      configEnv: {
        ADMIN_EMAIL: 'budi@mail.com',
        ADMIN_PASSWORD: 'Porto123!',
        R2_PENDING: 'true',
        WIZARD_TOKEN: 'wiz-1',
      },
      updatedAt: new Date().toISOString(),
    });
    queryD1Mock.mockResolvedValueOnce([]);

    const res = await handoverPost(
      new NextRequest('https://makeitbetter.my.id/api/owner/client-deploy/handover', {
        method: 'POST',
        body: JSON.stringify({ token: 'handover-valid-1234567890', pin: '4321' }),
      })
    );
    expect(res.status).toBe(200);
    const json = (await res.json()) as { ok: boolean; waNumber: string; wizardUrl: string };
    expect(json.ok).toBe(true);
    expect(json.waNumber).toBe('628123456789');
    expect(json.wizardUrl).toBe('https://budi.workers.dev/?onboard=wiz-1');
    expect(queryD1Mock).toHaveBeenCalledWith(
      expect.stringContaining('handover_token_hash = NULL'),
      expect.any(Array)
    );
  });
});
