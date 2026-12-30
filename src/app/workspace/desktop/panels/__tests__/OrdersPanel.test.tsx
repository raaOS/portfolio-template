import React from 'react';
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { useAdminAuthMock } = vi.hoisted(() => ({
  useAdminAuthMock: vi.fn(),
}));

vi.mock('@/hooks/useAdminAuth', () => ({
  useAdminAuth: useAdminAuthMock,
}));

vi.mock('@/components/admin/ConfirmDialog', () => ({
  useConfirm: () => ({
    confirm: vi.fn(async () => true),
    prompt: vi.fn(async () => 'alasan'),
  }),
}));

vi.mock('@/contexts/ToastContext', () => ({
  useToast: () => ({
    showSuccess: vi.fn(),
    showError: vi.fn(),
  }),
}));

vi.mock('@/lib/security/client-csrf', () => ({
  getWritableCsrfToken: (token?: string | null) => token || 'csrf-cookie',
}));

import OrdersPanel from '../OrdersPanel';

describe('OrdersPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAdminAuthMock.mockReturnValue({
      csrfToken: 'csrf-1',
      isAdmin: true,
      isLoading: false,
    });
  });

  it('menampilkan deadline verifikasi 7 hari dan pesan pasca-reopen saat bukti kosong', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            success: true,
            orders: [
              {
                id: 'ord-reopened',
                desired_slug: 'budi-site',
                buyer_name: 'Budi',
                buyer_email: 'budi@example.com',
                buyer_whatsapp: '081234567890',
                amount: 150123,
                status: 'waiting_verification',
                template_id: 'os-desktop',
                payment_proof_url: null,
                expires_at: '2026-12-02T10:00:00.000Z',
                created_at: '2026-12-01T10:00:00.000Z',
                updated_at: '2026-12-01T10:00:00.000Z',
              },
            ],
            total: 1,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      )
    );

    render(<OrdersPanel />);

    expect(await screen.findByText(/Batas verifikasi \(7 hari\):/i)).toBeInTheDocument();
    expect(screen.queryByText(/Kedaluwarsa:/i)).not.toBeInTheDocument();
    expect(
      screen.getByText(/Belum ada bukti bayar — minta pembeli unggah ulang atau cek mutasi manual/i)
    ).toBeInTheDocument();
    expect(screen.getByText('Detail pesanan')).toBeInTheDocument();
    expect(screen.getByText(/budi-site/i)).toBeInTheDocument();
  });

  it('menyembunyikan Aktifkan pada order tes QRIS', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            success: true,
            orders: [
              {
                id: 'ord-tes',
                desired_slug: 'tes-qris-abcd1234',
                buyer_name: 'Order tes QRIS',
                buyer_email: 'qris-test@invalid.local',
                buyer_whatsapp: '080000000000',
                amount: 1237,
                status: 'waiting_verification',
                template_id: 'os-desktop',
                payment_proof_url: null,
                qris_detected_at: '2026-12-26T16:00:00.000Z',
                is_test: 1,
                expires_at: '2026-12-26T20:00:00.000Z',
                created_at: '2026-12-26T16:00:00.000Z',
                updated_at: '2026-12-26T16:00:00.000Z',
              },
            ],
            total: 1,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      )
    );

    render(<OrdersPanel />);

    expect(await screen.findByText('ord-tes')).toBeInTheDocument();
    expect(screen.getByText('Tes')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Aktifkan' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Batalkan' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Buat order tes' })).toBeInTheDocument();
  });

  it('menampilkan Chat WA dan unggah bukti refund pada order batal yang perlu refund', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            success: true,
            orders: [
              {
                id: 'ORD-REFUND',
                desired_slug: 'budi-site',
                buyer_name: 'Budi',
                buyer_email: 'budi@example.com',
                buyer_whatsapp: '081234567890',
                amount: 1843,
                status: 'canceled',
                template_id: 'os-desktop',
                payment_proof_url: '/r2/orders/ORD-REFUND/pembayaran_ORD-REFUND.jpg',
                refund_required: 1,
                refunded_at: null,
                cancel_reason: 'hanya test',
                expires_at: '2026-12-26T20:00:00.000Z',
                created_at: '2026-12-26T16:00:00.000Z',
                updated_at: '2026-12-26T16:00:00.000Z',
              },
            ],
            total: 1,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      )
    );

    render(<OrdersPanel />);

    expect(await screen.findByText('ORD-REFUND')).toBeInTheDocument();
    expect(screen.getByText('Refund belum selesai')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Chat WA' })).toHaveAttribute(
      'href',
      expect.stringContaining('https://wa.me/6281234567890')
    );
    expect(screen.getByText('Unggah bukti refund')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Buka Kembali' })).toBeInTheDocument();
  });
});
