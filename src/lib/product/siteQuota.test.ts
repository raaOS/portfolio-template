import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/cloudflareD1', () => ({
  queryD1: vi.fn(),
}));

vi.mock('@/lib/d1-schema', () => ({
  SITE_QUOTA_OVERRIDES_TABLE_SQL: 'CREATE TABLE IF NOT EXISTS site_quota_overrides',
  SITE_QUOTA_OVERRIDES_INDEX_SQL: 'CREATE INDEX IF NOT EXISTS idx_site_quota_overrides',
}));

import { MAX_STORAGE_MB, getDefaultQuota, getEffectiveSiteQuota } from './siteQuota';

describe('kuota media dikunci di bawah free tier R2 10 GB', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('MAX_STORAGE_MB = 10137 MB (~9,9 GB) — margin di bawah 10 GiB free tier R2', () => {
    // 10 GiB free tier = 10485.76 MB; cap harus kencang di bawahnya.
    expect(MAX_STORAGE_MB).toBe(10137);
    expect(MAX_STORAGE_MB).toBeLessThan(10485);
  });

  it('default quota memakai MAX_STORAGE_MB (bukan nilai lama 5000)', () => {
    delete process.env.STORAGE_MB;
    const quota = getDefaultQuota();
    expect(quota.storageMb).toBe(MAX_STORAGE_MB);
  });

  it('env STORAGE_MB di atas cap ikut dipotong ke MAX_STORAGE_MB', () => {
    vi.stubEnv('STORAGE_MB', '20000');
    const quota = getDefaultQuota();
    expect(quota.storageMb).toBe(MAX_STORAGE_MB);
  });

  it('override tidak bisa menaikkan kuota melewati MAX_STORAGE_MB', () => {
    const quota = getEffectiveSiteQuota({ storageMb: 500000, projectLimit: 100 });
    expect(quota.storageMb).toBe(MAX_STORAGE_MB);
    expect(quota.projectLimit).toBe(100);
  });

  it('override di bawah default tetap jatuh ke default (semantik: override hanya menaikkan)', () => {
    // Kuota default = cap 10137, jadi override rendah tidak mempersempit kuota.
    const quota = getEffectiveSiteQuota({ storageMb: 1000 });
    expect(quota.storageMb).toBe(MAX_STORAGE_MB);
  });
});
