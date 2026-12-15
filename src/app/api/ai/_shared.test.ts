import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const { validateAdminRequestMock, enforceRequestRateLimitMock } = vi.hoisted(() => ({
  validateAdminRequestMock: vi.fn(),
  enforceRequestRateLimitMock: vi.fn(),
}));

vi.mock('@/lib/auth', () => ({
  validateAdminRequest: validateAdminRequestMock,
}));

vi.mock('@/lib/security/request', () => ({
  enforceRequestRateLimit: enforceRequestRateLimitMock,
}));

import { guardAdminAiRequest } from './_shared';

describe('guardAdminAiRequest', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.unstubAllEnvs();
    validateAdminRequestMock.mockResolvedValue(true);
    enforceRequestRateLimitMock.mockResolvedValue({ allowed: true, retryAfter: 0 });
  });

  it('returns 401 when unauthenticated', async () => {
    validateAdminRequestMock.mockResolvedValue(false);
    vi.stubEnv('FEATURE_AI', 'true');
    const req = new NextRequest('http://localhost/api/ai/suggest-skills', { method: 'POST' });
    const res = await guardAdminAiRequest(req, 'ai_skills');
    expect(res?.status).toBe(401);
  });

  it('returns 403 when FEATURE_AI is not true', async () => {
    vi.stubEnv('FEATURE_AI', 'false');
    const req = new NextRequest('http://localhost/api/ai/suggest-skills', { method: 'POST' });
    const res = await guardAdminAiRequest(req, 'ai_skills');
    expect(res?.status).toBe(403);
  });

  it('returns 429 when rate limited', async () => {
    vi.stubEnv('FEATURE_AI', 'true');
    enforceRequestRateLimitMock.mockResolvedValue({ allowed: false, retryAfter: 60 });
    const req = new NextRequest('http://localhost/api/ai/suggest-skills', { method: 'POST' });
    const res = await guardAdminAiRequest(req, 'ai_skills');
    expect(res?.status).toBe(429);
  });

  it('returns null when authenticated, FEATURE_AI=true, and within rate limit', async () => {
    vi.stubEnv('FEATURE_AI', 'true');
    const req = new NextRequest('http://localhost/api/ai/suggest-skills', { method: 'POST' });
    const res = await guardAdminAiRequest(req, 'ai_skills');
    expect(res).toBeNull();
  });
});
