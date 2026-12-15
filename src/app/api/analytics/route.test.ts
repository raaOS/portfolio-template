import { beforeEach, describe, expect, it, vi } from 'vitest';

const { queryD1Mock, isD1ConfiguredMock, validateAdminRequestMock } =
  vi.hoisted(() => ({
    queryD1Mock: vi.fn(),
    isD1ConfiguredMock: vi.fn(),
    validateAdminRequestMock: vi.fn(),
  }));

vi.mock('@/lib/cloudflareD1', () => ({
  queryD1: queryD1Mock,
  isD1Configured: isD1ConfiguredMock,
}));

vi.mock('@/lib/security/request', () => ({
  getClientIP: (req: Request) => req.headers.get('x-forwarded-for') || '203.0.113.1',
}));

vi.mock('@/lib/auth', () => ({
  validateAdminRequest: validateAdminRequestMock,
}));

import { GET, POST, _resetAnalyticsRateLimitForTests } from './route';

function postRequest(body: unknown, ip = '203.0.113.1') {
  return new Request('http://localhost/api/analytics', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': ip },
    body: JSON.stringify(body),
  }) as never;
}

describe('POST /api/analytics', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    _resetAnalyticsRateLimitForTests();
    isD1ConfiguredMock.mockReturnValue(true);
    queryD1Mock.mockResolvedValue([]);
  });

  it('rejects abusive analytics writes with in-memory rate limiting after 30 hits/min', async () => {
    for (let i = 0; i < 30; i += 1) {
      const okRes = await POST(postRequest({ event: 'page_view' }, '198.51.100.99'));
      expect(okRes.status).toBe(200);
    }

    const response = await POST(postRequest({ event: 'page_view' }, '198.51.100.99'));
    const body = await response.json();

    expect(response.status).toBe(429);
    expect(body).toEqual({ success: false, error: 'Too many requests' });
    expect(Number(response.headers.get('Retry-After'))).toBeGreaterThan(0);
  });

  it('validates analytics payloads before writing to D1', async () => {
    const response = await POST(postRequest({ event: '' }));
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body).toEqual({ success: false, error: 'Invalid analytics payload' });
    expect(queryD1Mock).not.toHaveBeenCalled();
  });

  it('rejects events outside the closed allowlist', async () => {
    const response = await POST(postRequest({ event: 'made_up_event', details: { path: '/' } }));
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body).toEqual({ success: false, error: 'Unsupported analytics event' });
    expect(queryD1Mock).not.toHaveBeenCalled();
  });

  it('records a page view against the bucketed first path segment', async () => {
    const response = await POST(postRequest({ event: 'page_view', details: { path: '/projects/abc' } }));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toEqual({ success: true });

    const [sql, params] = queryD1Mock.mock.calls[0];
    expect(sql).toContain('INSERT INTO site_analytics');
    expect(sql).toContain('hit_count = hit_count + 1');
    expect(params[1]).toBe('page_view');
    expect(params[2]).toBe('/projects');
  });

  it('buckets unknown paths so a public payload cannot create unbounded rows', async () => {
    await POST(postRequest({ event: 'page_view', details: { path: '/totally-new-segment' } }));

    expect(queryD1Mock.mock.calls[0][1][2]).toBe('/lain');
  });

  it('stores non-page events under a single fixed slug', async () => {
    await POST(postRequest({ event: 'CV_PRINT', details: { path: '/cv' } }));

    expect(queryD1Mock.mock.calls[0][1][2]).toBe('main');
  });

  it('rejects mismatched Origin or Referer with 403 before rate limiter or D1 (T-044)', async () => {
    const crossOriginReq = new Request('http://localhost/api/analytics', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        host: 'portfolio.example',
        origin: 'https://evil.example',
        'x-forwarded-for': '198.51.100.77',
      },
      body: JSON.stringify({ event: 'page_view' }),
    }) as never;

    const resOrigin = await POST(crossOriginReq);
    expect(resOrigin.status).toBe(403);
    expect(queryD1Mock).not.toHaveBeenCalled();

    const crossRefererReq = new Request('http://localhost/api/analytics', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        host: 'portfolio.example',
        referer: 'https://evil.example/spam',
        'x-forwarded-for': '198.51.100.77',
      },
      body: JSON.stringify({ event: 'page_view' }),
    }) as never;

    const resReferer = await POST(crossRefererReq);
    expect(resReferer.status).toBe(403);
    expect(queryD1Mock).not.toHaveBeenCalled();

    const sameOriginReq = new Request('http://localhost/api/analytics', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        host: 'portfolio.example',
        origin: 'https://portfolio.example',
        referer: 'https://portfolio.example/projects',
        'x-forwarded-for': '198.51.100.77',
      },
      body: JSON.stringify({ event: 'page_view' }),
    }) as never;

    const resOk = await POST(sameOriginReq);
    expect(resOk.status).toBe(200);
    expect(queryD1Mock).toHaveBeenCalledTimes(1);
  });

  it('rejects oversized Content-Length or JSON body (> 4096 bytes) with 413 before D1 (T-044)', async () => {
    const oversizedHeaderReq = new Request('http://localhost/api/analytics', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'content-length': '5000',
      },
      body: JSON.stringify({ event: 'page_view' }),
    }) as never;

    const resHeader = await POST(oversizedHeaderReq);
    expect(resHeader.status).toBe(413);
    expect(queryD1Mock).not.toHaveBeenCalled();

    const oversizedBodyReq = new Request('http://localhost/api/analytics', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ event: 'page_view', details: { pad: 'a'.repeat(4200) } }),
    }) as never;

    const resBody = await POST(oversizedBodyReq);
    expect(resBody.status).toBe(413);
    expect(queryD1Mock).not.toHaveBeenCalled();
  });
});

describe('GET /api/analytics', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    isD1ConfiguredMock.mockReturnValue(true);
  });

  it('rejects anonymous reads', async () => {
    validateAdminRequestMock.mockResolvedValue(false);

    const response = await GET(new Request('http://localhost/api/analytics') as never);

    expect(response.status).toBe(401);
    expect(queryD1Mock).not.toHaveBeenCalled();
  });

  it('returns the aggregated summary for admins', async () => {
    validateAdminRequestMock.mockResolvedValue(true);
    queryD1Mock.mockResolvedValue([
      { event_type: 'page_view', target_slug: '/', hit_count: 10, last_active: '2026-01-01' },
      { event_type: 'page_view', target_slug: '/projects', hit_count: 5, last_active: '2026-01-02' },
      { event_type: 'CV_PRINT', target_slug: 'main', hit_count: 2, last_active: '2026-01-03' },
    ]);

    const response = await GET(new Request('http://localhost/api/analytics') as never);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.summary.totalViews).toBe(15);
    expect(body.summary.topPages).toEqual([
      { path: '/', views: 10 },
      { path: '/projects', views: 5 },
    ]);
    expect(body.summary.otherEvents).toEqual([{ event: 'CV_PRINT', count: 2 }]);
    expect(body.summary.lastActive).toBe('2026-01-03');
  });
});
