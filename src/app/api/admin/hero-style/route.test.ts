import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
}));

vi.mock('@/lib/auth', () => ({
  validateAdminRequest: vi.fn().mockResolvedValue(true),
  checkAdminAuth: vi.fn(() => false),
}));

const getHeroAppearance = vi.fn();
const updateHeroAppearance = vi.fn();

vi.mock('@/lib/services/heroStyleService', async () => {
  const actual =
    await vi.importActual<typeof import('@/lib/services/heroStyleService')>(
      '@/lib/services/heroStyleService'
    );
  return {
    ...actual,
    getHeroAppearance: (...args: unknown[]) => getHeroAppearance(...args),
    updateHeroAppearance: (...args: unknown[]) => updateHeroAppearance(...args),
  };
});

import { GET, PUT } from './route';
import { validateAdminRequest } from '@/lib/auth';
import { revalidatePath } from 'next/cache';

const authMock = validateAdminRequest as ReturnType<typeof vi.fn>;

function buildRequest(method: 'GET' | 'PUT', body?: unknown): NextRequest {
  return new NextRequest('http://localhost/api/admin/hero-style', {
    method,
    ...(method === 'PUT'
      ? { body: JSON.stringify(body ?? {}), headers: { 'content-type': 'application/json' } }
      : {}),
  });
}

describe('/api/admin/hero-style (owner)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('OWNER_MODE', 'true');
    authMock.mockResolvedValue(true);
    getHeroAppearance.mockResolvedValue({
      style: 'stack',
      spiral: {
        lockPointer: false,
        steer: 0.5,
        lift: 180,
        poseX: 0,
        poseY: 0,
        height: 75,
        gap: 20,
        depth: 16,
      },
    });
    updateHeroAppearance.mockResolvedValue({
      success: true,
      style: 'spiral',
      spiral: {
        lockPointer: false,
        steer: 0.5,
        lift: 180,
        poseX: 0,
        poseY: 0,
        height: 75,
        gap: 20,
        depth: 16,
      },
    });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('GET menolak tanpa auth (401)', async () => {
    authMock.mockResolvedValue(false);
    const res = await GET(buildRequest('GET'));
    expect(res.status).toBe(401);
    expect(getHeroAppearance).not.toHaveBeenCalled();
  });

  it('GET mengembalikan gaya hero (default stack)', async () => {
    const res = await GET(buildRequest('GET'));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      success: true,
      style: 'stack',
      spiral: {
        lockPointer: false,
        steer: 0.5,
        lift: 180,
        poseX: 0,
        poseY: 0,
        height: 75,
        gap: 20,
        depth: 16,
      },
    });
    expect(authMock).toHaveBeenCalledWith(expect.anything(), { checkCsrf: false });
  });

  it('GET 500 saat service melempar', async () => {
    getHeroAppearance.mockRejectedValueOnce(new Error('boom'));
    const res = await GET(buildRequest('GET'));
    expect(res.status).toBe(500);
  });

  it('PUT menolak tanpa auth/CSRF (401)', async () => {
    authMock.mockResolvedValue(false);
    const res = await PUT(buildRequest('PUT', { style: 'spiral' }));
    expect(res.status).toBe(401);
    expect(updateHeroAppearance).not.toHaveBeenCalled();
  });

  it('PUT menolak body invalid tanpa memanggil service (400)', async () => {
    const res = await PUT(buildRequest('PUT', { style: 'bogus' }));
    expect(res.status).toBe(400);
    expect(updateHeroAppearance).not.toHaveBeenCalled();
  });

  it('PUT menyimpan spiral lalu revalidate homepage', async () => {
    const res = await PUT(buildRequest('PUT', { style: 'spiral' }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      success: true,
      style: 'spiral',
      spiral: {
        lockPointer: false,
        steer: 0.5,
        lift: 180,
        poseX: 0,
        poseY: 0,
        height: 75,
        gap: 20,
        depth: 16,
      },
    });
    expect(updateHeroAppearance).toHaveBeenCalledWith({
      style: 'spiral',
      spiral: undefined,
      tunnel: undefined,
    });
    expect(revalidatePath).toHaveBeenCalledWith('/');
  });

  it('PUT 500 saat service gagal menyimpan', async () => {
    updateHeroAppearance.mockResolvedValueOnce({ success: false, error: 'Gagal menyimpan gaya hero.' });
    const res = await PUT(buildRequest('PUT', { style: 'spiral' }));
    expect(res.status).toBe(500);
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});

describe('Owner Mode guard /api/admin/hero-style', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authMock.mockResolvedValue(true);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('GET/PUT 404 di deployment klien tanpa memanggil auth/service', async () => {
    vi.stubEnv('OWNER_MODE', 'false');
    const getRes = await GET(buildRequest('GET'));
    expect(getRes.status).toBe(404);
    const putRes = await PUT(buildRequest('PUT', { style: 'spiral' }));
    expect(putRes.status).toBe(404);
    expect(authMock).not.toHaveBeenCalled();
    expect(getHeroAppearance).not.toHaveBeenCalled();
    expect(updateHeroAppearance).not.toHaveBeenCalled();
  });

  it('OWNER_MODE tidak diset tetap 404 (fail-closed)', async () => {
    delete (process.env as Record<string, string | undefined>).OWNER_MODE;
    const res = await GET(buildRequest('GET'));
    expect(res.status).toBe(404);
  });
});
