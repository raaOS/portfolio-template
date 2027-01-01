import { NextRequest, NextResponse } from 'next/server';
import { requireOwnerMode } from '@/lib/ownerMode';
import { enforceRequestRateLimit } from '@/lib/security/request';
import { queryD1 } from '@/lib/cloudflareD1';
import {
  checkAccountIdSafety,
  findDeployTicketByToken,
  readClientVaultOnServer,
  triggerGithubDeployWorkflow,
  verifyCloudflareClientToken,
  verifyOwnerPin,
  writeClientVaultOnServer,
} from '@/lib/services/clientDeployService';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const blocked = requireOwnerMode();
  if (blocked) return blocked;

  const token = request.nextUrl.searchParams.get('t') || '';
  const found = await findDeployTicketByToken(token);
  if (!found) {
    return NextResponse.json(
      { error: 'Tautan deploy tidak valid, sudah dipakai, atau kedaluwarsa.' },
      { status: 410 }
    );
  }

  return NextResponse.json({
    ok: true,
    orderId: found.job.order_id,
    slug: found.job.slug,
    status: found.job.status,
    expiresAt: found.job.token_expires_at,
    cfAccountEmail: `cf-${found.job.slug}@makeitbetter.my.id`,
    buyerName: found.order?.buyer_name || found.job.slug,
    buyerEmail: found.order?.buyer_email || '',
    templateId: found.order?.template_id || '',
    orderStatus: found.order?.status || 'unknown',
  });
}

export async function POST(request: NextRequest) {
  const blocked = requireOwnerMode();
  if (blocked) return blocked;

  const rl = await enforceRequestRateLimit(
    request,
    'owner_client_deploy_submit',
    5,
    60 * 1000,
    15 * 60 * 1000
  );
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Terlalu banyak percobaan. Coba lagi nanti.' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfter) } }
    );
  }

  try {
    const body = (await request.json().catch(() => null)) as {
      token?: string;
      pin?: string;
      accountId?: string;
      apiToken?: string;
      cfAccountPassword?: string;
    } | null;

    const token = typeof body?.token === 'string' ? body.token.trim() : '';
    const pin = typeof body?.pin === 'string' ? body.pin.trim() : '';
    const accountId = typeof body?.accountId === 'string' ? body.accountId.trim() : '';
    const apiToken = typeof body?.apiToken === 'string' ? body.apiToken.trim() : '';
    const cfAccountPassword =
      typeof body?.cfAccountPassword === 'string' ? body.cfAccountPassword.trim() : '';

    if (!token || !pin || !accountId || !apiToken) {
      return NextResponse.json(
        { error: 'Token, PIN owner, Account ID, dan API Token wajib diisi.' },
        { status: 400 }
      );
    }

    const found = await findDeployTicketByToken(token);
    if (!found) {
      return NextResponse.json(
        { error: 'Tautan deploy tidak valid, sudah dipakai, atau kedaluwarsa.' },
        { status: 410 }
      );
    }

    if (found.order && found.order.status !== 'activated') {
      return NextResponse.json(
        { error: `Order ${found.job.order_id} berstatus "${found.order.status}", belum activated.` },
        { status: 409 }
      );
    }

    const pinValid = await verifyOwnerPin(pin);
    if (!pinValid) {
      return NextResponse.json({ error: 'PIN owner salah.' }, { status: 401 });
    }

    const safety = await checkAccountIdSafety(accountId, found.job.slug);
    if (!safety.ok) {
      return NextResponse.json({ error: safety.error }, { status: 409 });
    }

    const perm = await verifyCloudflareClientToken(accountId, apiToken);
    if (!perm.ok) {
      return NextResponse.json(
        {
          error: 'API Token Cloudflare belum memenuhi 5 izin wajib. Periksa daftar izin di bawah.',
          checks: perm.checks,
        },
        { status: 422 }
      );
    }

    const existingVault = await readClientVaultOnServer(found.job.slug).catch(() => null);
    const nextConfig: Record<string, string> = {
      ...(existingVault?.configEnv ?? {}),
      CUSTOMER_SLUG: found.job.slug,
      CLOUDFLARE_ACCOUNT_ID: accountId,
      CLOUDFLARE_API_TOKEN: apiToken,
      CF_ACCOUNT_EMAIL: `cf-${found.job.slug}@makeitbetter.my.id`,
      ...(cfAccountPassword ? { CF_ACCOUNT_PASSWORD: cfAccountPassword } : {}),
      ...(found.order?.buyer_name ? { CLIENT_NAME: found.order.buyer_name } : {}),
      ...(found.order?.buyer_email ? { ADMIN_EMAIL: found.order.buyer_email } : {}),
      ...(found.order?.template_id ? { TEMPLATE_KEY: found.order.template_id } : {}),
    };

    await writeClientVaultOnServer(found.job.slug, nextConfig);

    const dispatch = await triggerGithubDeployWorkflow({
      actionType: 'onboard_client',
      slug: found.job.slug,
      orderId: found.job.order_id,
      clientName: found.order?.buyer_name || '',
      templateKey: found.order?.template_id || '',
      adminEmail: found.order?.buyer_email || '',
    });

    const now = new Date().toISOString();
    if (!dispatch.ok) {
      await queryD1(
        `UPDATE client_deploy_jobs
           SET cf_account_id = ?, last_error = ?, updated_at = ?
         WHERE order_id = ?`,
        [accountId.toLowerCase(), dispatch.error || 'Dispatch gagal', now, found.job.order_id]
      );
      return NextResponse.json(
        { error: dispatch.error || 'Gagal memicu GitHub Actions.' },
        { status: 502 }
      );
    }

    // Hanguskan token sekali pakai setelah brankas tersimpan & workflow terpicu.
    await queryD1(
      `UPDATE client_deploy_jobs
         SET cf_account_id = ?,
             status = 'dispatched',
             stage = 'GitHub Actions terpicu — menunggu runner...',
             token_hash = NULL,
             last_error = NULL,
             updated_at = ?
       WHERE order_id = ?`,
      [accountId.toLowerCase(), now, found.job.order_id]
    );

    return NextResponse.json({
      ok: true,
      orderId: found.job.order_id,
      slug: found.job.slug,
      status: 'dispatched',
      checks: perm.checks,
    });
  } catch (err) {
    console.error('[API/Owner/ClientDeploy/Submit] Error:', err);
    return NextResponse.json(
      { error: 'Terjadi kesalahan sistem saat menyimpan brankas atau memicu deploy.' },
      { status: 500 }
    );
  }
}
