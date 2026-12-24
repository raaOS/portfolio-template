import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { validateAdminRequest } from '@/lib/auth';
import { validateSiteMutationRequest } from '@/lib/admin/siteMutationAuth';
import { SITE_ID } from '@/crud/shared/config';
import { queryD1 } from '@/lib/cloudflareD1';
import { isOwnerMode } from '@/lib/ownerMode';
import { DEFAULT_SITE_URL } from '@/lib/constants';
import { enforceRequestRateLimit } from '@/lib/security/request';
import { getOwnerWhatsapp } from '@/lib/services/pricingConfigService';
import { templateEntitlementsService } from '@/lib/services/templateEntitlementsService';
import {
  TEMPLATE_KEYS,
  isTemplateKey,
  type ActiveTemplateKey,
} from '@/app/workspace/desktop/templateScope';

const SwitchTemplateSchema = z.object({
  templateKey: z.enum(['os-desktop', 'infinite-canvas', 'spatial-gallery', 'leafthrough', 'depth-scroll']),
});

function buildOwnedTemplates(
  rawIds: string[],
  activeTemplateKey: ActiveTemplateKey | null
): ActiveTemplateKey[] {
  const valid = new Set<ActiveTemplateKey>();
  for (const id of rawIds) {
    if (isTemplateKey(id)) valid.add(id);
  }
  if (activeTemplateKey) valid.add(activeTemplateKey);
  return TEMPLATE_KEYS.filter((key) => valid.has(key));
}

/**
 * GET /api/admin/site-template
 *
 * Membaca `sites.active_template_key` + daftar template yang dimiliki situs ini
 * (`site_template_entitlements`) serta info upsell untuk template terkunci.
 *
 * Auth: admin-only (validateAdminRequest). Read-only → tanpa CSRF.
 *
 * FAIL-OPEN untuk GET: kegagalan D1 membalas `activeTemplateKey: null` (HTTP 200) —
 * klien desktop tetap menampilkan menu CRUD bila template tidak diketahui.
 */
