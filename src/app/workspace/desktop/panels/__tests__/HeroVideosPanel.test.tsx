import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

vi.mock('@/app/workspace/components/file-upload/hooks/useFFmpeg', () => ({
  useFFmpeg: () => ({ compressVideo: vi.fn() }),
}));

vi.mock('@/components/admin/ConfirmDialog', () => ({
  useConfirm: () => ({
    confirm: vi.fn(async () => true),
    prompt: vi.fn(async () => 'alasan'),
  }),
}));

vi.mock('@/components/admin/CompressionPresetDialog', () => ({
  useCompressionPreset: () => ({
    chooseCompressionPreset: vi.fn(async () => 'standard'),
  }),
}));

vi.mock('@/lib/security/client-csrf', () => ({
  getWritableCsrfToken: () => 'csrf-test-token',
}));

import HeroVideosPanel from '../HeroVideosPanel';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('HeroVideosPanel — pilihan gaya hero (v1.6.25)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('memuat gaya tersimpan (stack), menyimpan spiral via PUT + CSRF, dan menonaktifkan tombol saat belum berubah', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url === '/api/admin/hero-videos') {
        return jsonResponse({ success: true, videos: {}, posters: {} });
      }
      if (url === '/api/admin/hero-style' && (!init || !init.method || init.method === 'GET')) {
        return jsonResponse({ success: true, style: 'stack' });
      }
      if (url === '/api/admin/hero-style' && init?.method === 'PUT') {
        return jsonResponse({ success: true, style: 'spiral' });
      }
      throw new Error(`Unexpected fetch: ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    render(<HeroVideosPanel />);

    const spiralRadio = (await screen.findByRole('radio', {
      name: /Spiral Museum Ramp/i,
    })) as HTMLInputElement;
    const stackRadio = screen.getByRole('radio', {
      name: /Tumpukan Demo/i,
    }) as HTMLInputElement;
    expect(stackRadio.checked).toBe(true);
    expect(spiralRadio.checked).toBe(false);

    const saveButton = screen.getByRole('button', { name: /Simpan gaya hero/i });
    expect(saveButton).toBeDisabled();

    fireEvent.click(spiralRadio);
    expect(spiralRadio.checked).toBe(true);
    expect(saveButton).not.toBeDisabled();

    fireEvent.click(saveButton);

    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent(
        /Gaya hero disimpan: Spiral Museum Ramp/i
      );
    });
    expect(saveButton).toBeDisabled();

    const putCall = fetchMock.mock.calls.find(
      ([, init]) => (init as RequestInit | undefined)?.method === 'PUT'
    );
    expect(putCall).toBeTruthy();
    const [url, init] = putCall as [RequestInfo | URL, RequestInit];
    expect(String(url)).toBe('/api/admin/hero-style');
    expect(init.credentials).toBe('include');
    expect((init.headers as Record<string, string>)['x-csrf-token']).toBe(
      'csrf-test-token'
    );
    expect(init.body).toBe(JSON.stringify({ style: 'spiral' }));
  });

  it('menampilkan error aman saat memuat gaya hero gagal', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url === '/api/admin/hero-videos') {
        return jsonResponse({ success: true, videos: {}, posters: {} });
      }
      if (url === '/api/admin/hero-style') {
        return jsonResponse({ error: 'boom' }, 500);
      }
      throw new Error(`Unexpected fetch: ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    render(<HeroVideosPanel />);

    expect(
      await screen.findByText(/Gagal memuat gaya hero/i)
    ).toBeInTheDocument();
    expect(screen.queryByText(/boom/i)).not.toBeInTheDocument();
  });
});
