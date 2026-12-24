import { afterEach, describe, expect, it } from 'vitest';
import { getWritableCsrfToken } from './client-csrf';

function setCsrfCookie(value: string): void {
  document.cookie = `csrf_token=${value}; path=/`;
}

function clearCsrfCookie(): void {
  document.cookie = 'csrf_token=; Max-Age=0; path=/';
}

describe('client-csrf', () => {
  afterEach(() => {
    clearCsrfCookie();
  });

  it('membaca token terbaru setelah cookie diperbarui server (regresi cache basi)', () => {
    const tokenA = 'a'.repeat(64);
    const tokenB = 'b'.repeat(64);

    setCsrfCookie(tokenA);
    expect(getWritableCsrfToken(null)).toBe(tokenA);

    setCsrfCookie(tokenB);
    expect(getWritableCsrfToken(null)).toBe(tokenB);
  });

  it('memakai fallback saat cookie csrf_token tidak ada', () => {
    expect(getWritableCsrfToken('fallback-token')).toBe('fallback-token');
    expect(getWritableCsrfToken(null)).toBe('');
    expect(getWritableCsrfToken()).toBe('');
  });
});
