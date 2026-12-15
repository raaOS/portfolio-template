import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const { validateAdminRequestMock } = vi.hoisted(() => ({
  validateAdminRequestMock: vi.fn(),
}));

vi.mock('@/lib/auth', () => ({
  validateAdminRequest: validateAdminRequestMock,
}));

import { GET } from './route';

describe('GET /api/admin/verify', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('returns 401 when session is missing or invalid', async () => {
    validateAdminRequestMock.mockResolvedValue(false);
    const req = new NextRequest('http://localhost/api/admin/verify');
    const res = await GET(req);
    const body = await res.json();

    expect(res.status).toBe(401);
    expect(body).toEqual({ authenticated: false, error: 'Unauthorized' });
    expect(validateAdminRequestMock).toHaveBeenCalledWith(req, { checkCsrf: false });
  });

  it('returns 200 authenticated when admin or customer session is valid', async () => {
    validateAdminRequestMock.mockResolvedValue(true);
    const headers = new Headers();
    headers.set('cookie', 'site_user_token=customer-jwt');
    const req = new NextRequest('http://localhost/api/admin/verify', { headers });
    const res = await GET(req);
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body).toEqual({ authenticated: true });
    expect(validateAdminRequestMock).toHaveBeenCalledWith(req, { checkCsrf: false });
  });

  it('returns 500 on internal error', async () => {
    validateAdminRequestMock.mockRejectedValue(new Error('JWT verify crash'));
    const req = new NextRequest('http://localhost/api/admin/verify');
    const res = await GET(req);
    const body = await res.json();

    expect(res.status).toBe(500);
    expect(body).toEqual({ authenticated: false, error: 'Internal server error' });
  });
});
