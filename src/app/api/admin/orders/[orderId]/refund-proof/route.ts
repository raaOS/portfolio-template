import { NextRequest, NextResponse } from 'next/server';
import { validateAdminRequest } from '@/lib/auth';
import { requireOwnerMode } from '@/lib/ownerMode';
import { bootstrapD1Schema, queryD1 } from '@/lib/cloudflareD1';
import { saveRefundProof } from '@/lib/services/orderService';
import {
  deleteFromR2,
  getR2Object,
  isR2StorageConfigured,
  listR2ObjectKeys,
  uploadToR2,
} from '@/lib/r2Storage';
import { nextOrderProofKey } from '@/lib/billing/orderProofName';
import { mediaDisabled } from '@/lib/api-response';
import { enforceRequestRateLimit } from '@/lib/security/request';

const ALLOWED_IMAGE_TYPES = new Map<string, string>([
  ['image/jpeg', 'jpeg'],
  ['image/png', 'png'],
  ['image/webp', 'webp'],
]);
const MAX_PROOF_IMAGE_BYTES = 5 * 1024 * 1024;

function toWebStream(body: unknown): ReadableStream | null {
  if (!body) return null;
  if (typeof (body as { transformToWebStream?: unknown }).transformToWebStream === 'function') {
    return (body as { transformToWebStream: () => ReadableStream }).transformToWebStream();
  }
  return body as ReadableStream;
}

function refundProofKey(url: string, orderId: string): string | null {
  const marker = `orders/${orderId}/`;
  const index = url.indexOf(marker);
  if (index < 0) return null;
  const key = url.slice(index);
  if (key.includes('..') || key.includes('\\')) return null;
  return key;
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ orderId: string }> }
) {
  try {
    const ownerDenied = requireOwnerMode();
    if (ownerDenied) return ownerDenied;
    if (!(await validateAdminRequest(request, { checkCsrf: false }))) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { orderId } = await params;
    await bootstrapD1Schema();
    const rows = await queryD1<{ refund_proof_url?: string | null }>(
      'SELECT refund_proof_url FROM orders WHERE id = ?',
      [orderId]
    );
    const proofUrl = rows[0]?.refund_proof_url?.trim() || '';
    if (!proofUrl) {
      return NextResponse.json({ error: 'Bukti refund belum ada' }, { status: 404 });
    }
    const key = refundProofKey(proofUrl, orderId);
    if (!key) {
      return NextResponse.json({ error: 'URL bukti refund tidak valid' }, { status: 400 });
    }
    if (!isR2StorageConfigured()) {
      return NextResponse.json({ error: 'Cloudflare R2 is not configured' }, { status: 503 });
    }

    const object = await getR2Object(key);
    const fileName = key.split('/').pop() || `refund_${orderId}.jpg`;
    return new NextResponse(toWebStream(object.Body), {
      status: 200,
      headers: {
        'content-type': object.ContentType || 'application/octet-stream',
        'cache-control': 'private, no-store',
        'content-disposition': `inline; filename="${fileName}"`,
        'x-content-type-options': 'nosniff',
      },
    });
  } catch (error) {
    console.error('[refund-proof GET]', error);
    return NextResponse.json({ error: 'Gagal menampilkan bukti refund' }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ orderId: string }> }
) {
  try {
    const ownerDenied = requireOwnerMode();
    if (ownerDenied) return ownerDenied;
    if (!(await validateAdminRequest(request))) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const rateLimit = await enforceRequestRateLimit(request, 'admin_refund_proof', 10, 60_000, 300_000);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: 'Terlalu banyak permintaan. Silakan coba lagi beberapa saat.' },
        { status: 429 }
      );
    }

    const { orderId } = await params;
    let formData: FormData;
    try {
      formData = await request.formData();
    } catch {
      return NextResponse.json({ error: 'Payload multipart tidak valid' }, { status: 400 });
    }

    const file = formData.get('file');
    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'File bukti refund wajib dilampirkan' }, { status: 400 });
    }
    const extension = ALLOWED_IMAGE_TYPES.get(file.type);
    if (!extension) {
      return NextResponse.json({ error: 'Format bukti harus JPG, PNG, atau WebP' }, { status: 400 });
    }
    if (file.size > MAX_PROOF_IMAGE_BYTES) {
      return NextResponse.json({ error: 'Ukuran bukti maksimal 5 MB' }, { status: 413 });
    }
    if (!isR2StorageConfigured()) return mediaDisabled();

    await bootstrapD1Schema();
    const existingKeys = await listR2ObjectKeys({ prefix: `orders/${orderId}/` }).catch(() => []);
    const key = nextOrderProofKey(orderId, 'refund', extension, existingKeys);
    const buffer = new Uint8Array(await file.arrayBuffer());

    let uploaded: { key: string; url: string } | null = null;
    try {
      uploaded = await uploadToR2({
        key,
        body: buffer,
        contentType: file.type,
        cacheControl: 'private, no-store',
      });
    } catch (err) {
      console.error('[refund-proof POST] upload failed', err);
      return NextResponse.json({ error: 'Gagal menyimpan bukti refund' }, { status: 500 });
    }
    if (!uploaded?.url) {
      return NextResponse.json({ error: 'Penyimpanan media belum dikonfigurasi' }, { status: 503 });
    }

    const result = await saveRefundProof(orderId, uploaded.url);
    if (!result.success) {
      deleteFromR2(uploaded.key).catch((cleanupErr) =>
        console.error('[refund-proof POST] cleanup failed', cleanupErr)
      );
      return NextResponse.json({ error: result.message }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      message: result.message,
      proofUrl: uploaded.url,
    });
  } catch (error) {
    console.error('[refund-proof POST]', error);
    return NextResponse.json({ error: 'Gagal mengunggah bukti refund' }, { status: 500 });
  }
}
