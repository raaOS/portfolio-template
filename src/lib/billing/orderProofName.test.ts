import { describe, expect, it } from 'vitest';
import { nextOrderProofKey, orderNeedsRefundHold, orderProofFileName } from './orderProofName';

describe('orderProofName', () => {
  it('membuat nama pembayaran dan refund dari Order ID tanpa spasi', () => {
    expect(orderProofFileName('pembayaran', 'ORD-20261226-92AFAF', 'jpg')).toBe(
      'pembayaran_ORD-20261226-92AFAF.jpg'
    );
    expect(orderProofFileName('refund', 'ORD-20261226-92AFAF', 'png', 2)).toBe(
      'refund_ORD-20261226-92AFAF_2.png'
    );
  });

  it('menaikkan nomor jika file dengan nama itu sudah ada', () => {
    expect(
      nextOrderProofKey('ORD-1', 'pembayaran', 'webp', [
        'orders/ORD-1/pembayaran_ORD-1.webp',
      ])
    ).toBe('orders/ORD-1/pembayaran_ORD-1_2.webp');
  });

  it('menahan bukti jika order sudah masuk verifikasi atau ada jejak bayar', () => {
    expect(orderNeedsRefundHold({ status: 'pending_payment' })).toBe(false);
    expect(orderNeedsRefundHold({ status: 'waiting_verification' })).toBe(true);
    expect(orderNeedsRefundHold({ status: 'pending_payment', qris_detected_at: '2026-12-27' })).toBe(
      true
    );
  });
});
