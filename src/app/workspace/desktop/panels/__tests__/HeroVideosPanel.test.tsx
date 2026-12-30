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

vi.mock('@/components/landing/MagazineShowcase', () => ({
  default: () => <div data-testid="hero-preview-stack" />,
}));

vi.mock('@/components/landing/SpiralHero', () => ({
  default: () => <div data-testid="hero-preview-spiral" />,
}));

vi.mock('@/components/landing/TunnelHero', () => ({
  default: () => <div data-testid="hero-preview-tunnel" />,
}));

vi.mock('@/components/landing/landing.css', () => ({}));

import { DEFAULT_HERO_TUNNEL } from '@/lib/services/heroStyleService';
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
        /Hero disimpan: Spiral Museum Ramp/i
      );
    });
    expect(screen.getByRole('button', { name: /Tersimpan/i })).toBeDisabled();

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
    expect(JSON.parse(String(init.body))).toEqual({
      style: 'spiral',
      spiral: {
        lockPointer: false,
        steer: 0.5,
        lift: 180,
        poseX: 0,
        poseY: 0,
        height: 75,
        gap: 20,
        depth: 16,
      },
      tunnel: DEFAULT_HERO_TUNNEL,
    });
  });

  it('mengunci lorong, mengubah tinggi, lalu menyimpan setting spiral', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url === '/api/admin/hero-videos') {
        return jsonResponse({ success: true, videos: {}, posters: {} });
      }
      if (url === '/api/admin/hero-style' && (!init || !init.method || init.method === 'GET')) {
        return jsonResponse({
          success: true,
          style: 'spiral',
          spiral: {
            lockPointer: false,
            steer: 0.5,
            lift: 180,
            poseX: 0,
            poseY: 0,
            height: 75,
            gap: 20,
            depth: 16,
          },
        });
      }
      if (url === '/api/admin/hero-style' && init?.method === 'PUT') {
        return jsonResponse({
          success: true,
          style: 'spiral',
          spiral: {
            lockPointer: true,
            steer: 0.5,
            lift: 180,
            poseX: -0.8,
            poseY: 0.2,
            height: 60,
            gap: 20,
            depth: 16,
          },
        });
      }
      throw new Error(`Unexpected fetch: ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    render(<HeroVideosPanel />);

    const lock = await screen.findByRole('switch', { name: /Kunci posisi lorong/i });
    expect(lock).toHaveAttribute('aria-checked', 'false');
    fireEvent.click(lock);
    expect(lock).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('slider', { name: /Belokan terkunci/i })).toBeInTheDocument();

    fireEvent.change(screen.getByRole('slider', { name: /Belokan terkunci/i }), {
      target: { value: '-0.8' },
    });
    fireEvent.change(screen.getByRole('slider', { name: /Naik-turun terkunci/i }), {
      target: { value: '0.2' },
    });
    fireEvent.change(screen.getByRole('slider', { name: /Tinggi gambar/i }), {
      target: { value: '60' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Simpan gaya hero/i }));

    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent(/Hero disimpan/i);
    });
    const putCall = fetchMock.mock.calls.find(
      ([, init]) => (init as RequestInit | undefined)?.method === 'PUT'
    );
    expect(JSON.parse(String((putCall?.[1] as RequestInit).body))).toMatchObject({
      style: 'spiral',
      spiral: { lockPointer: true, height: 60, poseX: -0.8, poseY: 0.2 },
    });
  });

  it('bisa mengetik nilai persen slider, termasuk 0', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url === '/api/admin/hero-videos') {
        return jsonResponse({ success: true, videos: {}, posters: {} });
      }
      if (url === '/api/admin/hero-style' && (!init || !init.method || init.method === 'GET')) {
        return jsonResponse({
          success: true,
          style: 'spiral',
          spiral: {
            lockPointer: true,
            steer: 0.5,
            lift: 180,
            poseX: -0.68,
            poseY: -0.18,
            height: 75,
            gap: 20,
            depth: 16,
          },
        });
      }
      throw new Error(`Unexpected fetch: ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    render(<HeroVideosPanel />);

    const poseInput = await screen.findByLabelText(/Nilai Belokan terkunci/i);
    expect(poseInput).toHaveValue('-68%');
    fireEvent.focus(poseInput);
    fireEvent.change(poseInput, { target: { value: '0' } });

    expect(screen.getByRole('slider', { name: /Belokan terkunci/i })).toHaveValue(
      '0'
    );
    expect(screen.getByRole('button', { name: /Simpan gaya hero/i })).not.toBeDisabled();

    fireEvent.blur(poseInput);
    expect(screen.getByLabelText(/Nilai Belokan terkunci/i)).toHaveValue('0%');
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

  it('menampilkan slider Warp Speed dan menyimpan nilai yang diubah', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url === '/api/admin/hero-videos') {
        return jsonResponse({ success: true, videos: {}, posters: {} });
      }
      if (url === '/api/admin/hero-style' && (!init || !init.method || init.method === 'GET')) {
        return jsonResponse({ success: true, style: 'stack' });
      }
      if (url === '/api/admin/hero-style' && init?.method === 'PUT') {
        const sent = JSON.parse(String(init.body)) as { tunnel?: unknown };
        return jsonResponse({ success: true, style: 'tunnel', tunnel: sent.tunnel });
      }
      throw new Error(`Unexpected fetch: ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    render(<HeroVideosPanel />);

    fireEvent.click(
      await screen.findByRole('radio', { name: /Warp Speed Picture Tunnel/i })
    );
    const size = screen.getByRole('slider', { name: 'size' });
    expect(size).toHaveValue('20');
    expect(screen.getByRole('slider', { name: 'perspective' })).toHaveValue('800');
    fireEvent.change(size, { target: { value: '40' } });
    fireEvent.click(screen.getByRole('button', { name: /Simpan gaya hero/i }));

    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent(
        /Hero disimpan: Warp Speed Picture Tunnel/i
      );
    });
    const putCall = fetchMock.mock.calls.find(
      ([, init]) => (init as RequestInit | undefined)?.method === 'PUT'
    );
    expect(JSON.parse(String((putCall?.[1] as RequestInit).body))).toMatchObject({
      style: 'tunnel',
      tunnel: { size: 40, perspective: 800, hollow: 80 },
    });
  });

  it('saat simpan gagal, tombol merah menampilkan Coba Lagi dan alasan gagal', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url === '/api/admin/hero-videos') {
        return jsonResponse({ success: true, videos: {}, posters: {} });
      }
      if (url === '/api/admin/hero-style' && (!init || !init.method || init.method === 'GET')) {
        return jsonResponse({ success: true, style: 'stack' });
      }
      if (url === '/api/admin/hero-style' && init?.method === 'PUT') {
        return jsonResponse({ error: 'Sesi login sudah berakhir.' }, 401);
      }
      throw new Error(`Unexpected fetch: ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    render(<HeroVideosPanel />);

    fireEvent.click(await screen.findByRole('radio', { name: /Spiral Museum Ramp/i }));
    fireEvent.click(screen.getByRole('button', { name: /Simpan gaya hero/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/Sesi login sudah berakhir/i);
    expect(screen.getByRole('button', { name: /Coba Lagi/i })).toBeInTheDocument();
  });
});
