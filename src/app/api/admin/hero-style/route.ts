import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { validateAdminRequest } from '@/lib/auth';
import { requireOwnerMode } from '@/lib/ownerMode';
import {
  getHeroStyle,
  updateHeroStyle,
  validateHeroStyle,
} from '@/lib/services/heroStyleService';

/**
 * GET /api/admin/hero-style
 * Membaca gaya hero homepage storefront owner (`stack` | `spiral`).
 *
 * Owner-only: `requireOwnerMode()` membalas 404 di deployment klien sebelum
 * auth (gaya hero adalah keputusan tampilan halaman jualan owner).
 */
export async function GET(request: NextRequest) {
  try {
    const ownerDenied = requireOwnerMode();
    if (ownerDenied) return ownerDenied;

    if (!(await validateAdminRequest(request, { checkCsrf: false }))) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const style = await getHeroStyle();
    return NextResponse.json({ success: true, style });
  } catch (error: unknown) {
    console.error('GET /api/admin/hero-style error:', error);
    return NextResponse.json(
      { error: 'Gagal memuat gaya hero' },
      { status: 500 }
    );
  }
}

/**
 * PUT /api/admin/hero-style
 * Menyimpan gaya hero (admin + CSRF). Body: `{ style: 'stack' | 'spiral' }`.
 * Invalid → 400 tanpa menyentuh D1; sukses → revalidate `/` agar homepage
 * storefront langsung memakai gaya baru.
 */
export async function PUT(request: NextRequest) {
  try {
    const ownerDenied = requireOwnerMode();
    if (ownerDenied) return ownerDenied;

    const isValid = await validateAdminRequest(request);
    if (!isValid) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    const check = validateHeroStyle(body?.style);
    if (!check.valid || !check.value) {
      return NextResponse.json(
        { error: check.error || 'Gaya hero tidak valid.' },
        { status: 400 }
      );
    }

    const result = await updateHeroStyle(check.value);
    if (!result.success) {
      return NextResponse.json(
        { error: result.error || 'Gagal menyimpan gaya hero' },
        { status: 500 }
      );
    }

    revalidatePath('/');
    return NextResponse.json({
      success: true,
      style: result.style ?? check.value,
    });
  } catch (error: unknown) {
    console.error('PUT /api/admin/hero-style error:', error);
    return NextResponse.json(
      { error: 'Gagal menyimpan gaya hero' },
      { status: 500 }
    );
  }
}
