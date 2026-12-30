/**
 * Parser notifikasi QRIS merchant.
 * Nominal hanya diambil dari teks notifikasi; nama pengirim tidak dipakai.
 */

export const SHOPEE_PARTNER_PACKAGE = 'com.shopeepay.merchant.id';

const RUPIAH_PATTERN = /(?:rp\.?|idr)\s*([0-9]{1,3}(?:[.\s][0-9]{3})+|[0-9]{4,})/gi;

export function parseQrisNotificationAmount(rawText: string): number | null {
  const text = rawText.replace(/\u00a0/g, ' ').trim();
  if (!text) return null;

  const amounts = new Set<number>();
  for (const match of text.matchAll(RUPIAH_PATTERN)) {
    const digits = match[1].replace(/[.\s]/g, '');
    if (!/^\d+$/.test(digits)) continue;
    const amount = Number(digits);
    if (!Number.isInteger(amount) || amount < 1000 || amount > 10_000_000) continue;
    amounts.add(amount);
  }

  if (amounts.size !== 1) return null;
  return [...amounts][0] ?? null;
}

export function buildQrisDetectionFingerprint(input: {
  packageName: string;
  postedAt: string;
  title: string;
  text: string;
}): string {
  return [input.packageName, input.postedAt, input.title, input.text].join('\u001f');
}
