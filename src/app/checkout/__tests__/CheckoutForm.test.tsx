import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import CheckoutForm from '../CheckoutForm';

const pushMock = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock }),
}));

describe('CheckoutForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('merender bundleTiers dinamis dari /api/billing/payment-info (T-049)', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/api/billing/payment-info')) {
        return {
          ok: true,
          json: async () => ({
            success: true,
            isActive: true,
            basePrice: 199000,
            bundleTiers: [
              { minItems: 2, percent: 12 },
              { minItems: 3, percent: 25 },
            ],
          }),
        } as Response;
      }
      return {
        ok: true,
        json: async () => ({
          success: true,
          items: [{ templateId: 'os-desktop', name: 'macOS Desktop', listPrice: 199000, discount: 0, finalPrice: 199000 }],
          itemCount: 1,
          subtotal: 199000,
          bundlePercent: 0,
          bundleDiscount: 0,
          couponCode: null,
          couponDiscount: 0,
          appliedDiscount: 0,
          appliedSource: 'none',
          total: 199000,
          couponMessage: null,
        }),
      } as Response;
    });
    vi.stubGlobal('fetch', fetchMock);

    render(<CheckoutForm />);

    await waitFor(() => {
      expect(screen.getByText('Beli 2 template hemat 12%, 3+ template hemat 25%.')).toBeInTheDocument();
    });
  });

  it('auto-slug tidak berakhiran tanda hubung & menonaktifkan submit saat couponError + error role="alert" (T-113, T-114, T-116)', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes('/api/billing/payment-info')) {
        return {
          ok: true,
          json: async () => ({
            success: true,
            isActive: true,
            basePrice: 199000,
            bundleTiers: [{ minItems: 2, percent: 10 }],
          }),
        } as Response;
      }
      if (url.includes('/api/billing/quote')) {
        const parsed = JSON.parse(String(init?.body || '{}')) as { couponCode?: string };
        return {
          ok: true,
          json: async () => ({
            success: true,
            items: [{ templateId: 'os-desktop', name: 'macOS Desktop', listPrice: 199000, discount: 0, finalPrice: 199000 }],
            itemCount: 1,
            subtotal: 199000,
            bundlePercent: 0,
            bundleDiscount: 0,
            couponCode: null,
            couponDiscount: 0,
            appliedDiscount: 0,
            appliedSource: 'none',
            total: 199000,
            couponMessage: parsed.couponCode ? 'Kode kupon tidak valid atau sudah tidak berlaku.' : null,
          }),
        } as Response;
      }
      return {
        ok: true,
        json: async () => ({ available: true, slug: 'ok' }),
      } as Response;
    });
    vi.stubGlobal('fetch', fetchMock);

    render(<CheckoutForm />);

    // T-114: auto-slug potong di char ke-24 yang merupakan '-' -> trailing '-' dihapus
    const nameInput = screen.getByLabelText('Nama lengkap');
    fireEvent.change(nameInput, { target: { value: 'Budi Santoso Kreatif Ab-Studio' } });
    const slugInput = screen.getByLabelText('Alamat website yang diinginkan (Slug URL)') as HTMLInputElement;
    expect(slugInput.value).toBe('budi-santoso-kreatif-ab');
    expect(slugInput.value.endsWith('-')).toBe(false);

    // T-113: buka toggle kupon lalu kupon pendek memicu .checkout-error dengan role="alert"
    fireEvent.click(screen.getByRole('button', { name: /\+ Punya kode kupon\?/i }));
    const couponInput = screen.getByLabelText('Kode kupon (opsional)');
    fireEvent.change(couponInput, { target: { value: 'AB' } });
    fireEvent.click(screen.getByRole('button', { name: 'Terapkan' }));
    const alertBox = await screen.findByRole('alert');
    expect(alertBox).toHaveTextContent('terlalu pendek');

    // T-116: kupon invalid dari quote menonaktifkan tombol submit
    fireEvent.change(couponInput, { target: { value: 'SALAH' } });
    fireEvent.click(screen.getByRole('button', { name: 'Terapkan' }));

    await waitFor(
      () => {
        const submitBtn = screen.getByRole('button', { name: /Pesan —/i });
        expect(submitBtn).toBeDisabled();
      },
      { timeout: 4000 }
    );
  });

  it('wajib mencentang S&K + Kebijakan Privasi sebelum submit dan mengirim termsAccepted: true (T-096)', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, _init?: RequestInit) => {
      const url = String(input);
      if (url.includes('/api/billing/payment-info')) {
        return {
          ok: true,
          json: async () => ({
            success: true,
            isActive: true,
            basePrice: 199000,
            bundleTiers: [],
          }),
        } as Response;
      }
      if (url.includes('/api/billing/quote')) {
        return {
          ok: true,
          json: async () => ({
            success: true,
            items: [{ templateId: 'os-desktop', name: 'macOS Desktop', listPrice: 199000, discount: 0, finalPrice: 199000 }],
            itemCount: 1,
            subtotal: 199000,
            bundlePercent: 0,
            bundleDiscount: 0,
            couponCode: null,
            couponDiscount: 0,
            appliedDiscount: 0,
            appliedSource: 'none',
            total: 199000,
            couponMessage: null,
          }),
        } as Response;
      }
      if (url.includes('/api/billing/checkout')) {
        return {
          ok: true,
          json: async () => ({
            success: true,
            redirectUrl: '/orders/ORD-123?token=tok',
          }),
        } as Response;
      }
      return {
        ok: true,
        json: async () => ({ available: true, slug: 'budi-kreatif' }),
      } as Response;
    });
    vi.stubGlobal('fetch', fetchMock);

    render(<CheckoutForm />);

    const submitBtn = screen.getByRole('button', { name: /Pesan —/i });
    const checkbox = screen.getByRole('checkbox');
    expect(checkbox).not.toBeChecked();
    expect(submitBtn).toBeDisabled();

    fireEvent.change(screen.getByLabelText('Nama lengkap'), { target: { value: 'Budi Kreatif' } });
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'budi@example.com' } });
    fireEvent.change(screen.getByLabelText('Nomor WhatsApp'), { target: { value: '081234567890' } });

    expect(submitBtn).toBeDisabled();

    fireEvent.click(checkbox);
    expect(checkbox).toBeChecked();
    expect(submitBtn).not.toBeDisabled();

    fireEvent.click(submitBtn);

    await waitFor(() => {
      const checkoutCall = fetchMock.mock.calls.find(([url]) => String(url) === '/api/billing/checkout');
      expect(checkoutCall).toBeDefined();
      const body = JSON.parse(String(checkoutCall?.[1]?.body || '{}'));
      expect(body.termsAccepted).toBe(true);
      expect(pushMock).toHaveBeenCalledWith('/orders/ORD-123?token=tok');
    });
  });

  it('mempertahankan pilihan bundel 4 gaya dari initialTemplateIds dan mengirim seluruhnya ke /api/billing/quote', async () => {
    const requestedTemplates: string[][] = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes('/api/billing/payment-info')) {
        return {
          ok: true,
          json: async () => ({
            success: true,
            isActive: true,
            basePrice: 199000,
            bundleTiers: [
              { minItems: 2, percent: 10 },
              { minItems: 3, percent: 20 },
              { minItems: 4, percent: 25 },
            ],
          }),
        } as Response;
      }
      if (url.includes('/api/billing/quote')) {
        const parsed = JSON.parse(String(init?.body || '{}')) as { templateIds?: string[] };
        if (Array.isArray(parsed.templateIds)) requestedTemplates.push(parsed.templateIds);
        return {
          ok: true,
          json: async () => ({
            success: true,
            items: [],
            itemCount: 4,
            subtotal: 796000,
            bundlePercent: 25,
            bundleDiscount: 199000,
            couponCode: null,
            couponDiscount: 0,
            appliedDiscount: 199000,
            appliedSource: 'bundle',
            total: 597000,
            couponMessage: null,
          }),
        } as Response;
      }
      return { ok: true, json: async () => ({ available: true, slug: 'ok' }) } as Response;
    });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <CheckoutForm
        initialTemplateIds={['os-desktop', 'infinite-canvas', 'spatial-gallery', 'leafthrough']}
      />
    );

    await waitFor(() => {
      expect(requestedTemplates.some((ids) => ids.length === 4)).toBe(true);
    });
    expect(requestedTemplates[requestedTemplates.length - 1]).toEqual([
      'os-desktop',
      'infinite-canvas',
      'spatial-gallery',
      'leafthrough',
    ]);
  });
});
