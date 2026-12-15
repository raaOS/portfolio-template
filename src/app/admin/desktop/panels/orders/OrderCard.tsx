// Satu kartu order di panel Pesanan.
// JSX dipindah apa adanya dari `OrdersPanel.tsx`.

import { CheckCircle2, RotateCcw, XCircle } from 'lucide-react';
import {
  formatDate,
  formatRupiah,
  formatTemplateName,
  STATUS_BADGE,
  STATUS_LABEL,
  type OrderItem,
} from './ordersPanelTypes';

export type OrderActionKind = 'activate' | 'cancel' | 'reopen';

interface OrderCardProps {
  order: OrderItem;
  isBusy: boolean;
  onAction: (order: OrderItem, action: OrderActionKind) => void;
}

export function OrderCard({ order, isBusy, onAction }: OrderCardProps) {
  const canActivate = order.status === 'waiting_verification' || order.status === 'expired';
  const canCancel =
    order.status !== 'canceled' && order.status !== 'activated' && order.status !== 'activating';
  const canReopen = order.status === 'canceled' || order.status === 'failed';
  const badge = STATUS_BADGE[order.status] ?? STATUS_BADGE.pending_payment;
  const statusLabel = STATUS_LABEL[order.status] ?? order.status;

  return (
    <article className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-sm font-semibold text-gray-900">{order.id}</span>
            <span className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${badge}`}>
              {statusLabel}
            </span>
          </div>

          <p className="text-sm font-medium text-gray-800">{order.buyer_name}</p>
          <p className="text-xs text-gray-500">
            Slug: <span className="font-mono text-gray-700">{order.desired_slug || '-'}</span>
            <span className="mx-2 text-gray-300">·</span>
            Template:{' '}
            <span className="font-medium text-blue-700">
              {formatTemplateName(order.template_id)}
            </span>
          </p>

          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500">
            <span>WA: {order.buyer_whatsapp || '-'}</span>
            <span>Email: {order.buyer_email || '-'}</span>
          </div>

          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-400">
            <span>Dibuat: {formatDate(order.created_at)}</span>
            <span>Kedaluwarsa: {formatDate(order.expires_at)}</span>
          </div>

          {order.cancel_reason && (
            <p className="text-xs text-red-500">Alasan batal: {order.cancel_reason}</p>
          )}

          {/* Bukti serah terima (v1.3.85): "Aktif" berarti pembayaran
              terverifikasi — status deploy dibaca dari site_url. */}
          {order.status === 'activated' &&
            (order.site_url ? (
              <p className="text-xs text-emerald-700">
                🌐 Website:{' '}
                <a
                  href={order.site_url}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="font-mono underline-offset-2 hover:underline"
                >
                  {order.site_url}
                </a>
                {order.provisioned_at && (
                  <span className="ml-2 text-emerald-600">
                    (online {formatDate(order.provisioned_at)})
                  </span>
                )}
              </p>
            ) : (
              <p className="text-xs text-amber-600">
                ⏳ Menunggu deploy lewat portal — website belum online.
              </p>
            ))}
        </div>

        <div className="flex flex-col items-start gap-2 lg:items-end">
          <p className="text-base font-semibold text-gray-900">{formatRupiah(order.amount)}</p>
          {/* Nominal `amount` = total setelah diskon + kode unik QRIS.
              Rincian ini mencegah sengketa "kenapa beda dengan harga katalog". */}
          {(order.discount_total ?? 0) > 0 && (
            <p className="text-[11px] text-gray-500">
              Subtotal {formatRupiah(order.subtotal ?? order.amount)} · diskon{' '}
              {formatRupiah(order.discount_total ?? 0)}
              {order.coupon_code ? ` (${order.coupon_code})` : ' (bundel)'}
            </p>
          )}
          <p className="text-[11px] text-gray-400">Termasuk kode unik QRIS</p>
          {order.payment_proof_url ? (
            <a
              href={order.payment_proof_url}
              target="_blank"
              rel="noreferrer noopener"
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 underline-offset-2 hover:underline"
            >
              Lihat bukti bayar
            </a>
          ) : (
            <span className="text-xs text-gray-400">Belum ada bukti bayar</span>
          )}
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-gray-100 pt-3">
        {canActivate && (
          <button
            type="button"
            disabled={isBusy}
            onClick={() => onAction(order, 'activate')}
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
            onClick={() => onAction(order, 'cancel')}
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
            onClick={() => onAction(order, 'reopen')}
            className="inline-flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RotateCcw className="h-4 w-4" />
            Buka Kembali
          </button>
        )}
        {!canActivate && !canCancel && !canReopen && (
          <span className="text-xs text-gray-400">Tidak ada tindakan untuk status ini.</span>
        )}
      </div>
    </article>
  );
}
