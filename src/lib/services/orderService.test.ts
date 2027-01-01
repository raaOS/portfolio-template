import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  createOrder,
  uploadPaymentProof,
  activateOrder,
  createQrisTestOrder,
  cancelOrder,
  saveRefundProof,
  reopenOrder,
  expireOrderIfStale,
  sweepExpiredOrders,
  getAdminOrders,
  generateSlugFromName,
  validateOrderForProofUpload,
} from './orderService';
import * as cloudflareD1 from '@/lib/cloudflareD1';
import * as slugService from './slugService';
import { buildPostActivationDeployCard } from '@/lib/telegram/deployFlow';
import { clearBasePriceCache, clearBundleTiersCache, updateBasePrice } from './pricingConfigService';

/**
 * Set env jadi "tidak dikonfigurasi".
 * Sengaja lewat cast: `cloudflare-env.d.ts` (hasil `wrangler types`, gitignored)
 * mendeklarasikan `NOTIFICATION_PROVIDER` properti wajib, jadi
 * `delete process.env.NOTIFICATION_PROVIDER` gagal type-check (TS2790).
 */
function unsetEnv(name: string): void {
  delete (process.env as Record<string, string | undefined>)[name];
}

vi.mock('@/lib/cloudflareD1', () => ({
  queryD1: vi.fn(),
  getD1Value: vi.fn(),
  setD1Value: vi.fn(),
  deleteD1Value: vi.fn(),
  getAllD1Values: vi.fn(),
  compareAndSetD1Value: vi.fn(),
  replaceAllD1Values: vi.fn(),
}));

vi.mock('./slugService', () => ({
  isSlugAvailable: vi.fn()
}));

vi.mock('@/lib/telegram/deployFlow', () => ({
  buildPostActivationDeployCard: vi.fn(),
}));

const activePaymentConfigRows = [
  {
    value: JSON.stringify({
      isActive: true,
      qrisUniqueAmountEnabled: true,
      qrisUniqueAmountMaxOffset: 999,
    }),
  },
];

