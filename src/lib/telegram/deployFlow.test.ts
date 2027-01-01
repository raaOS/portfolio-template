import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const queryD1Mock = vi.fn();
vi.mock('@/lib/cloudflareD1', () => ({
  queryD1: (...args: unknown[]) => queryD1Mock(...args),
}));

const deployServiceMocks = vi.hoisted(() => ({
  ensureClientDeployTable: vi.fn().mockResolvedValue(undefined),
  createDeployTicket: vi.fn(),
  createHandoverTicket: vi.fn(),
  triggerGithubDeployWorkflow: vi.fn(),
}));

vi.mock('@/lib/services/clientDeployService', () => deployServiceMocks);

import {
  buildDeployQueuePayload,
  buildPostActivationDeployCard,
  ensureClientEmailAliasAuto,
  handleDeployTicketCallback,
  handleFinishR2Callback,
} from './deployFlow';

describe('telegram/deployFlow (Tahap 3)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('CLOUDFLARE_EMAIL_ROUTING_API_TOKEN', '');
    vi.stubEnv('OWNER_CLOUDFLARE_ACCOUNT_ID', '11111111111111111111111111111111');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  describe('ensureClientEmailAliasAuto', () => {
    it('jatuh mulus ke panduan manual saat CLOUDFLARE_EMAIL_ROUTING_API_TOKEN belum diset', async () => {
      const res = await ensureClientEmailAliasAuto('budi-pratama');
      expect(res.alias).toBe('cf-budi-pratama@makeitbetter.my.id');
      expect(res.status).toBe('manual_fallback');
    });

    it('membuat alias otomatis saat token Email Routing tersedia dan aturan belum ada', async () => {
      vi.stubEnv('CLOUDFLARE_EMAIL_ROUTING_API_TOKEN', 'er-tok-123');
      const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
        const url = String(input);
        if (url.includes('/zones?name=')) {
          return new Response(
            JSON.stringify({ success: true, result: [{ id: 'zone-1', name: 'makeitbetter.my.id' }] }),
            { status: 200 }
          );
        }
        if (url.includes('/email/routing/addresses')) {
          return new Response(
            JSON.stringify({
              success: true,
              result: [{ email: 'owner@gmail.com', verified: '2026-01-01T00:00:00Z' }],
            }),
            { status: 200 }
          );
        }
        if (url.includes('/email/routing/rules') && (!init || init.method !== 'POST')) {
          return new Response(
            JSON.stringify({ success: true, result: [], result_info: { total_pages: 1 } }),
            { status: 200 }
          );
        }
        return new Response(JSON.stringify({ success: true, result: { id: 'rule-9' } }), {
          status: 200,
        });
      });

      const res = await ensureClientEmailAliasAuto('budi-pratama');
      expect(res.status).toBe('created');
      expect(res.alias).toBe('cf-budi-pratama@makeitbetter.my.id');
      expect(fetchSpy).toHaveBeenCalledWith(
        expect.stringContaining('/zones/zone-1/email/routing/rules'),
        expect.objectContaining({ method: 'POST' })
      );
    });
  });

  describe('buildPostActivationDeployCard', () => {
    it('menolak order tes (is_test = 1) agar tidak pernah di-deploy', async () => {
      queryD1Mock.mockResolvedValueOnce([
        {
          id: 'ORD-20261226-92AFAF',
          desired_slug: 'tes-order',
          buyer_name: 'Owner Tes',
          buyer_email: 'owner@example.com',
          template_id: 'os-desktop',
          status: 'activated',
          is_test: 1,
          provisioned_at: null,
        },
      ]);
      const card = await buildPostActivationDeployCard('ORD-20261226-92AFAF');
      expect(card).toBeNull();
    });

    it('menampilkan kartu Langkah 1 (daftar CF tanpa link token) + pengingat SOP bila >=2 job hari WIB', async () => {
      queryD1Mock
        .mockResolvedValueOnce([
          {
            id: 'ORD-20270101-AAA111',
            desired_slug: 'sari-dewi',
            buyer_name: 'Sari Dewi',
            buyer_email: 'sari@mail.com',
            template_id: 'leafthrough',
            status: 'activated',
            is_test: 0,
            provisioned_at: null,
          },
        ])
        .mockResolvedValueOnce([{ total: 2 }]);

      const card = await buildPostActivationDeployCard('ORD-20270101-AAA111');
      expect(card).not.toBeNull();
      expect(card?.text).toContain('cf-sari-dewi@makeitbetter.my.id');
      expect(card?.text).toContain('sari@mail.com');
      expect(card?.text).toContain('Pengingat SOP');
      expect(card?.text).not.toContain('/deploy-klien?t=');
      const callbacks = card?.reply_markup?.inline_keyboard.flat().map((b) => b.callback_data);
      expect(callbacks).toContain('deploy_ticket_ORD-20270101-AAA111');
      expect(callbacks).toContain('deploy_status_ORD-20270101-AAA111');
    });
  });

  describe('handleDeployTicketCallback (lock anti-dobel-deploy)', () => {
    it('menolak bila build sedang berjalan dalam 25 menit terakhir', async () => {
      queryD1Mock
        .mockResolvedValueOnce([
          {
            id: 'ORD-1',
            desired_slug: 'budi',
            buyer_name: 'Budi',
            buyer_email: 'budi@mail.com',
            template_id: 'os-desktop',
            status: 'activated',
            is_test: 0,
          },
        ])
        .mockResolvedValueOnce([
          {
            order_id: 'ORD-1',
            slug: 'budi',
            status: 'building',
            updated_at: new Date().toISOString(),
          },
        ]);

      const res = await handleDeployTicketCallback({
        orderId: 'ORD-1',
        chatId: 999,
        messageId: 10,
        siteOrigin: 'https://makeitbetter.my.id',
      });
      expect(res.ok).toBe(false);
      expect(deployServiceMocks.createDeployTicket).not.toHaveBeenCalled();
    });

    it('menerbitkan tautan sekali pakai ber-PIN saat tidak ada build aktif', async () => {
      queryD1Mock
        .mockResolvedValueOnce([
          {
            id: 'ORD-1',
            desired_slug: 'budi',
            buyer_name: 'Budi',
            buyer_email: 'budi@mail.com',
            template_id: 'os-desktop',
            status: 'activated',
            is_test: 0,
          },
        ])
        .mockResolvedValueOnce([]);
      deployServiceMocks.createDeployTicket.mockResolvedValueOnce({
        token: 'tok-once-999',
        expiresAt: '2027-01-01T18:00:00Z',
      });

      const res = await handleDeployTicketCallback({
        orderId: 'ORD-1',
        chatId: 999,
        messageId: 10,
        siteOrigin: 'https://makeitbetter.my.id',
      });
      expect(res.ok).toBe(true);
      const urls = res.card?.reply_markup?.inline_keyboard.flat().map((b) => b.url);
      expect(urls).toContain('https://makeitbetter.my.id/deploy-klien?t=tok-once-999');
    });
  });

  describe('handleFinishR2Callback & buildDeployQueuePayload', () => {
    it('memicu update_template saat job online dan r2_pending = 1', async () => {
      queryD1Mock
        .mockResolvedValueOnce([
          {
            order_id: 'ORD-2',
            slug: 'sari',
            status: 'online',
            r2_pending: 1,
            updated_at: '2027-01-01T00:00:00Z',
          },
        ])
        .mockResolvedValueOnce([]);
      deployServiceMocks.triggerGithubDeployWorkflow.mockResolvedValueOnce({ ok: true });

      const res = await handleFinishR2Callback({
        orderId: 'ORD-2',
        chatId: 999,
        messageId: 22,
      });
      expect(res.ok).toBe(true);
      expect(deployServiceMocks.triggerGithubDeployWorkflow).toHaveBeenCalledWith({
        actionType: 'update_template',
        slug: 'sari',
        orderId: 'ORD-2',
      });
    });

    it('buildDeployQueuePayload menampilkan daftar antrean dengan tombol per order', async () => {
      queryD1Mock.mockResolvedValueOnce([
        {
          order_id: 'ORD-A',
          desired_slug: 'andi',
          buyer_name: 'Andi',
          job_status: null,
          r2_pending: null,
          stage: null,
        },
        {
          order_id: 'ORD-B',
          desired_slug: 'budi',
          buyer_name: 'Budi',
          job_status: 'online',
          r2_pending: 1,
          stage: 'Selesai',
        },
      ]);

      const queue = await buildDeployQueuePayload();
      expect(queue.text).toContain('Antrean Deploy Klien (2)');
      const cbs = queue.reply_markup?.inline_keyboard.flat().map((b) => b.callback_data);
      expect(cbs).toEqual(['deploy_card_ORD-A', 'deploy_status_ORD-B']);
    });
  });
});
