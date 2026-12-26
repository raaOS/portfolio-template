import { describe, expect, it } from 'vitest';
import {
  buildQrisDetectionFingerprint,
  parseQrisNotificationAmount,
} from './qrisDetect';

describe('parseQrisNotificationAmount', () => {
  it('membaca nominal Rupiah bertitik', () => {
    expect(parseQrisNotificationAmount('Pembayaran QRIS masuk Rp199.247')).toBe(199247);
  });

  it('membaca nominal dengan spasi setelah Rp', () => {
    expect(parseQrisNotificationAmount('Diterima Rp 199.812 dari pembeli')).toBe(199812);
  });

  it('menolak teks tanpa nominal', () => {
    expect(parseQrisNotificationAmount('Pembayaran QRIS berhasil')).toBeNull();
  });

  it('menolak jika ada dua nominal berbeda', () => {
    expect(parseQrisNotificationAmount('Rp199.247 dan Rp199.812')).toBeNull();
  });

  it('menerima nominal yang sama muncul dua kali', () => {
    expect(parseQrisNotificationAmount('Rp199.247 diterima. Nominal Rp199.247')).toBe(199247);
  });
});

describe('buildQrisDetectionFingerprint', () => {
  it('stabil untuk payload yang sama', () => {
    const input = {
      packageName: 'com.shopeepay.merchant.id',
      postedAt: '2026-12-25T06:00:00.000Z',
      title: 'Shopee Partner',
      text: 'Rp199.247',
    };
    expect(buildQrisDetectionFingerprint(input)).toBe(buildQrisDetectionFingerprint(input));
  });
});
