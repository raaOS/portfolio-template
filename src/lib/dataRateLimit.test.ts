import { beforeEach, describe, expect, it, vi } from 'vitest';

const { isD1ConfiguredMock, transactionMock } = vi.hoisted(() => ({
  isD1ConfiguredMock: vi.fn(),
  transactionMock: vi.fn(),
}));

vi.mock('@/lib/cloudflareD1', () => ({
  isD1Configured: isD1ConfiguredMock,
}));

vi.mock('@/lib/database', () => ({
  db: {
    ref: () => ({
      transaction: transactionMock,
    }),
  },
}));

import { checkInMemoryRateLimit, resetInMemoryRateLimit } from './dataRateLimit';

describe('checkInMemoryRateLimit', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    isD1ConfiguredMock.mockReturnValue(true);
    resetInMemoryRateLimit('health:1.2.3.4');
  });

  it('allows up to maxAttempts and blocks without touching D1', () => {
    for (let i = 0; i < 3; i++) {
      expect(checkInMemoryRateLimit('health:1.2.3.4', 3, 60_000, 120_000).allowed).toBe(true);
    }

    const blocked = checkInMemoryRateLimit('health:1.2.3.4', 3, 60_000, 120_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfter).toBeGreaterThan(0);
    expect(transactionMock).not.toHaveBeenCalled();
  });

  it('resets counter cleanly via resetInMemoryRateLimit', () => {
    for (let i = 0; i < 3; i++) {
      checkInMemoryRateLimit('health:1.2.3.4', 3, 60_000, 120_000);
    }
    expect(checkInMemoryRateLimit('health:1.2.3.4', 3, 60_000, 120_000).allowed).toBe(false);

    resetInMemoryRateLimit('health:1.2.3.4');
    expect(checkInMemoryRateLimit('health:1.2.3.4', 3, 60_000, 120_000).allowed).toBe(true);
  });
});
