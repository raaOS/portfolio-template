'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, RefreshCw, TicketPercent } from 'lucide-react';
import { getWritableCsrfToken } from '@/lib/security/client-csrf';
import { CouponForm } from './coupons/CouponForm';
import { CouponTable } from './coupons/CouponTable';
import {
  couponStatusLabel,
  EMPTY_COUPON_FORM,
  parseAppliesTo,
  wibInputToIso,
  wibInputValue,
  type CouponFormState,
  type CouponRow,
} from './coupons/couponTypes';

/**
 * Panel Kupon (v1.3.93) — CRUD kupon diskon checkout. OWNER ONLY.
 *
 * - Kupon dihitung SERVER (`checkoutPricing`); panel ini hanya input aturan.
 * - Kupon dan diskon bundel TIDAK ditumpuk: checkout memakai yang lebih besar.
 * - Kode boleh diketik sendiri atau diacak (huruf/angka tanpa 0/O/1/I).
 * - Penghapusan = arsip (soft delete): riwayat pemakaian tetap tersimpan.
 * - Jam ditampilkan WIB; yang dikirim ke server selalu ISO UTC.
 */
export default function CouponsPanel() {
  const [coupons, setCoupons] = useState<CouponRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<CouponFormState>(EMPTY_COUPON_FORM);
  const [isSaving, setIsSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadCoupons = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const res = await fetch('/api/admin/coupons', { credentials: 'include' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      setCoupons(Array.isArray(data.coupons) ? data.coupons : []);
    } catch (err) {
      console.error('[CouponsPanel] Gagal memuat kupon:', err);
      setError(err instanceof Error ? err.message : 'Gagal memuat daftar kupon.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => void loadCoupons(), 0);
    return () => clearTimeout(timer);
  }, [loadCoupons]);

  const openCreate = () => {
    setForm(EMPTY_COUPON_FORM);
    setFormOpen(true);
    setStatus('');
    setError('');
  };

  const openEdit = (coupon: CouponRow) => {
    setForm({
      id: coupon.id,
      code: coupon.code,
      kind: coupon.kind,
      value: String(coupon.value),
      minSubtotal: coupon.min_subtotal ? String(coupon.min_subtotal) : '',
      maxDiscount: coupon.max_discount === null ? '' : String(coupon.max_discount),
      maxRedemptions: coupon.max_redemptions === null ? '' : String(coupon.max_redemptions),
      maxPerEmail: coupon.max_per_email === null ? '' : String(coupon.max_per_email),
      startsAt: wibInputValue(coupon.starts_at),
      endsAt: wibInputValue(coupon.ends_at),
      note: coupon.note || '',
      isActive: coupon.is_active === 1 && !coupon.archived_at,
      appliesTo: parseAppliesTo(coupon.applies_to),
    });
    setFormOpen(true);
    setStatus('');
    setError('');
  };

  const generateCode = async () => {
    try {
      const token = getWritableCsrfToken();
      const res = await fetch('/api/admin/coupons', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-csrf-token': token },
        credentials: 'include',
        body: JSON.stringify({ action: 'generate', prefix: 'HEMAT' }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && typeof data.code === 'string') {
        setForm((prev) => ({ ...prev, code: data.code }));
      }
    } catch {
      // Kode bisa diketik manual bila generator gagal.
    }
  };

  const toggleTemplate = (templateId: string) => {
    setForm((prev) => ({
      ...prev,
      appliesTo: prev.appliesTo.includes(templateId)
        ? prev.appliesTo.filter((id) => id !== templateId)
        : [...prev.appliesTo, templateId],
    }));
  };

  const submitForm = async () => {
    setIsSaving(true);
    setError('');
    setStatus('');
    try {
      const token = getWritableCsrfToken();
      const payload = {
        action: form.id ? 'update' : 'create',
        id: form.id || undefined,
        code: form.code,
        kind: form.kind,
        value: Number(form.value),
        minSubtotal: form.minSubtotal ? Number(form.minSubtotal) : 0,
        maxDiscount: form.maxDiscount ? Number(form.maxDiscount) : null,
        maxRedemptions: form.maxRedemptions ? Number(form.maxRedemptions) : null,
        maxPerEmail: form.maxPerEmail ? Number(form.maxPerEmail) : null,
        startsAt: wibInputToIso(form.startsAt),
        endsAt: wibInputToIso(form.endsAt),
        note: form.note,
        isActive: form.isActive,
        appliesTo: form.appliesTo,
      };
      const res = await fetch('/api/admin/coupons', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-csrf-token': token },
        credentials: 'include',
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);

      setStatus(data.message || 'Kupon disimpan.');
      setFormOpen(false);
      setForm(EMPTY_COUPON_FORM);
      await loadCoupons();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan kupon.');
    } finally {
      setIsSaving(false);
    }
  };

  const archive = async (coupon: CouponRow) => {
    if (
      !window.confirm(
        `Arsipkan kupon ${coupon.code}? Kupon tidak bisa dipakai lagi, riwayat tetap tersimpan.`
      )
    ) {
      return;
    }
    setBusyId(coupon.id);
    setError('');
    setStatus('');
    try {
      const token = getWritableCsrfToken();
      const res = await fetch('/api/admin/coupons', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-csrf-token': token },
        credentials: 'include',
        body: JSON.stringify({ action: 'archive', id: coupon.id }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      setStatus(data.message || 'Kupon diarsipkan.');
      await loadCoupons();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengarsipkan kupon.');
    } finally {
      setBusyId(null);
    }
  };

  const activeCount = useMemo(
    () => coupons.filter((coupon) => couponStatusLabel(coupon).label === 'Aktif').length,
    [coupons]
  );

  return (
    <div className="flex h-full flex-col">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-gray-100 bg-gray-50/50 px-6 py-3">
        <div className="flex items-center gap-2 text-sm text-gray-500">
          <TicketPercent size={16} className="text-amber-600" />
          <span>
            {isLoading ? 'Memuat…' : `${coupons.length} kupon · ${activeCount} aktif`}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => void loadCoupons()}
            disabled={isLoading}
            className="flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 shadow-sm transition-colors hover:bg-gray-50 disabled:opacity-50"
          >
            <RefreshCw size={13} />
            Segarkan
          </button>
          <button
            onClick={openCreate}
            className="flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-medium text-white shadow-sm transition-colors hover:bg-amber-700"
          >
            <Plus size={14} />
            Kupon Baru
          </button>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-6">
        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}
        {status && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
            {status}
          </div>
        )}

        {formOpen && (
          <CouponForm
            form={form}
            setForm={setForm}
            onToggleTemplate={toggleTemplate}
            onGenerateCode={() => void generateCode()}
            onSubmit={() => void submitForm()}
            onClose={() => setFormOpen(false)}
            isSaving={isSaving}
          />
        )}

        {isLoading ? (
          <p className="text-sm text-gray-500">Memuat daftar kupon…</p>
        ) : coupons.length === 0 ? (
          <div className="rounded-xl border border-dashed border-gray-200 bg-gray-50/60 p-8 text-center text-sm text-gray-500">
            Belum ada kupon. Klik <strong>Kupon Baru</strong> untuk membuat kode promo pertama.
          </div>
        ) : (
          <CouponTable
            coupons={coupons}
            busyId={busyId}
            onEdit={openEdit}
            onArchive={(coupon) => void archive(coupon)}
          />
        )}

        <div className="rounded-xl border border-gray-100 bg-gray-50/70 p-4 text-xs leading-relaxed text-gray-500">
          <p className="mb-1 font-semibold text-gray-600">Cara kerja</p>
          <ul className="list-disc space-y-1 pl-4">
            <li>Potongan dihitung server dari subtotal template yang memenuhi syarat.</li>
            <li>
              Kupon dan diskon bundel otomatis <strong>tidak ditumpuk</strong> — checkout memakai
              yang lebih besar. Jika nilainya sama, diskon bundel yang dipakai agar kuota kupon hemat.
            </li>
            <li>Total yang dibayar tidak pernah di bawah Rp1.000.</li>
            <li>Kuota direservasi saat order dibuat dan dilepas saat order batal/kedaluwarsa.</li>
            <li>Arsip = nonaktif permanen, bukan hapus: riwayat pemakaian tetap utuh.</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
