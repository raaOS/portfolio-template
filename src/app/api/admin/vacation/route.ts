import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { validateAdminRequest } from '@/lib/auth';
import { requireOwnerMode } from '@/lib/ownerMode';
import {
  getVacationMode,
  setVacationMode,
} from '@/lib/services/vacationModeService';

export const dynamic = 'force-dynamic';

function revalidateStorefrontPages(): void {
  try {
    revalidatePath('/harga');
    revalidatePath('/checkout');
  } catch {
    // Abaikan di luar konteks Next.js (mis. unit test).
  }
}

/**
 * GET /api/admin/vacation
 * Membaca Mode Cuti storefront. Owner-mode only.
 */
export async function GET(request: NextRequest) {
  try {
    const ownerDenied = requireOwnerMode();
    if (ownerDenied) return ownerDenied;

    if (!(await validateAdminRequest(request, { checkCsrf: false }))) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const config = await getVacationMode();
    return NextResponse.json({ success: true, config });
  } catch (error: unknown) {
    console.error('GET /api/admin/vacation error:', error);
    return NextResponse.json({ error: 'Gagal memuat mode cuti' }, { status: 500 });
  }
}

/**
 * PUT /api/admin/vacation
 * Body: { enabled: boolean, message?: string }
 */
export async function PUT(request: NextRequest) {
  try {
    const ownerDenied = requireOwnerMode();
    if (ownerDenied) return ownerDenied;

    if (!(await validateAdminRequest(request))) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = (await request.json().catch(() => null)) as
      | { enabled?: unknown; message?: unknown }
      | null;
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'Payload mode cuti tidak valid' }, { status: 400 });
    }
    if (typeof body.enabled !== 'boolean') {
      return NextResponse.json({ error: 'Field enabled wajib true atau false.' }, { status: 400 });
    }

    const message = typeof body.message === 'string' ? body.message : undefined;
    const result = await setVacationMode(body.enabled, message);
    if (!result.success || !result.config) {
      return NextResponse.json(
        { error: result.error || 'Gagal menyimpan mode cuti' },
        { status: 400 }
      );
    }

    revalidateStorefrontPages();
    return NextResponse.json({
      success: true,
      config: result.config,
      message: result.config.enabled ? 'Mode cuti aktif.' : 'Mode cuti dimatikan.',
    });
  } catch (error: unknown) {
    console.error('PUT /api/admin/vacation error:', error);
    return NextResponse.json({ error: 'Gagal menyimpan mode cuti' }, { status: 500 });
  }
}
