// Form tambah/ubah kupon di panel Kupon.
// JSX dipindah apa adanya dari `CouponsPanel.tsx`.

import React from 'react';
import { Save, Wand2, X } from 'lucide-react';
import { TEMPLATES } from '@/lib/templates/registry';
import type { CouponFormState } from './couponTypes';

interface CouponFormProps {
  form: CouponFormState;
  setForm: React.Dispatch<React.SetStateAction<CouponFormState>>;
  onToggleTemplate: (templateId: string) => void;
  onGenerateCode: () => void;
  onSubmit: () => void;
  onClose: () => void;
  isSaving: boolean;
}

export function CouponForm({
  form,
  setForm,
  onToggleTemplate,
  onGenerateCode,
  onSubmit,
  onClose,
  isSaving,
}: CouponFormProps) {
  return (
    <div className="rounded-xl border border-amber-200 bg-white p-5">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-gray-800">
          {form.id ? `Ubah kupon ${form.code}` : 'Kupon baru'}
        </h3>
        <button
          onClick={onClose}
          className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
          aria-label="Tutup form"
        >
          <X size={16} />
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="coupon-code" className="mb-1 block text-xs font-semibold text-gray-700">
            Kode kupon
          </label>
          <div className="flex gap-2">
            <input
              id="coupon-code"
              value={form.code}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  code: e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ''),
                }))
              }
              placeholder="HEMAT-ABC23"
              className="w-full max-w-xs rounded-lg border border-gray-300 px-3 py-2 font-mono text-sm uppercase text-gray-900 outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-100"
            />
            <button
              type="button"
              onClick={onGenerateCode}
              className="flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50"
            >
              <Wand2 size={13} />
              Acak
            </button>
          </div>
          <p className="mt-1 text-xs text-gray-500">
            Huruf A–Z, angka, garis bawah, tanda hubung. 3–32 karakter. Huruf kecil otomatis jadi
            besar.
          </p>
        </div>

        <div>
          <label htmlFor="coupon-kind" className="mb-1 block text-xs font-semibold text-gray-700">
            Jenis diskon
          </label>
          <select
            id="coupon-kind"
            value={form.kind}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, kind: e.target.value as 'percent' | 'fixed' }))
            }
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-100"
          >
            <option value="percent">Persen (%)</option>
            <option value="fixed">Nominal (Rp)</option>
          </select>
        </div>

        <div>
          <label htmlFor="coupon-value" className="mb-1 block text-xs font-semibold text-gray-700">
            {form.kind === 'percent' ? 'Potongan (%)' : 'Potongan (Rp)'}
          </label>
          <input
            id="coupon-value"
            value={form.value}
            inputMode="numeric"
            onChange={(e) =>
              setForm((prev) => ({ ...prev, value: e.target.value.replace(/[^0-9]/g, '') }))
            }
            className="w-full rounded-lg border border-gray-300 px-3 py-2 font-mono text-sm text-gray-900 outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-100"
          />
          <p className="mt-1 text-xs text-gray-500">
            {form.kind === 'percent' ? '1–90%.' : 'Minimal Rp1.000.'}
          </p>
        </div>

        <div>
          <label
            htmlFor="coupon-min-subtotal"
            className="mb-1 block text-xs font-semibold text-gray-700"
          >
            Minimal belanja (Rp, opsional)
          </label>
          <input
            id="coupon-min-subtotal"
            value={form.minSubtotal}
            inputMode="numeric"
            placeholder="0"
            onChange={(e) =>
              setForm((prev) => ({
                ...prev,
                minSubtotal: e.target.value.replace(/[^0-9]/g, ''),
              }))
            }
            className="w-full rounded-lg border border-gray-300 px-3 py-2 font-mono text-sm text-gray-900 outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-100"
          />
        </div>

        <div>
          <label
            htmlFor="coupon-max-discount"
            className="mb-1 block text-xs font-semibold text-gray-700"
          >
            Maksimal potongan (Rp, opsional)
          </label>
          <input
            id="coupon-max-discount"
            value={form.maxDiscount}
            inputMode="numeric"
            placeholder="tanpa batas"
            onChange={(e) =>
              setForm((prev) => ({
                ...prev,
                maxDiscount: e.target.value.replace(/[^0-9]/g, ''),
              }))
            }
            className="w-full rounded-lg border border-gray-300 px-3 py-2 font-mono text-sm text-gray-900 outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-100"
          />
        </div>

        <div>
          <label
            htmlFor="coupon-max-redemptions"
            className="mb-1 block text-xs font-semibold text-gray-700"
          >
            Kuota pemakaian (opsional)
          </label>
          <input
            id="coupon-max-redemptions"
            value={form.maxRedemptions}
            inputMode="numeric"
            placeholder="tanpa batas"
            onChange={(e) =>
              setForm((prev) => ({
                ...prev,
                maxRedemptions: e.target.value.replace(/[^0-9]/g, ''),
              }))
            }
            className="w-full rounded-lg border border-gray-300 px-3 py-2 font-mono text-sm text-gray-900 outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-100"
          />
        </div>

        <div>
          <label
            htmlFor="coupon-max-per-email"
            className="mb-1 block text-xs font-semibold text-gray-700"
          >
            Batas per email (opsional)
          </label>
          <input
            id="coupon-max-per-email"
            value={form.maxPerEmail}
            inputMode="numeric"
            placeholder="tanpa batas"
            onChange={(e) =>
              setForm((prev) => ({
                ...prev,
                maxPerEmail: e.target.value.replace(/[^0-9]/g, ''),
              }))
            }
            className="w-full rounded-lg border border-gray-300 px-3 py-2 font-mono text-sm text-gray-900 outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-100"
          />
          <p className="mt-1 text-xs text-gray-500">
            Best-effort: pembeli yang ganti email tetap bisa memakai kode.
          </p>
        </div>

        <div>
          <label htmlFor="coupon-starts-at" className="mb-1 block text-xs font-semibold text-gray-700">
            Mulai berlaku (WIB, opsional)
          </label>
          <input
            id="coupon-starts-at"
            type="datetime-local"
            value={form.startsAt}
            onChange={(e) => setForm((prev) => ({ ...prev, startsAt: e.target.value }))}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-100"
          />
        </div>

        <div>
          <label htmlFor="coupon-ends-at" className="mb-1 block text-xs font-semibold text-gray-700">
            Berakhir (WIB, opsional)
          </label>
          <input
            id="coupon-ends-at"
            type="datetime-local"
            value={form.endsAt}
            onChange={(e) => setForm((prev) => ({ ...prev, endsAt: e.target.value }))}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-100"
          />
        </div>

        <div className="sm:col-span-2">
          <span className="mb-1 block text-xs font-semibold text-gray-700">
            Berlaku untuk template
          </span>
          <div className="flex flex-wrap gap-2">
            {TEMPLATES.map((template) => {
              const active = form.appliesTo.includes(template.id);
              return (
                <button
                  key={template.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onToggleTemplate(template.id)}
                  className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                    active
                      ? 'border-amber-300 bg-amber-50 text-amber-800'
                      : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  {template.name}
                </button>
              );
            })}
          </div>
          <p className="mt-1 text-xs text-gray-500">
            Tidak memilih apa pun = berlaku untuk semua template.
          </p>
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="coupon-note" className="mb-1 block text-xs font-semibold text-gray-700">
            Catatan internal (opsional)
          </label>
          <input
            id="coupon-note"
            value={form.note}
            maxLength={200}
            placeholder="contoh: promo Instagram November"
            onChange={(e) => setForm((prev) => ({ ...prev, note: e.target.value }))}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-100"
          />
        </div>

        <label htmlFor="coupon-is-active" className="flex items-center gap-2 text-sm text-gray-700">
          <input
            id="coupon-is-active"
            type="checkbox"
            checked={form.isActive}
            onChange={(e) => setForm((prev) => ({ ...prev, isActive: e.target.checked }))}
            className="h-4 w-4 rounded border-gray-300 text-amber-600 focus:ring-amber-500"
          />
          Kupon aktif
        </label>
      </div>

      <div className="mt-5 flex items-center gap-2">
        <button
          onClick={onSubmit}
          disabled={isSaving}
          className="flex items-center gap-2 rounded-lg bg-amber-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition-colors hover:bg-amber-700 disabled:opacity-50"
        >
          <Save size={15} />
          {isSaving ? 'Menyimpan…' : 'Simpan Kupon'}
        </button>
        <button
          onClick={onClose}
          className="rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
        >
          Batal
        </button>
      </div>
    </div>
  );
}
