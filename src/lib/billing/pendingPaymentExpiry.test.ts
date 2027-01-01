import { describe, expect, it } from 'vitest';
import {
  PENDING_PAYMENT_EXPIRY_HOURS,
  UNIQUE_POOL_RELEASE_AGE_HOURS,
} from './pendingPaymentExpiry';

describe('pendingPaymentExpiry', () => {
  it('mengunci batas bayar 12 jam dan pelepasan darurat di setengah jendela', () => {
    expect(PENDING_PAYMENT_EXPIRY_HOURS).toBe(12);
    expect(UNIQUE_POOL_RELEASE_AGE_HOURS).toBe(6);
    expect(UNIQUE_POOL_RELEASE_AGE_HOURS * 2).toBe(PENDING_PAYMENT_EXPIRY_HOURS);
  });
});
