import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { validateAdminRequest } from '@/lib/auth';
import { requireOwnerMode } from '@/lib/ownerMode';
import {
  getHeroAppearance,
  updateHeroAppearance,
  validateHeroSpiral,
  validateHeroStyle,
  validateHeroTunnel,
} from '@/lib/services/heroStyleService';

/**
 * GET /api/admin/hero-style
 * Membaca gaya hero homepage storefront owner (`stack` | `spiral` | `tunnel`)
 * plus setting lorong spiral dan setting Warp Speed Picture Tunnel.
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

    const appearance = await getHeroAppearance();
    return NextResponse.json({
      success: true,
      style: appearance.style,
      spiral: appearance.spiral,
      tunnel: appearance.tunnel,
    });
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
 * Menyimpan gaya hero dan/atau setting lorong (admin + CSRF).
 * Body: `{ style?, spiral?, tunnel? }`.
 * Invalid → 400 tanpa menyentuh D1; sukses → revalidate `/`.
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
    if (!body || typeof body !== 'object') {
      return NextResponse.json(
        { error: 'Gaya hero tidak valid.' },
        { status: 400 }
      );
    }

    const hasStyle = Object.prototype.hasOwnProperty.call(body, 'style');
    const hasSpiral = Object.prototype.hasOwnProperty.call(body, 'spiral');
    const hasTunnel = Object.prototype.hasOwnProperty.call(body, 'tunnel');
    if (!hasStyle && !hasSpiral && !hasTunnel) {
      return NextResponse.json(
        { error: 'Tidak ada perubahan gaya hero.' },
        { status: 400 }
      );
    }

    if (hasStyle) {
      const check = validateHeroStyle(body.style);
      if (!check.valid || !check.value) {
        return NextResponse.json(
          { error: check.error || 'Gaya hero tidak valid.' },
          { status: 400 }
        );
      }
    }

    if (hasSpiral) {
      const check = validateHeroSpiral(body.spiral);
      if (!check.valid || !check.value) {
        return NextResponse.json(
          { error: check.error || 'Setting lorong tidak valid.' },
          { status: 400 }
        );
      }
    }

    if (hasTunnel) {
      const check = validateHeroTunnel(body.tunnel);
      if (!check.valid || !check.value) {
        return NextResponse.json(
          { error: check.error || 'Setting tunnel tidak valid.' },
          { status: 400 }
        );
      }
    }

    const result = await updateHeroAppearance({
      style: hasStyle ? body.style : undefined,
      spiral: hasSpiral ? body.spiral : undefined,
      tunnel: hasTunnel ? body.tunnel : undefined,
    });
    if (!result.success) {
      return NextResponse.json(
        { error: result.error || 'Gagal menyimpan gaya hero' },
        { status: 500 }
      );
    }

    revalidatePath('/');
    return NextResponse.json({
      success: true,
      style: result.style,
      spiral: result.spiral,
      tunnel: result.tunnel,
    });
  } catch (error: unknown) {
    console.error('PUT /api/admin/hero-style error:', error);
    return NextResponse.json(
      { error: 'Gagal menyimpan gaya hero' },
      { status: 500 }
    );
  }
}
