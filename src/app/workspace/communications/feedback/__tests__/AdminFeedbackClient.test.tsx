import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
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
  }),
}));

vi.mock('@/lib/security/client-csrf', () => ({
  getWritableCsrfToken: (token?: string | null) => token || 'csrf-cookie',
}));

import AdminFeedbackClient from '../AdminFeedbackClient';

describe('AdminFeedbackClient', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('tidak menampilkan spinner tak berujung saat !isAdmin', async () => {
    useAdminAuthMock.mockReturnValue({
      csrfToken: '',
      isAdmin: false,
      isLoading: false,
    });
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    render(<AdminFeedbackClient />);

    expect(
      await screen.findByText(/sesi admin tidak aktif/i)
    ).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('mengirim AbortSignal dan mengabaikan respons lama saat filter berubah cepat', async () => {
    useAdminAuthMock.mockReturnValue({
      csrfToken: 'csrf-1',
      isAdmin: true,
      isLoading: false,
    });

    let resolveApproved: ((res: Response) => void) | undefined;
    const assignResolve = (fn: (res: Response) => void) => {
      resolveApproved = fn;
    };
    const signals: AbortSignal[] = [];

    vi.stubGlobal(
      'fetch',
      vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
        if (init?.signal) signals.push(init.signal);
        const url = String(input);
        if (url.includes('status=approved')) {
          return new Promise<Response>((resolve) => {
            assignResolve(resolve);
          });
        }
        if (url.includes('status=pending')) {
          return Promise.resolve(
            new Response(
              JSON.stringify({
                success: true,
                data: {
                  feedback: [
                    {
                      id: 'fb-pending',
                      rating: 5,
                      message: 'Item Pending Terbaru',
                      status: 'pending',
                    },
                  ],
                  total: 1,
                },
              }),
              { status: 200 }
            )
          );
        }
        return Promise.resolve(
          new Response(
            JSON.stringify({
              success: true,
              data: {
                feedback: [
                  {
                    id: 'fb-all',
                    rating: 4,
                    message: 'Item Awal',
                    status: 'approved',
                  },
                ],
                total: 1,
              },
            }),
            { status: 200 }
          )
        );
      })
    );

    render(<AdminFeedbackClient />);

    expect(await screen.findByText('Item Awal')).toBeInTheDocument();

    // Klik Approved (tetap menggantung), lalu cepat ganti ke Pending.
    fireEvent.click(screen.getByRole('button', { name: /Approved/i }));
    await waitFor(() => {
      expect(signals).toHaveLength(2);
    });

    fireEvent.click(screen.getAllByRole('button', { name: 'Pending' })[0]);

    expect(await screen.findByText('Item Pending Terbaru')).toBeInTheDocument();
    expect(signals[1].aborted).toBe(true);

    // Selesaikan request Approved lama — tidak boleh menimpa daftar Pending.
    resolveApproved?.(
      new Response(
        JSON.stringify({
          success: true,
          data: {
            feedback: [{ id: 'fb-old', rating: 1, message: 'Stale item', status: 'approved' }],
            total: 1,
          },
        }),
        { status: 200 }
      )
    );

    await waitFor(() => {
      expect(screen.queryByText('Stale item')).not.toBeInTheDocument();
    });
    expect(screen.getByText('Item Pending Terbaru')).toBeInTheDocument();
  });
});