describe('orderService', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    clearBasePriceCache();
  });

  describe('createOrder', () => {
    it('rejects unknown templateId before touching the database', async () => {
      const res = await createOrder({
        buyerName: 'Nanda',
        buyerEmail: 'nanda@test.com',
        buyerWhatsapp: '628123456789',
        desiredSlug: 'nanda-design',
        templateId: 'template-palsu',
      });

      expect(res.success).toBe(false);
      expect(res.error).toContain('Template tidak dikenal');
      expect(cloudflareD1.queryD1).not.toHaveBeenCalled();
    });

    it('rejects missing templateId and empty templateIds before touching the database', async () => {
      const res = await createOrder({
        buyerName: 'Nanda',
        buyerEmail: 'nanda@test.com',
        buyerWhatsapp: '628123456789',
        desiredSlug: 'nanda-design',
      });

      expect(res.success).toBe(false);
      expect(res.code).toBe('TEMPLATE_INVALID');
      expect(cloudflareD1.queryD1).not.toHaveBeenCalled();
    });

    it('fails if slug is not available', async () => {
      vi.mocked(slugService.isSlugAvailable).mockResolvedValueOnce(false);

      const res = await createOrder({
        buyerName: 'Nanda',
        buyerEmail: 'nanda@test.com',
        buyerWhatsapp: '628123456789',
        desiredSlug: 'nanda-design',
        templateId: 'os-desktop',
      });

      expect(res.success).toBe(false);
      expect(res.error).toContain('Slug tidak tersedia');
    });

    it('creates order successfully when slug is available', async () => {
      vi.mocked(slugService.isSlugAvailable).mockResolvedValueOnce(true);
      vi.mocked(cloudflareD1.queryD1)
        .mockResolvedValueOnce([]) // expire stale: activating-recovery sweep
        .mockResolvedValueOnce([]) // expire stale: 7-day auto-cancel sweep
        .mockResolvedValueOnce([]) // expire stale pending orders
        .mockResolvedValueOnce(activePaymentConfigRows)
        .mockResolvedValueOnce([]) // M5: duplicate order check
        .mockResolvedValueOnce([]) // pricing: harga dasar dari platform_settings
        .mockResolvedValueOnce([]) // used unique offsets
        .mockResolvedValueOnce([]) // insert order
        .mockResolvedValueOnce([]); // insert order_items

      const res = await createOrder({
        buyerName: 'Nanda',
        buyerEmail: 'nanda@test.com',
        buyerWhatsapp: '628123456789',
        desiredSlug: 'nanda-design',
        templateId: 'os-desktop',
      });

      expect(res.success).toBe(true);
      expect(res.order).toBeDefined();
      expect(res.order?.id).toMatch(/^ORD-\d{8}-[A-Z0-9]{6}$/);
      expect(res.order?.status).toBe('pending_payment');
      expect(res.order?.desired_slug).toBe('nanda-design');
      const itemCalls = vi
        .mocked(cloudflareD1.queryD1)
        .mock.calls.filter(([sql]) => String(sql).includes('INSERT OR IGNORE INTO order_items'));
      expect(itemCalls).toHaveLength(1);
    });

    it('expires stale pending orders before reserving slug and amount', async () => {
      vi.mocked(slugService.isSlugAvailable).mockResolvedValueOnce(true);
      vi.mocked(cloudflareD1.queryD1)
        .mockResolvedValueOnce([]) // expire stale: activating-recovery sweep
        .mockResolvedValueOnce([]) // expire stale: 7-day auto-cancel sweep
        .mockResolvedValueOnce([]) // expire stale pending orders
        .mockResolvedValueOnce(activePaymentConfigRows)
        .mockResolvedValueOnce([]) // M5: duplicate order check
        .mockResolvedValueOnce([]) // pricing: harga dasar dari platform_settings
        .mockResolvedValueOnce([{ amount: 199001 }]) // active amount already used
        .mockResolvedValueOnce([]) // insert order
        .mockResolvedValueOnce([]); // insert order_items

      const res = await createOrder({
        buyerName: 'Nanda',
        buyerEmail: 'nanda@test.com',
        buyerWhatsapp: '628123456789',
        desiredSlug: 'nanda-design',
        templateId: 'os-desktop',
      });

      expect(res.success).toBe(true);
      // Probe acak: offset dipastikan BEBAS (bukan 199001 yang sudah terpakai),
      // dalam rentang kode unik valid 1..999, bukan nilai deterministik tertentu.
      const amount = res.order?.amount;
      expect(amount).toBeGreaterThan(199001);
      expect(amount).toBeLessThanOrEqual(199999);
      expect(Number(amount) - 199000).toBeGreaterThanOrEqual(1);
      expect(cloudflareD1.queryD1).toHaveBeenNthCalledWith(
        3,
        expect.stringContaining("WHERE status = 'pending_payment'"),
        expect.any(Array)
      );
    });

    it('falls back to a unique offset if exact base amount collides', async () => {
      vi.mocked(slugService.isSlugAvailable).mockResolvedValueOnce(true);
      const configRows = [
        {
          value: JSON.stringify({
            isActive: true,
            qrisUniqueAmountEnabled: false,
            qrisUniqueAmountMaxOffset: 999
          })
        }
      ];

      vi.mocked(cloudflareD1.queryD1)
        .mockResolvedValueOnce([]) // expire stale: activating-recovery sweep
        .mockResolvedValueOnce([]) // expire stale: 7-day auto-cancel sweep
        .mockResolvedValueOnce([]) // expire stale pending orders
        .mockResolvedValueOnce(configRows) // payment config: exact nominal first
        .mockResolvedValueOnce([]) // M5: duplicate order check
        .mockResolvedValueOnce([]) // pricing: harga dasar dari platform_settings
        .mockRejectedValueOnce(new Error('UNIQUE constraint failed: orders.amount'))
        .mockResolvedValueOnce([]) // used unique offsets
        .mockResolvedValueOnce([]) // insert order
        .mockResolvedValueOnce([]); // insert order_items

      const res = await createOrder({
        buyerName: 'Nanda',
        buyerEmail: 'nanda@test.com',
        buyerWhatsapp: '628123456789',
        desiredSlug: 'nanda-design',
        templateId: 'os-desktop',
      });

      expect(res.success).toBe(true);
      expect(res.order?.amount).toBeGreaterThanOrEqual(199001);
      expect(res.order?.amount).toBeLessThanOrEqual(199999);
    });

    it('PK4: nominal order dibaca dari harga D1 (bukan konstanta) saat amount tidak dikirim', async () => {
      vi.mocked(slugService.isSlugAvailable).mockResolvedValueOnce(true);
      const configRows = [
        {
          value: JSON.stringify({
            isActive: true,
            qrisUniqueAmountEnabled: false,
            qrisUniqueAmountMaxOffset: 999
          })
        }
      ];

      vi.mocked(cloudflareD1.queryD1)
        .mockResolvedValueOnce([]) // expire stale: activating-recovery sweep
        .mockResolvedValueOnce([]) // expire stale: 7-day auto-cancel sweep
        .mockResolvedValueOnce([]) // expire stale pending orders
        .mockResolvedValueOnce(configRows) // payment config
        .mockResolvedValueOnce([]) // M5: duplicate order check
        .mockResolvedValueOnce([
          { value: JSON.stringify({ basePrice: 250000 }) } // harga D1 (panel Harga Jual)
        ])
        .mockResolvedValueOnce([]) // insert order
        .mockResolvedValueOnce([]); // insert order_items

      const res = await createOrder({
        buyerName: 'Nanda',
        buyerEmail: 'nanda@test.com',
        buyerWhatsapp: '628123456789',
        desiredSlug: 'nanda-design',
        templateId: 'os-desktop',
      });

      expect(res.success).toBe(true);
      // Nominal = harga tersimpan di platform_settings, bukan BASE_PRICE (199000).
      expect(res.order?.amount).toBe(250000);

      const pricingCalls = vi.mocked(cloudflareD1.queryD1).mock.calls.filter(
        ([sql, params]) =>
          String(sql).includes('platform_settings') &&
          Array.isArray(params) &&
          params.includes('base_price_idr')
      );
      expect(pricingCalls.length).toBeGreaterThan(0);
    });

    it('PK4: perubahan harga baru TIDAK menghitung ulang nominal order lama', async () => {
      vi.mocked(slugService.isSlugAvailable).mockResolvedValue(true);
      const configRows = [
        {
          value: JSON.stringify({
            isActive: true,
            qrisUniqueAmountEnabled: false,
            qrisUniqueAmountMaxOffset: 999
          })
        }
      ];

      vi.mocked(cloudflareD1.queryD1)
        // Order A dibuat saat harga D1 = Rp250.000
        .mockResolvedValueOnce([]) // expire stale: activating-recovery sweep
        .mockResolvedValueOnce([]) // expire stale: 7-day auto-cancel sweep
        .mockResolvedValueOnce([]) // expire stale pending orders
        .mockResolvedValueOnce(configRows) // payment config
        .mockResolvedValueOnce([]) // M5: duplicate order check
        .mockResolvedValueOnce([{ value: JSON.stringify({ basePrice: 250000 }) }])
        .mockResolvedValueOnce([]) // insert order A
        .mockResolvedValueOnce([]) // insert order_items A
        // Owner mengubah harga lewat panel → Rp400.000
        .mockResolvedValueOnce([]) // upsert platform_settings
        // Order B dibuat SETELAH harga berubah
        .mockResolvedValueOnce([]) // expire stale: activating-recovery sweep
        .mockResolvedValueOnce([]) // expire stale: 7-day auto-cancel sweep
        .mockResolvedValueOnce([]) // expire stale pending orders
        .mockResolvedValueOnce(configRows) // payment config
        .mockResolvedValueOnce([]) // M5: duplicate order check
        .mockResolvedValueOnce([{ value: JSON.stringify({ basePrice: 400000 }) }])
        .mockResolvedValueOnce([]) // insert order B
        .mockResolvedValueOnce([]); // insert order_items B

      const orderA = await createOrder({
        buyerName: 'Nanda',
        buyerEmail: 'nanda@test.com',
        buyerWhatsapp: '628123456789',
        desiredSlug: 'nanda-design',
        templateId: 'os-desktop',
      });
      expect(orderA.success).toBe(true);
      expect(orderA.order?.amount).toBe(250000);

      const saved = await updateBasePrice(400000);
      expect(saved.success).toBe(true);

      const orderB = await createOrder({
        buyerName: 'Budi',
        buyerEmail: 'budi@test.com',
        buyerWhatsapp: '628987654321',
        desiredSlug: 'budi-studio',
        templateId: 'os-desktop',
      });
      expect(orderB.success).toBe(true);
      // Order BARU memakai harga baru…
      expect(orderB.order?.amount).toBe(400000);

      const calls = vi.mocked(cloudflareD1.queryD1).mock.calls;
      // …tapi order LAMA (Rp250.000) tidak dihitung ulang: tidak ada satu pun
      // UPDATE yang menyentuh kolom amount, dan order A tetap Rp250.000.
      const amountUpdates = calls.filter(
        ([sql]) =>
          /UPDATE\s+orders/i.test(String(sql)) && /\bamount\b/i.test(String(sql))
      );
      expect(amountUpdates).toHaveLength(0);

      // Penulisan harga memakai key spesifikasi `base_price_idr`.
      const priceWrite = calls.filter(
        ([sql, params]) =>
          String(sql).includes('INSERT INTO platform_settings') &&
          Array.isArray(params) &&
          params[0] === 'base_price_idr'
      );
      expect(priceWrite).toHaveLength(1);
    });

    it('fails cleanly when payment config is inactive', async () => {
      vi.mocked(slugService.isSlugAvailable).mockResolvedValueOnce(true);
      vi.mocked(cloudflareD1.queryD1)
        .mockResolvedValueOnce([]) // expire stale: activating-recovery sweep
        .mockResolvedValueOnce([]) // expire stale: 7-day auto-cancel sweep
        .mockResolvedValueOnce([]) // expire stale pending orders
        .mockResolvedValueOnce([
          {
            value: JSON.stringify({
              isActive: false,
              qrisUniqueAmountEnabled: true,
              qrisUniqueAmountMaxOffset: 999,
            }),
          },
        ]);

      const res = await createOrder({
        buyerName: 'Nanda',
        buyerEmail: 'nanda@test.com',
        buyerWhatsapp: '628123456789',
        desiredSlug: 'nanda-design',
        templateId: 'os-desktop',
      });

      expect(res.success).toBe(false);
      expect(res.error).toContain('Pembayaran sedang tidak aktif');
    });

    it('still rejects a slug that is not available', async () => {
      vi.mocked(slugService.isSlugAvailable).mockResolvedValueOnce(false);

      const res = await createOrder({
        buyerName: 'Orang Lain',
        buyerEmail: 'other@test.com',
        buyerWhatsapp: '628123456789',
        desiredSlug: 'nanda-design',
        templateId: 'os-desktop',
      });

      expect(res.success).toBe(false);
      expect(res.error).toContain('Slug tidak tersedia');
    });

    it('rejects a duplicate active order for the same email + slug (M5)', async () => {
      vi.mocked(slugService.isSlugAvailable).mockResolvedValueOnce(true);
      vi.mocked(cloudflareD1.queryD1)
        .mockResolvedValueOnce([]) // expire stale: activating-recovery sweep
        .mockResolvedValueOnce([]) // expire stale: 7-day auto-cancel sweep
        .mockResolvedValueOnce([]) // expire stale pending orders
        .mockResolvedValueOnce(activePaymentConfigRows)
        .mockResolvedValueOnce([{ id: 'ORD-OLD-001' }]); // M5: duplicate found

      const res = await createOrder({
        buyerName: 'Nanda',
        buyerEmail: 'dup@test.com',
        buyerWhatsapp: '628123456789',
        desiredSlug: 'dup-site',
        templateId: 'os-desktop',
      });

      expect(res.success).toBe(false);
      expect(res.error).toContain('ORD-OLD-001');
    });

    it('melepas slot kode unik dari pesanan pending tua saat kolam penuh (audit MEDIUM 2026-10-10)', async () => {
      vi.mocked(slugService.isSlugAvailable).mockResolvedValueOnce(true);

      // maxOffset sengaja kecil (2) agar kolam "penuh" bisa disimulasikan
      // dengan 2 baris query saja; input.amount mengunci baseAmount = 199000.
      const tinyPoolConfig = [
        {
          value: JSON.stringify({
            isActive: true,
            qrisUniqueAmountEnabled: true,
            qrisUniqueAmountMaxOffset: 2,
          }),
        },
      ];

      vi.mocked(cloudflareD1.queryD1)
        .mockResolvedValueOnce([]) // expire stale: activating-recovery sweep
        .mockResolvedValueOnce([]) // expire stale: 7-day auto-cancel sweep
        .mockResolvedValueOnce([]) // expire stale pending orders (cutoff waktu nyata)
        .mockResolvedValueOnce(tinyPoolConfig)
        .mockResolvedValueOnce([]) // M5: duplicate order check
        // NB: TIDAK ada mock "harga dasar" — input.amount (199000) membuat
        // `input.amount ?? getBasePrice()` short-circuit sehingga query harga
        // dasar tak pernah terjadi; mock sisa di sini akan menggeser seluruh
        // antrian queryD1 berikutnya (dulu: flaky 50%, skenario kolam penuh
        // tak pernah benar-benar terjalani).
        .mockResolvedValueOnce([{ amount: 199001 }, { amount: 199002 }]) // kolam penuh (2/2)
        .mockResolvedValueOnce([]) // sapuan darurat: activating-recovery
        .mockResolvedValueOnce([]) // sapuan darurat: 7-day auto-cancel
        .mockResolvedValueOnce([
          {
            id: 'ORD-TUA-001',
            buyer_name: 'Lama',
            buyer_email: 'lama@test.com',
            desired_slug: 'lama-site',
          },
        ]) // sapuan darurat: pending tua terdeteksi (cutoff now+18h)
        .mockResolvedValueOnce([]) // sapuan darurat: UPDATE expired
        .mockResolvedValueOnce([]) // release kupon untuk order pending tua (v1.3.93)
        .mockResolvedValueOnce([{ amount: 199001 }]) // alokasi ulang: hanya offset 1 terpakai
        .mockResolvedValueOnce([]) // INSERT order
        .mockResolvedValueOnce([]); // INSERT order_items

      const res = await createOrder({
        buyerName: 'Nanda',
        buyerEmail: 'nanda@test.com',
        buyerWhatsapp: '628123456789',
        desiredSlug: 'nanda-design',
        templateId: 'os-desktop',
        amount: 199000,
      });

      expect(res.success).toBe(true);
      expect(res.order?.amount).toBe(199002); // offset 2 (baru dibebaskan) dipakai
    });
  });

  describe('createQrisTestOrder', () => {
    it('rejects amounts below Rp1.000 without touching the database', async () => {
      const res = await createQrisTestOrder(999);
      expect(res.success).toBe(false);
      expect(res.error).toContain('Nominal tes');
      expect(cloudflareD1.queryD1).not.toHaveBeenCalled();
    });

    it('creates a pending test order with unique amount and is_test flag', async () => {
      vi.mocked(slugService.isSlugAvailable).mockResolvedValueOnce(true);
      vi.mocked(cloudflareD1.queryD1)
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce(activePaymentConfigRows)
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([]);

      const res = await createQrisTestOrder(1000);
      expect(res.success).toBe(true);
      expect(res.order?.is_test).toBe(1);
      expect(res.order?.status).toBe('pending_payment');
      expect(res.order?.amount).toBeGreaterThan(1000);
      expect(res.order?.amount).toBeLessThanOrEqual(1999);
      expect(res.order?.buyer_name).toBe('Order tes QRIS');

      const insertCall = vi
        .mocked(cloudflareD1.queryD1)
        .mock.calls.find(([sql]) => String(sql).includes('INSERT INTO orders'));
      expect(String(insertCall?.[0])).toContain('is_test');
      expect(insertCall?.[1]).toEqual(expect.arrayContaining([1000]));
    });
  });

  describe('uploadPaymentProof', () => {
    it('rejects non-http proof URLs before touching the database', async () => {
      const res = await uploadPaymentProof('ORD-123', 'javascript:alert(1)');

      expect(res.success).toBe(false);
      expect(res.error).toContain('http/https');
      expect(cloudflareD1.queryD1).not.toHaveBeenCalled();
    });

    it('fails if order is not found', async () => {
      vi.mocked(cloudflareD1.queryD1).mockResolvedValueOnce([]);

      const res = await uploadPaymentProof('ORD-123', 'https://proof.png');
      expect(res.success).toBe(false);
      expect(res.error).toBe('Pesanan tidak ditemukan');
    });

    it('updates order status to waiting_verification on success', async () => {
      vi.mocked(cloudflareD1.queryD1)
        .mockResolvedValueOnce([
          {
            id: 'ORD-123',
            status: 'pending_payment',
            desired_slug: 'nanda-design',
            buyer_name: 'Nanda',
            buyer_whatsapp: '62812345'
          }
        ]) // SELECT order
        .mockResolvedValueOnce([{ status: 'waiting_verification' }]); // UPDATE ... RETURNING status

      const res = await uploadPaymentProof('ORD-123', 'https://proof.png');
      expect(res.success).toBe(true);
    });

    it('updates order status to waiting_verification on success for expired (late) order', async () => {
      vi.mocked(slugService.isSlugAvailable).mockResolvedValueOnce(true);
      vi.mocked(cloudflareD1.queryD1)
        .mockResolvedValueOnce([
          {
            id: 'ORD-124',
            status: 'expired',
            amount: 299001,
            desired_slug: 'late-design',
            buyer_name: 'Nanda Late',
            buyer_whatsapp: '62812345'
          }
        ]) // SELECT order
        .mockResolvedValueOnce([]) // no active amount conflict
        .mockResolvedValueOnce([{ status: 'waiting_verification' }]); // UPDATE ... RETURNING status

      const res = await uploadPaymentProof('ORD-124', 'https://proof.png');
      expect(res.success).toBe(true);
    });

    it('rejects late proof when the expired order slug has been taken by another order/site AND alerts owner for manual refund', async () => {
      vi.mocked(slugService.isSlugAvailable).mockResolvedValueOnce(false);
      vi.mocked(cloudflareD1.queryD1)
        .mockResolvedValueOnce([
          {
            id: 'ORD-124',
            status: 'expired',
            amount: 299001,
            desired_slug: 'late-design',
            buyer_name: 'Nanda Late',
            buyer_whatsapp: '62812345'
          }
        ]) // SELECT order
        .mockResolvedValueOnce([]); // no active amount conflict

      // #8 audit 2026-11-13: penolakan wajib memicu alert Telegram ke owner
      // (pembeli yang punya bukti bayar kemungkinan besar sudah transfer).
      process.env.TELEGRAM_BOT_TOKEN = 'tg_test_token';
      process.env.TELEGRAM_ADMIN_CHAT_ID = '12345';
      const fetchMock = vi.fn().mockResolvedValue({ ok: true });
      vi.stubGlobal('fetch', fetchMock);

      const res = await uploadPaymentProof('ORD-124', 'https://proof.png');
      expect(res.success).toBe(false);
      expect(res.error).toContain('slug-nya sudah dipakai');

      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [alertUrl, alertInit] = fetchMock.mock.calls[0] as [string, RequestInit];
      expect(alertUrl).toBe('https://api.telegram.org/bottg_test_token/sendMessage');
      const alertPayload = JSON.parse(String(alertInit.body));
      expect(alertPayload.text).toContain('BUTUH REFUND MANUAL');
      expect(alertPayload.text).toContain('ORD-124');
      expect(alertPayload.text).toContain('wa.me/62812345');
      vi.unstubAllGlobals();
      unsetEnv('TELEGRAM_BOT_TOKEN');
      unsetEnv('TELEGRAM_ADMIN_CHAT_ID');
    });

    it('rejects late proof when its expired amount has been reused by another active order AND alerts owner for manual refund', async () => {
      vi.mocked(cloudflareD1.queryD1)
        .mockResolvedValueOnce([
          {
            id: 'ORD-124',
            status: 'expired',
            amount: 299001,
            desired_slug: 'late-design',
            buyer_name: 'Nanda Late',
            buyer_whatsapp: '62812345'
          }
        ]) // SELECT order
        .mockResolvedValueOnce([{ id: 'ORD-NEW' }]); // amount conflict

      process.env.TELEGRAM_BOT_TOKEN = 'tg_test_token';
      process.env.TELEGRAM_ADMIN_CHAT_ID = '12345';
      const fetchMock = vi.fn().mockResolvedValue({ ok: true });
      vi.stubGlobal('fetch', fetchMock);

      const res = await uploadPaymentProof('ORD-124', 'https://proof.png');
      expect(res.success).toBe(false);
      expect(res.error).toContain('nominalnya sudah dipakai');

      expect(fetchMock).toHaveBeenCalledTimes(1);
      const alertPayload = JSON.parse(String((fetchMock.mock.calls[0] as [string, RequestInit])[1].body));
      expect(alertPayload.text).toContain('BUTUH REFUND MANUAL');
      vi.unstubAllGlobals();
      unsetEnv('TELEGRAM_BOT_TOKEN');
      unsetEnv('TELEGRAM_ADMIN_CHAT_ID');
    });

    it('tidak menimpa status order yang berubah di tengah jalan (race guard audit #4)', async () => {
      vi.mocked(cloudflareD1.queryD1)
        .mockResolvedValueOnce([
          { id: 'ORD-RACE', status: 'pending_payment', desired_slug: 'race-site' }
        ]) // SELECT order: saat itu status masih mengizinkan upload
        .mockResolvedValueOnce([]) // UPDATE ... RETURNING status → 0 baris (status sudah berubah)
        .mockResolvedValueOnce([{ status: 'activated' }]); // SELECT status terkini

      const res = await uploadPaymentProof('ORD-RACE', 'https://proof.png');

      expect(res.success).toBe(false);
      expect(res.error).toContain('activated');
    });
  });

  describe('activateOrder', () => {
    it('fails if order cannot be locked or is already activated', async () => {
      vi.mocked(cloudflareD1.queryD1)
        .mockResolvedValueOnce([{ is_test: 0 }])
        .mockResolvedValueOnce([]) // SELECT pending orders returns empty
        .mockResolvedValueOnce([{ status: 'activated' }]); // SELECT status returns activated

      const res = await activateOrder('ORD-123');
      expect(res.success).toBe(true);
      expect(res.message).toContain('sudah diaktifkan');
    });

    it('activates order with generative label and no sites insert', async () => {
      const order = {
        id: 'ORD-123',
        desired_slug: 'nanda-design',
        buyer_name: 'Nanda',
        buyer_email: 'newbuyer@test.com',
        buyer_whatsapp: '628123456789',
        payment_proof_url: 'https://proof.png',
        status: 'waiting_verification'
      };

      vi.mocked(cloudflareD1.queryD1)
        .mockResolvedValueOnce([{ is_test: 0 }])
        .mockResolvedValueOnce([order]) // lock order with UPDATE RETURNING
        .mockResolvedValueOnce([{ id: 'ORD-LOCKED' }]) // update order activated (RETURNING id)
        .mockResolvedValueOnce([]); // insert audit_log

      const res = await activateOrder('ORD-123');
      expect(res.success).toBe(true);
      expect(res.message).toContain('Berhasil mengaktifkan pesanan');
      expect(res.siteId).toBeDefined();

      // Opsi A (keputusan owner 2026-10-07): label generatif TANPA menanam
      // baris ke tabel sites — konsep tenant sudah dihapus.
      const sqls = vi.mocked(cloudflareD1.queryD1).mock.calls.map(([sql]) => String(sql));
      expect(sqls.some((sql) => sql.includes('INSERT INTO sites'))).toBe(false);
      expect(sqls.some((sql) => sql.includes('UPDATE orders') && sql.includes("'activated'"))).toBe(true);
      expect(sqls.some((sql) => sql.includes('qris_detected_at'))).toBe(true);
    });

    it('allows activation when QRIS detection is present without proof', async () => {
      const order = {
        id: 'ORD-DET',
        desired_slug: 'detect-design',
        buyer_name: 'Nanda',
        buyer_email: 'detect@test.com',
        buyer_whatsapp: '628123456789',
        payment_proof_url: null,
        qris_detected_at: '2026-12-25T06:00:00.000Z',
        status: 'waiting_verification',
      };

      vi.mocked(cloudflareD1.queryD1)
        .mockResolvedValueOnce([{ is_test: 0 }])
        .mockResolvedValueOnce([order])
        .mockResolvedValueOnce([{ id: 'ORD-LOCKED' }])
        .mockResolvedValueOnce([]);

      const res = await activateOrder('ORD-DET');
      expect(res.success).toBe(true);
    });

    it('refuses activation before payment proof is uploaded', async () => {
      vi.mocked(cloudflareD1.queryD1)
        .mockResolvedValueOnce([{ is_test: 0 }])
        .mockResolvedValueOnce([]) // lock order fails
        .mockResolvedValueOnce([{ status: 'pending_payment', payment_proof_url: null }]);

      const res = await activateOrder('ORD-789');
      expect(res.success).toBe(false);
      expect(res.message).toContain('bukti bayar');
    });

    it('refuses to activate a QRIS test order', async () => {
      vi.mocked(cloudflareD1.queryD1).mockResolvedValueOnce([{ is_test: 1 }]);

      const res = await activateOrder('ORD-TEST');
      expect(res.success).toBe(false);
      expect(res.message).toContain('Order tes QRIS tidak bisa diaktifkan');
      expect(vi.mocked(cloudflareD1.queryD1)).toHaveBeenCalledTimes(1);
    });

    it('rolls back status when activation fails and never touches sites table', async () => {
      const order = {
        id: 'ORD-777',
        desired_slug: 'cleanup-design',
        buyer_name: 'Nanda',
        buyer_email: 'cleanup@test.com',
        buyer_whatsapp: '628123456789',
        payment_proof_url: 'https://proof.png',
        status: 'waiting_verification'
      };

      vi.mocked(cloudflareD1.queryD1)
        .mockResolvedValueOnce([{ is_test: 0 }])
        .mockResolvedValueOnce([order]) // lock order
        .mockRejectedValueOnce(new Error('UPDATE orders activated failed')); // gagal di langkah pertama

      const res = await activateOrder('ORD-777');

      expect(res.success).toBe(false);
      expect(res.message).toContain('Aktivasi gagal');

      const sqls = vi.mocked(cloudflareD1.queryD1).mock.calls.map(([sql]) => String(sql));
      // Tidak pernah menulis tabel sites, dan rollback menandai order gagal.
      expect(sqls.some((sql) => sql.includes('sites'))).toBe(false);
      expect(
        sqls.some((sql) => sql.includes("SET status = 'failed'") && sql.includes("status = 'activating'"))
      ).toBe(true);
    });
  });

  describe('activateOrder (email serah-terima)', () => {
    const savedEmailEnv: Record<string, string | undefined> = {
      NOTIFICATION_PROVIDER: process.env.NOTIFICATION_PROVIDER,
      NOTIFICATION_API_KEY: process.env.NOTIFICATION_API_KEY,
      NOTIFICATION_DEFAULT_FROM: process.env.NOTIFICATION_DEFAULT_FROM,
    };

    function enableResend(): void {
      process.env.NOTIFICATION_PROVIDER = 'resend';
      process.env.NOTIFICATION_API_KEY = 're_test_key';
      process.env.NOTIFICATION_DEFAULT_FROM = 'halo@example.com';
    }

    function mockSuccessfulActivation(): void {
      const order = {
        id: 'ORD-123',
        desired_slug: 'nanda-design',
        buyer_name: 'Nanda',
        buyer_email: 'newbuyer@test.com',
        buyer_whatsapp: '628123456789',
        amount: 1500000,
        payment_proof_url: 'https://proof.png',
        status: 'waiting_verification',
      };

      vi.mocked(cloudflareD1.queryD1)
        .mockResolvedValueOnce([{ is_test: 0 }])
        .mockResolvedValueOnce([order]) // lock order with UPDATE RETURNING
        .mockResolvedValueOnce([{ id: 'ORD-LOCKED' }]) // update order activated (RETURNING id)
        .mockResolvedValueOnce([]); // insert audit_log
    }

    afterEach(() => {
      vi.unstubAllGlobals();
      for (const [key, value] of Object.entries(savedEmailEnv)) {
        if (value === undefined) {
          delete process.env[key];
        } else {
          process.env[key] = value;
        }
      }
    });

    it('sends an honest payment-verified email with no website link after activation', async () => {
      enableResend();
      const fetchMock = vi.fn().mockResolvedValue({ ok: true });
      vi.stubGlobal('fetch', fetchMock);
      mockSuccessfulActivation();

      const res = await activateOrder('ORD-123');

      expect(res.success).toBe(true);
      expect(fetchMock).toHaveBeenCalledTimes(1);

      const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
      expect(url).toBe('https://api.resend.com/emails');

      const payload = JSON.parse(String(init.body));
      expect(payload.to).toBe('newbuyer@test.com');
      expect(payload.reply_to).toBe('support@makeitbetter.my.id');
      // Judul & isi jujur: pembayaran masuk, website BELUM online.
      expect(payload.subject).toContain('Pembayaran Terverifikasi');
      expect(payload.subject).toContain('Sedang Disiapkan');
      expect(payload.text).toContain('1×24 jam');
      expect(payload.text).toContain('WhatsApp');
      expect(payload.text).toContain('ORD-123');
      expect(payload.text).toContain('Rp 1.500.000');
      // TANPA link/tombol/URL website klien (hanya link footer legal /syarat-ketentuan & /kebijakan-privasi).
      expect(payload.text).not.toMatch(/workers\.dev|\/workspace|\/admin|\/orders\//);
      expect(payload.text).toContain('/syarat-ketentuan');
      expect(payload.text).toContain('/kebijakan-privasi');
      expect(payload.text).not.toContain('nanda-design');
      expect(payload.html).not.toContain('nanda-design');
      expect(payload.html).not.toContain('Buka Website Anda');
    });

    it('still reports activation as successful when the email provider fails', async () => {
      enableResend();
      vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('resend down')));
      mockSuccessfulActivation();

      const res = await activateOrder('ORD-123');

      expect(res.success).toBe(true);
      expect(res.message).toContain('Berhasil mengaktifkan');
      expect(res.siteId).toBeDefined();
    });

    it('does not call the provider when notifications are not configured', async () => {
      unsetEnv('NOTIFICATION_PROVIDER');
      const fetchMock = vi.fn().mockResolvedValue({ ok: true });
      vi.stubGlobal('fetch', fetchMock);
      mockSuccessfulActivation();

      const res = await activateOrder('ORD-123');

      expect(res.success).toBe(true);
      expect(fetchMock).not.toHaveBeenCalled();
    });
  });

  describe('activateOrder (tiket kerja bengkel)', () => {
    const savedEnv: Record<string, string | undefined> = {
      TELEGRAM_BOT_TOKEN: process.env.TELEGRAM_BOT_TOKEN,
      TELEGRAM_ADMIN_CHAT_ID: process.env.TELEGRAM_ADMIN_CHAT_ID,
      NOTIFICATION_PROVIDER: process.env.NOTIFICATION_PROVIDER,
      NOTIFICATION_API_KEY: process.env.NOTIFICATION_API_KEY,
      NOTIFICATION_DEFAULT_FROM: process.env.NOTIFICATION_DEFAULT_FROM,
    };

    afterEach(() => {
      vi.unstubAllGlobals();
      for (const [key, value] of Object.entries(savedEnv)) {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      }
    });

    it('sends the Opsi A deploy card to Telegram after activation', async () => {
      process.env.TELEGRAM_BOT_TOKEN = 'tg_test_token';
      process.env.TELEGRAM_ADMIN_CHAT_ID = '12345';
      unsetEnv('NOTIFICATION_PROVIDER');

      const fetchMock = vi.fn().mockResolvedValue({ ok: true });
      vi.stubGlobal('fetch', fetchMock);
      vi.mocked(buildPostActivationDeployCard).mockResolvedValue({
        text: 'Siap Deploy Klien — tiket-site\nLogin /workspace: nanda@test.com',
        reply_markup: {
          inline_keyboard: [[{ text: 'Sudah Daftar CF', callback_data: 'deploy_ticket_ORD-TKT' }]],
        },
      });

      const order = {
        id: 'ORD-TKT',
        desired_slug: 'tiket-site',
        buyer_name: 'Nanda',
        buyer_email: 'nanda@test.com',
        buyer_whatsapp: '628123456789',
        payment_proof_url: 'https://proof.png',
        status: 'waiting_verification',
      };

      vi.mocked(cloudflareD1.queryD1)
        .mockResolvedValueOnce([{ is_test: 0 }])
        .mockResolvedValueOnce([order]) // lock order with UPDATE RETURNING
        .mockResolvedValueOnce([{ id: 'ORD-LOCKED' }]) // update order activated (RETURNING id)
        .mockResolvedValueOnce([]); // insert audit_log

      const res = await activateOrder('ORD-TKT');

      expect(res.success).toBe(true);
      expect(res.message).toContain('Lanjut deploy dari Telegram');
      expect(buildPostActivationDeployCard).toHaveBeenCalledWith('ORD-TKT');
      expect(fetchMock).toHaveBeenCalledTimes(1);

      const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
      expect(url).toBe('https://api.telegram.org/bottg_test_token/sendMessage');

      const payload = JSON.parse(String(init.body));
      expect(payload.chat_id).toBe('12345');
      expect(payload.parse_mode).toBe('HTML');
      expect(payload.text).toContain('Siap Deploy Klien');
      expect(payload.text).not.toContain('PENGELOLA_KLIEN.bat');
      expect(payload.text).not.toContain('tiket-site.workers.dev');
      expect(payload.text).toContain('nanda@test.com');
      expect(payload.reply_markup.inline_keyboard[0][0].callback_data).toBe('deploy_ticket_ORD-TKT');
    });

    it('still succeeds when Telegram is not configured', async () => {
      // Lewat `unsetEnv` seperti baris di bawahnya — `delete` langsung gagal
      // type-check begitu `cloudflare-env.d.ts` ikut memuat key ini.
      unsetEnv('TELEGRAM_BOT_TOKEN');
      unsetEnv('TELEGRAM_ADMIN_CHAT_ID');
      unsetEnv('NOTIFICATION_PROVIDER');

      const fetchMock = vi.fn().mockResolvedValue({ ok: true });
      vi.stubGlobal('fetch', fetchMock);

      const order = {
        id: 'ORD-NTG',
        desired_slug: 'tanpa-telegram',
        buyer_name: 'Nanda',
        buyer_email: 'nanda@test.com',
        buyer_whatsapp: '628123456789',
        payment_proof_url: 'https://proof.png',
        status: 'waiting_verification',
      };

      vi.mocked(cloudflareD1.queryD1)
        .mockResolvedValueOnce([{ is_test: 0 }])
        .mockResolvedValueOnce([order])
        .mockResolvedValueOnce([{ id: 'ORD-NTG' }])
        .mockResolvedValueOnce([]);

      const res = await activateOrder('ORD-NTG');

      expect(res.success).toBe(true);
      expect(fetchMock).not.toHaveBeenCalled();
    });
  });

  describe('cancelOrder', () => {
    it('refuses to cancel an activated order', async () => {
      vi.mocked(cloudflareD1.queryD1).mockResolvedValueOnce([
        {
          id: 'ORD-999',
          status: 'activated',
        }
      ]);

      const res = await cancelOrder('ORD-999');
      expect(res.success).toBe(false);
      expect(res.message).toContain('sudah aktif');
    });

    it('tidak membatalkan order yang keburu diaktifkan proses lain (race guard audit #4)', async () => {
      vi.mocked(cloudflareD1.queryD1)
        .mockResolvedValueOnce([{ id: 'ORD-RACE', status: 'waiting_verification' }]) // SELECT awal: boleh dibatalkan
        .mockResolvedValueOnce([]) // UPDATE ... RETURNING → 0 baris (kalah cepat dari aktivasi)
        .mockResolvedValueOnce([{ id: 'ORD-RACE', status: 'activated' }]); // SELECT status terkini

      const res = await cancelOrder('ORD-RACE');

      expect(res.success).toBe(false);
      expect(res.message).toContain('activated');
      // File bukti bayar TIDAK dibersihkan karena pembatalan tidak jadi terjadi.
      const sqls = vi.mocked(cloudflareD1.queryD1).mock.calls.map(([sql]) => String(sql));
      expect(sqls.some((sql) => sql.includes("SET status = 'canceled'"))).toBe(true);
    });

    it('menahan bukti bayar jika order sudah punya jejak pembayaran', async () => {
      vi.mocked(cloudflareD1.queryD1)
        .mockResolvedValueOnce([
          {
            id: 'ORD-HOLD',
            status: 'waiting_verification',
            payment_proof_url: '/r2/orders/ORD-HOLD/pembayaran_ORD-HOLD.jpg',
            qris_detected_at: '2026-12-27T00:00:00.000Z',
            is_test: 1,
            buyer_email: 'qris-test@invalid.local',
          },
        ])
        .mockResolvedValueOnce([
          {
            id: 'ORD-HOLD',
            status: 'canceled',
            payment_proof_url: '/r2/orders/ORD-HOLD/pembayaran_ORD-HOLD.jpg',
            refund_required: 1,
          },
        ])
        .mockResolvedValue([]);

      const res = await cancelOrder('ORD-HOLD', 'hanya test');

      expect(res.success).toBe(true);
      expect(res.message).toContain('ditahan');
      const updateSql = String(vi.mocked(cloudflareD1.queryD1).mock.calls[1][0]);
      expect(updateSql).toContain('refund_required');
      expect(updateSql).toContain('qris_detected_at = NULL');
      expect(updateSql).toContain('CASE WHEN ? = 1 THEN payment_proof_url ELSE NULL END');
    });
  });

  describe('saveRefundProof', () => {
    it('menolak unggah bukti refund jika order belum dibatalkan', async () => {
      vi.mocked(cloudflareD1.queryD1).mockResolvedValueOnce([
        { id: 'ORD-RF', status: 'waiting_verification', refund_required: 1 },
      ]);

      const res = await saveRefundProof('ORD-RF', '/r2/orders/ORD-RF/refund_ORD-RF.jpg');
      expect(res.success).toBe(false);
      expect(res.message).toContain('dibatalkan');
    });

    it('menyimpan bukti refund pada order batal yang memerlukan refund', async () => {
      vi.mocked(cloudflareD1.queryD1)
        .mockResolvedValueOnce([
          { id: 'ORD-RF', status: 'canceled', refund_required: 1 },
        ])
        .mockResolvedValueOnce([
          {
            id: 'ORD-RF',
            status: 'canceled',
            refund_required: 1,
            refund_proof_url: '/r2/orders/ORD-RF/refund_ORD-RF.jpg',
            refunded_at: '2026-12-27T00:00:00.000Z',
          },
        ])
        .mockResolvedValueOnce([
          {
            id: 'ORD-RF',
            status: 'canceled',
            refund_required: 1,
            payment_proof_url: null,
            refunded_at: '2026-12-27T00:00:00.000Z',
          },
        ])
        .mockResolvedValue([]);

      const res = await saveRefundProof('ORD-RF', '/r2/orders/ORD-RF/refund_ORD-RF.jpg');
      expect(res.success).toBe(true);
      expect(res.order?.refunded_at).toBeTruthy();
    });
  });

  describe('reopenOrder', () => {
    it('reopens a canceled order into the verification queue and flags missing proof', async () => {
      vi.mocked(cloudflareD1.queryD1)
        .mockResolvedValueOnce([
          { id: 'ORD-RC', status: 'canceled', payment_proof_url: null },
        ]) // SELECT before reopen
        .mockResolvedValueOnce([
          { id: 'ORD-RC', status: 'waiting_verification', payment_proof_url: null },
        ]); // UPDATE ... RETURNING *

      const res = await reopenOrder('ORD-RC');

      expect(res.success).toBe(true);
      expect(res.message).toContain('upload ulang bukti');
      expect(res.order?.status).toBe('waiting_verification');

      const sqls = vi.mocked(cloudflareD1.queryD1).mock.calls.map(([sql]) => String(sql));
      expect(sqls[1]).toContain("SET status = 'waiting_verification'");
      expect(sqls[1]).toContain('qris_detected_at = NULL');
      expect(sqls[1]).toContain("'canceled', 'failed'");
    });

    it('menolak buka kembali jika refund sudah selesai', async () => {
      vi.mocked(cloudflareD1.queryD1).mockResolvedValueOnce([
        {
          id: 'ORD-RF-DONE',
          status: 'canceled',
          refunded_at: '2026-12-27T00:00:00.000Z',
        },
      ]);

      const res = await reopenOrder('ORD-RF-DONE');
      expect(res.success).toBe(false);
      expect(res.message).toContain('refund selesai');
    });

    it('refuses to reopen an activated order', async () => {
      vi.mocked(cloudflareD1.queryD1).mockResolvedValueOnce([
        { id: 'ORD-ACT', status: 'activated' },
      ]);

      const res = await reopenOrder('ORD-ACT');

      expect(res.success).toBe(false);
      expect(res.message).toContain('Status saat ini: activated');
      expect(vi.mocked(cloudflareD1.queryD1).mock.calls.length).toBe(1);
    });

    it('re-reserves the released coupon quota when reopening a canceled order', async () => {
      const couponRow = {
        id: 'cpn-reopen',
        code: 'HEMAT10',
        kind: 'percent',
        value: 10,
        min_subtotal: 0,
        max_discount: null,
        applies_to: null,
        starts_at: null,
        ends_at: null,
        max_redemptions: 1,
        max_per_email: null,
        is_active: 1,
        note: null,
        archived_at: null,
        created_at: '2026-11-01T00:00:00.000Z',
        updated_at: '2026-11-01T00:00:00.000Z',
      };

      const query = vi.mocked(cloudflareD1.queryD1);
      query
        .mockResolvedValueOnce([
          {
            id: 'ORD-CPN',
            status: 'canceled',
            payment_proof_url: 'https://proof.png',
            desired_slug: '',
            coupon_code: 'HEMAT10',
            buyer_email: 'nanda@test.com',
            discount_total: 10000,
          },
        ]) // SELECT sebelum reopen
        .mockResolvedValueOnce([
          {
            id: 'ORD-CPN',
            status: 'waiting_verification',
            payment_proof_url: 'https://proof.png',
            coupon_code: 'HEMAT10',
            buyer_email: 'nanda@test.com',
            discount_total: 10000,
          },
        ]) // UPDATE ... RETURNING *
        .mockResolvedValueOnce([couponRow]) // getCouponByCode
        .mockResolvedValueOnce([]) // INSERT OR IGNORE coupon_redemptions
        .mockResolvedValueOnce([{ id: 'red-1' }]); // verifikasi baris reservasi

      const res = await reopenOrder('ORD-CPN');

      expect(res.success).toBe(true);
      const reservation = query.mock.calls.find(([sql]) =>
        String(sql).includes('INSERT OR IGNORE INTO coupon_redemptions')
      );
      expect(reservation).toBeDefined();
      expect(reservation?.[1]).toEqual(
        expect.arrayContaining(['cpn-reopen', 'ORD-CPN', 'nanda@test.com', 10000])
      );
    });

    it('refuses to reopen when the amount is held by another active order', async () => {
      vi.mocked(cloudflareD1.queryD1)
        .mockResolvedValueOnce([
          {
            id: 'ORD-AMT',
            status: 'canceled',
            amount: 199342,
            desired_slug: '',
          },
        ]) // SELECT before reopen
        .mockResolvedValueOnce([{ id: 'ORD-ACTIVE' }]); // SELECT amount conflict

      const res = await reopenOrder('ORD-AMT');

      expect(res.success).toBe(false);
      expect(res.message).toContain('sedang dipakai order aktif lain');
    });
  });

  describe('expireOrderIfStale', () => {
    it('marks an overdue pending order as expired on read', async () => {
      vi.mocked(cloudflareD1.queryD1)
        .mockResolvedValueOnce([
          {
            id: 'ORD-STALE',
            status: 'pending_payment',
            buyer_email: 'a@b.com',
            buyer_name: 'A',
            desired_slug: 'stale-site',
          },
        ]) // UPDATE ... RETURNING (expired)
        .mockResolvedValueOnce([]); // activating recovery update

      await expireOrderIfStale('ORD-STALE');

      const sqls = vi.mocked(cloudflareD1.queryD1).mock.calls.map(([sql]) => String(sql));
      expect(sqls[0]).toContain("SET status = 'expired'");
    });
  });

  describe('sweepExpiredOrders', () => {
    it('skips the global sweep while the guard is fresh', async () => {
      vi.mocked(cloudflareD1.queryD1).mockResolvedValueOnce([{ value: String(Date.now()) }]);

      await sweepExpiredOrders();

      expect(vi.mocked(cloudflareD1.queryD1).mock.calls.length).toBe(1);
    });

    it('runs the sweep and refreshes the guard when absent', async () => {
      vi.mocked(cloudflareD1.queryD1)
        .mockResolvedValueOnce([]) // guard select
        .mockResolvedValueOnce([]) // activating recovery
        .mockResolvedValueOnce([]) // 7-day auto-cancel
        .mockResolvedValueOnce([]) // stale pending select
        .mockResolvedValueOnce([]); // INSERT platform_settings

      await sweepExpiredOrders();

      const sqls = vi.mocked(cloudflareD1.queryD1).mock.calls;
      const guardCall = sqls.find(
        ([sql, params]) =>
          String(sql).includes('platform_settings') && (params as string[]).includes('billing_expire_sweep_at')
      );
      expect(guardCall).toBeDefined();
    });
  });

  describe('sweepExpiredOrders (notifikasi pembatalan otomatis 7 hari)', () => {
    const savedEnv: Record<string, string | undefined> = {
      NOTIFICATION_PROVIDER: process.env.NOTIFICATION_PROVIDER,
      NOTIFICATION_API_KEY: process.env.NOTIFICATION_API_KEY,
      NOTIFICATION_DEFAULT_FROM: process.env.NOTIFICATION_DEFAULT_FROM,
      TELEGRAM_BOT_TOKEN: process.env.TELEGRAM_BOT_TOKEN,
      TELEGRAM_ADMIN_CHAT_ID: process.env.TELEGRAM_ADMIN_CHAT_ID,
    };

    afterEach(() => {
      vi.unstubAllGlobals();
      for (const [key, value] of Object.entries(savedEnv)) {
        if (value === undefined) {
          delete process.env[key];
        } else {
          process.env[key] = value;
        }
      }
    });

    it('emails the buyer and alerts the admin with a reopen button when auto-cancel fires', async () => {
      process.env.NOTIFICATION_PROVIDER = 'resend';
      process.env.NOTIFICATION_API_KEY = 're_test_key';
      process.env.NOTIFICATION_DEFAULT_FROM = 'halo@example.com';
      process.env.TELEGRAM_BOT_TOKEN = 'tg_test_token';
      process.env.TELEGRAM_ADMIN_CHAT_ID = '111';

      const fetchMock = vi.fn().mockResolvedValue({ ok: true });
      vi.stubGlobal('fetch', fetchMock);

      vi.mocked(cloudflareD1.queryD1)
        .mockResolvedValueOnce([]) // guard select
        .mockResolvedValueOnce([]) // activating recovery
        .mockResolvedValueOnce([
          {
            id: 'ORD-AC',
            buyer_name: 'Budi',
            buyer_email: 'budi@test.com',
            desired_slug: 'budi-site',
          },
        ]) // 7-day auto-cancel UPDATE ... RETURNING
        .mockResolvedValueOnce([]) // stale pending select
        .mockResolvedValueOnce([]); // INSERT platform_settings guard

      await sweepExpiredOrders();

      const calls = fetchMock.mock.calls.map(([url, init]) => ({
        url: String(url),
        body: String((init as RequestInit | undefined)?.body || ''),
      }));

      const email = calls.find((c) => c.url === 'https://api.resend.com/emails');
      expect(email).toBeDefined();
      expect(email?.body).toContain('budi@test.com');
      expect(email?.body).toContain('order@makeitbetter.my.id');
      expect(email?.body).toContain('Pesanan Dibatalkan');
      expect(email?.body).toContain('pengembalian dana diproses manual');
      expect(email?.body).toContain('ORD-AC');

      const telegram = calls.find((c) => c.url.includes('api.telegram.org') && c.url.includes('sendMessage'));
      expect(telegram).toBeDefined();
      expect(telegram?.body).toContain('reopen_ORD-AC');
    });
  });

  describe('activateOrder (late path)', () => {
    it('activates an expired order when allowExpired is set', async () => {
      const order = {
        id: 'ORD-LATE',
        desired_slug: 'late-site',
        buyer_name: 'L',
        buyer_email: 'late@test.com',
        buyer_whatsapp: '628',
        payment_proof_url: null,
        status: 'waiting_verification',
      };

      vi.mocked(cloudflareD1.queryD1)
        .mockResolvedValueOnce([{ is_test: 0 }])
        .mockResolvedValueOnce([]) // PM1 conflict guard (amount/slug)
        .mockResolvedValueOnce([]) // expired -> waiting_verification update
        .mockResolvedValueOnce([order]) // lock order with UPDATE RETURNING
        .mockResolvedValueOnce([{ id: 'ORD-LOCKED' }]) // update order activated (RETURNING id)
        .mockResolvedValueOnce([]); // insert audit_log

      const res = await activateOrder('ORD-LATE', { allowExpired: true, proofUrl: 'https://proof.png' });

      expect(res.success).toBe(true);
      expect(res.message).toContain('Berhasil mengaktifkan pesanan');
    });

    it('menolak allowExpired jika slug sudah berstatus activated di order lain', async () => {
      vi.mocked(cloudflareD1.queryD1)
        .mockResolvedValueOnce([{ is_test: 0 }])
        .mockResolvedValueOnce([{ id: 'ORD-AKTIF' }]);

      const res = await activateOrder('ORD-LATE', { allowExpired: true, proofUrl: 'https://proof.png' });

      expect(res.success).toBe(false);
      expect(res.message).toContain('Nominal atau slug order ini sudah dipakai');
      expect(vi.mocked(cloudflareD1.queryD1).mock.calls[1][0]).toContain("status = 'activated'");
    });
  });

  describe('getAdminOrders', () => {
    it('returns pagination metadata (total, hasMore, page)', async () => {
      vi.mocked(cloudflareD1.queryD1)
        .mockResolvedValueOnce([{ total: 120 }]) // count
        .mockResolvedValueOnce([{ id: 'ORD-P1', amount: 100 }]) // page 1
        .mockResolvedValueOnce([]); // order_items

      const res = await getAdminOrders({}, { page: 1, limit: 50 });

      expect(res.total).toBe(120);
      expect(res.hasMore).toBe(true);
      expect(res.orders.length).toBe(1);
    });

    it('clamps limit to 100 and computes hasMore=false on last page', async () => {
      vi.mocked(cloudflareD1.queryD1)
        .mockResolvedValueOnce([{ total: 3 }]) // count
        .mockResolvedValueOnce([{ id: 'ORD-LAST' }, { id: 'ORD-2' }, { id: 'ORD-3' }]) // page
        .mockResolvedValueOnce([]); // order_items

      const res = await getAdminOrders({}, { page: 2, limit: 500 });

      expect(res.limit).toBe(100);
      expect(res.hasMore).toBe(false);
    });

    it('memfilter order refund yang belum selesai', async () => {
      vi.mocked(cloudflareD1.queryD1)
        .mockResolvedValueOnce([{ total: 1 }])
        .mockResolvedValueOnce([{ id: 'ORD-RF', refund_required: 1 }])
        .mockResolvedValueOnce([]);

      await getAdminOrders({ status: 'refund_pending' }, { page: 1, limit: 50 });

      const countSql = String(vi.mocked(cloudflareD1.queryD1).mock.calls[0][0]);
      expect(countSql).toContain('refund_required');
      expect(countSql).toContain('refunded_at');
    });

    it('melampirkan rincian items dari order_items ke setiap order', async () => {
      vi.mocked(cloudflareD1.queryD1)
        .mockResolvedValueOnce([{ total: 1 }])
        .mockResolvedValueOnce([{ id: 'ORD-MULTI', amount: 358200 }])
        .mockResolvedValueOnce([
          {
            order_id: 'ORD-MULTI',
            template_id: 'os-desktop',
            template_name: 'macOS Desktop',
            list_price: 199000,
            discount_amount: 19900,
            final_price: 179100,
          },
          {
            order_id: 'ORD-MULTI',
            template_id: 'leafthrough',
            template_name: 'LeafThrough',
            list_price: 199000,
            discount_amount: 19900,
            final_price: 179100,
          },
        ]);

      const res = await getAdminOrders({}, { page: 1, limit: 50 });

      expect(res.orders[0].items).toHaveLength(2);
      expect(res.orders[0].items?.[1].template_id).toBe('leafthrough');
    });
  });

  /**
   * Jalur multi-template (v1.3.93) hanya ditulis oleh `createOrder`, jadi
   * wiring-nya diuji di sini: rincian `order_items`, diskon bundel, dan
   * reservasi kupon. Perhitungan angkanya sendiri diuji di
   * `checkoutPricing.test.ts`.
   */
  describe('createOrder multi-template (v1.3.93)', () => {
    const couponRow = {
      id: 'cpn-1',
      code: 'HEMAT10',
      kind: 'percent',
      value: 10,
      min_subtotal: 0,
      max_discount: null,
      applies_to: null,
      starts_at: null,
      ends_at: null,
      max_redemptions: 1,
      max_per_email: null,
      is_active: 1,
      note: null,
      archived_at: null,
      created_at: '2026-11-01T00:00:00.000Z',
      updated_at: '2026-11-01T00:00:00.000Z',
    };

    beforeEach(() => {
      clearBundleTiersCache();
    });

    it('menulis satu order + order_items dengan diskon bundel 10% untuk 2 template', async () => {
      vi.mocked(slugService.isSlugAvailable).mockResolvedValueOnce(true);
      const query = vi.mocked(cloudflareD1.queryD1);
      query
        .mockResolvedValueOnce([]) // expire stale: activating-recovery sweep
        .mockResolvedValueOnce([]) // expire stale: 7-day auto-cancel sweep
        .mockResolvedValueOnce([]) // expire stale pending orders
        .mockResolvedValueOnce(activePaymentConfigRows) // payment config
        .mockResolvedValueOnce([]) // M5: duplicate order check
        .mockResolvedValueOnce([]) // getBasePrice (platform_settings kosong → default)
        .mockResolvedValueOnce([]) // getBundleTiers (belum disimpan → default 2→10%)
        .mockResolvedValueOnce([]) // used unique offsets
        .mockResolvedValueOnce([]) // INSERT orders
        .mockResolvedValueOnce([]) // INSERT order_items #1
        .mockResolvedValueOnce([]); // INSERT order_items #2

      const res = await createOrder({
        buyerName: 'Nanda',
        buyerEmail: 'nanda@test.com',
        buyerWhatsapp: '628123456789',
        desiredSlug: 'nanda-design',
        templateIds: ['os-desktop', 'infinite-canvas'],
      });

      expect(res.success).toBe(true);
      // Subtotal 2 × Rp199.000, diskon bundel 10%, total + kode unik QRIS.
      expect(res.order?.subtotal).toBe(398_000);
      expect(res.order?.discount_total).toBe(39_800);
      expect(res.order?.amount).toBeGreaterThanOrEqual(358_201);
      expect(res.order?.amount).toBeLessThanOrEqual(359_199);
      expect(res.order?.template_id).toBe('os-desktop');
      expect(res.order?.coupon_code).toBeNull();

      const itemInserts = query.mock.calls.filter((call) =>
        String(call[0]).includes('INSERT OR IGNORE INTO order_items')
      );
      expect(itemInserts).toHaveLength(2);
      expect(itemInserts[0][1]).toEqual(
        expect.arrayContaining(['os-desktop', 199_000, 19_900, 179_100])
      );
      // Tanpa kupon: tidak boleh ada reservasi kuota.
      expect(
        query.mock.calls.some((call) => String(call[0]).includes('coupon_redemptions'))
      ).toBe(false);
    });

    it('membatalkan order bila kuota kupon habis (COUPON_EXHAUSTED) dan tidak meninggalkan order setengah jadi', async () => {
      vi.mocked(slugService.isSlugAvailable).mockResolvedValueOnce(true);
      const query = vi.mocked(cloudflareD1.queryD1);
      query
        .mockResolvedValueOnce([]) // expire stale: activating-recovery sweep
        .mockResolvedValueOnce([]) // expire stale: 7-day auto-cancel sweep
        .mockResolvedValueOnce([]) // expire stale pending orders
        .mockResolvedValueOnce(activePaymentConfigRows) // payment config
        .mockResolvedValueOnce([]) // M5: duplicate order check
        .mockResolvedValueOnce([]) // getBasePrice
        // 1 template → getBundleTiers dilewati
        .mockResolvedValueOnce([couponRow]) // evaluateCoupon: SELECT coupons
        .mockResolvedValueOnce([]) // used unique offsets
        .mockResolvedValueOnce([]) // INSERT orders
        .mockResolvedValueOnce([]) // INSERT order_items
        .mockResolvedValueOnce([]) // reserveCouponRedemption: INSERT ... SELECT (tidak menulis)
        .mockResolvedValueOnce([]) // verifikasi baris reservasi → kosong
        .mockResolvedValueOnce([]) // DELETE order_items
        .mockResolvedValueOnce([]); // DELETE orders

      const res = await createOrder({
        buyerName: 'Nanda',
        buyerEmail: 'nanda@test.com',
        buyerWhatsapp: '628123456789',
        desiredSlug: 'nanda-design',
        templateIds: ['os-desktop'],
        couponCode: 'hemat10',
      });

      expect(res.success).toBe(false);
      expect(res.code).toBe('COUPON_EXHAUSTED');
      expect(
        query.mock.calls.some((call) =>
          String(call[0]).includes('DELETE FROM orders WHERE id = ?')
        )
      ).toBe(true);
    });

    it('menolak lebih awal bila kuota max_per_email kupon sudah penuh sebelum INSERT order (T-051)', async () => {
      vi.mocked(slugService.isSlugAvailable).mockResolvedValueOnce(true);
      const query = vi.mocked(cloudflareD1.queryD1);
      query
        .mockResolvedValueOnce([]) // expire stale: activating-recovery sweep
        .mockResolvedValueOnce([]) // expire stale: 7-day auto-cancel sweep
        .mockResolvedValueOnce([]) // expire stale pending orders
        .mockResolvedValueOnce(activePaymentConfigRows)
        .mockResolvedValueOnce([]) // M5: duplicate order check
        .mockResolvedValueOnce([]) // getBasePrice
        .mockResolvedValueOnce([{ ...couponRow, max_redemptions: null, max_per_email: 1 }]) // SELECT coupons
        .mockResolvedValueOnce([{ cnt: 1 }]); // COUNT max_per_email

      const res = await createOrder({
        buyerName: 'Nanda',
        buyerEmail: 'Nanda@Test.com',
        buyerWhatsapp: '628123456789',
        desiredSlug: 'nanda-design',
        templateIds: ['os-desktop'],
        couponCode: 'hemat10',
      });

      expect(res.success).toBe(false);
      expect(res.code).toBe('COUPON_INVALID');
      expect(query.mock.calls.some(([sql]) => String(sql).includes('INSERT INTO orders'))).toBe(false);
    });

    it('mencatat error rollback jika DELETE order gagal setelah order_items gagal (T-051)', async () => {
      vi.mocked(slugService.isSlugAvailable).mockResolvedValueOnce(true);
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const query = vi.mocked(cloudflareD1.queryD1);
      query
        .mockResolvedValueOnce([]) // expire stale: activating-recovery sweep
        .mockResolvedValueOnce([]) // expire stale: 7-day auto-cancel sweep
        .mockResolvedValueOnce([]) // expire stale pending orders
        .mockResolvedValueOnce(activePaymentConfigRows)
        .mockResolvedValueOnce([]) // M5: duplicate order check
        .mockResolvedValueOnce([]) // getBasePrice
        .mockResolvedValueOnce([]) // used unique offsets
        .mockResolvedValueOnce([]) // INSERT orders
        .mockRejectedValueOnce(new Error('insert order_items failed')) // INSERT order_items fails
        .mockResolvedValueOnce([]) // releaseCouponRedemption
        .mockResolvedValueOnce([]) // DELETE order_items
        .mockRejectedValueOnce(new Error('delete orders failed')); // rollback DELETE orders fails

      const res = await createOrder({
        buyerName: 'Nanda',
        buyerEmail: 'nanda@test.com',
        buyerWhatsapp: '628123456789',
        desiredSlug: 'nanda-design',
        templateIds: ['os-desktop'],
      });

      expect(res.success).toBe(false);
      expect(errorSpy).toHaveBeenCalledWith(
        expect.stringContaining('Gagal hapus order'),
        expect.any(Error)
      );
      errorSpy.mockRestore();
    });

    it('email sapuan darurat kolam penuh tidak menyebut "24 jam" (T-116)', async () => {
      process.env.NOTIFICATION_PROVIDER = 'resend';
      process.env.NOTIFICATION_API_KEY = 're_test_key';
      process.env.NOTIFICATION_DEFAULT_FROM = 'halo@example.com';

      const fetchMock = vi.fn().mockResolvedValue({ ok: true });
      vi.stubGlobal('fetch', fetchMock);
      vi.mocked(slugService.isSlugAvailable).mockResolvedValueOnce(true);

      const tinyPoolConfig = [
        {
          value: JSON.stringify({
            isActive: true,
            qrisUniqueAmountEnabled: true,
            qrisUniqueAmountMaxOffset: 2,
          }),
        },
      ];

      vi.mocked(cloudflareD1.queryD1)
        .mockResolvedValueOnce([]) // activating recovery
        .mockResolvedValueOnce([]) // 7-day auto-cancel
        .mockResolvedValueOnce([]) // pending stale
        .mockResolvedValueOnce(tinyPoolConfig)
        .mockResolvedValueOnce([]) // M5 duplicate
        .mockResolvedValueOnce([{ amount: 199001 }, { amount: 199002 }]) // pool full
        .mockResolvedValueOnce([]) // emergency: activating recovery
        .mockResolvedValueOnce([]) // emergency: 7-day auto-cancel
        .mockResolvedValueOnce([
          {
            id: 'ORD-POOL-OLD',
            buyer_name: 'Lama',
            buyer_email: 'lama@test.com',
            desired_slug: 'lama-site',
          },
        ]) // emergency: pending tua
        .mockResolvedValueOnce([]) // UPDATE expired
        .mockResolvedValueOnce([]) // releaseCouponRedemption
        .mockResolvedValueOnce([{ amount: 199001 }]) // resolveOrderAmount retry
        .mockResolvedValueOnce([]) // INSERT order
        .mockResolvedValueOnce([]); // INSERT order_items

      const res = await createOrder({
        buyerName: 'Nanda',
        buyerEmail: 'nanda@test.com',
        buyerWhatsapp: '628123456789',
        desiredSlug: 'nanda-design',
        templateId: 'os-desktop',
        amount: 199000,
      });

      expect(res.success).toBe(true);
      const expiredEmailCall = fetchMock.mock.calls.find(([, init]) =>
        String((init as RequestInit)?.body || '').includes('ORD-POOL-OLD')
      );
      expect(expiredEmailCall).toBeDefined();
      const bodyStr = String((expiredEmailCall?.[1] as RequestInit)?.body || '');
      expect(bodyStr).not.toContain('24 jam');
      expect(bodyStr).not.toContain('4 jam');
      expect(bodyStr).toContain('kode unik pembayaran sedang penuh');

      vi.unstubAllGlobals();
      unsetEnv('NOTIFICATION_PROVIDER');
      unsetEnv('NOTIFICATION_API_KEY');
      unsetEnv('NOTIFICATION_DEFAULT_FROM');
    });
  });

  describe('generateSlugFromName & validateOrderForProofUpload (T-114)', () => {
    it('menghasilkan slug tanpa tanda hubung di akhir meski terpotong di batas panjang', () => {
      expect(generateSlugFromName('Budi Santoso Kreatif Indonesi Studio')).toBe(
        'budi-santoso-kreatif-indonesi'
      );
      expect(generateSlugFromName('Budi Santoso Kreatif Indonesi Studio').endsWith('-')).toBe(false);
      expect(generateSlugFromName('---')).toBe('portfolio');
      expect(generateSlugFromName('Li')).toBe('li-site');
    });

    it('menolak upload file ke R2 bila order tidak ada atau status terminal', async () => {
      vi.mocked(cloudflareD1.queryD1)
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([{ status: 'canceled' }])
        .mockResolvedValueOnce([{ status: 'pending_payment' }]);

      expect(await validateOrderForProofUpload('ORD-NONE')).toEqual({
        allowed: false,
        statusCode: 404,
        error: 'Pesanan tidak ditemukan',
      });
      expect(await validateOrderForProofUpload('ORD-CANC')).toEqual({
        allowed: false,
        statusCode: 400,
        error: 'Pesanan dengan status "canceled" tidak dapat mengunggah bukti bayar',
      });
      expect(await validateOrderForProofUpload('ORD-PEND')).toEqual({
        allowed: true,
      });
    });
  });

  describe('T-050, T-052, T-114 tambahan', () => {
    it('T-050: activateOrder tetap sukses & mengirim email saat INSERT audit_logs gagal', async () => {
      process.env.NOTIFICATION_PROVIDER = 'resend';
      process.env.NOTIFICATION_API_KEY = 're_test_key';
      process.env.NOTIFICATION_DEFAULT_FROM = 'halo@example.com';

      const fetchMock = vi.fn().mockResolvedValue({ ok: true });
      vi.stubGlobal('fetch', fetchMock);

      const order = {
        id: 'ORD-AUD',
        desired_slug: 'audit-fail',
        buyer_name: 'Nanda',
        buyer_email: 'nanda@test.com',
        buyer_whatsapp: '628123456789',
        amount: 199000,
        payment_proof_url: 'https://proof.png',
        status: 'waiting_verification',
      };

      vi.mocked(cloudflareD1.queryD1)
        .mockResolvedValueOnce([{ is_test: 0 }])
        .mockResolvedValueOnce([order]) // lock
        .mockResolvedValueOnce([{ id: 'ORD-AUD' }]) // UPDATE status = 'activated'
        .mockRejectedValueOnce(new Error('audit_logs table unavailable')); // INSERT audit_logs fails

      const res = await activateOrder('ORD-AUD');

      expect(res.success).toBe(true);
      expect(res.message).toContain('Berhasil mengaktifkan');
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(fetchMock.mock.calls[0][0]).toBe('https://api.resend.com/emails');

      vi.unstubAllGlobals();
      unsetEnv('NOTIFICATION_PROVIDER');
      unsetEnv('NOTIFICATION_API_KEY');
      unsetEnv('NOTIFICATION_DEFAULT_FROM');
    });

    it('T-052 & T-114: alertLateProofConflict memakai format 62 & notifikasi bukti bayar memuat semua template', async () => {
      process.env.TELEGRAM_BOT_TOKEN = 'tg_test_token';
      process.env.TELEGRAM_ADMIN_CHAT_ID = '12345';
      const fetchMock = vi.fn().mockResolvedValue({ ok: true });
      vi.stubGlobal('fetch', fetchMock);

      // 1) Alert late proof dengan nomor 08xx -> harus jadi wa.me/62...
      vi.mocked(cloudflareD1.queryD1)
        .mockResolvedValueOnce([
          {
            id: 'ORD-WA0',
            status: 'expired',
            amount: 199001,
            desired_slug: 'wa-nol',
            buyer_name: 'Nanda',
            buyer_whatsapp: '0812-3456-7890',
          },
        ])
        .mockResolvedValueOnce([{ id: 'ORD-OTHER' }]);

      await uploadPaymentProof('ORD-WA0', 'https://proof.png');
      const alertPayload = JSON.parse(String((fetchMock.mock.calls[0] as [string, RequestInit])[1].body));
      expect(alertPayload.text).toContain('https://wa.me/6281234567890');

      // 2) Upload bukti multi-template -> Telegram menampilkan semua nama template
      fetchMock.mockClear();
      vi.mocked(cloudflareD1.queryD1)
        .mockResolvedValueOnce([
          {
            id: 'ORD-MULTI-TG',
            status: 'pending_payment',
            template_id: 'os-desktop',
            amount: 358201,
            desired_slug: 'multi-site',
            buyer_name: 'Nanda',
            buyer_whatsapp: '081234567890',
          },
        ])
        .mockResolvedValueOnce([{ status: 'waiting_verification' }])
        .mockResolvedValueOnce([
          { id: 'itm-1', order_id: 'ORD-MULTI-TG', template_id: 'os-desktop', template_name: 'macOS Desktop', list_price: 199000, discount_amount: 19900, final_price: 179100, created_at: '' },
          { id: 'itm-2', order_id: 'ORD-MULTI-TG', template_id: 'infinite-canvas', template_name: 'Infinite Canvas', list_price: 199000, discount_amount: 19900, final_price: 179100, created_at: '' },
        ]);

      const okRes = await uploadPaymentProof('ORD-MULTI-TG', 'https://proof.png');
      expect(okRes.success).toBe(true);
      const tgPayload = JSON.parse(String((fetchMock.mock.calls[0] as [string, RequestInit])[1].body));
      expect(tgPayload.text).toContain('macOS Desktop + Infinite Canvas');

      vi.unstubAllGlobals();
      unsetEnv('TELEGRAM_BOT_TOKEN');
      unsetEnv('TELEGRAM_ADMIN_CHAT_ID');
    });

    it('T-053: order expired berkupon yang kuotanya habis tetap masuk waiting_verification & memberi catatan di Telegram', async () => {
      process.env.TELEGRAM_BOT_TOKEN = 'tg_test_token';
      process.env.TELEGRAM_ADMIN_CHAT_ID = '12345';
      const fetchMock = vi.fn().mockResolvedValue({ ok: true });
      vi.stubGlobal('fetch', fetchMock);
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

      vi.mocked(slugService.isSlugAvailable).mockResolvedValueOnce(true);
      vi.mocked(cloudflareD1.queryD1)
        .mockResolvedValueOnce([
          {
            id: 'ORD-LATE-COUPON',
            status: 'expired',
            template_id: 'os-desktop',
            amount: 179101,
            discount_total: 19900,
            coupon_code: 'HEMAT10',
            desired_slug: 'late-kupon',
            buyer_name: 'Nanda Late',
            buyer_email: 'nanda@test.com',
            buyer_whatsapp: '6281234567890',
          },
        ]) // SELECT order
        .mockResolvedValueOnce([]) // amount conflict check
        .mockResolvedValueOnce([{ status: 'waiting_verification' }]) // UPDATE orders
        .mockResolvedValueOnce([
          {
            id: 'cpn-1',
            code: 'HEMAT10',
            kind: 'percent',
            value: 10,
            min_subtotal: 0,
            max_discount: null,
            applies_to: null,
            starts_at: null,
            ends_at: null,
            max_redemptions: 1,
            max_per_email: null,
            is_active: 1,
            archived_at: null,
          },
        ]) // getCouponByCode
        .mockResolvedValueOnce([]) // reserveCouponRedemption: INSERT OR IGNORE
        .mockResolvedValueOnce([]) // reserveCouponRedemption: SELECT verify -> empty (quota exhausted)
        .mockResolvedValueOnce([]); // getOrderItems

      const res = await uploadPaymentProof('ORD-LATE-COUPON', 'https://proof.png');
      expect(res.success).toBe(true);
      expect(fetchMock).toHaveBeenCalledTimes(1);
      const tgPayload = JSON.parse(String((fetchMock.mock.calls[0] as [string, RequestInit])[1].body));
      expect(tgPayload.text).toContain(
        '⚠️ Kupon melewati kuota — harga diskon tetap dihormati, tidak perlu refund'
      );

      warnSpy.mockRestore();
      vi.unstubAllGlobals();
      unsetEnv('TELEGRAM_BOT_TOKEN');
      unsetEnv('TELEGRAM_ADMIN_CHAT_ID');
    });

    it('T-096: createOrder menyimpan termsAcceptedAt & uploadPaymentProof menolak/mengisi terms_accepted_at sesuai opsi', async () => {
      vi.mocked(slugService.isSlugAvailable).mockResolvedValueOnce(true);
      const query = vi.mocked(cloudflareD1.queryD1);
      query
        .mockResolvedValueOnce([]) // activating recovery
        .mockResolvedValueOnce([]) // 7-day auto-cancel
        .mockResolvedValueOnce([]) // pending stale
        .mockResolvedValueOnce(activePaymentConfigRows)
        .mockResolvedValueOnce([]) // M5 duplicate
        .mockResolvedValueOnce([]) // getBasePrice
        .mockResolvedValueOnce([]) // used unique offsets
        .mockResolvedValueOnce([]) // INSERT orders
        .mockResolvedValueOnce([]); // INSERT order_items

      const acceptedAt = '2026-12-15T10:00:00.000Z';
      const created = await createOrder({
        buyerName: 'Nanda',
        buyerEmail: 'nanda@test.com',
        buyerWhatsapp: '628123456789',
        desiredSlug: 'nanda-terms',
        templateIds: ['os-desktop'],
        termsAcceptedAt: acceptedAt,
      });

      expect(created.success).toBe(true);
      expect(created.order?.terms_accepted_at).toBe(acceptedAt);
      const insertCall = query.mock.calls.find(([sql]) => String(sql).includes('INSERT INTO orders'));
      expect(String(insertCall?.[0])).toContain('terms_accepted_at');
      expect(insertCall?.[1]).toContain(acceptedAt);

      // validateOrderForProofUpload menolak bila requireTermsAccepted=true & order belum punya terms_accepted_at
      query.mockResolvedValueOnce([{ status: 'pending_payment', terms_accepted_at: null }]);
      const invalidCheck = await validateOrderForProofUpload('ORD-TERMS', {
        requireTermsAccepted: true,
        hasTermsAccepted: false,
      });
      expect(invalidCheck.allowed).toBe(false);
      expect(invalidCheck.statusCode).toBe(400);

      // uploadPaymentProof menolak bila requireTermsAccepted=true & belum disetujui
      query.mockResolvedValueOnce([
        { id: 'ORD-TERMS', status: 'pending_payment', terms_accepted_at: null, desired_slug: 'nanda-terms' },
      ]);
      const rejectedUpload = await uploadPaymentProof(
        'ORD-TERMS',
        'https://proof.png',
        {},
        { requireTermsAccepted: true, termsAcceptedAt: null }
      );
      expect(rejectedUpload.success).toBe(false);
      expect(rejectedUpload.error).toContain('Syarat & Ketentuan');

      // uploadPaymentProof mengisi terms_accepted_at lewat COALESCE bila masih NULL
      query
        .mockResolvedValueOnce([
          {
            id: 'ORD-TERMS',
            status: 'pending_payment',
            terms_accepted_at: null,
            desired_slug: 'nanda-terms',
            buyer_name: 'Nanda',
            buyer_whatsapp: '628123456789',
          },
        ])
        .mockResolvedValueOnce([{ status: 'waiting_verification' }]);
      const okUpload = await uploadPaymentProof(
        'ORD-TERMS',
        'https://proof.png',
        {},
        { requireTermsAccepted: true, termsAcceptedAt: acceptedAt }
      );
      expect(okUpload.success).toBe(true);
      const updateCall = query.mock.calls.find(([sql]) =>
        String(sql).includes('COALESCE(terms_accepted_at, ?)')
      );
      expect(updateCall?.[1]).toContain(acceptedAt);
    });
  });

  describe('notifikasi pembeli saat status berubah', () => {
    const ENV_KEYS = [
      'NOTIFICATION_PROVIDER',
      'NOTIFICATION_API_KEY',
      'NOTIFICATION_DEFAULT_FROM',
    ] as const;
    const savedEnv: Record<string, string | undefined> = {};

    beforeEach(() => {
      for (const key of ENV_KEYS) savedEnv[key] = process.env[key];
      process.env.NOTIFICATION_PROVIDER = 'resend';
      process.env.NOTIFICATION_API_KEY = 're_test_key';
      process.env.NOTIFICATION_DEFAULT_FROM = 'halo@example.com';
    });

    afterEach(() => {
      vi.unstubAllGlobals();
      for (const key of ENV_KEYS) {
        if (savedEnv[key] === undefined) {
          delete (process.env as Record<string, string | undefined>)[key];
        } else {
          process.env[key] = savedEnv[key];
        }
      }
    });

    const buyerOrder = {
      id: 'ORD-NOTIF',
      status: 'pending_payment',
      desired_slug: 'notif-site',
      buyer_name: 'Nanda',
      buyer_email: 'nanda@test.com',
      amount: 199247,
      is_test: 0,
    };

    it('cancelOrder tanpa jejak bayar mengirim email pembatalan ke pembeli', async () => {
      const query = vi.mocked(cloudflareD1.queryD1);
      query
        .mockResolvedValueOnce([buyerOrder])
        .mockResolvedValueOnce([{ ...buyerOrder, status: 'canceled' }])
        .mockResolvedValue([]);
      const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ status: true }) });
      vi.stubGlobal('fetch', fetchMock);

      const res = await cancelOrder('ORD-NOTIF', 'batal manual');
      expect(res.success).toBe(true);

      await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
      expect(fetchMock.mock.calls[0][0]).toBe('https://api.resend.com/emails');
      const payload = JSON.parse(String((fetchMock.mock.calls[0][1] as RequestInit).body));
      expect(payload.subject).toContain('Dibatalkan');
    });

    it('cancelOrder dengan jejak bayar tetap kirim email refund manual', async () => {
      const query = vi.mocked(cloudflareD1.queryD1);
      query
        .mockResolvedValueOnce([
          {
            ...buyerOrder,
            status: 'waiting_verification',
            payment_proof_url: '/r2/orders/ORD-NOTIF/pembayaran.jpg',
          },
        ])
        .mockResolvedValueOnce([
          {
            ...buyerOrder,
            status: 'canceled',
            payment_proof_url: '/r2/orders/ORD-NOTIF/pembayaran.jpg',
            refund_required: 1,
          },
        ])
        .mockResolvedValue([]);
      const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ status: true }) });
      vi.stubGlobal('fetch', fetchMock);

      const res = await cancelOrder('ORD-NOTIF', 'batal dengan refund');
      expect(res.success).toBe(true);

      await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
      const payload = JSON.parse(String((fetchMock.mock.calls[0][1] as RequestInit).body));
      expect(payload.text).toContain('pengembalian dana');
    });

    it('uploadPaymentProof pertama mengirim email sedang dicek ke pembeli', async () => {
      const query = vi.mocked(cloudflareD1.queryD1);
      query
        .mockResolvedValueOnce([
          {
            ...buyerOrder,
            buyer_whatsapp: '62812345',
            qris_detected_at: null,
          },
        ])
        .mockResolvedValueOnce([{ status: 'waiting_verification' }]);
      const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ status: true }) });
      vi.stubGlobal('fetch', fetchMock);

      const res = await uploadPaymentProof('ORD-NOTIF', 'https://proof.png');
      expect(res.success).toBe(true);

      await vi.waitFor(() =>
        expect(fetchMock.mock.calls.some(([url]) => String(url).includes('resend'))).toBe(true)
      );
      const emailCall = fetchMock.mock.calls.find(([url]) => String(url).includes('resend'));
      const payload = JSON.parse(String(emailCall?.[1]?.body));
      expect(payload.to).toBe('nanda@test.com');
      expect(payload.subject).toContain('Pembayaran Sedang Dicek');
      expect(payload.text).toContain('Bukti pembayaran Anda sudah kami terima');
    });

    it('uploadPaymentProof tidak kirim email lagi jika QRIS sudah mengabari pembeli', async () => {
      const query = vi.mocked(cloudflareD1.queryD1);
      query
        .mockResolvedValueOnce([
          {
            ...buyerOrder,
            status: 'waiting_verification',
            buyer_whatsapp: '62812345',
            qris_detected_at: '2026-12-31T00:00:00.000Z',
            payment_proof_url: null,
          },
        ])
        .mockResolvedValueOnce([{ status: 'waiting_verification' }]);
      const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ status: true }) });
      vi.stubGlobal('fetch', fetchMock);

      const res = await uploadPaymentProof('ORD-NOTIF', 'https://proof.png');
      expect(res.success).toBe(true);
      expect(fetchMock.mock.calls.some(([url]) => String(url).includes('resend'))).toBe(false);
    });

    it('saveRefundProof mengabari pembeli sekali saat refund pertama dicatat', async () => {
      const query = vi.mocked(cloudflareD1.queryD1);
      query
        .mockResolvedValueOnce([{ ...buyerOrder, status: 'canceled', refund_required: 1, refunded_at: null }])
        .mockResolvedValueOnce([
          { ...buyerOrder, status: 'canceled', refund_required: 1, refunded_at: '2026-12-31T00:00:00.000Z' },
        ])
        .mockResolvedValueOnce([
          { ...buyerOrder, status: 'canceled', refund_required: 1, payment_proof_url: null, refunded_at: '2026-12-31T00:00:00.000Z' },
        ])
        .mockResolvedValue([]);
      const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ status: true }) });
      vi.stubGlobal('fetch', fetchMock);

      const res = await saveRefundProof('ORD-NOTIF', '/r2/orders/ORD-NOTIF/refund.jpg');
      expect(res.success).toBe(true);

      await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
      expect(fetchMock.mock.calls[0][0]).toBe('https://api.resend.com/emails');
      const payload = JSON.parse(String((fetchMock.mock.calls[0][1] as RequestInit).body));
      expect(payload.subject).toContain('Pengembalian Dana');
      const firstUpdateSql = String(query.mock.calls[1]?.[0] || '');
      expect(firstUpdateSql).toContain("refunded_at IS NULL OR TRIM(refunded_at) = ''");
    });

    it('saveRefundProof tidak kirim email ulang jika refund sudah pernah dicatat', async () => {
      const query = vi.mocked(cloudflareD1.queryD1);
      query
        .mockResolvedValueOnce([
          {
            ...buyerOrder,
            status: 'canceled',
            refund_required: 1,
            refunded_at: '2026-12-30T00:00:00.000Z',
          },
        ])
        .mockResolvedValueOnce([]) // klaim refund pertama gagal
        .mockResolvedValueOnce([
          {
            ...buyerOrder,
            status: 'canceled',
            refund_required: 1,
            refunded_at: '2026-12-30T00:00:00.000Z',
          },
        ])
        .mockResolvedValueOnce([
          {
            ...buyerOrder,
            status: 'canceled',
            refund_required: 1,
            payment_proof_url: null,
            refunded_at: '2026-12-30T00:00:00.000Z',
          },
        ])
        .mockResolvedValue([]);
      const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ status: true }) });
      vi.stubGlobal('fetch', fetchMock);

      const res = await saveRefundProof('ORD-NOTIF', '/r2/orders/ORD-NOTIF/refund.jpg');
      expect(res.success).toBe(true);
      expect(fetchMock.mock.calls.some(([url]) => String(url).includes('resend'))).toBe(false);
    });

    it('reopenOrder mengirim email berisi ajakan unggah ulang bukti', async () => {
      const query = vi.mocked(cloudflareD1.queryD1);
      query
        .mockResolvedValueOnce([{ ...buyerOrder, status: 'canceled', payment_proof_url: null }])
        .mockResolvedValueOnce([]) // guard slug: tidak ada konflik
        .mockResolvedValueOnce([]) // guard amount: tidak ada konflik
        .mockResolvedValueOnce([{ ...buyerOrder, status: 'waiting_verification', payment_proof_url: null }])
        .mockResolvedValue([]);
      const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ status: true }) });
      vi.stubGlobal('fetch', fetchMock);

      const res = await reopenOrder('ORD-NOTIF');
      expect(res.success).toBe(true);

      await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
      const emailCall = fetchMock.mock.calls.find(([url]) => String(url).includes('resend'));
      const payload = JSON.parse(String(emailCall?.[1]?.body));
      expect(payload.to).toBe('nanda@test.com');
      expect(payload.text).toContain('unggah ulang bukti');
    });
  });
});
