import { NextRequest, NextResponse } from 'next/server';
import { requireOwnerMode } from '@/lib/ownerMode';
import {
  recordDeployCallback,
  verifyDeployCallbackSecret,
} from '@/lib/services/clientDeployService';

export const dynamic = 'force-dynamic';

const ALLOWED_STATUS = new Set(['building', 'online', 'failed']);

export async function POST(request: NextRequest) {
  const blocked = requireOwnerMode();
  if (blocked) return blocked;

  const secretHeader = request.headers.get('x-deploy-callback-secret');
  if (!verifyDeployCallbackSecret(secretHeader)) {
    return NextResponse.json({ error: 'Unauthorized callback' }, { status: 401 });
  }

  try {
    const body = (await request.json().catch(() => null)) as {
      slug?: string;
      orderId?: string;
      status?: string;
      stage?: string;
      siteUrl?: string;
      commitSha?: string;
      appVersion?: string;
      r2Pending?: boolean;
      error?: string;
    } | null;

    const slug = typeof body?.slug === 'string' ? body.slug.trim() : '';
    const status = typeof body?.status === 'string' ? body.status.trim() : '';
    if (!slug || !ALLOWED_STATUS.has(status)) {
      return NextResponse.json({ error: 'Payload callback tidak valid.' }, { status: 400 });
    }

    const result = await recordDeployCallback({
      slug,
      orderId: typeof body?.orderId === 'string' ? body.orderId.trim() || undefined : undefined,
      status: status as 'building' | 'online' | 'failed',
      stage: typeof body?.stage === 'string' ? body.stage.trim() : undefined,
      siteUrl: typeof body?.siteUrl === 'string' ? body.siteUrl.trim() : undefined,
      commitSha: typeof body?.commitSha === 'string' ? body.commitSha.trim() : undefined,
      appVersion: typeof body?.appVersion === 'string' ? body.appVersion.trim() : undefined,
      r2Pending: typeof body?.r2Pending === 'boolean' ? body.r2Pending : undefined,
      error: typeof body?.error === 'string' ? body.error.trim() : undefined,
      siteOrigin: request.nextUrl.origin,
    });

    if (!result.ok) {
      return NextResponse.json({ error: 'Job deploy tidak ditemukan.' }, { status: 404 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('[API/Owner/ClientDeploy/Callback] Error:', err);
    return NextResponse.json({ error: 'Gagal mencatat progress deploy.' }, { status: 500 });
  }
}
