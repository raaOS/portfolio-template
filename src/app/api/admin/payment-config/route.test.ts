import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const validateAdminRequestMock = vi.fn();
const getPaymentConfigMock = vi.fn();
const updatePaymentConfigMock = vi.fn();

vi.mock('@/lib/auth', () => ({
  validateAdminRequest: (...args: unknown[]) => validateAdminRequestMock(...args),
}));

vi.mock('@/lib/services/paymentConfigService', () => ({
  getPaymentConfig: (...args: unknown[]) => getPaymentConfigMock(...args),
  updatePaymentConfig: (...args: unknown[]) => updatePaymentConfigMock(...args),
}));

import { GET, PUT } from './route';

const SAMPLE_CONFIG = {
  qrisImageUrl: 'https://cdn.example.com/qris.png',
  qrisStaticPayload: '',
  qrisAccounts: [
    {
      id: 'qris-1',
      label: 'QRIS 1 (Utama)',
      imageUrl: 'https://cdn.example.com/qris.png',
      staticPayload: '',
      isActive: true,
    },
  ],
  qrisDynamicEnabled: false,
  qrisUniqueAmountEnabled: true,
  qrisUniqueAmountMaxOffset: 999,
  bankName: 'BCA',
  bankAccountNumber: '1234567890',
  bankAccountName: 'Owner',
  paymentInstructions: 'Transfer sesuai nominal',
  verificationHours: '08:00 - 22:00 WIB',
  adminWhatsapp: '',
  isActive: true,
};

function buildRequest(method: 'GET' | 'PUT', body?: unknown): NextRequest {
  return new NextRequest(
    'http://localhost/api/admin/payment-config',
    method === 'PUT'
      ? {
          method,
          headers: { 'content-type': 'application/json' },
          body: typeof body === 'string' ? body : JSON.stringify(body ?? {}),
        }
      : { method }
  );
}

describe('/api/admin/payment-config', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('OWNER_MODE', 'true');
    validateAdminRequestMock.mockResolvedValue(true);
    getPaymentConfigMock.mockResolvedValue(SAMPLE_CONFIG);
    updatePaymentConfigMock.mockResolvedValue({ success: true, config: SAMPLE_CONFIG });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('GET returns 404 when OWNER_MODE is false without calling auth or service', async () => {
    vi.stubEnv('OWNER_MODE', 'false');
    const res = await GET(buildRequest('GET'));
    expect(res.status).toBe(404);
    expect(validateAdminRequestMock).not.toHaveBeenCalled();
    expect(getPaymentConfigMock).not.toHaveBeenCalled();
  });

  it('PUT returns 404 when OWNER_MODE is unset (fail-closed)', async () => {
    delete (process.env as Record<string, string | undefined>).OWNER_MODE;
    const res = await PUT(buildRequest('PUT', { isActive: true }));
    expect(res.status).toBe(404);
    expect(validateAdminRequestMock).not.toHaveBeenCalled();
    expect(updatePaymentConfigMock).not.toHaveBeenCalled();
  });

  it('GET returns 401 when unauthenticated', async () => {
    validateAdminRequestMock.mockResolvedValue(false);
    const res = await GET(buildRequest('GET'));
    expect(res.status).toBe(401);
    expect(getPaymentConfigMock).not.toHaveBeenCalled();
  });

  it('GET authenticates via validateAdminRequest without CSRF and returns config', async () => {
    const req = buildRequest('GET');
    const res = await GET(req);
    expect(res.status).toBe(200);
    expect(validateAdminRequestMock).toHaveBeenCalledWith(req, { checkCsrf: false });
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.config).toEqual(SAMPLE_CONFIG);
  });

  it('GET returns 500 when service throws', async () => {
    getPaymentConfigMock.mockRejectedValueOnce(new Error('d1 error'));
    const res = await GET(buildRequest('GET'));
    expect(res.status).toBe(500);
  });

  it('PUT returns 401 when validateAdminRequest fails (auth or CSRF)', async () => {
    validateAdminRequestMock.mockResolvedValue(false);
    const res = await PUT(buildRequest('PUT', { isActive: false }));
    expect(res.status).toBe(401);
    expect(updatePaymentConfigMock).not.toHaveBeenCalled();
  });

  it('PUT validates CSRF by calling validateAdminRequest with default options', async () => {
    const req = buildRequest('PUT', { isActive: true, bankName: 'BCA' });
    const res = await PUT(req);
    expect(res.status).toBe(200);
    expect(validateAdminRequestMock).toHaveBeenCalledWith(req);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.config).toEqual(SAMPLE_CONFIG);
  });

  it('PUT returns 400 when payload is malformed JSON', async () => {
    const res = await PUT(buildRequest('PUT', '{invalid-json'));
    expect(res.status).toBe(400);
    expect(updatePaymentConfigMock).not.toHaveBeenCalled();
  });

  it('PUT returns 400 when validation fails', async () => {
    updatePaymentConfigMock.mockResolvedValueOnce({
      success: false,
      error: 'QRIS 1: Payload QRIS statis belum diisi',
    });
    const res = await PUT(buildRequest('PUT', { qrisDynamicEnabled: true }));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toBe('QRIS 1: Payload QRIS statis belum diisi');
  });
});
