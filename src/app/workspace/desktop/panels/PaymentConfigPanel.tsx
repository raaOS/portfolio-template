'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { CreditCard, Plus, RefreshCw, Save, Trash2 } from 'lucide-react';
import { useToast } from '@/contexts/ToastContext';
import { getWritableCsrfToken } from '@/lib/security/client-csrf';
import type { PaymentConfig, QRISAccount } from '@/lib/services/paymentConfigService';

const EMPTY_CONFIG: PaymentConfig = {
  qrisImageUrl: '',
  qrisStaticPayload: '',
  qrisAccounts: [
    {
      id: 'qris-1',
      label: 'QRIS 1 (Utama)',
      imageUrl: '',
      staticPayload: '',
      isActive: true,
    },
  ],
  qrisDynamicEnabled: false,
  qrisUniqueAmountEnabled: true,
  qrisUniqueAmountMaxOffset: 999,
  bankName: '',
  bankAccountNumber: '',
  bankAccountName: '',
  paymentInstructions: 'Transfer tepat sesuai nominal tagihan.',
  verificationHours: '08:00 – 22:00 WIB (maks. 1x24 jam)',
  adminWhatsapp: '',
  isActive: false,
};

/**
 * Panel Pengaturan Pembayaran (T-047 — Owner Only).
 * Mengelola status penerimaan pembayaran, QRIS statis/dinamis, kode unik,
 * rekening bank tujuan, jam verifikasi, dan instruksi pembayaran.
 */
