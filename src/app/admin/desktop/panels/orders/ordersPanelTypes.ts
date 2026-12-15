// Tipe, konstanta, dan formatter untuk panel Pesanan.
// Dipindah apa adanya dari `OrdersPanel.tsx`.

export type OrderStatus =
  | 'pending_payment'
  | 'waiting_verification'
  | 'activating'
  | 'activated'
  | 'canceled'
  | 'expired'
  | 'failed';

/** Field yang ditampilkan saja — `access_token_hash` sengaja TIDAK dideklarasikan. */
export interface OrderItem {
  id: string;
  desired_slug: string;
  buyer_name: string;
  buyer_email: string;
  buyer_whatsapp: string;
  amount: number;
  /** Rincian harga (v1.3.93): subtotal sebelum diskon. */
  subtotal?: number | null;
  /** Diskon bundel ATAU kupon — tidak pernah ditumpuk. */
  discount_total?: number | null;
  coupon_code?: string | null;
  status: OrderStatus;
  template_id?: string | null;
  payment_proof_url?: string | null;
  cancel_reason?: string | null;
  /** Diisi portal onboarding setelah deploy sukses; `activated` tanpa ini = belum online. */
  site_url?: string | null;
  provisioned_at?: string | null;
  expires_at: string;
  created_at: string;
  updated_at: string;
}

export interface OrdersListPayload {
  success: boolean;
  orders?: OrderItem[];
  page?: number;
  limit?: number;
  hasMore?: boolean;
  total?: number;
  error?: string;
}

export interface OrderActionPayload {
  success: boolean;
  message?: string;
  error?: string;
}

export interface CreateOrderFormState {
  buyerName: string;
  buyerEmail: string;
  buyerWhatsapp: string;
  desiredSlug: string;
  /** v1.3.93: satu order boleh berisi beberapa template (satu tagihan QRIS). */
  templateIds: string[];
  couponCode: string;
}

export interface CreatedOrderLink {
  orderId: string;
  url: string;
  amount: number;
}

export const PAGE_LIMIT = 10;

export const STATUS_OPTIONS: Array<{ value: OrderStatus | 'all'; label: string }> = [
  { value: 'all', label: 'Semua Status' },
  { value: 'pending_payment', label: 'Menunggu Pembayaran' },
  { value: 'waiting_verification', label: 'Menunggu Verifikasi' },
  { value: 'activating', label: 'Aktivasi' },
  { value: 'activated', label: 'Aktif' },
  { value: 'canceled', label: 'Dibatalkan' },
  { value: 'expired', label: 'Kedaluwarsa' },
  { value: 'failed', label: 'Gagal' },
];

export const STATUS_BADGE: Record<OrderStatus, string> = {
  pending_payment: 'bg-amber-50 text-amber-700 border-amber-200',
  waiting_verification: 'bg-blue-50 text-blue-700 border-blue-200',
  activating: 'bg-violet-50 text-violet-700 border-violet-200',
  activated: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  canceled: 'bg-gray-100 text-gray-600 border-gray-200',
  expired: 'bg-orange-50 text-orange-700 border-orange-200',
  failed: 'bg-red-50 text-red-700 border-red-200',
};

export const STATUS_LABEL: Record<OrderStatus, string> = {
  pending_payment: 'Menunggu Pembayaran',
  waiting_verification: 'Menunggu Verifikasi',
  activating: 'Aktivasi',
  activated: 'Aktif',
  canceled: 'Dibatalkan',
  expired: 'Kedaluwarsa',
  failed: 'Gagal',
};

export const TEMPLATE_LABEL: Record<string, string> = {
  'spatial-gallery': '3D Spatial Gallery',
  'infinite-canvas': 'Infinite Canvas',
};

export function formatTemplateName(templateId?: string | null): string {
  if (!templateId) return 'macOS Desktop';
  return TEMPLATE_LABEL[templateId] ?? 'macOS Desktop';
}

const rupiahFormatter = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});

export function formatRupiah(amount: number) {
  return rupiahFormatter.format(Number.isFinite(amount) ? amount : 0);
}

export function formatDate(value?: string | null) {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  return date.toLocaleString('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}
