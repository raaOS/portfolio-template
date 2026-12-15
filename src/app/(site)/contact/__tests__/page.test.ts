import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
  queryD1: vi.fn(),
  isStorefrontDeployment: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  redirect: mocks.redirect,
}));

vi.mock('@/lib/cloudflareD1', () => ({
  queryD1: mocks.queryD1,
}));

vi.mock('@/lib/storefront', () => ({
  isStorefrontDeployment: mocks.isStorefrontDeployment,
}));

vi.mock('@/crud/shared/config', () => ({
  SITE_ID: 'site-test',
}));

import ContactPage from '../page';

describe('/contact template-aware redirect (T-066)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.isStorefrontDeployment.mockReturnValue(false);
  });

  it('mengarahkan ke /?app=contact saat template aktif os-desktop', async () => {
    mocks.queryD1.mockResolvedValue([{ active_template_key: 'os-desktop' }]);
    await expect(ContactPage()).rejects.toThrow('NEXT_REDIRECT:/?app=contact');
  });

  it('mengarahkan ke / saat template aktif bukan os-desktop', async () => {
    mocks.queryD1.mockResolvedValue([{ active_template_key: 'spatial-gallery' }]);
    await expect(ContactPage()).rejects.toThrow('NEXT_REDIRECT:/');
  });

  it('mengarahkan ke / saat mode storefront', async () => {
    mocks.isStorefrontDeployment.mockReturnValue(true);
    await expect(ContactPage()).rejects.toThrow('NEXT_REDIRECT:/');
    expect(mocks.queryD1).not.toHaveBeenCalled();
  });
});
