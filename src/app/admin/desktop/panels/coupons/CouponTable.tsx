// Tabel daftar kupon di panel Kupon.
// JSX dipindah apa adanya dari `CouponsPanel.tsx`.

import { Archive, Pencil } from 'lucide-react';
import { formatIdr } from '@/constants/pricing';
import { TEMPLATES } from '@/lib/templates/registry';
import {
  couponStatusLabel,
  formatWib,
  parseAppliesTo,
  type CouponRow,
} from './couponTypes';

interface CouponTableProps {
  coupons: CouponRow[];
  busyId: string | null;
  onEdit: (coupon: CouponRow) => void;
  onArchive: (coupon: CouponRow) => void;
}

export function CouponTable({ coupons, busyId, onEdit, onArchive }: CouponTableProps) {
  return (
    <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
      <table className="min-w-full text-sm">
        <thead className="border-b border-gray-100 bg-gray-50/70 text-left text-xs uppercase tracking-wide text-gray-500">
          <tr>
            <th className="px-4 py-2.5 font-semibold">Kode</th>
            <th className="px-4 py-2.5 font-semibold">Potongan</th>
            <th className="px-4 py-2.5 font-semibold">Pemakaian</th>
            <th className="px-4 py-2.5 font-semibold">Periode</th>
            <th className="px-4 py-2.5 font-semibold">Status</th>
            <th className="px-4 py-2.5 font-semibold text-right">Aksi</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {coupons.map((coupon) => {
            const badge = couponStatusLabel(coupon);
            const templates = parseAppliesTo(coupon.applies_to);
            return (
              <tr key={coupon.id} className="align-top">
                <td className="px-4 py-3">
                  <span className="font-mono text-sm font-semibold text-gray-900">
                    {coupon.code}
                  </span>
                  {templates.length > 0 && (
                    <span className="mt-1 block text-[11px] text-gray-500">
                      {templates
                        .map((id) => TEMPLATES.find((t) => t.id === id)?.name || id)
                        .join(', ')}
                    </span>
                  )}
                  {coupon.note && (
                    <span className="mt-0.5 block text-[11px] italic text-gray-400">
                      {coupon.note}
                    </span>
                  )}
                </td>
                <td className="px-4 py-3 text-gray-700">
                  {coupon.kind === 'percent' ? `${coupon.value}%` : formatIdr(coupon.value)}
                  {coupon.min_subtotal > 0 && (
                    <span className="mt-0.5 block text-[11px] text-gray-500">
                      min. {formatIdr(coupon.min_subtotal)}
                    </span>
                  )}
                  {coupon.max_discount !== null && (
                    <span className="mt-0.5 block text-[11px] text-gray-500">
                      maks. {formatIdr(coupon.max_discount)}
                    </span>
                  )}
                </td>
                <td className="px-4 py-3 text-gray-700">
                  {coupon.redeemed_count}
                  {coupon.max_redemptions !== null ? ` / ${coupon.max_redemptions}` : ' / ∞'}
                  <span className="mt-0.5 block text-[11px] text-gray-500">
                    potongan {formatIdr(coupon.discount_total)}
                  </span>
                </td>
                <td className="px-4 py-3 text-[11px] leading-relaxed text-gray-600">
                  <span className="block">Mulai: {formatWib(coupon.starts_at)}</span>
                  <span className="block">Akhir: {formatWib(coupon.ends_at)}</span>
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${badge.tone}`}
                  >
                    {badge.label}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center justify-end gap-1.5">
                    <button
                      onClick={() => onEdit(coupon)}
                      className="rounded-lg border border-gray-200 bg-white p-1.5 text-gray-600 hover:bg-gray-50"
                      title="Ubah kupon"
                    >
                      <Pencil size={14} />
                    </button>
                    {!coupon.archived_at && (
                      <button
                        onClick={() => onArchive(coupon)}
                        disabled={busyId === coupon.id}
                        className="rounded-lg border border-gray-200 bg-white p-1.5 text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                        title="Arsipkan kupon"
                      >
                        <Archive size={14} />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
