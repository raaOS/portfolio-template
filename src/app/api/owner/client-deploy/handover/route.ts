import { NextRequest, NextResponse } from 'next/server';
import { requireOwnerMode } from '@/lib/ownerMode';
import { enforceRequestRateLimit } from '@/lib/security/request';
import { queryD1 } from '@/lib/cloudflareD1';
import {
  buildHandoverMessage,
  findHandoverByToken,
  readClientVaultOnServer,
  verifyOwnerPin,
} from '@/lib/services/clientDeployService';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const blocked = requireOwnerMode();
  if (blocked) return blocked;

  const rl = await enforceRequestRateLimit(
    request,
    'owner_client_handover',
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
    } | null;

    const token = typeof body?.token === 'string' ? body.token.trim() : '';
    const pin = typeof body?.pin === 'string' ? body.pin.trim() : '';
    if (!token || !pin) {
      return NextResponse.json({ error: 'Token dan PIN owner wajib diisi.' }, { status: 400 });
    }

    const found = await findHandoverByToken(token);
    if (!found) {
      return NextResponse.json(
        { error: 'Tautan serah terima tidak valid, sudah dibuka, atau kedaluwarsa.' },
        { status: 410 }
      );
    }

    const pinValid = await verifyOwnerPin(pin);
    if (!pinValid) {
      return NextResponse.json({ error: 'PIN owner salah.' }, { status: 401 });
    }

    const vault = await readClientVaultOnServer(found.job.slug);
    if (!vault) {
      return NextResponse.json(
        { error: 'Brankas klien tidak ditemukan di R2 owner.' },
        { status: 404 }
      );
    }

    const cfg = vault.configEnv;
    const siteUrl = found.job.site_url || cfg.WEBSITE_URL || `https://${found.job.slug}.workers.dev`;
    const r2Pending = cfg.R2_PENDING === 'true' || found.job.r2_pending === 1;
    const adminEmail = cfg.ADMIN_EMAIL || found.order?.buyer_email || '';
    const adminPassword = cfg.ADMIN_PASSWORD || '';
    const wizardToken = cfg.WIZARD_TOKEN || '';
    const cfAccountEmail = cfg.CF_ACCOUNT_EMAIL || `cf-${found.job.slug}@makeitbetter.my.id`;
    const cfAccountPassword = cfg.CF_ACCOUNT_PASSWORD || '';
    const buyerName = found.order?.buyer_name || cfg.CLIENT_NAME || found.job.slug;
    const buyerWhatsapp = found.order?.buyer_whatsapp || '';

    const message = buildHandoverMessage({
      buyerName,
      siteUrl,
      adminEmail,
      adminPassword,
      r2Pending,
      wizardToken: wizardToken || undefined,
      cfAccountEmail,
      cfAccountPassword: cfAccountPassword || undefined,
    });

    // Sekali baca: hanguskan token setelah data serah terima berhasil ditampilkan.
    const now = new Date().toISOString();
    await queryD1(
      `UPDATE client_deploy_jobs
         SET handover_token_hash = NULL, handover_viewed_at = ?, updated_at = ?
       WHERE order_id = ?`,
      [now, now, found.job.order_id]
    );

    const cleanWa = buyerWhatsapp.replace(/\D/g, '');
    const waNumber = cleanWa.startsWith('0') ? `62${cleanWa.slice(1)}` : cleanWa;

    return NextResponse.json({
      ok: true,
      orderId: found.job.order_id,
      slug: found.job.slug,
      buyerName,
      waNumber,
      siteUrl,
      commitSha: found.job.commit_sha,
      appVersion: found.job.app_version,
      r2Pending,
      adminEmail,
      adminPassword,
      cfAccountEmail,
      cfAccountPassword,
      wizardUrl:
        r2Pending && wizardToken
          ? `${siteUrl.replace(/\/$/, '')}/?onboard=${encodeURIComponent(wizardToken)}`
          : null,
      message,
    });
  } catch (err) {
    console.error('[API/Owner/ClientDeploy/Handover] Error:', err);
    return NextResponse.json(
      { error: 'Gagal membuka data serah terima dari brankas.' },
      { status: 500 }
    );
  }
}
