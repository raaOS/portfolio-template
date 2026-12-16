import { describe, it, expect, beforeEach, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { ActiveTemplateKey } from './templateScope';
import { useAdminDesktop } from './useAdminDesktop';

let mockViewTemplate: ActiveTemplateKey | null = null;

vi.mock('./useActiveTemplate', () => ({
  useActiveTemplate: () => ({
    activeTemplate: mockViewTemplate,
    viewTemplate: mockViewTemplate,
    setViewTemplate: () => undefined,
    isLoaded: true,
  }),
}));

describe('useAdminDesktop — Swiss Editorial single-focus workspace', () => {
  beforeEach(() => {
    mockViewTemplate = null;
  });

  it('mengurutkan zona dengan prioritas kerja kreatif (Konten → Tampilan → Komunikasi → Sistem)', () => {
    const { result } = renderHook(() => useAdminDesktop());
    expect(result.current.zones.map((z) => z.id)).toEqual([
      'content',
      'display',
      'communications',
      'system',
    ]);
  });

  it('langsung memilih modul pertama pada zona pertama sebagai halaman aktif', () => {
    const { result } = renderHook(() => useAdminDesktop());
    expect(result.current.activeZone?.id).toBe('content');
    expect(result.current.activeAppId).toBe(result.current.zones[0].apps[0].id);
  });

  it('berpindah modul lewat selectApp dan openApp (deep-link)', () => {
    const { result } = renderHook(() => useAdminDesktop());

    act(() => {
      result.current.selectApp('profile');
    });
    expect(result.current.activeAppId).toBe('profile');

    act(() => {
      result.current.actions.openApp('', 'contacts');
    });
    expect(result.current.activeAppId).toBe('contacts');
    expect(result.current.activeZone?.id).toBe('communications');
  });

  it('mengabaikan appId yang tidak terdaftar di zona aktif', () => {
    const { result } = renderHook(() => useAdminDesktop());
    const initial = result.current.activeAppId;

    act(() => {
      result.current.selectApp('tidak-ada');
    });
    expect(result.current.activeAppId).toBe(initial);
  });

  it('otomatis jatuh ke modul valid pertama saat template berganti dan modul aktif tidak lagi tersedia', () => {
    mockViewTemplate = 'os-desktop';
    const { result, rerender } = renderHook(() => useAdminDesktop());

    act(() => {
      result.current.selectApp('dock');
    });
    expect(result.current.activeAppId).toBe('dock');

    // Pindah ke template leafthrough (dock tidak tersedia)
    mockViewTemplate = 'leafthrough';
    rerender();

    expect(result.current.activeAppId).not.toBe('dock');
    expect(result.current.activeAppId).toBe(result.current.zones[0].apps[0].id);
  });
});
