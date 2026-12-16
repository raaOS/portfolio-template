import { Suspense } from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { verifySiteUserJWT } from '@/crud/shared/auth/session';
import { isSessionRevoked } from '@/crud/shared/auth/guard';
import { SITE_ID } from '@/crud/shared/config';
import AdminExplorerClient from '@/app/workspace/projects/explorer/AdminExplorerClient';

export const metadata = {
  title: 'Explorer Manager | Portfolio Workspace',
  description: 'Manage Project Explorer folders and files.',
};

export default async function AdminExplorerPage() {
  // Server-side auth guard
  const cookieStore = await cookies();
  const siteUserToken = cookieStore.get('site_user_token')?.value;

  let isAuthenticated = false;
  if (siteUserToken) {
    const session = await verifySiteUserJWT(siteUserToken);
    // Sesi tercabut (password diganti setelah token terbit) atau siteId lain = bukan login.
    if (session?.role === 'admin' && session.siteId === SITE_ID && !(await isSessionRevoked(session))) {
      isAuthenticated = true;
    }
  }

  if (!isAuthenticated) {
    redirect('/workspace/login');
  }

  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-gray-50 text-sm text-gray-500">
          Loading Explorer Manager...
        </div>
      }
    >
      <AdminExplorerClient />
    </Suspense>
  );
}
