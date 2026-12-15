import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { usePathnameMock } = vi.hoisted(() => ({
  usePathnameMock: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  usePathname: usePathnameMock,
}));

vi.mock('@/hooks/useAdminAuth', () => ({
  useAdminAuth: () => ({ logout: vi.fn() }),
}));

vi.mock('@/app/admin/desktop/useAdminDesktop', () => ({
  useAdminDesktop: () => ({
    windows: [],
    actions: { openApp: vi.fn() },
  }),
}));

vi.mock('@/app/admin/desktop/AdminDesktopShell', () => ({
  default: () => <div data-testid="admin-desktop-shell">Desktop Shell</div>,
}));

vi.mock('@/contexts/BackgroundUploadContext', () => ({
  BackgroundUploadProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock('@/components/admin/ConfirmDialog', () => ({
  ConfirmDialogProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock('@/app/admin/lib/adminQueries', () => ({
  warmAdminCrudQueries: vi.fn(async () => undefined),
}));

import ClientAdminLayout from '../ClientAdminLayout';

function renderLayout(pathname: string) {
  usePathnameMock.mockReturnValue(pathname);
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <ClientAdminLayout>
        <div data-testid="auth-form">Auth Form</div>
      </ClientAdminLayout>
    </QueryClientProvider>
  );
}

describe('ClientAdminLayout', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it.each(['/admin/login', '/admin/lupa-password', '/admin/reset-password'])(
    'merender children langsung tanpa shell admin di %s',
    (pathname) => {
      renderLayout(pathname);
      expect(screen.getByTestId('auth-form')).toBeInTheDocument();
      expect(screen.queryByTestId('admin-desktop-shell')).not.toBeInTheDocument();
    }
  );

  it('merender AdminDesktopShell untuk rute admin terproteksi', () => {
    renderLayout('/admin');
    expect(screen.getByTestId('admin-desktop-shell')).toBeInTheDocument();
  });
});
