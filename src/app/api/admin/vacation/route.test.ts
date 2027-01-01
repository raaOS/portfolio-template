import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const validateAdminRequestMock = vi.fn();
const getVacationModeMock = vi.fn();
const setVacationModeMock = vi.fn();

vi.mock('@/lib/auth', () => ({
  validateAdminRequest: (...args: unknown[]) => validateAdminRequestMock(...args),
}));

vi.mock('@/lib/services/vacationModeService', () => ({
  getVacationMode: (...args: unknown[]) => getVacationModeMock(...args),
  setVacationMode: (...args: unknown[]) => setVacationModeMock(...args),
}));

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
}));

import { GET, PUT } from './route';

const SAMPLE = {
  enabled: false,
  message: '',
};

function buildRequest(method: 'GET' | 'PUT', body?: unknown): NextRequest {
  return new NextRequest(
    'http://localhost/api/admin/vacation',
    method === 'PUT'
      ? {
          method,
          headers: { 'content-type': 'application/json' },
          body: typeof body === 'string' ? body : JSON.stringify(body ?? {}),
        }
      : { method }
  );
}

describe('/api/admin/vacation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('OWNER_MODE', 'true');
    validateAdminRequestMock.mockResolvedValue(true);
    getVacationModeMock.mockResolvedValue(SAMPLE);
    setVacationModeMock.mockResolvedValue({
      success: true,
      config: { enabled: true, message: 'Libur' },
    });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('GET returns 404 when OWNER_MODE is false without calling auth or service', async () => {
    vi.stubEnv('OWNER_MODE', 'false');
    const res = await GET(buildRequest('GET'));
    expect(res.status).toBe(404);
    expect(validateAdminRequestMock).not.toHaveBeenCalled();
    expect(getVacationModeMock).not.toHaveBeenCalled();
  });

  it('PUT returns 404 when OWNER_MODE is unset (fail-closed)', async () => {
    delete (process.env as Record<string, string | undefined>).OWNER_MODE;
    const res = await PUT(buildRequest('PUT', { enabled: true }));
    expect(res.status).toBe(404);
    expect(validateAdminRequestMock).not.toHaveBeenCalled();
    expect(setVacationModeMock).not.toHaveBeenCalled();
  });

  it('GET returns 401 when unauthenticated', async () => {
    validateAdminRequestMock.mockResolvedValue(false);
    const res = await GET(buildRequest('GET'));
    expect(res.status).toBe(401);
    expect(getVacationModeMock).not.toHaveBeenCalled();
  });

  it('GET authenticates without CSRF and returns config', async () => {
    const req = buildRequest('GET');
    const res = await GET(req);
    expect(res.status).toBe(200);
    expect(validateAdminRequestMock).toHaveBeenCalledWith(req, { checkCsrf: false });
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.config).toEqual(SAMPLE);
  });

  it('PUT returns 401 when validateAdminRequest fails', async () => {
    validateAdminRequestMock.mockResolvedValue(false);
    const res = await PUT(buildRequest('PUT', { enabled: true }));
    expect(res.status).toBe(401);
    expect(setVacationModeMock).not.toHaveBeenCalled();
  });

  it('PUT validates CSRF by calling validateAdminRequest with default options', async () => {
    const req = buildRequest('PUT', { enabled: true, message: 'Libur' });
    const res = await PUT(req);
    expect(res.status).toBe(200);
    expect(validateAdminRequestMock).toHaveBeenCalledWith(req);
    expect(setVacationModeMock).toHaveBeenCalledWith(true, 'Libur');
  });

  it('PUT returns 400 when enabled is missing', async () => {
    const res = await PUT(buildRequest('PUT', { message: 'Libur' }));
    expect(res.status).toBe(400);
    expect(setVacationModeMock).not.toHaveBeenCalled();
  });
});
