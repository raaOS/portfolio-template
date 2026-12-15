import { beforeEach, describe, expect, it, vi } from 'vitest';

const queryD1Mock = vi.fn();

vi.mock('@/lib/cloudflareD1', () => ({
  queryD1: (...args: unknown[]) => queryD1Mock(...args),
}));

vi.mock('./pricingConfigService', () => ({
  getOwnerWhatsapp: vi.fn().mockResolvedValue('6281234567890'),
}));

import {
  getPaymentConfig,
  updatePaymentConfig,
  validatePaymentConfig,
  type PaymentConfig,
} from '../paymentConfigService';
import { calculateQRISCRC16 } from '@/lib/billing/qris';

function buildStaticQris(): string {
  const body =
    '00020101021126470014ID.CO.QRIS.WWW01189360091100212345670203UMI5204581253033605802ID5908TOKOCEK16007JAKARTA6304';
  return `${body}${calculateQRISCRC16(body)}`;
}

describe('paymentConfigService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    queryD1Mock.mockResolvedValue([]);
  });

  it('returns default config when D1 has no row', async () => {
    const config = await getPaymentConfig();
    expect(config.isActive).toBe(false);
    expect(config.qrisAccounts).toHaveLength(1);
    expect(config.qrisAccounts[0].id).toBe('qris-1');
  });

  it('rejects dynamic QRIS when active account payload is empty', () => {
    const config: PaymentConfig = {
      qrisImageUrl: '',
      qrisStaticPayload: '',
      qrisAccounts: [
        { id: 'qris-1', label: 'QRIS 1', imageUrl: '', staticPayload: '', isActive: true },
      ],
      qrisDynamicEnabled: true,
      qrisUniqueAmountEnabled: true,
      qrisUniqueAmountMaxOffset: 999,
      bankName: '',
      bankAccountNumber: '',
      bankAccountName: '',
      paymentInstructions: '',
      verificationHours: '',
      adminWhatsapp: '',
      isActive: true,
    };

    const result = validatePaymentConfig(config);
    expect(result.valid).toBe(false);
    expect(result.error).toContain('Payload QRIS statis belum diisi');
  });

  it('updatePaymentConfig validates before writing and refuses invalid dynamic QRIS', async () => {
    const result = await updatePaymentConfig({
      qrisDynamicEnabled: true,
      qrisAccounts: [
        { id: 'qris-1', label: 'QRIS 1', imageUrl: '', staticPayload: 'invalid', isActive: true },
      ],
    });

    expect(result.success).toBe(false);
    expect(queryD1Mock).toHaveBeenCalledTimes(1); // Only SELECT from getPaymentConfig
  });

  it('updatePaymentConfig normalizes and persists valid config with parameterized D1 query', async () => {
    const validPayload = buildStaticQris();
    const result = await updatePaymentConfig({
      isActive: true,
      qrisDynamicEnabled: true,
      qrisUniqueAmountEnabled: true,
      qrisUniqueAmountMaxOffset: 500,
      qrisAccounts: [
        {
          id: 'qris-1',
          label: 'QRIS Utama',
          imageUrl: 'https://cdn.example.com/qris.png',
          staticPayload: `  ${validPayload}\n`,
          isActive: true,
        },
      ],
      bankName: ' BCA ',
      bankAccountNumber: ' 1234567890 ',
      bankAccountName: ' Budi Santoso ',
      verificationHours: ' 08:00 - 21:00 WIB ',
      paymentInstructions: ' Transfer sesuai nominal ',
    });

    expect(result.success).toBe(true);
    expect(result.config?.isActive).toBe(true);
    expect(result.config?.bankName).toBe('BCA');
    expect(result.config?.bankAccountNumber).toBe('1234567890');
    expect(result.config?.qrisStaticPayload).toBe(validPayload);
    expect(result.config?.qrisImageUrl).toBe('https://cdn.example.com/qris.png');

    expect(queryD1Mock).toHaveBeenCalledTimes(2);
    const [sql, params] = queryD1Mock.mock.calls[1];
    expect(sql).toContain('INSERT INTO platform_settings');
    expect(params[0]).toBe('payment_config');
  });
});
