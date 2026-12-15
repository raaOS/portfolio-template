import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { hasLiveCloudflareContextMock } = vi.hoisted(() => ({
  hasLiveCloudflareContextMock: vi.fn(),
}));

vi.mock('../cloudflareBinding', () => ({
  getD1Binding: vi.fn(() => null),
  hasLiveCloudflareContext: hasLiveCloudflareContextMock,
}));

import { isD1Configured } from '../cloudflareD1';

describe('isD1Configured', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('CLOUDFLARE_ACCOUNT_ID', '');
    vi.stubEnv('CLOUDFLARE_D1_ACCOUNT_ID', '');
    vi.stubEnv('CLOUDFLARE_R2_ACCOUNT_ID', '');
    vi.stubEnv('CLOUDFLARE_D1_DATABASE_ID', '');
    vi.stubEnv('CLOUDFLARE_D1_API_TOKEN', '');
    vi.stubEnv('CLOUDFLARE_API_TOKEN', '');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('mengembalikan true di Worker produksi dengan binding Cloudflare meski tanpa token REST', () => {
    vi.stubEnv('NODE_ENV', 'production');
    hasLiveCloudflareContextMock.mockReturnValue(true);

    expect(isD1Configured()).toBe(true);
  });

  it('mengembalikan false bila token REST kosong dan tidak ada live Cloudflare context', () => {
    vi.stubEnv('NODE_ENV', 'production');
    hasLiveCloudflareContextMock.mockReturnValue(false);

    expect(isD1Configured()).toBe(false);
  });

  it('mengembalikan true bila env REST lengkap', () => {
    vi.stubEnv('NODE_ENV', 'development');
    vi.stubEnv('CLOUDFLARE_ACCOUNT_ID', 'acc');
    vi.stubEnv('CLOUDFLARE_D1_DATABASE_ID', 'db');
    vi.stubEnv('CLOUDFLARE_D1_API_TOKEN', 'tok');
    hasLiveCloudflareContextMock.mockReturnValue(false);

    expect(isD1Configured()).toBe(true);
  });
});
