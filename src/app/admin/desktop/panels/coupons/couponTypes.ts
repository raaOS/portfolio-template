// Tipe + helper tanggal/kupon untuk panel Kupon.
// Dipindah apa adanya dari `CouponsPanel.tsx`.

export interface CouponRow {
  id: string;
  code: string;
  kind: 'percent' | 'fixed';
  value: number;
  min_subtotal: number;
  max_discount: number | null;
  applies_to: string | null;
  starts_at: string | null;
  ends_at: string | null;
  max_redemptions: number | null;
  max_per_email: number | null;
  is_active: number;
  note: string | null;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
  redeemed_count: number;
  discount_total: number;
}

export interface CouponFormState {
  id: string | null;
  code: string;
  kind: 'percent' | 'fixed';
  value: string;
  minSubtotal: string;
  maxDiscount: string;
  maxRedemptions: string;
  maxPerEmail: string;
  startsAt: string;
  endsAt: string;
  note: string;
  isActive: boolean;
  appliesTo: string[];
}

export const EMPTY_COUPON_FORM: CouponFormState = {
  id: null,
  code: '',
  kind: 'percent',
  value: '10',
  minSubtotal: '',
  maxDiscount: '',
  maxRedemptions: '',
  maxPerEmail: '',
  startsAt: '',
  endsAt: '',
  note: '',
  isActive: true,
  appliesTo: [],
};

export function wibInputValue(iso: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const formatted = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
  return formatted.replace(' ', 'T');
}

export function wibInputToIso(value: string): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  const withSeconds = trimmed.length === 16 ? `${trimmed}:00` : trimmed;
  const withTz =
    withSeconds.includes('+') || withSeconds.endsWith('Z') ? withSeconds : `${withSeconds}+07:00`;
  const date = new Date(withTz);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export function formatWib(iso: string | null): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return `${date.toLocaleString('id-ID', {
    timeZone: 'Asia/Jakarta',
    dateStyle: 'medium',
    timeStyle: 'short',
  })} WIB`;
}

export function parseAppliesTo(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map((item) => String(item)) : [];
  } catch {
    return [];
  }
}

export function couponStatusLabel(coupon: CouponRow): { label: string; tone: string } {
  if (coupon.archived_at || coupon.is_active !== 1) {
    return { label: 'Arsip', tone: 'bg-gray-100 text-gray-600' };
  }
  const now = Date.now();
  if (coupon.starts_at && new Date(coupon.starts_at).getTime() > now) {
    return { label: 'Terjadwal', tone: 'bg-sky-100 text-sky-700' };
  }
  if (coupon.ends_at && new Date(coupon.ends_at).getTime() < now) {
    return { label: 'Berakhir', tone: 'bg-amber-100 text-amber-700' };
  }
  if (coupon.max_redemptions !== null && coupon.redeemed_count >= coupon.max_redemptions) {
    return { label: 'Kuota penuh', tone: 'bg-rose-100 text-rose-700' };
  }
  return { label: 'Aktif', tone: 'bg-emerald-100 text-emerald-700' };
}
