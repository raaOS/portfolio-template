import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/components/landing/PublicChrome', () => ({
  PublicShell: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

import KebijakanPrivasiPage from '@/app/kebijakan-privasi/page';

describe('/kebijakan-privasi', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('404 di deployment klien (T-097)', () => {
    vi.stubEnv('STOREFRONT', 'false');
    expect(() => KebijakanPrivasiPage()).toThrow();
  });

  it('404 saat STOREFRONT tidak diset', () => {
    vi.stubEnv('STOREFRONT', '');
    expect(() => KebijakanPrivasiPage()).toThrow();
  });

  it('merender halaman saat STOREFRONT=true', () => {
    vi.stubEnv('STOREFRONT', 'true');
    const node = KebijakanPrivasiPage();
    expect(node).toBeTruthy();
  });
});