export async function GET(request: NextRequest) {
  const isValid = await validateAdminRequest(request, { checkCsrf: false });
  if (!isValid) {
    return NextResponse.json(
      { success: false, error: 'Unauthorized' },
      { status: 401 }
    );
  }

  let activeTemplateKey: ActiveTemplateKey | null = null;
  try {
    const rows = await queryD1<{ active_template_key: string | null }>(
      'SELECT active_template_key FROM sites WHERE id = ? LIMIT 1',
      [SITE_ID]
    );
    const raw = rows[0]?.active_template_key;
    if (isTemplateKey(raw)) {
      activeTemplateKey = raw;
    }
  } catch (error) {
    console.error('[site-template] Gagal membaca active_template_key (fail-open):', error);
  }

  let ownedTemplates: ActiveTemplateKey[];
  if (isOwnerMode()) {
    ownedTemplates = [...TEMPLATE_KEYS];
  } else {
    try {
      const entitledIds = await templateEntitlementsService.getEntitledTemplateIds(SITE_ID);
      ownedTemplates = buildOwnedTemplates(entitledIds, activeTemplateKey);
    } catch (error) {
      console.error('[site-template] Gagal membaca entitlement template:', error);
      ownedTemplates = activeTemplateKey ? [activeTemplateKey] : [];
    }
  }

  let whatsappNumber = '';
  try {
    whatsappNumber = await getOwnerWhatsapp();
  } catch {
    whatsappNumber = '';
  }

  return NextResponse.json(
    {
      success: true,
      activeTemplateKey,
      ownedTemplates,
      upsell: {
        pricingUrl: `${DEFAULT_SITE_URL}/harga`,
        whatsappNumber,
      },
    },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}

/**
 * PATCH /api/admin/site-template
 *
 * Mengganti `sites.active_template_key` secara mandiri oleh admin situs.
 * FAIL-CLOSED: wajib lolos rate limit, session + site binding + CSRF, validasi
 * schema, dan kepemilikan di `site_template_entitlements` (non-owner).
 */
export async function PATCH(request: NextRequest) {
  const rateLimit = await enforceRequestRateLimit(
    request,
    'site_template_switch',
    20,
    60_000,
    60_000
  );
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { success: false, error: 'Terlalu banyak permintaan. Coba lagi sebentar.' },
      {
        status: 429,
        headers: { 'Retry-After': String(rateLimit.retryAfter ?? 60), 'Cache-Control': 'no-store' },
      }
    );
  }

  const actor = await validateSiteMutationRequest(request, SITE_ID, { checkCsrf: true });
  if (!actor) {
    return NextResponse.json(
      { success: false, error: 'Unauthorized or invalid CSRF token' },
      { status: 401, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const rawBody = await request.json().catch(() => null);
  const parsed = SwitchTemplateSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, error: 'Pilihan template tidak valid.' },
      { status: 400, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const { templateKey } = parsed.data;

  // Penegakan entitlement FAIL-CLOSED: klien tidak boleh mengaktifkan template
  // yang tidak tercatat di `site_template_entitlements`.
  if (!isOwnerMode()) {
    let hasAccess = false;
    try {
      hasAccess = await templateEntitlementsService.hasAccess(SITE_ID, templateKey);
    } catch (error) {
      console.error('[site-template PATCH] Gagal memeriksa entitlement (fail-closed):', error);
      return NextResponse.json(
        { success: false, error: 'Gagal memverifikasi kepemilikan template. Coba lagi.' },
        { status: 503, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    if (!hasAccess) {
      return NextResponse.json(
        { success: false, error: 'Template ini belum termasuk dalam paket situs Anda.' },
        { status: 403, headers: { 'Cache-Control': 'no-store' } }
      );
    }
  }

  let siteRows: Array<{ id: string; status: string | null; active_template_key: string | null }>;
  try {
    siteRows = await queryD1<{
      id: string;
      status: string | null;
      active_template_key: string | null;
    }>('SELECT id, status, active_template_key FROM sites WHERE id = ? LIMIT 1', [SITE_ID]);
  } catch (error) {
    console.error('[site-template PATCH] Gagal membaca baris sites:', error);
    return NextResponse.json(
      { success: false, error: 'Gagal membaca status situs.' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  if (siteRows.length === 0) {
    return NextResponse.json(
      { success: false, error: 'Situs tidak ditemukan.' },
      { status: 404, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const siteStatus = siteRows[0]?.status;
  if (siteStatus && siteStatus !== 'active') {
    return NextResponse.json(
      { success: false, error: 'Situs sedang tidak aktif.' },
      { status: 403, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const previousTemplateKey = siteRows[0]?.active_template_key ?? null;
  if (previousTemplateKey === templateKey) {
    return NextResponse.json(
      {
        success: true,
        activeTemplateKey: templateKey,
        previousTemplateKey,
        changed: false,
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  }

  try {
    await queryD1(
      'UPDATE sites SET active_template_key = ?, updated_at = ? WHERE id = ?',
      [templateKey, new Date().toISOString(), SITE_ID]
    );

    const verifyRows = await queryD1<{ active_template_key: string | null }>(
      'SELECT active_template_key FROM sites WHERE id = ? LIMIT 1',
      [SITE_ID]
    );
    if (verifyRows[0]?.active_template_key !== templateKey) {
      return NextResponse.json(
        { success: false, error: 'Gagal memverifikasi perubahan template.' },
        { status: 500, headers: { 'Cache-Control': 'no-store' } }
      );
    }
  } catch (error) {
    console.error('[site-template PATCH] Gagal memperbarui active_template_key:', error);
    return NextResponse.json(
      { success: false, error: 'Gagal menyimpan perubahan template.' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  // Audit log (best-effort, 5 kolom kompatibel skema D1 owner & D1 klien).
  try {
    await queryD1(
      `INSERT INTO audit_logs (id, site_id, action, entity_type, created_at)
       VALUES (?, ?, ?, 'template', datetime('now'))`,
      [`audit_${crypto.randomUUID()}`, SITE_ID, `CLIENT_TEMPLATE_SWITCH_${templateKey}`]
    );
  } catch (auditError) {
    console.warn('[site-template PATCH] Audit log gagal (non-fatal):', auditError);
  }

  try {
    revalidatePath('/');
    revalidatePath('/projects');
    revalidatePath('/contact');
    revalidatePath('/workspace');
    revalidatePath('/preview/os-desktop');
    revalidatePath('/preview/infinite-canvas');
    revalidatePath('/preview/spatial-gallery');
    revalidatePath('/preview/leafthrough');
    revalidatePath('/preview/depth-scroll');
  } catch {
    // Abaikan di luar runtime request Next.js (mis. unit test).
  }

  return NextResponse.json(
    {
      success: true,
      activeTemplateKey: templateKey,
      previousTemplateKey,
      changed: true,
    },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
