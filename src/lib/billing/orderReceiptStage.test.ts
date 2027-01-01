import { describe, expect, it } from 'vitest';
import { resolveReceiptStage, resolveReceiptTone } from './orderReceiptStage';

describe('resolveReceiptStage', () => {
  it('menaruh order baru di langkah Bayar dan menampilkan alat bayar', () => {
    const stage = resolveReceiptStage({ status: 'pending_payment' });
    expect(stage.id).toBe('bayar');
    expect(stage.stepIndex).toBe(1);
    expect(stage.steps).toEqual(['Pesanan', 'Bayar', 'Dicek', 'Siap']);
    expect(stage.showPayTools).toBe(true);
    expect(stage.detail).toContain('Tidak perlu unggah dulu');
  });

  it('menyembunyikan QR setelah deteksi dan pindah ke Dicek', () => {
    const stage = resolveReceiptStage({
      status: 'waiting_verification',
      qris_detected_at: '2026-12-27T00:00:00.000Z',
    });
    expect(stage.id).toBe('dicek');
    expect(stage.showPayTools).toBe(false);
    expect(stage.detail).toContain('Jangan bayar ulang');
  });

  it('baru menandai Siap setelah situs online', () => {
    expect(resolveReceiptStage({ status: 'activated' }).id).toBe('dicek');
    expect(
      resolveReceiptStage({ status: 'activated', site_url: 'https://contoh.makeitbetter.my.id' }).id
    ).toBe('siap');
  });

  it('memakai jalur refund terpisah saat batal setelah ada jejak bayar', () => {
    const pending = resolveReceiptStage({ status: 'canceled', refund_required: 1 });
    expect(pending.path).toBe('refund');
    expect(pending.id).toBe('refund-proses');
    expect(pending.steps).toEqual(['Dibatalkan', 'Refund diproses', 'Refund selesai']);

    const done = resolveReceiptStage({
      status: 'canceled',
      refund_required: 1,
      refunded_at: '2026-12-27T01:00:00.000Z',
    });
    expect(done.id).toBe('refund-selesai');
    expect(done.stepIndex).toBe(2);
  });

  it('mengganti warna kertas sesuai tahap, Dicek belum hijau', () => {
    expect(resolveReceiptTone(resolveReceiptStage({ status: 'pending_payment' }))).toBe('amber');
    expect(resolveReceiptTone(resolveReceiptStage({ status: 'waiting_verification' }))).toBe('amber');
    expect(resolveReceiptTone(resolveReceiptStage({ status: 'activated' }))).toBe('amber');
    expect(
      resolveReceiptTone(
        resolveReceiptStage({ status: 'activated', site_url: 'https://contoh.makeitbetter.my.id' })
      )
    ).toBe('emerald');
    expect(resolveReceiptTone(resolveReceiptStage({ status: 'canceled', refund_required: 1 }))).toBe('rose');
    expect(
      resolveReceiptTone(
        resolveReceiptStage({
          status: 'canceled',
          refund_required: 1,
          refunded_at: '2026-12-27T01:00:00.000Z',
        })
      )
    ).toBe('emerald');
  });
});
