import React, { Suspense, act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

function resolvedParamsPromise(orderId: string): Promise<{ orderId: string }> {
  const p = Promise.resolve({ orderId }) as Promise<{ orderId: string }> & {
    status?: string;
    value?: { orderId: string };
  };
  p.status = 'fulfilled';
  p.value = { orderId };
  return p;
}

const { useReducedMotionMock } = vi.hoisted(() => ({
  useReducedMotionMock: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams('token=valid-tok'),
}));

vi.mock('motion/react', () => ({
  motion: {
    div: ({ children, className, style, ...rest }: React.HTMLAttributes<HTMLDivElement>) => (
      <div className={className} style={style} data-aria-hidden={rest['aria-hidden']}>
        {children}
      </div>
    ),
    span: ({ children, className, style, ...rest }: React.HTMLAttributes<HTMLSpanElement>) => (
      <span className={className} style={style} data-aria-hidden={rest['aria-hidden']}>
        {children}
      </span>
    ),
  },
  useReducedMotion: useReducedMotionMock,
}));

import OrderDetailsPage from '../page';

describe('OrderDetailsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useReducedMotionMock.mockReturnValue(true);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('menampilkan cancel_reason, link wa.me/62, aria-label tombol ikon, dan error merah ber-role="alert" (T-048, T-052, T-113)', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes('/api/billing/payment-info')) {
        return {
          ok: true,
          json: async () => ({
            success: true,
            qrisImageUrl: '',
            bankName: 'BCA',
            bankAccountNumber: '1234567890',
            bankAccountName: 'Owner',
            paymentInstructions: 'Transfer',
            verificationHours: '08-22',
            adminWhatsapp: '0812-3456-7890',
            isActive: true,
          }),
        } as Response;
      }
      if (url.includes('/qris')) {
        return {
          ok: true,
          json: async () => ({ success: true, enabled: false }),
        } as Response;
      }
      if (init?.method === 'POST') {
        return {
          ok: false,
          json: async () => ({ success: false, error: 'Bukti ditolak server' }),
        } as Response;
      }
      return {
        ok: true,
        json: async () => ({
          success: true,
          order: {
            id: 'ORD-20261216-TEST01',
            desired_slug: 'budi-site',
            buyer_name: 'Budi',
            buyer_email: 'b***@mail.com',
            buyer_whatsapp: '0812****',
            amount: 199001,
            payment_method: 'manual_qris',
            cancel_reason: 'Nominal transfer kurang Rp1.000.',
            terms_accepted_at: '2026-12-15T10:00:00.000Z',
            status: 'pending_payment',
            expires_at: new Date(Date.now() + 3600_000).toISOString(),
            created_at: new Date().toISOString(),
          },
          items: [],
        }),
      } as Response;
    });
    vi.stubGlobal('fetch', fetchMock);

    await act(async () => {
      render(
        <Suspense fallback={null}>
          <OrderDetailsPage params={resolvedParamsPromise('ORD-20261216-TEST01')} />
        </Suspense>
      );
    });

    // T-113: useReducedMotion dipanggil
    await waitFor(() => {
      expect(screen.getByText('ORD-20261216-TEST01')).toBeInTheDocument();
    });
    expect(useReducedMotionMock).toHaveBeenCalled();

    // T-113: semua tombol ikon punya aria-label
    expect(screen.getByRole('button', { name: 'Salin link pesanan' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ulangi animasi struk' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Salin Order ID' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Salin nominal tagihan' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Salin nomor rekening' })).toBeInTheDocument();

    expect(screen.getByText('Jalur pesanan')).toBeInTheDocument();
    expect(screen.getByText('Pesanan')).toBeInTheDocument();
    expect(screen.getByText('Dicek')).toBeInTheDocument();
    expect(screen.getByText('Siap')).toBeInTheDocument();

    // T-052: link WA memakai format 6281234567890
    const waLink = screen.getByRole('link', { name: /Chat Admin/i });
    expect(waLink.getAttribute('href')).toContain('https://wa.me/6281234567890');

    expect(screen.queryByLabelText('URL bukti transfer')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Sudah bayar, status belum berubah' }));

    // T-113: proof error tampil merah + role="alert" (bukan hijau emerald)
    fireEvent.click(screen.getByText('Pakai tautan gambar'));
    const urlInput = screen.getByLabelText('URL bukti transfer');
    fireEvent.change(urlInput, { target: { value: 'https://example.com/bukti.png' } });
    fireEvent.click(screen.getByRole('button', { name: 'Kirim' }));

    const alertEl = await screen.findByRole('alert');
    expect(alertEl).toHaveTextContent('Bukti ditolak server');
    expect(alertEl.className).toContain('text-rose-700');
    expect(alertEl.className).not.toContain('text-emerald-700');
  });

  it('menampilkan cancel_reason asli ketika status canceled (T-048)', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/api/billing/payment-info')) {
        return {
          ok: true,
          json: async () => ({
            success: true,
            adminWhatsapp: '0812-3456-7890',
          }),
        } as Response;
      }
      if (url.includes('/qris')) {
        return { ok: true, json: async () => ({ success: false }) } as Response;
      }
      return {
        ok: true,
        json: async () => ({
          success: true,
          order: {
            id: 'ORD-20261216-CANCEL',
            desired_slug: 'budi-site',
            buyer_name: 'Budi',
            buyer_email: 'b***@mail.com',
            buyer_whatsapp: '0812****',
            amount: 199001,
            payment_method: 'manual_qris',
            cancel_reason: 'Dibatalkan sesuai permintaan pembeli.',
            refund_required: 1,
            status: 'canceled',
            expires_at: new Date().toISOString(),
            created_at: new Date().toISOString(),
          },
          items: [],
        }),
      } as Response;
    });
    vi.stubGlobal('fetch', fetchMock);

    await act(async () => {
      render(
        <Suspense fallback={null}>
          <OrderDetailsPage params={resolvedParamsPromise('ORD-20261216-CANCEL')} />
        </Suspense>
      );
    });

    await waitFor(() => {
      expect(screen.getByText(/Dibatalkan sesuai permintaan pembeli\./)).toBeInTheDocument();
    });
    expect(screen.getAllByText(/Chat admin dengan Order ID dan nominal/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText('Refund diproses').length).toBeGreaterThan(0);
    expect(screen.getByText('Jalur pembatalan')).toBeInTheDocument();
    const waLink = screen.getByRole('link', { name: /Chat Admin/i });
    expect(waLink.getAttribute('href')).toContain('https://wa.me/6281234567890');
    expect(decodeURIComponent(waLink.getAttribute('href') || '')).toContain('ORD-20261216-CANCEL');
    expect(decodeURIComponent(waLink.getAttribute('href') || '')).toContain('199.001');
  });

  it('menampilkan checkbox S&K wajib saat terms_accepted_at masih null dan mengirim termsAccepted: true (T-096)', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes('/api/billing/payment-info')) {
        return { ok: true, json: async () => ({ success: false }) } as Response;
      }
      if (url.includes('/qris')) {
        return { ok: true, json: async () => ({ success: false }) } as Response;
      }
      if (init?.method === 'POST') {
        return { ok: true, json: async () => ({ success: true }) } as Response;
      }
      return {
        ok: true,
        json: async () => ({
          success: true,
          order: {
            id: 'ORD-20261216-NO-TERMS',
            desired_slug: 'budi-site',
            buyer_name: 'Budi',
            buyer_email: 'b***@mail.com',
            buyer_whatsapp: '0812****',
            amount: 199001,
            payment_method: 'manual_qris',
            terms_accepted_at: null,
            status: 'pending_payment',
            expires_at: new Date(Date.now() + 3600_000).toISOString(),
            created_at: new Date().toISOString(),
          },
          items: [],
        }),
      } as Response;
    });
    vi.stubGlobal('fetch', fetchMock);

    await act(async () => {
      render(
        <Suspense fallback={null}>
          <OrderDetailsPage params={resolvedParamsPromise('ORD-20261216-NO-TERMS')} />
        </Suspense>
      );
    });

    await waitFor(() => {
      expect(screen.getByText('ORD-20261216-NO-TERMS')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Sudah bayar, status belum berubah' }));
    fireEvent.click(screen.getByText('Pakai tautan gambar'));
    const checkbox = screen.getByRole('checkbox');
    const urlSubmitBtn = screen.getByRole('button', { name: 'Kirim' });
    expect(checkbox).not.toBeChecked();
    expect(urlSubmitBtn).toBeDisabled();

    fireEvent.change(screen.getByLabelText('URL bukti transfer'), {
      target: { value: 'https://example.com/bukti.png' },
    });
    expect(urlSubmitBtn).toBeDisabled();

    fireEvent.click(checkbox);
    expect(urlSubmitBtn).not.toBeDisabled();

    fireEvent.click(urlSubmitBtn);

    await waitFor(() => {
      const postCall = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST');
      expect(postCall).toBeDefined();
      const payload = JSON.parse(String((postCall?.[1] as RequestInit)?.body || '{}'));
      expect(payload.termsAccepted).toBe(true);
    });
  });

  it('banner kedaluwarsa menyebut batas bayar 12 jam, bukan 24 jam', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/api/billing/payment-info')) {
        return { ok: true, json: async () => ({ success: false }) } as Response;
      }
      if (url.includes('/qris')) {
        return { ok: true, json: async () => ({ success: false }) } as Response;
      }
      return {
        ok: true,
        json: async () => ({
          success: true,
          order: {
            id: 'ORD-20261231-EXPIRED',
            desired_slug: 'budi-site',
            buyer_name: 'Budi',
            buyer_email: 'b***@mail.com',
            buyer_whatsapp: '0812****',
            amount: 199001,
            payment_method: 'manual_qris',
            status: 'expired',
            expires_at: new Date(Date.now() - 3600_000).toISOString(),
            created_at: new Date().toISOString(),
          },
          items: [],
        }),
      } as Response;
    });
    vi.stubGlobal('fetch', fetchMock);

    await act(async () => {
      render(
        <Suspense fallback={null}>
          <OrderDetailsPage params={resolvedParamsPromise('ORD-20261231-EXPIRED')} />
        </Suspense>
      );
    });

    await waitFor(() => {
      expect(screen.getByText(/Batas waktu pembayaran 12 jam telah lewat/)).toBeInTheDocument();
    });
    expect(screen.queryByText(/Batas waktu pembayaran 24 jam/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Batas waktu pembayaran 4 jam/)).not.toBeInTheDocument();
    expect(screen.getByText('Pilih foto dari galeri')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Sudah bayar, status belum berubah' })).not.toBeInTheDocument();
  });

  it('menyembunyikan unggah saat menunggu bayar sampai pembeli menekan cadangan', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/api/billing/payment-info')) {
        return { ok: true, json: async () => ({ success: false }) } as Response;
      }
      if (url.includes('/qris')) {
        return { ok: true, json: async () => ({ success: false }) } as Response;
      }
      return {
        ok: true,
        json: async () => ({
          success: true,
          order: {
            id: 'ORD-20261231-PENDING',
            desired_slug: 'budi-site',
            buyer_name: 'Budi',
            buyer_email: 'b***@mail.com',
            buyer_whatsapp: '0812****',
            amount: 199001,
            payment_method: 'manual_qris',
            terms_accepted_at: '2026-12-31T00:00:00.000Z',
            status: 'pending_payment',
            expires_at: new Date(Date.now() + 3600_000).toISOString(),
            created_at: new Date().toISOString(),
          },
          items: [],
        }),
      } as Response;
    });
    vi.stubGlobal('fetch', fetchMock);

    await act(async () => {
      render(
        <Suspense fallback={null}>
          <OrderDetailsPage params={resolvedParamsPromise('ORD-20261231-PENDING')} />
        </Suspense>
      );
    });

    await waitFor(() => {
      expect(screen.getByText('ORD-20261231-PENDING')).toBeInTheDocument();
    });
    expect(screen.queryByText('Pilih foto dari galeri')).not.toBeInTheDocument();
    expect(screen.getByText(/Tidak perlu unggah dulu/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Sudah bayar, status belum berubah' }));
    expect(screen.getByText('Pilih foto dari galeri')).toBeInTheDocument();
    expect(screen.getByText('Pakai tautan gambar')).toBeInTheDocument();
  });
});
