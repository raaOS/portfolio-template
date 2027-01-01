/**
 * Proteksi anti-spam checkout (v1.6.8):
 * 1. Verifikasi Cloudflare Turnstile server-side (fail-closed, batas 2048 char,
 *    verifikasi action === 'checkout' & hostname bila tersedia).
 * 2. Honeypot + batas waktu isi form minimum untuk menolak bot instan.
 * 3. Normalisasi nomor WhatsApp Indonesia (0062 / 620 / +62 / 08 / 8xx)
 *    agar batas rate-limit & pending aktif tidak bisa diakali variasi format.
 */

const TURNSTILE_VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const TURNSTILE_TIMEOUT_MS = 5000;
export const MAX_TURNSTILE_TOKEN_LENGTH = 2048;
export const MIN_CHECKOUT_FILL_MS = 2000;
export const MAX_ACTIVE_PENDING_PER_BUYER = 2;

export function normalizeWhatsappForLimit(raw: string): {
  canonical: string;
  local: string;
} {
  let digits = raw.replace(/\D/g, '');
  if (!digits) return { canonical: '', local: '' };

  // Samakan variasi prefix internasional & kesalahan ketik umum (+6208xx, 00628xx).
  if (digits.startsWith('0062')) {
    digits = digits.slice(2);
  }
  if (digits.startsWith('620')) {
    digits = `62${digits.slice(3)}`;
  }

  if (digits.startsWith('0')) {
    return {
      canonical: `62${digits.slice(1)}`,
      local: digits,
    };
  }
  if (digits.startsWith('62')) {
    return {
      canonical: digits,
      local: `0${digits.slice(2)}`,
    };
  }
  // Nomor HP Indonesia tanpa 0/62 (mis. 81234567890)
  if (digits.startsWith('8') && digits.length >= 9 && digits.length <= 13) {
    return {
      canonical: `62${digits}`,
      local: `0${digits}`,
    };
  }
  return {
    canonical: digits,
    local: digits,
  };
}

export function validateAntiSpamFields(body: Record<string, unknown>): {
  ok: boolean;
  status?: number;
  error?: string;
} {
  // Honeypot: tolak baik string terisi maupun tipe aneh (array/objek/angka).
  for (const key of ['mib_hp_code', 'website'] as const) {
    const trap = body[key];
    if (trap !== undefined && trap !== null) {
      if (typeof trap !== 'string' || trap.trim().length > 0) {
        return {
          ok: false,
          status: 400,
          error: 'Permintaan tidak dapat diproses.',
        };
      }
    }
  }

  // formElapsedMs wajib: bot yang menghilangkan field ini tidak boleh lolos.
  const elapsed = body.formElapsedMs;
  if (
    typeof elapsed !== 'number' ||
    !Number.isFinite(elapsed) ||
    elapsed < MIN_CHECKOUT_FILL_MS
  ) {
    return {
      ok: false,
      status: 429,
      error: 'Pengisian terlalu cepat. Mohon periksa kembali data Anda lalu kirim ulang.',
    };
  }

  return { ok: true };
}

export function isTurnstileEnforced(): boolean {
  return Boolean(process.env.TURNSTILE_SECRET_KEY?.trim());
}

function normalizeHostname(hostHeader?: string | null): string {
  if (!hostHeader) return '';
  return hostHeader.trim().toLowerCase().split(':')[0] ?? '';
}

export async function verifyTurnstileToken(
  token: unknown,
  remoteIp?: string,
  expectedHost?: string | null
): Promise<{ ok: boolean; error?: string }> {
  const secret = process.env.TURNSTILE_SECRET_KEY?.trim();
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim();
  if (!secret) {
    // Satu kunci tanpa pasangannya = konfigurasi rusak. Jangan fail-open.
    // Kedua kunci kosong tetap dilewati supaya checkout lokal/produksi yang
    // belum memasang Turnstile tidak mati total; pasang keduanya di storefront.
    if (siteKey) {
      return {
        ok: false,
        error: 'Verifikasi keamanan belum dikonfigurasi lengkap. Hubungi admin.',
      };
    }
    return { ok: true };
  }

  if (typeof token !== 'string') {
    return {
      ok: false,
      error: 'Verifikasi keamanan belum selesai. Tunggu sebentar atau muat ulang halaman.',
    };
  }

  const trimmed = token.trim();
  if (trimmed.length === 0 || trimmed.length > MAX_TURNSTILE_TOKEN_LENGTH) {
    return {
      ok: false,
      error: 'Token verifikasi keamanan tidak valid. Muat ulang halaman lalu coba lagi.',
    };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TURNSTILE_TIMEOUT_MS);

  try {
    const form = new URLSearchParams();
    form.set('secret', secret);
    form.set('response', trimmed);
    if (remoteIp && remoteIp !== 'unknown') {
      form.set('remoteip', remoteIp);
    }

    const res = await fetch(TURNSTILE_VERIFY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form.toString(),
      signal: controller.signal,
    });

    if (!res.ok) {
      return {
        ok: false,
        error: 'Layanan verifikasi keamanan sedang sibuk. Silakan coba lagi.',
      };
    }

    const data = (await res.json()) as {
      success?: boolean;
      action?: string;
      hostname?: string;
    };

    if (data.success !== true) {
      return {
        ok: false,
        error: 'Verifikasi keamanan gagal atau kedaluwarsa. Silakan ulangi.',
      };
    }

    // Wajib cocokkan action === 'checkout' agar token dari widget/halaman lain tidak bisa di-replay.
    if (data.action !== 'checkout') {
      return {
        ok: false,
        error: 'Token verifikasi keamanan tidak cocok. Muat ulang halaman lalu coba lagi.',
      };
    }

    // Cocokkan hostname bila request membawa Host header yang valid (cegah replay lintas domain).
    const expectedHostname = normalizeHostname(expectedHost);
    const actualHostname = normalizeHostname(data.hostname);
    if (expectedHostname && actualHostname && actualHostname !== expectedHostname) {
      return {
        ok: false,
        error: 'Asal verifikasi keamanan tidak sesuai. Muat ulang halaman lalu coba lagi.',
      };
    }

    return { ok: true };
  } catch {
    return {
      ok: false,
      error: 'Gagal menghubungi verifikasi keamanan. Periksa koneksi lalu coba lagi.',
    };
  } finally {
    clearTimeout(timeout);
  }
}