export default function PaymentConfigPanel() {
  const { showError, showSuccess } = useToast();
  const [form, setForm] = useState<PaymentConfig>(EMPTY_CONFIG);
  const [savedSnapshot, setSavedSnapshot] = useState<string>(JSON.stringify(EMPTY_CONFIG));
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [loadError, setLoadError] = useState('');

  const fetchConfig = useCallback(async (signal?: AbortSignal) => {
    setIsLoading(true);
    setLoadError('');
    try {
      const res = await fetch('/api/admin/payment-config', {
        credentials: 'include',
        signal,
      });
      const data = (await res.json().catch(() => ({}))) as {
        config?: PaymentConfig;
        error?: string;
      };
      if (!res.ok || !data.config) {
        throw new Error(data.error || `HTTP ${res.status}`);
      }
      setForm(data.config);
      setSavedSnapshot(JSON.stringify(data.config));
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return;
      const msg = err instanceof Error ? err.message : 'Gagal memuat konfigurasi pembayaran.';
      setLoadError(msg);
    } finally {
      if (!signal?.aborted) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => void fetchConfig(controller.signal), 0);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [fetchConfig]);

  const isDirty = JSON.stringify(form) !== savedSnapshot;

  const updateAccount = (index: number, patch: Partial<QRISAccount>) => {
    setForm((prev) => {
      const nextAccounts = prev.qrisAccounts.map((acc, i) =>
        i === index ? { ...acc, ...patch } : acc
      );
      const primary = nextAccounts[0];
      return {
        ...prev,
        qrisAccounts: nextAccounts,
        qrisImageUrl: primary?.imageUrl ?? prev.qrisImageUrl,
        qrisStaticPayload: primary?.staticPayload ?? prev.qrisStaticPayload,
      };
    });
  };

  const handleAddAccount = () => {
    setForm((prev) => {
      const nextIndex = prev.qrisAccounts.length + 1;
      return {
        ...prev,
        qrisAccounts: [
          ...prev.qrisAccounts,
          {
            id: `qris-${Date.now()}`,
            label: `QRIS ${nextIndex}`,
            imageUrl: '',
            staticPayload: '',
            isActive: true,
          },
        ],
      };
    });
  };

  const handleRemoveAccount = (index: number) => {
    setForm((prev) => {
      if (prev.qrisAccounts.length <= 1) return prev;
      const nextAccounts = prev.qrisAccounts.filter((_, i) => i !== index);
      const primary = nextAccounts[0];
      return {
        ...prev,
        qrisAccounts: nextAccounts,
        qrisImageUrl: primary?.imageUrl ?? '',
        qrisStaticPayload: primary?.staticPayload ?? '',
      };
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const primary = form.qrisAccounts[0];
      const payload: PaymentConfig = {
        ...form,
        qrisImageUrl: primary?.imageUrl || form.qrisImageUrl,
        qrisStaticPayload: primary?.staticPayload || form.qrisStaticPayload,
      };

      const res = await fetch('/api/admin/payment-config', {
        method: 'PUT',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'x-csrf-token': getWritableCsrfToken(),
        },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as {
        config?: PaymentConfig;
        error?: string;
        message?: string;
      };
      if (!res.ok || !data.config) {
        throw new Error(data.error || `HTTP ${res.status}`);
      }
      setForm(data.config);
      setSavedSnapshot(JSON.stringify(data.config));
      showSuccess(data.message || 'Konfigurasi pembayaran disimpan.');
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Gagal menyimpan konfigurasi pembayaran.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="flex h-full flex-col bg-[#f5f5f7]/60">
      <div className="flex shrink-0 items-center justify-between border-b border-black/10 bg-white px-5 py-3">
        <div className="flex items-center gap-2 text-xs font-medium text-gray-600">
          <CreditCard className="h-4 w-4 text-emerald-600" aria-hidden="true" />
          <span>
            {isLoading
              ? 'Memuat konfigurasi…'
              : form.isActive
                ? 'Penerimaan pembayaran aktif'
                : 'Penerimaan pembayaran nonaktif'}
          </span>
        </div>
        <button
          type="button"
          onClick={() => void fetchConfig()}
          disabled={isLoading || isSaving}
          className="inline-flex items-center gap-1.5 rounded-lg border border-black/10 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 transition-colors hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
          Segarkan
        </button>
      </div>

      <form onSubmit={handleSave} className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-5">
        {loadError && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700"
          >
            {loadError}
          </div>
        )}

        {/* Status Pembayaran */}
        <section className="rounded-xl border border-black/10 bg-white p-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <label
                htmlFor="payment-is-active"
                className="block text-sm font-semibold text-gray-900"
                title="Matikan sementara jika proses order baru sedang ditutup."
              >
                Aktifkan Pembayaran Checkout
              </label>
              <p className="sr-only" title="Matikan sementara jika proses order baru sedang ditutup.">
                Matikan jika order baru sedang ditutup.
              </p>
            </div>
            <button
              id="payment-is-active"
              type="button"
              role="switch"
              aria-checked={form.isActive}
              disabled={isLoading || isSaving}
              onClick={() => setForm((prev) => ({ ...prev, isActive: !prev.isActive }))}
              className="relative inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 disabled:opacity-50"
            >
              <span
                className={`inline-flex h-6 w-11 items-center rounded-full border-2 border-transparent transition-colors ${
                  form.isActive ? 'bg-emerald-600' : 'bg-gray-200'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${
                    form.isActive ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </span>
            </button>
          </div>
        </section>

        {/* QRIS Section */}
        <section className="space-y-4 rounded-xl border border-black/10 bg-white p-4">
          <div className="flex items-center justify-between gap-4 border-b border-black/5 pb-3">
            <div>
              <h2
                className="text-sm font-semibold text-gray-900"
                title="Atur gambar QRIS statis dan payload EMVCo untuk generate QRIS dinamis per order."
              >
                QRIS &amp; Nominal Unik
              </h2>
              <p
                className="sr-only"
                title="Atur gambar QRIS statis dan payload EMVCo untuk generate QRIS dinamis per order."
              >
                Atur gambar QRIS statis dan payload EMVCo untuk generate QRIS dinamis per order.
              </p>
            </div>
            <button
              type="button"
              onClick={handleAddAccount}
              disabled={isLoading || isSaving || form.qrisAccounts.length >= 4}
              className="inline-flex items-center gap-1 rounded-lg border border-black/10 bg-white px-2.5 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Tambah QRIS
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex items-center justify-between rounded-lg border border-black/10 px-3 py-2">
              <div>
                <label
                  htmlFor="qris-dynamic-enabled"
                  className="block text-xs font-semibold text-gray-800"
                  title="Sisipkan nominal tagihan ke QR"
                >
                  QRIS Dinamis Otomatis
                </label>
                <p className="sr-only">Sisipkan nominal tagihan ke QR</p>
              </div>
              <button
                id="qris-dynamic-enabled"
                type="button"
                role="switch"
                aria-checked={form.qrisDynamicEnabled}
                disabled={isLoading || isSaving}
                onClick={() =>
                  setForm((prev) => ({ ...prev, qrisDynamicEnabled: !prev.qrisDynamicEnabled }))
                }
                className="relative inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
              >
                <span
                  className={`inline-flex h-6 w-11 items-center rounded-full border-2 border-transparent transition-colors ${
                    form.qrisDynamicEnabled ? 'bg-emerald-600' : 'bg-gray-200'
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${
                      form.qrisDynamicEnabled ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </span>
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 rounded-lg border border-black/10 px-3 py-2">
              <div>
                <label
                  htmlFor="qris-unique-enabled"
                  className="block text-xs font-semibold text-gray-800"
                  title="Maks. offset Rp1–9999"
                >
                  Kode Unik Nominal
                </label>
                <p className="sr-only">Maks. offset Rp1–9999</p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  id="qris-unique-offset"
                  type="number"
                  min={1}
                  max={9999}
                  aria-label="Batas maksimal kode unik nominal"
                  value={form.qrisUniqueAmountMaxOffset}
                  disabled={isLoading || isSaving || !form.qrisUniqueAmountEnabled}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      qrisUniqueAmountMaxOffset: Number(e.target.value) || 1,
                    }))
                  }
                  className="w-20 rounded-md border border-gray-300 px-2 py-1 text-right font-mono text-xs text-gray-900 focus:border-emerald-600 focus:outline-none disabled:bg-gray-50"
                />
                <button
                  id="qris-unique-enabled"
                  type="button"
                  role="switch"
                  aria-checked={form.qrisUniqueAmountEnabled}
                  disabled={isLoading || isSaving}
                  onClick={() =>
                    setForm((prev) => ({
                      ...prev,
                      qrisUniqueAmountEnabled: !prev.qrisUniqueAmountEnabled,
                    }))
                  }
                  className="relative inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
                >
                  <span
                    className={`inline-flex h-6 w-11 items-center rounded-full border-2 border-transparent transition-colors ${
                      form.qrisUniqueAmountEnabled ? 'bg-emerald-600' : 'bg-gray-200'
                    }`}
                  >
                    <span
                      className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${
                        form.qrisUniqueAmountEnabled ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </span>
                </button>
              </div>
            </div>
          </div>

          <div className="divide-y divide-black/5">
            {form.qrisAccounts.map((acc, index) => (
              <div key={acc.id || index} className="space-y-3 py-3 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <label htmlFor={`qris-label-${index}`} className="sr-only">
                      Label QRIS {index + 1}
                    </label>
                    <input
                      id={`qris-label-${index}`}
                      type="text"
                      value={acc.label}
                      disabled={isLoading || isSaving}
                      onChange={(e) => updateAccount(index, { label: e.target.value })}
                      placeholder={`QRIS ${index + 1}`}
                      className="rounded-lg border border-gray-300 px-2.5 py-1 text-xs font-semibold text-gray-900 focus:border-emerald-600 focus:outline-none"
                    />
                    <label className="inline-flex items-center gap-1.5 text-xs text-gray-600">
                      <input
                        type="checkbox"
                        checked={acc.isActive}
                        disabled={isLoading || isSaving}
                        onChange={(e) => updateAccount(index, { isActive: e.target.checked })}
                        className="rounded border-gray-300 text-emerald-600 focus:ring-emerald-600"
                      />
                      Aktif
                    </label>
                  </div>
                  {form.qrisAccounts.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveAccount(index)}
                      disabled={isLoading || isSaving}
                      className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-rose-600 hover:bg-rose-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Hapus
                    </button>
                  )}
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor={`qris-image-${index}`}
                      className="mb-1 block text-xs font-medium text-gray-700"
                    >
                      URL Gambar QRIS Statis
                    </label>
                    <input
                      id={`qris-image-${index}`}
                      type="url"
                      value={acc.imageUrl}
                      disabled={isLoading || isSaving}
                      onChange={(e) => updateAccount(index, { imageUrl: e.target.value })}
                      placeholder="https://.../qris.png"
                      className="w-full rounded-lg border border-gray-300 px-3 py-2 text-xs text-gray-900 focus:border-emerald-600 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor={`qris-payload-${index}`}
                      className="mb-1 block text-xs font-medium text-gray-700"
                    >
                      Payload QRIS Statis (EMVCo)
                    </label>
                    <input
                      id={`qris-payload-${index}`}
                      type="text"
                      value={acc.staticPayload}
                      disabled={isLoading || isSaving}
                      onChange={(e) => updateAccount(index, { staticPayload: e.target.value })}
                      placeholder="000201010211..."
                      className="w-full rounded-lg border border-gray-300 px-3 py-2 font-mono text-xs text-gray-900 focus:border-emerald-600 focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Rekening Bank */}
        <section className="space-y-3 rounded-xl border border-black/10 bg-white p-4">
          <h2 className="text-sm font-semibold text-gray-900">Transfer Rekening Bank</h2>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="bank-name" className="mb-1 block text-xs font-medium text-gray-700">
                Nama Bank
              </label>
              <input
                id="bank-name"
                type="text"
                value={form.bankName}
                disabled={isLoading || isSaving}
                onChange={(e) => setForm((prev) => ({ ...prev, bankName: e.target.value }))}
                placeholder="BCA / BRI / Mandiri"
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-xs text-gray-900 focus:border-emerald-600 focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="bank-account-number"
                className="mb-1 block text-xs font-medium text-gray-700"
              >
                Nomor Rekening
              </label>
              <input
                id="bank-account-number"
                type="text"
                inputMode="numeric"
                value={form.bankAccountNumber}
                disabled={isLoading || isSaving}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, bankAccountNumber: e.target.value }))
                }
                placeholder="1234567890"
                className="w-full rounded-lg border border-gray-300 px-3 py-2 font-mono text-xs text-gray-900 focus:border-emerald-600 focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="bank-account-name"
                className="mb-1 block text-xs font-medium text-gray-700"
              >
                Atas Nama
              </label>
              <input
                id="bank-account-name"
                type="text"
                value={form.bankAccountName}
                disabled={isLoading || isSaving}
                onChange={(e) => setForm((prev) => ({ ...prev, bankAccountName: e.target.value }))}
                placeholder="Nama pemilik rekening"
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-xs text-gray-900 focus:border-emerald-600 focus:outline-none"
              />
            </div>
          </div>
        </section>

        {/* Jam Verifikasi & Instruksi */}
        <section className="space-y-3 rounded-xl border border-black/10 bg-white p-4">
          <h2 className="text-sm font-semibold text-gray-900">Verifikasi &amp; Instruksi</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="verification-hours"
                className="mb-1 block text-xs font-medium text-gray-700"
              >
                Jam Operasional Verifikasi
              </label>
              <input
                id="verification-hours"
                type="text"
                value={form.verificationHours}
                disabled={isLoading || isSaving}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, verificationHours: e.target.value }))
                }
                placeholder="08:00 – 22:00 WIB (maks. 1x24 jam)"
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-xs text-gray-900 focus:border-emerald-600 focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="payment-instructions"
                className="mb-1 block text-xs font-medium text-gray-700"
              >
                Instruksi Tambahan
              </label>
              <input
                id="payment-instructions"
                type="text"
                value={form.paymentInstructions}
                disabled={isLoading || isSaving}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, paymentInstructions: e.target.value }))
                }
                placeholder="Transfer tepat sesuai nominal tagihan."
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-xs text-gray-900 focus:border-emerald-600 focus:outline-none"
              />
            </div>
          </div>
        </section>

        <div className="flex items-center justify-end gap-3 pt-1">
          <button
            type="submit"
            disabled={isLoading || isSaving || !isDirty}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
            {isSaving ? 'Menyimpan…' : 'Simpan Pengaturan'}
          </button>
        </div>
      </form>
    </div>
  );
}
