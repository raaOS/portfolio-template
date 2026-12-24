'use client';

import { ReactNode, useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { usePathname } from 'next/navigation';
import { useAdminAuth } from '@/hooks/useAdminAuth';
import { warmAdminCrudQueries } from '../lib/adminQueries';
import { ConfirmDialogProvider } from '@/components/admin/ConfirmDialog';
import { CompressionPresetProvider } from '@/components/admin/CompressionPresetDialog';
import { WorkspaceNavigationGuardProvider } from '@/components/admin/WorkspaceNavigationGuard';
import { useAdminDesktop } from '../desktop/useAdminDesktop';
import AdminDesktopShell from '../desktop/AdminDesktopShell';
import { APP_ROUTE_MAP } from '../desktop/registry';

interface ClientAdminLayoutProps {
  children: ReactNode;
}

/**
 * Maps a Next.js pathname (e.g. /admin/content/profile) to the desktop appId.
 */
function pathnameToAppId(pathname: string): string | null {
  for (const [appId, route] of Object.entries(APP_ROUTE_MAP)) {
    if (pathname === route || pathname.startsWith(route + '/')) {
      return appId;
    }
  }
  return null;
}

import { BackgroundUploadProvider } from '@/contexts/BackgroundUploadContext';

const AUTH_PUBLIC_PATHS = ['/workspace/login', '/workspace/lupa-password', '/workspace/reset-password'];

export default function ClientAdminLayout({ children }: ClientAdminLayoutProps) {
  const pathname = usePathname();
  const isAuthPublicPage = AUTH_PUBLIC_PATHS.some(
    (route) => pathname === route || pathname.startsWith(route + '/')
  );
  const queryClient = useQueryClient();
  const { logout } = useAdminAuth();
  const { zones, activeAppId, activeZone, activeApp, isTemplateLoaded, selectApp, actions } =
    useAdminDesktop();
  const { openApp } = actions;
  const warmedRef = useRef(false);
  const deepLinkedRef = useRef(false);

  const handleLogout = async () => {
    await logout();
  };

  // Prefetch admin data once per session
  useEffect(() => {
    if (isAuthPublicPage) return;
    if (warmedRef.current) return;
    warmedRef.current = true;

    const timeout = window.setTimeout(() => {
      void warmAdminCrudQueries(queryClient);
    }, 0);

    return () => window.clearTimeout(timeout);
  }, [isAuthPublicPage, queryClient]);

  // Deep-link: if user visits a sub-route directly (e.g. /workspace/content/experience),
  // auto-open the corresponding window on the desktop.
  useEffect(() => {
    if (isAuthPublicPage || pathname === '/workspace') return;
    if (deepLinkedRef.current) return;

    const appId = pathnameToAppId(pathname);
    if (appId) {
      // Small delay to ensure desktop is mounted
      const timeout = window.setTimeout(() => {
        deepLinkedRef.current = true;
        openApp('', appId);
      }, 100);
      return () => window.clearTimeout(timeout);
    }
  }, [isAuthPublicPage, pathname, openApp]);

  // Auth public pages (/admin/login, /admin/lupa-password, /admin/reset-password):
  // don't render the desktop shell
  if (isAuthPublicPage) {
    return <ConfirmDialogProvider>{children}</ConfirmDialogProvider>;
  }

  // Workspace Shell (Swiss Editorial + Collapsible Sidebar)
  return (
    <ConfirmDialogProvider>
      <CompressionPresetProvider>
        <WorkspaceNavigationGuardProvider>
          <BackgroundUploadProvider>
            <AdminDesktopShell
              zones={zones}
              activeAppId={activeAppId}
              activeZone={activeZone}
              activeApp={activeApp}
              isTemplateLoaded={isTemplateLoaded}
              onSelectApp={selectApp}
              onLogout={handleLogout}
            />
          </BackgroundUploadProvider>
        </WorkspaceNavigationGuardProvider>
      </CompressionPresetProvider>
    </ConfirmDialogProvider>
  );
}
