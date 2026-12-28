import { NextRequest, NextResponse } from 'next/server';
import {
  expireOrderIfStale,
  uploadPaymentProof,
  validateOrderForProofUpload,
  verifyOrderAccessToken,
} from '@/lib/services/orderService';
import { bootstrapD1Schema } from '@/lib/cloudflareD1';
import { validateAdminRequest } from '@/lib/auth';
import { getPublicBaseUrl } from '@/lib/constants';
import { enforceRequestRateLimit } from '@/lib/security/request';
import { uploadToR2, isR2StorageConfigured, deleteFromR2, listR2ObjectKeys } from '@/lib/r2Storage';
import { nextOrderProofKey } from '@/lib/billing/orderProofName';
import { mediaDisabled } from '@/lib/api-response';

/**
 * POST /api/billing/orders/[orderId]/proof-upload
 *
 * Upload bukti bayar sebagai file (multipart/form-data) dari halaman order
 * pembeli. Menggantikan kebutuhan "paste URL" yang menyulitkan pembeli
 * non-teknis (sumber human error utama). File disimpan di R2 di bawah prefix
 * `orders/{orderId}/`, lalu order dipindahkan ke `waiting_verification`
 * melalui service yang sama dengan jalur URL (termasuk guard late-payment).
 */

export const maxDuration = 30;

const ALLOWED_IMAGE_TYPES = new Map<string, string>([
  ['image/jpeg', 'jpeg'],
  ['image/png', 'png'],
  ['image/webp', 'webp'],
]);
const MAX_PROOF_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ orderId: string }> }
) {
  try {
    const { orderId } = await params;

    const rateLimit = await enforceRequestRateLimit(request, 'billing_proof_file', 5, 60_000, 300_000);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: 'Terlalu banyak permintaan. Silakan coba lagi beberapa saat.', retryAfter: rateLimit.retryAfter },
        { status: 429 }
      );
    }

    const isAdmin = await validateAdminRequest(request, { checkCsrf: false });

    let formData: FormData;
    try {
      formData = await request.formData();
    } catch {
      return NextResponse.json({ error: 'Payload multipart tidak valid' }, { status: 400 });
    }

    const token = (formData.get('token') as string | null) || '';
    if (!isAdmin && !(token && (await verifyOrderAccessToken(orderId, token)))) {
      return NextResponse.json({ error: 'Token akses tidak valid' }, { status: 401 });
    }

    const termsAcceptedRaw = formData.get('termsAccepted');
    const hasTermsAccepted = termsAcceptedRaw === 'true' || termsAcceptedRaw === '1';
    const termsAcceptedAt = hasTermsAccepted ? new Date().toISOString() : null;

    const file = formData.get('file');
    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'File bukti wajib dilampirkan' }, { status: 400 });
    }

    const extension = ALLOWED_IMAGE_TYPES.get(file.type);
    if (!extension) {
      return NextResponse.json(
        { error: 'Format bukti harus berupa gambar (JPG, PNG, atau WebP)' },
        { status: 400 }
      );
    }

    if (file.size > MAX_PROOF_IMAGE_BYTES) {
      return NextResponse.json({ error: 'Ukuran bukti maksimal 5 MB' }, { status: 413 });
    }

    await bootstrapD1Schema();
    await expireOrderIfStale(orderId);
    const eligibility = await validateOrderForProofUpload(orderId, {
      requireTermsAccepted: !isAdmin,
      hasTermsAccepted,
    });
    if (!eligibility.allowed) {
      return NextResponse.json(
        { error: eligibility.error || 'Pesanan tidak dapat mengunggah bukti bayar' },
        { status: eligibility.statusCode || 400 }
      );
    }

    // Deferred R2 (v1.3.78): cek sebelum upload supaya pesan 503 konsisten
    // (dulu jatuh ke 500 generik lewat catch karena uploadToR2 melempar).
    if (!isR2StorageConfigured()) {
      return mediaDisabled();
    }

    const buffer = new Uint8Array(await file.arrayBuffer());
    const existingKeys = await listR2ObjectKeys({ prefix: `orders/${orderId}/` }).catch(() => []);
    const key = nextOrderProofKey(orderId, 'pembayaran', extension, existingKeys);

    let uploaded: { key: string; url: string } | null = null;
    try {
      uploaded = await uploadToR2({
        key,
        body: buffer,
        contentType: file.type,
        cacheControl: 'private, no-store',
      });
    } catch (err) {
      console.error('[proof-upload] uploadToR2 failed:', err);
      return NextResponse.json({ error: 'Gagal menyimpan bukti. Silakan coba lagi.' }, { status: 500 });
    }
    if (!uploaded?.url) {
      return NextResponse.json(
        { error: 'Penyimpanan media belum dikonfigurasi. Silakan upload via URL atau hubungi admin.' },
        { status: 503 }
      );
    }

    const result = await uploadPaymentProof(
      orderId,
      uploaded.url,
      {
        TELEGRAM_BOT_TOKEN: process.env.TELEGRAM_BOT_TOKEN,
        TELEGRAM_ADMIN_CHAT_ID: process.env.TELEGRAM_ADMIN_CHAT_ID,
        APP_BASE_URL: getPublicBaseUrl(),
      },
      {
        termsAcceptedAt,
        requireTermsAccepted: !isAdmin,
      }
    );

    if (!result.success) {
      // PM8 (audit 2026-12-10): file sudah terunggah ke R2 tapi order
      // ditolak (mis. late-payment bentrok nominal/slug) → objek PII yatim
      // menumpuk selamanya. Hapus sebelum membalas error (best-effort).
      deleteFromR2(uploaded.key).catch((cleanupErr) =>
        console.error('[proof-upload] Gagal hapus objek bukti yatim:', cleanupErr)
      );
      return NextResponse.json({ error: result.error || 'Gagal memproses bukti bayar' }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      message: 'Bukti pembayaran berhasil diunggah dan sedang dalam verifikasi admin.',
      proofUrl: uploaded.url,
    });
  } catch (error: unknown) {
    console.error('[proof-upload] Error:', error);
    return NextResponse.json({ error: 'Terjadi kesalahan saat mengunggah bukti bayar' }, { status: 500 });
  }
}