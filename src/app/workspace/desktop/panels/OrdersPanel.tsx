'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Globe,
  Link2,
  Plus,
  MessageCircle,
  Receipt,
  RefreshCw,
  RotateCcw,
  Search,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import { useAdminAuth } from '@/hooks/useAdminAuth';
import { useToast } from '@/contexts/ToastContext';
import { useConfirm } from '@/components/admin/ConfirmDialog';
import SmoothSelect from '@/components/ui/SmoothSelect';
import { getWritableCsrfToken } from '@/lib/security/client-csrf';
import { getTemplate, TEMPLATES } from '@/lib/templates/registry';
import QuietDisclosure from '@/components/admin/QuietDisclosure';
import { buildWhatsAppLink } from '@/utils/whatsappLink';

const ORDERABLE_TEMPLATES = TEMPLATES.filter((t) => t.orderable !== false);

type OrderStatus =
  | 'pending_payment'
  | 'waiting_verification'
  | 'activating'
  | 'activated'
  | 'canceled'
  | 'expired'
  | 'failed';

/** Field yang ditampilkan saja — `access_token_hash` sengaja TIDAK dideklarasikan. */
interface OrderItem {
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
  qris_detected_at?: string | null;
  is_test?: number | null;
  cancel_reason?: string | null;
  refund_required?: number | null;
  refund_proof_url?: string | null;
  refunded_at?: string | null;
  /** Diisi portal onboarding setelah deploy sukses; `activated` tanpa ini = belum online. */
  site_url?: string | null;
  provisioned_at?: string | null;
  expires_at: string;
  created_at: string;
  updated_at: string;
  items?: Array<{
    template_id: string;
    template_name: string | null;
  }>;
}

interface OrdersListPayload {
  success: boolean;
  orders?: OrderItem[];
  page?: number;
  limit?: number;
  hasMore?: boolean;
  total?: number;
  error?: string;
}

interface OrderActionPayload {
  success: boolean;
  message?: string;
  error?: string;
}

const PAGE_LIMIT = 10;

type OrderStatusFilter = OrderStatus | 'all' | 'refund_pending';

const STATUS_OPTIONS: Array<{ value: OrderStatusFilter; label: string }> = [
  { value: 'all', label: 'Semua Status' },
  { value: 'pending_payment', label: 'Menunggu Pembayaran' },
  { value: 'waiting_verification', label: 'Menunggu Verifikasi' },
  { value: 'activating', label: 'Aktivasi' },
  { value: 'activated', label: 'Aktif' },
  { value: 'canceled', label: 'Dibatalkan' },
  { value: 'refund_pending', label: 'Refund belum selesai' },
  { value: 'expired', label: 'Kedaluwarsa' },
  { value: 'failed', label: 'Gagal' },
];

const STATUS_BADGE: Record<OrderStatus, string> = {
  pending_payment: 'bg-amber-50 text-amber-700 border-amber-200',
  waiting_verification: 'bg-blue-50 text-blue-700 border-blue-200',
  activating: 'bg-violet-50 text-violet-700 border-violet-200',
  activated: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  canceled: 'bg-gray-100 text-gray-600 border-gray-200',
  expired: 'bg-orange-50 text-orange-700 border-orange-200',
  failed: 'bg-red-50 text-red-700 border-red-200',
};

const STATUS_LABEL: Record<OrderStatus, string> = {
  pending_payment: 'Menunggu Pembayaran',
  waiting_verification: 'Menunggu Verifikasi',
  activating: 'Aktivasi',
  activated: 'Aktif',
  canceled: 'Dibatalkan',
  expired: 'Kedaluwarsa',
  failed: 'Gagal',
};

const rupiahFormatter = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});

function formatRupiah(amount: number) {
  return rupiahFormatter.format(Number.isFinite(amount) ? amount : 0);
}

