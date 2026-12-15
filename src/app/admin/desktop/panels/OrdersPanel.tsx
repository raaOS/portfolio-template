'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Link2,
  Plus,
  Receipt,
  RefreshCw,
  Search,
} from 'lucide-react';
import { useAdminAuth } from '@/hooks/useAdminAuth';
import { useToast } from '@/contexts/ToastContext';
import { useConfirm } from '@/components/admin/ConfirmDialog';
import { getWritableCsrfToken } from '@/lib/security/client-csrf';
import { TEMPLATES } from '@/lib/templates/registry';
import { OrderCard, type OrderActionKind } from './orders/OrderCard';
import { CreateOrderForm } from './orders/CreateOrderForm';
import {
  formatRupiah,
  PAGE_LIMIT,
  STATUS_OPTIONS,
  type CreateOrderFormState,
  type CreatedOrderLink,
  type OrderActionPayload,
  type OrderItem,
  type OrderStatus,
  type OrdersListPayload,
} from './orders/ordersPanelTypes';

export default function OrdersPanel() {
  const { csrfToken, isAdmin, isLoading: authLoading } = useAdminAuth();
  const { confirm, prompt } = useConfirm();
  const { showSuccess, showError } = useToast();

  const [orders, setOrders] = useState<OrderItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState<OrderStatus | 'all'>('all');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  // Alur B (chat-first): form buat order dari panel + link checkout hasil
  // pembuatan (hanya tampil sekali — token mentah tidak disimpan di server).
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [createForm, setCreateForm] = useState<CreateOrderFormState>({
    buyerName: '',
    buyerEmail: '',
    buyerWhatsapp: '',
    desiredSlug: '',
    // v1.3.93: satu order boleh berisi beberapa template (satu tagihan QRIS).
    templateIds: [TEMPLATES[0]?.id ?? 'os-desktop'],
    couponCode: '',
  });
  const [isCreating, setIsCreating] = useState(false);
  const [createdLink, setCreatedLink] = useState<CreatedOrderLink | null>(null);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_LIMIT));

  const loadOrders = useCallback(async () => {
    if (authLoading || !isAdmin) return;

    setIsLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ page: String(page), limit: String(PAGE_LIMIT) });
      if (search) params.set('search', search);
      if (statusFilter !== 'all') params.set('status', statusFilter);

      const res = await fetch(`/api/admin/orders?${params.toString()}`, {
        credentials: 'include',
      });
      const payload = (await res.json()) as OrdersListPayload;
      if (!res.ok || !payload.success) {
        throw new Error(payload.error || `HTTP ${res.status}`);
      }
      setOrders(payload.orders ?? []);
      setTotal(payload.total ?? 0);
    } catch (err) {
      console.error('[OrdersPanel] Gagal memuat order:', err);
      setError(err instanceof Error ? err.message : 'Gagal memuat daftar order. Coba segarkan.');
    } finally {
      setIsLoading(false);
    }
  }, [authLoading, isAdmin, page, search, statusFilter]);

  // Load awal ditunda ke macrotask berikutnya agar tidak memanggil setState
  // secara sinkron di dalam effect (rule react-hooks/set-state-in-effect).
  useEffect(() => {
    const timer = window.setTimeout(() => void loadOrders(), 0);
    return () => window.clearTimeout(timer);
  }, [loadOrders]);

  const runAction = async (order: OrderItem, action: OrderActionKind): Promise<void> => {
    const body: Record<string, unknown> = { orderId: order.id, action };

    if (action === 'activate') {
      const isExpired = order.status === 'expired';
      const ok = await confirm({
        title: isExpired ? 'Aktifkan order kedaluwarsa?' : 'Aktifkan order ini?',
        message: isExpired
          ? `Order ${order.id} berstatus kedaluwarsa dan akan diproses aktivasi telat (allowExpired). Pastikan mutasi pembayaran sudah dicek manual.`
          : `Order ${order.id} akan diproses aktivasi dan email "website sedang disiapkan" dikirim ke pembeli. Pastikan bukti pembayaran sudah diverifikasi.`,
        confirmText: 'Aktifkan',
        cancelText: 'Batal',
        tone: 'warning',
      });
      if (!ok) return;
      if (isExpired) body.allowExpired = true;
    }

    if (action === 'cancel') {
      const reason = await prompt({
        title: `Batalkan order ${order.id}?`,
        message: 'Bukti bayar akan dihapus dari database dan R2. Alasan wajib diisi untuk audit.',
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
      const ok = await confirm({
        title: 'Buka kembali order?',
        message: `Order ${order.id} akan kembali ke antrean verifikasi. Pembeli perlu mengunggah ulang bukti bayar sebelum aktivasi.`,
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
        templateIds: [TEMPLATES[0]?.id ?? 'os-desktop'],
        couponCode: '',
      });
      // Link checkout hanya bisa ditampilkan sekali (token tidak disimpan mentah
      // di server) — tampilkan di kotak salin, jangan ditutup sembarangan.
      setCreatedLink({
        orderId: payload.order.id,
        url: payload.checkoutUrl || '',
        amount: payload.order.amount,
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

  const changeStatus = (value: OrderStatus | 'all') => {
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
                placeholder="Cari id, slug, nama, email…"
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
            <select
              value={statusFilter}
              onChange={(event) => changeStatus(event.target.value as OrderStatus | 'all')}
              aria-label="Filter status order"
              className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-sm text-gray-700 outline-none transition-colors focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
            >
              {STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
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
              onClick={() => setShowCreateForm((value) => !value)}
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

      {/* Alur B: buat order dari panel (chat-first) + kotak link checkout */}
      {showCreateForm && (
        <CreateOrderForm
          form={createForm}
          setForm={setCreateForm}
          onToggleTemplate={toggleCreateTemplate}
          onSubmit={submitCreateOrder}
          onClose={() => setShowCreateForm(false)}
          isCreating={isCreating}
        />
      )}

      {/* Link checkout baru dibuat — satu-satunya kesempatan menyalinnya */}
      {createdLink && (
        <div className="shrink-0 border-b border-emerald-200 bg-emerald-50 px-6 py-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-sm font-semibold text-emerald-800">
                <Link2 size={14} />
                Link checkout {createdLink.orderId} — salin & kirim ke pembeli via WhatsApp
              </p>
              <p className="mt-0.5 truncate font-mono text-xs text-emerald-700" title={createdLink.url}>
                {createdLink.url || 'Link tidak tersedia — buat ulang pesanan'}
              </p>
              <p className="mt-1 text-xs text-emerald-800">
                Nominal yang harus masuk: <b>{formatRupiah(createdLink.amount)}</b>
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
            <Receipt className="mb-4 h-8 w-8 animate-pulse text-gray-400" />
            <p className="text-sm text-gray-500">Memuat daftar order…</p>
          </div>
        ) : orders.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <Receipt className="mb-3 h-10 w-10 text-gray-300" />
            <p className="text-sm text-gray-500">Tidak ada order untuk filter ini.</p>
          </div>
        ) : (
          <div className={`space-y-4 ${isLoading ? 'opacity-60' : ''}`}>
            {orders.map((order) => (
              <OrderCard
                key={order.id}
                order={order}
                isBusy={isBusy}
                onAction={(target, action) => void runAction(target, action)}
              />
            ))}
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
