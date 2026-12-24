import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { SWRConfig } from 'swr';
import React from 'react';

const ownerState = vi.hoisted(() => ({ isOwner: false }));

vi.mock('./registry', () => ({
  get OWNER_DEPLOYMENT() {
    return ownerState.isOwner;
  },
}));

import { useActiveTemplate } from './useActiveTemplate';

function wrapper({ children }: { children: React.ReactNode }) {
  return React.createElement(
    SWRConfig,
    { value: { provider: () => new Map(), dedupingInterval: 0 } },
    children
  );
}

describe('useActiveTemplate — guard localStorage & aktivasi client', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    ownerState.isOwner = false;
    window.localStorage.clear();
  });

  it('menetralkan manipulasi localStorage ke template yang belum dibeli klien', async () => {
    window.localStorage.setItem('workspace:view-template', 'leafthrough');

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            success: true,
            activeTemplateKey: 'os-desktop',
            ownedTemplates: ['os-desktop'],
            upsell: { pricingUrl: 'https://makeitbetter.my.id/harga', whatsappNumber: '62812345' },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        )
      )
    );

    const { result } = renderHook(() => useActiveTemplate(), { wrapper });

    await waitFor(() => expect(result.current.isLoaded).toBe(true));

    expect(result.current.ownedTemplates).toEqual(['os-desktop']);
    expect(result.current.lockedTemplates).toEqual([
      'infinite-canvas',
      'spatial-gallery',
      'leafthrough',
      'depth-scroll',
    ]);
    // Walau localStorage diubah paksa ke 'leafthrough', viewTemplate tetap 'os-desktop'.
    expect(result.current.viewTemplate).toBe('os-desktop');

    act(() => {
      result.current.setViewTemplate('leafthrough');
    });
    expect(result.current.viewTemplate).toBe('os-desktop');

    const blocked = await result.current.activateTemplate('leafthrough', 'csrf-123');
    expect(blocked.ok).toBe(false);
  });

  it('mengizinkan klien dengan 2 entitlement berpindah viewTemplate dan mengaktifkan template lewat PATCH', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            success: true,
            activeTemplateKey: 'os-desktop',
            ownedTemplates: ['os-desktop', 'leafthrough'],
            upsell: { pricingUrl: 'https://makeitbetter.my.id/harga', whatsappNumber: '' },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            success: true,
            activeTemplateKey: 'leafthrough',
            previousTemplateKey: 'os-desktop',
            changed: true,
          }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            success: true,
            activeTemplateKey: 'leafthrough',
            ownedTemplates: ['os-desktop', 'leafthrough'],
            upsell: { pricingUrl: 'https://makeitbetter.my.id/harga', whatsappNumber: '' },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        )
      );

    vi.stubGlobal('fetch', fetchMock);

    const { result } = renderHook(() => useActiveTemplate(), { wrapper });
    await waitFor(() => expect(result.current.isLoaded).toBe(true));

    act(() => {
      result.current.setViewTemplate('leafthrough');
    });
    expect(result.current.viewTemplate).toBe('leafthrough');

    let outcome: { ok: boolean; error?: string } = { ok: false };
    await act(async () => {
      outcome = await result.current.activateTemplate('leafthrough', 'csrf-abc');
    });

    expect(outcome).toEqual({ ok: true });
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      '/api/admin/site-template',
      expect.objectContaining({
        method: 'PATCH',
        headers: expect.objectContaining({ 'x-csrf-token': 'csrf-abc' }),
        body: JSON.stringify({ templateKey: 'leafthrough' }),
      })
    );
    await waitFor(() => expect(result.current.activeTemplate).toBe('leafthrough'));
  });

  it('FAIL-OPEN: saat fetch site-template gagal 500, isLoaded tetap menjadi true agar Workspace tidak terkunci spinner', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response(JSON.stringify({ error: 'down' }), { status: 500 }))
    );

    const { result } = renderHook(() => useActiveTemplate(), { wrapper });
    await waitFor(() => expect(result.current.isLoaded).toBe(true));
    expect(result.current.activeTemplate).toBeNull();
  });
});
