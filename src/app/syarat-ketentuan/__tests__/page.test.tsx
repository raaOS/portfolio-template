import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/components/landing/PublicChrome', () => ({
  PublicShell: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

import SyaratKetentuanPage from '@/app/syarat-ketentuan/page';

describe('/syarat-ketentuan', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('404 di deployment klien (T-097)', () => {
    vi.stubEnv('STOREFRONT', 'false');
    expect(() => SyaratKetentuanPage()).toThrow();
  });

  it('404 saat STOREFRONT tidak diset', () => {
    vi.stubEnv('STOREFRONT', '');
    expect(() => SyaratKetentuanPage()).toThrow();
  });

  it('merender halaman saat STOREFRONT=true', () => {
    vi.stubEnv('STOREFRONT', 'true');
    const node = SyaratKetentuanPage();
    expect(node).toBeTruthy();
  });
});
