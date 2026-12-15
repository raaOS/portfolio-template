import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const { pushMock, transactionMock, isD1ConfiguredMock, queryD1Mock, getClientIPMock } = vi.hoisted(
  () => ({
    pushMock: vi.fn(),
    transactionMock: vi.fn(),
    isD1ConfiguredMock: vi.fn(),
    queryD1Mock: vi.fn(),
    getClientIPMock: vi.fn(),
  })
);

vi.mock('@/lib/database', () => ({
  db: {
    ref: () => ({
      push: pushMock,
      transaction: transactionMock,
    }),
  },
}));

vi.mock('@/lib/cloudflareD1', () => ({
  isD1Configured: isD1ConfiguredMock,
  queryD1: queryD1Mock,
}));

vi.mock('@/lib/security/request', () => ({
  getClientIP: getClientIPMock,
}));

import { logAdminActivity, pruneAuditLogs } from './auditLogger';

describe('auditLogger', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    isD1ConfiguredMock.mockReturnValue(false);
    getClientIPMock.mockReturnValue('203.0.113.42');
    pushMock.mockResolvedValue({ key: 'id-1' });
    queryD1Mock.mockResolvedValue([]);
  });

  it('uses getClientIP() instead of raw spoofable headers in logAdminActivity', async () => {
    const req = new NextRequest('http://localhost/api/admin/projects', {
      method: 'POST',
      headers: {
        'x-forwarded-for': '1.1.1.1',
        'x-real-ip': '2.2.2.2',
        'user-agent': 'Vitest',
      },
    });

    await logAdminActivity(req, 'Admin POST /api/admin/projects');

    expect(getClientIPMock).toHaveBeenCalledWith(req);
    expect(pushMock).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'Admin POST /api/admin/projects',
        metadata: expect.objectContaining({
          ip: '203.0.113.42',
          method: 'POST',
          path: '/api/admin/projects',
        }),
      })
    );
  });

  it('prunes KV logs atomically via transaction() and prunes relational audit_logs table', async () => {
    isD1ConfiguredMock.mockReturnValue(true);
    const oldTs = new Date(Date.now() - 100 * 24 * 60 * 60 * 1000).toISOString();
    const freshTs = new Date().toISOString();

    transactionMock.mockImplementation(async (cb: (val: unknown) => unknown) => {
      const next = cb({
        old1: { action: 'old', timestamp: oldTs },
        fresh1: { action: 'fresh-1', timestamp: freshTs },
        fresh2: { action: 'fresh-2', timestamp: freshTs },
      });
      return { committed: true, snapshot: { val: () => next } };
    });

    const result = await pruneAuditLogs(90, 1);

    expect(transactionMock).toHaveBeenCalledTimes(1);
    expect(result).toEqual({ removed: 2, remaining: 1 });
    expect(queryD1Mock).toHaveBeenCalledTimes(2);
    expect(queryD1Mock.mock.calls[0][0]).toContain('DELETE FROM audit_logs');
    expect(queryD1Mock.mock.calls[1][1]).toEqual([1]);
  });
});