function formatDate(value?: string | null) {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  return date.toLocaleString('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function addDaysIso(value: string | null | undefined, days: number): string | null {
  if (!value) return null;
  const ms = new Date(value).getTime();
  if (!Number.isFinite(ms)) return null;
  return new Date(ms + days * 24 * 60 * 60 * 1000).toISOString();
}

export default function OrdersPanel() {
  const { csrfToken, isAdmin, isLoading: authLoading } = useAdminAuth();
  const { confirm, prompt } = useConfirm();
  const { showSuccess, showError } = useToast();

  const [orders, setOrders] = useState<OrderItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState<OrderStatusFilter>('all');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const requestIdRef = useRef(0);

  // Alur B (chat-first): form buat order dari panel + link checkout hasil
  // pembuatan (hanya tampil sekali — token mentah tidak disimpan di server).
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [showTestForm, setShowTestForm] = useState(false);
  const [testAmount, setTestAmount] = useState('1000');
  const [isCreatingTest, setIsCreatingTest] = useState(false);
  const [createForm, setCreateForm] = useState({
    buyerName: '',
    buyerEmail: '',
    buyerWhatsapp: '',
    desiredSlug: '',
    // v1.3.93: satu order boleh berisi beberapa template (satu tagihan QRIS).
    templateIds: [ORDERABLE_TEMPLATES[0]?.id ?? 'os-desktop'] as string[],
    couponCode: '',
  });
  const [isCreating, setIsCreating] = useState(false);
  const [createdLink, setCreatedLink] = useState<{
    orderId: string;
    url: string;
    amount: number;
    isTest?: boolean;
  } | null>(null);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_LIMIT));

  const loadOrders = useCallback(async () => {
    if (authLoading) return;
    if (!isAdmin) {
      abortControllerRef.current?.abort();
      setIsLoading(false);
      return;
    }

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;
    const requestId = ++requestIdRef.current;

    setIsLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ page: String(page), limit: String(PAGE_LIMIT) });
      if (search) params.set('search', search);
      if (statusFilter !== 'all') params.set('status', statusFilter);

      const res = await fetch(`/api/admin/orders?${params.toString()}`, {
        credentials: 'include',
        signal: controller.signal,
      });
      const payload = (await res.json()) as OrdersListPayload;
      if (controller.signal.aborted || requestId !== requestIdRef.current) return;
      if (!res.ok || !payload.success) {
        throw new Error(payload.error || `HTTP ${res.status}`);
      }
      setOrders(payload.orders ?? []);
      setTotal(payload.total ?? 0);
    } catch (err) {
      if ((err as Error)?.name === 'AbortError' || requestId !== requestIdRef.current) return;
      console.error('[OrdersPanel] Gagal memuat order:', err);
      setError(err instanceof Error ? err.message : 'Gagal memuat daftar order. Coba segarkan.');
    } finally {
      if (requestId === requestIdRef.current && !controller.signal.aborted) {
        setIsLoading(false);
      }
    }
  }, [authLoading, isAdmin, page, search, statusFilter]);

  // Load awal ditunda ke macrotask berikutnya agar tidak memanggil setState
  // secara sinkron di dalam effect (rule react-hooks/set-state-in-effect).
  useEffect(() => {
    const timer = window.setTimeout(() => void loadOrders(), 0);
    return () => {
      window.clearTimeout(timer);
      abortControllerRef.current?.abort();
    };
  }, [loadOrders]);

  const runAction = async (
    order: OrderItem,
    action: 'activate' | 'cancel' | 'reopen'
  ): Promise<void> => {
    const body: Record<string, unknown> = { orderId: order.id, action };

    if (action === 'activate') {
      const isExpired = order.status === 'expired';
      const ok = await confirm({
        title: isExpired ? 'Aktifkan order kedaluwarsa?' : 'Aktifkan order ini?',
        message: isExpired
          ? `Order ${order.id} berstatus kedaluwarsa dan akan diproses aktivasi telat (allowExpired). Pastikan mutasi pembayaran sudah dicek manual.`
          : `Order ${order.id} akan diproses aktivasi dan email "website sedang disiapkan" dikirim ke pembeli. Pastikan mutasi pembayaran sudah dicek manual.`,
        confirmText: 'Aktifkan',
        cancelText: 'Batal',
        tone: 'warning',
      });
      if (!ok) return;
      if (isExpired) body.allowExpired = true;
    }

    if (action === 'cancel') {
      const holdProof =
        order.status === 'waiting_verification' ||
        Boolean(order.payment_proof_url?.trim()) ||
        Boolean(order.qris_detected_at?.trim());
      const reason = await prompt({
        title: `Batalkan order ${order.id}?`,
        message: holdProof
          ? 'Uang tidak dikembalikan otomatis. Bukti bayar ditahan sampai refund selesai. Alasan wajib diisi untuk audit.'
          : 'Belum ada jejak bayar. Bukti akan dihapus jika ada. Alasan wajib diisi untuk audit.',
        placeholder: 'Contoh: bukti bayar tidak valid / mutasi tidak ditemukan',
        confirmText: 'Batalkan Order',
        cancelText: 'Kembali',
        tone: 'danger',
        required: true,
      });
      if (reason === null) return;
      body.cancelReason = reason;
    }

    if (action === 'reopen') {
      const hasProof = Boolean(order.payment_proof_url?.trim());
      const ok = await confirm({
        title: 'Buka kembali order?',
        message: hasProof
          ? `Order ${order.id} akan kembali ke antrean verifikasi (batas verifikasi 7 hari) dan siap diaktifkan.`
          : `Order ${order.id} akan kembali ke antrean verifikasi (batas 7 hari). Bukti bayar lama sudah terhapus — minta pembeli unggah ulang atau cek mutasi manual sebelum aktivasi.`,
        confirmText: 'Buka Kembali',
        cancelText: 'Kembali',
        tone: 'warning',
      });
      if (!ok) return;
    }

    setBusyId(order.id);
    setError('');
    try {
      const res = await fetch('/api/admin/orders', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'x-csrf-token': getWritableCsrfToken(csrfToken),
        },
        body: JSON.stringify(body),
      });
      const payload = (await res.json()) as OrderActionPayload;
      if (!res.ok || !payload.success) {
        throw new Error(payload.error || 'Gagal memproses order');
      }
      showSuccess(payload.message || 'Order berhasil diperbarui');
      await loadOrders();
    } catch (err) {
      console.error('[OrdersPanel] Aksi order gagal:', err);
      const message = err instanceof Error ? err.message : 'Gagal memproses order';
      setError(message);
      showError(message);
    } finally {
      setBusyId(null);
    }
  };

  const uploadRefundProof = async (order: OrderItem, file: File): Promise<void> => {
    setBusyId(order.id);
    setError('');
    try {
      const form = new FormData();
      form.append('file', file);
      const res = await fetch(`/api/admin/orders/${order.id}/refund-proof`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'x-csrf-token': getWritableCsrfToken(csrfToken),
        },
        body: form,
      });
      const payload = (await res.json()) as OrderActionPayload;
      if (!res.ok || !payload.success) {
        throw new Error(payload.error || 'Gagal mengunggah bukti refund');
      }
      showSuccess(payload.message || 'Bukti refund tersimpan');
      await loadOrders();
    } catch (err) {
      console.error('[OrdersPanel] Unggah bukti refund gagal:', err);
      const message = err instanceof Error ? err.message : 'Gagal mengunggah bukti refund';
      setError(message);
      showError(message);
    } finally {
      setBusyId(null);
    }
  };

  /**
   * Pilih/buang template pada form "Buat Pesanan". Minimal satu harus tetap
   * terpilih — order tanpa template tidak bisa di-provision.
   */
  const toggleCreateTemplate = (templateId: string) => {
    setCreateForm((prev) => {
      if (prev.templateIds.includes(templateId)) {
        if (prev.templateIds.length === 1) return prev;
        return { ...prev, templateIds: prev.templateIds.filter((id) => id !== templateId) };
      }
      return { ...prev, templateIds: [...prev.templateIds, templateId] };
    });
  };

  const submitCreateOrder = async (event: React.FormEvent): Promise<void> => {
    event.preventDefault();
    if (isCreating) return;

    setIsCreating(true);
    setError('');
    try {
      const res = await fetch('/api/admin/orders', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'x-csrf-token': getWritableCsrfToken(csrfToken),
        },
        body: JSON.stringify({
          action: 'create',
          buyerName: createForm.buyerName.trim(),
          buyerEmail: createForm.buyerEmail.trim(),
          buyerWhatsapp: createForm.buyerWhatsapp.trim(),
          desiredSlug: createForm.desiredSlug.trim() || undefined,
          templateIds: createForm.templateIds,
          couponCode: createForm.couponCode.trim() || undefined,
        }),
      });
      const payload = (await res.json()) as OrderActionPayload & {
        order?: OrderItem;
        checkoutUrl?: string;
      };
      if (!res.ok || !payload.success || !payload.order) {
        throw new Error(payload.error || 'Gagal membuat order');
      }

      showSuccess(payload.message || `Order ${payload.order.id} dibuat`);
      setCreateForm({
        buyerName: '',
        buyerEmail: '',
        buyerWhatsapp: '',
        desiredSlug: '',
        templateIds: [ORDERABLE_TEMPLATES[0]?.id ?? 'os-desktop'],
        couponCode: '',
      });
      // Link checkout hanya bisa ditampilkan sekali (token tidak disimpan mentah
      // di server) — tampilkan di kotak salin, jangan ditutup sembarangan.
      setCreatedLink({
        orderId: payload.order.id,
        url: payload.checkoutUrl || '',
        amount: payload.order.amount,
        isTest: false,
      });
      setShowCreateForm(false);
      setPage(1);
      await loadOrders();
    } catch (err) {
      console.error('[OrdersPanel] Buat order gagal:', err);
      const message = err instanceof Error ? err.message : 'Gagal membuat order';
      setError(message);
      showError(message);
    } finally {
      setIsCreating(false);
    }
  };

  const submitCreateTestOrder = async (event: React.FormEvent): Promise<void> => {
    event.preventDefault();
    if (isCreatingTest) return;

    const amount = Number(testAmount);
    setIsCreatingTest(true);
    setError('');
    try {
      const res = await fetch('/api/admin/orders', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'x-csrf-token': getWritableCsrfToken(csrfToken),
        },
        body: JSON.stringify({
          action: 'create_test',
          amount,
        }),
      });
      const payload = (await res.json()) as OrderActionPayload & {
        order?: OrderItem;
        checkoutUrl?: string;
      };
      if (!res.ok || !payload.success || !payload.order) {
        throw new Error(payload.error || 'Gagal membuat order tes');
      }

      showSuccess(payload.message || `Order tes ${payload.order.id} dibuat`);
      setCreatedLink({
        orderId: payload.order.id,
        url: payload.checkoutUrl || '',
        amount: payload.order.amount,
        isTest: true,
      });
      setShowTestForm(false);
      setPage(1);
      await loadOrders();
    } catch (err) {
      console.error('[OrdersPanel] Buat order tes gagal:', err);
      const message = err instanceof Error ? err.message : 'Gagal membuat order tes';
      setError(message);
      showError(message);
    } finally {
      setIsCreatingTest(false);
    }
  };

  const copyCheckoutLink = async (): Promise<void> => {
    if (!createdLink?.url) return;
    try {
      await navigator.clipboard.writeText(createdLink.url);
      showSuccess('Link checkout disalin');
    } catch {
      showError('Gagal menyalin — salin manual dari kotak di bawah');
    }
  };

  const applySearch = (event: React.FormEvent) => {
    event.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  };

  const changeStatus = (value: OrderStatusFilter) => {
    setPage(1);
    setStatusFilter(value);
  };

  const goToPage = (nextPage: number) => {
    if (nextPage < 1 || nextPage > totalPages || nextPage === page) return;
    setPage(nextPage);
  };

  const isBusy = busyId !== null;
  const showSkeleton = isLoading && orders.length === 0;

  return (
    <div className="flex h-full flex-col">
      {/* Toolbar: search + filter status + refresh */}
      <div className="shrink-0 border-b border-gray-100 bg-gray-50/50 px-6 py-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <form onSubmit={applySearch} className="flex items-center gap-2">
            <div className="relative">
              <Search
                size={14}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <input
                type="search"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Cari id, slug, nama, email, refund…"
                aria-label="Cari order"
                className="w-56 rounded-lg border border-gray-200 bg-white py-1.5 pl-8 pr-3 text-sm outline-none transition-colors focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
              />
            </div>
            <button
              type="submit"
              className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 shadow-sm transition-colors hover:bg-gray-50"
            >
              Cari
            </button>
            {search && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput('');
                  setSearch('');
                  setPage(1);
                }}
                className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-500 shadow-sm transition-colors hover:bg-gray-50"
              >
                Reset
              </button>
            )}
          </form>

          <div className="flex items-center gap-2">
            <SmoothSelect
              size="sm"
              ariaLabel="Filter status order"
              minMenuWidth={190}
              value={statusFilter}
              options={STATUS_OPTIONS}
              onChange={(nextStatus) => changeStatus(nextStatus as OrderStatusFilter)}
              className="w-44"
            />
            <button
              type="button"
              onClick={() => void loadOrders()}
              disabled={isLoading}
              className="flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 shadow-sm transition-colors hover:bg-gray-50 disabled:opacity-50"
            >
              <RefreshCw size={14} className={isLoading ? 'animate-spin' : ''} />
              Segarkan
            </button>
            <button
              type="button"
              onClick={() => {
                setShowTestForm((value) => !value);
                setShowCreateForm(false);
              }}
              className="flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 shadow-sm transition-colors hover:bg-gray-50"
            >
              Buat order tes
            </button>
            <button
              type="button"
              onClick={() => {
                setShowCreateForm((value) => !value);
                setShowTestForm(false);
              }}
              className="flex items-center gap-2 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white shadow-sm transition-colors hover:bg-blue-700"
            >
              <Plus size={14} />
              Buat Pesanan
            </button>
          </div>
        </div>
        <p className="mt-2 text-xs text-gray-400">
          {isLoading && orders.length > 0
            ? 'Memperbarui…'
            : `${orders.length} order ditampilkan · ${total} total`}
        </p>
      </div>

      {showTestForm && (
        <form
          onSubmit={submitCreateTestOrder}
          className="shrink-0 border-b border-gray-100 bg-gray-50 px-6 py-4"
        >
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-gray-800">Buat order tes QRIS</p>
            <button
              type="button"
              onClick={() => setShowTestForm(false)}
              aria-label="Tutup form order tes"
              className="rounded-lg p-1 text-gray-400 transition-colors hover:bg-white hover:text-gray-600"
            >
              <X size={16} />
            </button>
          </div>
          <p className="mt-1 text-xs text-gray-500">
            Harga jual publik tidak berubah. Server menambah kode unik. Bayar total yang muncul, cek deteksi, lalu batalkan. Jangan aktifkan.
          </p>
          <div className="mt-3 flex flex-wrap items-end gap-3">
            <label className="block text-xs text-gray-600">
              Nominal dasar tes
              <input
                required
                type="number"
                min={1000}
                max={10000}
                step={1}
                inputMode="numeric"
                value={testAmount}
                onChange={(event) => setTestAmount(event.target.value)}
                className="mt-1 w-40 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-sm text-gray-800 outline-none transition-colors focus:border-blue-500"
              />
            </label>
            <button
              type="submit"
              disabled={isCreatingTest}
              className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-blue-700 disabled:opacity-50"
            >
              {isCreatingTest ? 'Membuat…' : 'Buat order tes'}
            </button>
          </div>
        </form>
      )}

      {/* Alur B: buat order dari panel (chat-first) + kotak link checkout */}
      {showCreateForm && (
        <form
          onSubmit={submitCreateOrder}
          className="shrink-0 border-b border-gray-100 bg-blue-50/40 px-6 py-4"
        >
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-gray-800">Buat Pesanan Baru (Alur Chat)</p>
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              aria-label="Tutup form buat pesanan"
              className="rounded-lg p-1 text-gray-400 transition-colors hover:bg-white hover:text-gray-600"
            >
              <X size={16} />
            </button>
          </div>
          <p
            className="mt-1 text-xs text-gray-500"
            title="Setelah deal di WhatsApp: isi data pembeli, salin link checkout, kirim ke pembeli. Link hanya tampil satu kali."
          >
            Isi data pembeli, lalu salin link checkout.
          </p>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <label className="block text-xs text-gray-600">
              Nama pembeli *
              <input
                required
                value={createForm.buyerName}
                onChange={(event) => setCreateForm((prev) => ({ ...prev, buyerName: event.target.value }))}
                placeholder="Budi Santoso"
                className="mt-1 w-full rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-sm text-gray-800 outline-none transition-colors focus:border-blue-500"
              />
            </label>
            <label className="block text-xs text-gray-600">
              Email pembeli *
              <input
                required
                type="email"
                value={createForm.buyerEmail}
                onChange={(event) => setCreateForm((prev) => ({ ...prev, buyerEmail: event.target.value }))}
                placeholder="budi@mail.com"
                className="mt-1 w-full rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-sm text-gray-800 outline-none transition-colors focus:border-blue-500"
              />
            </label>
            <label className="block text-xs text-gray-600">
              WhatsApp pembeli *
              <input
                required
                value={createForm.buyerWhatsapp}
                onChange={(event) => setCreateForm((prev) => ({ ...prev, buyerWhatsapp: event.target.value }))}
                placeholder="0812xxxxxxx"
                className="mt-1 w-full rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-sm text-gray-800 outline-none transition-colors focus:border-blue-500"
              />
            </label>
            <label className="block text-xs text-gray-600">
              Slug (opsional — otomatis dari nama)
              <input
                value={createForm.desiredSlug}
                onChange={(event) => setCreateForm((prev) => ({ ...prev, desiredSlug: event.target.value }))}
                placeholder="budi-portfolio"
                className="mt-1 w-full rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-sm text-gray-800 outline-none transition-colors focus:border-blue-500"
              />
            </label>
            <fieldset className="text-xs text-gray-600 sm:col-span-2">
              <legend className="block text-xs text-gray-600">
                Template (boleh lebih dari satu — satu tagihan)
              </legend>
              <div className="mt-1 flex flex-wrap gap-3">
                {ORDERABLE_TEMPLATES.map((template) => (
                  <label
                    key={template.id}
                    className="flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-2.5 py-1.5"
                  >
                    <input
                      type="checkbox"
                      checked={createForm.templateIds.includes(template.id)}
                      onChange={() => toggleCreateTemplate(template.id)}
                      className="h-3.5 w-3.5 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                    />
                    <span className="text-gray-700">{template.name}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <label className="block text-xs text-gray-600">
              Kode kupon (opsional)
              <input
                value={createForm.couponCode}
                onChange={(event) =>
                  setCreateForm((prev) => ({
                    ...prev,
                    couponCode: event.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ''),
                  }))
                }
                placeholder="HEMAT-ABC23"
                className="mt-1 w-full rounded-lg border border-gray-200 bg-white px-3 py-1.5 font-mono text-sm uppercase text-gray-800 outline-none transition-colors focus:border-blue-500"
              />
            </label>
            <div className="flex items-end">
              <button
                type="submit"
                disabled={isCreating}
                className="w-full rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isCreating ? 'Membuat…' : 'Buat & Dapatkan Link'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Link checkout baru dibuat — satu-satunya kesempatan menyalinnya */}
      {createdLink && (
        <div className="shrink-0 border-b border-emerald-200 bg-emerald-50 px-6 py-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-sm font-semibold text-emerald-800">
                <Link2 size={14} />
                {createdLink.isTest
                  ? `Link order tes ${createdLink.orderId} — buka untuk melihat QRIS`
                  : `Link checkout ${createdLink.orderId} — salin & kirim ke pembeli via WhatsApp`}
              </p>
              <p className="mt-0.5 truncate font-mono text-xs text-emerald-700" title={createdLink.url}>
                {createdLink.url || 'Link tidak tersedia — buat ulang pesanan'}
              </p>
              <p className="mt-1 text-xs text-emerald-800">
                Nominal yang harus masuk: <b>{formatRupiah(createdLink.amount)}</b>
                {createdLink.isTest ? ' · setelah cocok, batalkan. Jangan aktifkan.' : ''}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {createdLink.url && (
                <button
                  type="button"
                  onClick={() => void copyCheckoutLink()}
                  className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-emerald-700"
                >
                  <Copy size={13} />
                  Salin Link
                </button>
              )}
              <button
                type="button"
                onClick={() => setCreatedLink(null)}
                className="rounded-lg border border-emerald-200 bg-white px-3 py-1.5 text-xs font-medium text-emerald-700 transition-colors hover:bg-emerald-100"
              >
                Sudah Disalin
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Content */}
      <div className="min-h-0 flex-1 overflow-y-auto p-6" data-lenis-prevent>
        {error && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {showSkeleton ? (
          <div className="flex flex-col items-center justify-center py-16">
            <Receipt className="mb-3 h-7 w-7 text-zinc-400" aria-hidden="true" />
            <p className="text-sm text-zinc-500">Memuat daftar order…</p>
          </div>
        ) : orders.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <Receipt className="mb-3 h-10 w-10 text-gray-300" />
            <p className="text-sm text-gray-500">Tidak ada order untuk filter ini.</p>
          </div>
        ) : (
          <div className={`space-y-4 ${isLoading ? 'opacity-60' : ''}`}>
            {orders.map((order) => {
              const isTestOrder = Number(order.is_test) === 1;
              const canActivate =
                !isTestOrder &&
                (order.status === 'waiting_verification' || order.status === 'expired');
              const canCancel =
                order.status !== 'canceled' &&
                order.status !== 'activated' &&
                order.status !== 'activating';
              const refundPending =
                Number(order.refund_required) === 1 && !order.refunded_at?.trim();
              const refundDone = Boolean(order.refunded_at?.trim());
              const canReopen =
                (order.status === 'canceled' || order.status === 'failed') && !refundDone;
              const buyerWaUrl = buildWhatsAppLink(
                order.buyer_whatsapp,
                refundPending
                  ? `Halo, pesanan ${order.id} telah dibatalkan. Nominal ${formatRupiah(order.amount)}. Jika Anda sudah membayar, kita bahas pengembalian dana.`
                  : `Halo, terkait pesanan ${order.id}. Nominal ${formatRupiah(order.amount)}.`
              );
              const badge = STATUS_BADGE[order.status] ?? STATUS_BADGE.pending_payment;
              const statusLabel = STATUS_LABEL[order.status] ?? order.status;

              return (
                <article
                  key={order.id}
                  className="rounded-xl border border-[#E6E6EC] bg-white p-4"
                >
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-sm font-semibold text-gray-900">
                          {order.id}
                        </span>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${badge}`}
                        >
                          {statusLabel}
                        </span>
                        {isTestOrder ? (
                          <span className="rounded-full border border-gray-300 px-2.5 py-0.5 text-xs font-semibold text-gray-700">
                            Tes
                          </span>
                        ) : null}
                        {refundPending ? (
                          <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                            Refund belum selesai
                          </span>
                        ) : null}
                        {refundDone ? (
                          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                            Refund selesai
                          </span>
                        ) : null}
                      </div>

                      <p className="text-sm font-medium text-gray-800">{order.buyer_name}</p>

                      {order.status === 'waiting_verification' ? (
                        <p className="text-xs text-gray-500">
                          Batas verifikasi (7 hari):{' '}
                          {formatDate(addDaysIso(order.updated_at, 7) || order.expires_at)}
                        </p>
                      ) : null}

                      {order.cancel_reason && (
                        <p className="text-xs text-red-500">
                          Alasan batal: {order.cancel_reason}
                        </p>
                      )}

                      {order.status === 'activated' && !order.site_url && (
                        <p className="flex items-center gap-1.5 text-xs text-amber-700">
                          <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>Menunggu deploy lewat portal — website belum online.</span>
                        </p>
                      )}

                      {isTestOrder ? (
                        <p className="text-xs text-gray-600">
                          Order tes. Bayar nominal ini, cek deteksi, lalu batalkan. Tidak bisa diaktifkan.
                        </p>
                      ) : null}

                      {order.qris_detected_at && order.status === 'waiting_verification' ? (
                        <p className="text-xs text-emerald-700">
                          {isTestOrder
                            ? 'Pembayaran terdeteksi dari notifikasi QRIS. Cek mutasi, lalu batalkan order tes ini.'
                            : 'Pembayaran terdeteksi dari notifikasi QRIS. Cek mutasi sebelum aktivasi.'}
                        </p>
                      ) : null}

                      {!order.payment_proof_url && !order.qris_detected_at && order.status === 'waiting_verification' ? (
                        <p className="text-xs text-amber-600">
                          Belum ada bukti bayar — minta pembeli unggah ulang atau cek mutasi manual sebelum aktivasi.
                        </p>
                      ) : null}

                      <QuietDisclosure summary="Detail pesanan">
                        <div className="space-y-1.5">
                          <p>
                            Slug:{' '}
                            <span className="font-mono text-gray-700">{order.desired_slug || '-'}</span>
                            <span className="mx-2 text-gray-300">·</span>
                            Template:{' '}
                            <span className="font-medium text-[#1E45FB]">
                              {order.items && order.items.length > 0
                                ? order.items
                                    .map(
                                      (item) =>
                                        item.template_name ||
                                        getTemplate(item.template_id)?.name ||
                                        item.template_id
                                    )
                                    .join(', ')
                                : order.template_id
                                ? getTemplate(order.template_id)?.name ?? order.template_id
                                : 'macOS Desktop'}
                            </span>
                          </p>
                          <p>WA: {order.buyer_whatsapp || '-'}</p>
                          <p>Email: {order.buyer_email || '-'}</p>
                          <p>Dibuat: {formatDate(order.created_at)}</p>
                          {order.status !== 'waiting_verification' && (
                            <p>Kedaluwarsa: {formatDate(order.expires_at)}</p>
                          )}
                          {(order.discount_total ?? 0) > 0 && (
                            <p>
                              Subtotal {formatRupiah(order.subtotal ?? order.amount)} · diskon{' '}
                              {formatRupiah(order.discount_total ?? 0)}
                              {order.coupon_code ? ` (${order.coupon_code})` : ' (bundel)'}
                            </p>
                          )}
                          <p title="Nominal tagihan sudah termasuk kode unik QRIS.">
                            Termasuk kode unik QRIS
                          </p>
                          {order.payment_proof_url ? (
                            <a
                              href={
                                order.payment_proof_url.startsWith('/r2/orders/') ||
                                order.payment_proof_url.includes(`/orders/${order.id}/`)
                                  ? `/api/billing/orders/${order.id}/proof`
                                  : order.payment_proof_url
                              }
                              target="_blank"
                              rel="noreferrer noopener"
                              className="inline-flex items-center gap-1 font-medium text-[#1E45FB] underline-offset-2 hover:underline"
                            >
                              Lihat bukti bayar
                            </a>
                          ) : order.status !== 'waiting_verification' ? (
                            <p className="text-gray-400">Belum ada bukti bayar</p>
                          ) : null}
                          {order.refund_proof_url ? (
                            <a
                              href={`/api/admin/orders/${order.id}/refund-proof`}
                              target="_blank"
                              rel="noreferrer noopener"
                              className="inline-flex items-center gap-1 font-medium text-[#1E45FB] underline-offset-2 hover:underline"
                            >
                              Lihat bukti refund
                            </a>
                          ) : null}
                          {order.status === 'activated' && order.site_url && (
                            <p className="flex items-center gap-1.5 text-emerald-700">
                              <Globe className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              <span>Website:</span>
                              <a
                                href={order.site_url}
                                target="_blank"
                                rel="noreferrer noopener"
                                className="font-mono underline-offset-2 hover:underline"
                              >
                                {order.site_url}
                              </a>
                              {order.provisioned_at && (
                                <span className="ml-1 text-emerald-600">
                                  (online {formatDate(order.provisioned_at)})
                                </span>
                              )}
                            </p>
                          )}
                        </div>
                      </QuietDisclosure>
                    </div>

                    <div className="flex flex-col items-start gap-2 lg:items-end">
                      <p className="text-base font-semibold text-gray-900">
                        {formatRupiah(order.amount)}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-gray-100 pt-3">
                    {canActivate && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void runAction(order, 'activate')}
                        className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        Aktifkan
                      </button>
                    )}
                    {canCancel && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void runAction(order, 'cancel')}
                        className="inline-flex items-center gap-2 rounded-lg border border-red-200 px-3 py-2 text-sm font-medium text-red-600 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <XCircle className="h-4 w-4" />
                        Batalkan
                      </button>
                    )}
                    {canReopen && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void runAction(order, 'reopen')}
                        className="inline-flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <RotateCcw className="h-4 w-4" />
                        Buka Kembali
                      </button>
                    )}
                    {order.status === 'canceled' && buyerWaUrl ? (
                      <a
                        href={buyerWaUrl}
                        target="_blank"
                        rel="noreferrer noopener"
                        className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 px-3 py-2 text-sm font-medium text-emerald-700 transition-colors hover:bg-emerald-50"
                      >
                        <MessageCircle className="h-4 w-4" />
                        Chat WA
                      </a>
                    ) : null}
                    {refundPending || refundDone ? (
                      <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#1E45FB]">
                        <Upload className="h-4 w-4" />
                        {refundDone ? 'Ganti bukti refund' : 'Unggah bukti refund'}
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          aria-label={refundDone ? 'Ganti bukti refund' : 'Unggah bukti refund'}
                          className="sr-only"
                          disabled={isBusy}
                          onChange={(event) => {
                            const file = event.target.files?.[0];
                            event.target.value = '';
                            if (file) void uploadRefundProof(order, file);
                          }}
                        />
                      </label>
                    ) : null}
                    {!canActivate && !canCancel && !canReopen && order.status !== 'canceled' && (
                      <span className="sr-only">Tidak ada tindakan untuk status ini.</span>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Pagination sederhana */}
      {!showSkeleton && total > 0 && (
        <div className="flex shrink-0 items-center justify-between gap-2 border-t border-gray-100 bg-gray-50/50 px-6 py-3">
          <span className="text-xs text-gray-500">
            Halaman {page} dari {totalPages}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => goToPage(page - 1)}
              disabled={page <= 1 || isLoading}
              aria-label="Halaman sebelumnya"
              className="inline-flex items-center justify-center rounded-lg border border-gray-200 bg-white p-2 text-gray-500 transition-colors hover:bg-gray-50 disabled:opacity-30 disabled:hover:bg-transparent"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => goToPage(page + 1)}
              disabled={page >= totalPages || isLoading}
              aria-label="Halaman berikutnya"
              className="inline-flex items-center justify-center rounded-lg border border-gray-200 bg-white p-2 text-gray-500 transition-colors hover:bg-gray-50 disabled:opacity-30 disabled:hover:bg-transparent"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
