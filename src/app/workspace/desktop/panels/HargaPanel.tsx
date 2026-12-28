'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Banknote, Save } from 'lucide-react';
import { getWritableCsrfToken } from '@/lib/security/client-csrf';
import { formatIdr } from '@/constants/pricing';
import QuietDisclosure from '@/components/admin/QuietDisclosure';

/**
 * Panel Harga Jual (PK4): owner mengubah harga dasar template tanpa deploy.
 * Tersimpan di D1 `platform_settings` (key `base_price_idr`); halaman jualan
 * (`/`) & checkout membaca via cache 60 detik (ISR + cache service), nominal
 * order tetap dihitung server — tampilan di sini hanya display.
 *
 * Panel ini juga mengelola nomor WhatsApp owner (key `owner_whatsapp`) yang
 * dipakai tombol "Pesan" di halaman jualan dan link WA di halaman order —
 * ganti nomor cukup dari sini, tanpa deploy ulang.
 */
export default function HargaPanel() {
  const [currentPrice, setCurrentPrice] = useState<number | null>(null);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');

  // Nomor WhatsApp owner — tombol "Pesan" di halaman jualan & halaman order.
  const [adminWhatsapp, setAdminWhatsapp] = useState('');
  const [waInput, setWaInput] = useState('');
  const [isSavingWa, setIsSavingWa] = useState(false);
  const [waError, setWaError] = useState('');
  const [waStatus, setWaStatus] = useState('');

  // Diskon bundel otomatis (v1.3.93): { minItems, percent } per tier.
  // Kupon & bundel tidak ditumpuk — checkout memakai yang lebih besar.
  const [bundleTiers, setBundleTiers] = useState<Array<{ minItems: string; percent: string }>>([]);
  const [savedBundleTiers, setSavedBundleTiers] = useState<Array<{ minItems: number; percent: number }>>([]);
  const [isSavingBundle, setIsSavingBundle] = useState(false);
  const [bundleError, setBundleError] = useState('');
  const [bundleStatus, setBundleStatus] = useState('');

  const fetchPrice = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const res = await fetch('/api/admin/pricing');
      const data = await res.json().catch(() => ({}));
      if (!res.ok || typeof data.basePrice !== 'number') {
        throw new Error(data.error || `HTTP ${res.status}`);
      }
      setCurrentPrice(data.basePrice);
      setInputValue(String(data.basePrice));
      const wa = typeof data.adminWhatsapp === 'string' ? data.adminWhatsapp : '';
      setAdminWhatsapp(wa);
      setWaInput(wa);

      if (Array.isArray(data.bundleTiers)) {
        const tiers = data.bundleTiers
          .map((tier: { minItems?: unknown; percent?: unknown }) => ({
            minItems: Number(tier?.minItems),
            percent: Number(tier?.percent),
          }))
          .filter((tier: { minItems: number; percent: number }) => Number.isFinite(tier.minItems));
        setSavedBundleTiers(tiers);
        setBundleTiers(
          tiers.map((tier: { minItems: number; percent: number }) => ({
            minItems: String(tier.minItems),
            percent: String(tier.percent),
          }))
        );
      }
    } catch (err) {
      console.error('[HargaPanel] Gagal memuat harga:', err);
      setError('Gagal memuat harga. Coba segarkan.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Load awal ditunda ke macrotask berikutnya agar tidak memanggil setState
  // secara sinkron di dalam effect (rule react-hooks/set-state-in-effect).
  useEffect(() => {
    const timer = setTimeout(() => void fetchPrice(), 0);
    return () => clearTimeout(timer);
  }, [fetchPrice]);

  const numericInput = Number(String(inputValue).replace(/[^0-9]/g, ''));
  const preview = Number.isFinite(numericInput) && numericInput > 0 ? numericInput : null;
  const dirty = preview !== null && preview !== currentPrice;

  // Nomor WA dinormalkan ke murni digit (format wa.me); kosong = sah
  // (tombol "Pesan" lalu diarahkan ke halaman checkout).
  const waDigits = waInput.replace(/\D/g, '');
  const waDirty = waDigits !== adminWhatsapp;
  const waInvalid = waDigits.length > 0 && (waDigits.length < 8 || waDigits.length > 15);

  const handleSave = async () => {
    if (preview === null) {
      setError('Masukkan nominal harga yang valid.');
      return;
    }
    setIsSaving(true);
    setError('');
    setStatus('');
    try {
      const token = getWritableCsrfToken();
      const res = await fetch('/api/admin/pricing', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'x-csrf-token': token,
        },
        credentials: 'include',
        body: JSON.stringify({ basePrice: preview }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);

      setCurrentPrice(data.basePrice);
      setInputValue(String(data.basePrice));
      setStatus(
        `Harga disimpan: ${formatIdr(data.basePrice)}. Halaman jualan & checkout menyusul (cache 60 detik).`
      );
    } catch (err) {
      console.error('[HargaPanel] Gagal simpan harga:', err);
      setError(err instanceof Error ? err.message : 'Gagal menyimpan harga.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveWa = async () => {
    if (waInvalid) {
      setWaError('Nomor harus 8–15 digit (contoh: 6281234567890).');
      return;
    }
    setIsSavingWa(true);
    setWaError('');
    setWaStatus('');
    try {
      const token = getWritableCsrfToken();
      const res = await fetch('/api/admin/pricing', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'x-csrf-token': token,
        },
        credentials: 'include',
        body: JSON.stringify({ adminWhatsapp: waDigits }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);

      const saved = typeof data.adminWhatsapp === 'string' ? data.adminWhatsapp : '';
      setAdminWhatsapp(saved);
      setWaInput(saved);
      setWaStatus(
        saved
          ? `Nomor disimpan: ${saved}. Tombol "Pesan" di halaman jualan & order menyusul (cache 60 detik).`
          : 'Nomor dikosongkan — tombol "Pesan" diarahkan ke halaman checkout.'
      );
    } catch (err) {
      console.error('[HargaPanel] Gagal simpan nomor WA:', err);
      setWaError(err instanceof Error ? err.message : 'Gagal menyimpan nomor WhatsApp.');
    } finally {
      setIsSavingWa(false);
    }
  };

  const bundlePreview = bundleTiers
    .map((tier) => ({ minItems: Number(tier.minItems), percent: Number(tier.percent) }))
    .filter((tier) => Number.isFinite(tier.minItems) && Number.isFinite(tier.percent))
    .sort((a, b) => a.minItems - b.minItems);
  const bundleDirty =
    JSON.stringify(bundlePreview) !==
    JSON.stringify([...savedBundleTiers].sort((a, b) => a.minItems - b.minItems));

  const handleSaveBundle = async () => {
    setBundleError('');
    setBundleStatus('');

    if (bundlePreview.length > 5) {
      setBundleError('Maksimal 5 tier diskon bundel.');
      return;
    }
    for (const tier of bundlePreview) {
      if (!Number.isInteger(tier.minItems) || tier.minItems < 2 || tier.minItems > 10) {
        setBundleError('Jumlah template per tier harus bilangan bulat 2–10.');
        return;
      }
      if (!Number.isInteger(tier.percent) || tier.percent < 1 || tier.percent > 50) {
        setBundleError('Persentase diskon harus bilangan bulat 1–50.');
        return;
      }
    }

    setIsSavingBundle(true);
    try {
      const token = getWritableCsrfToken();
      const res = await fetch('/api/admin/pricing', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'x-csrf-token': token,
        },
        credentials: 'include',
        body: JSON.stringify({ bundleTiers: bundlePreview }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);

      const tiers = Array.isArray(data.bundleTiers) ? data.bundleTiers : bundlePreview;
      setSavedBundleTiers(tiers);
      setBundleTiers(
        tiers.map((tier: { minItems: number; percent: number }) => ({
          minItems: String(tier.minItems),
          percent: String(tier.percent),
        }))
      );
      setBundleStatus('Diskon bundel disimpan. Checkout memakai aturan baru dalam ≤60 detik.');
    } catch (err) {
      console.error('[HargaPanel] Gagal simpan diskon bundel:', err);
      setBundleError(err instanceof Error ? err.message : 'Gagal menyimpan diskon bundel.');
    } finally {
      setIsSavingBundle(false);
    }
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex shrink-0 items-center justify-between border-b border-gray-100 bg-gray-50/50 px-6 py-3">
        <div className="flex items-center gap-2 text-sm text-gray-500">
          <Banknote size={16} className="text-amber-600" />
          <span>
            {isLoading
              ? 'Memuat…'
              : currentPrice !== null
                ? `Harga aktif: ${formatIdr(currentPrice)}`
                : 'Harga belum termuat'}
          </span>
        </div>
        <button
          onClick={() => void fetchPrice()}
          disabled={isLoading || isSaving}
          className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 shadow-sm transition-colors hover:bg-gray-50 disabled:opacity-50"
        >
          Segarkan
        </button>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-6">
        <div className="rounded-xl border border-gray-200 bg-white p-5">
          <label htmlFor="base-price" className="mb-1 block text-sm font-semibold text-gray-800">
            Harga dasar template (Rp)
          </label>
          <input
            id="base-price"
            type="text"
            inputMode="numeric"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value.replace(/[^0-9]/g, ''))}
            placeholder="199000"
            className="w-full max-w-xs rounded-lg border border-gray-300 px-3 py-2 font-mono text-sm text-gray-900 outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-100"
          />
          <p className="mt-2 text-sm text-gray-600">
            Pratinjau: <strong>{preview !== null ? formatIdr(preview) : '—'}</strong>
            {currentPrice !== null && preview !== null && preview !== currentPrice && (
              <span className="ml-2 text-amber-700">
                (berubah dari {formatIdr(currentPrice)})
              </span>
            )}
          </p>
          <button
            onClick={() => void handleSave()}
            disabled={isLoading || isSaving || !dirty}
            className="mt-4 flex items-center gap-2 rounded-lg bg-amber-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition-colors hover:bg-amber-700 disabled:opacity-50"
          >
            <Save size={15} />
            {isSaving ? 'Menyimpan…' : 'Simpan Harga'}
          </button>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5">
          <h3
            className="mb-1 text-sm font-semibold text-gray-800"
            title="Pembeli yang memilih beberapa template sekaligus mendapat potongan otomatis. Kupon dan bundel tidak ditumpuk — checkout memakai yang lebih besar."
          >
            Diskon bundel otomatis
          </h3>
          <p
            className="sr-only"
            title="Pembeli yang memilih beberapa template sekaligus mendapat potongan otomatis. Kupon dan bundel tidak ditumpuk — checkout memakai yang lebih besar."
          >
            Potongan otomatis jika pembeli mengambil beberapa template.
          </p>

          <div className="space-y-2">
            {bundleTiers.length === 0 && (
              <p className="text-xs text-gray-500">Belum ada tier — pembelian multi-template tanpa diskon.</p>
            )}
            {bundleTiers.map((tier, index) => (
              <div key={index} className="flex flex-wrap items-center gap-2 text-sm text-gray-700">
                <span>Mulai</span>
                <input
                  type="text"
                  inputMode="numeric"
                  aria-label="Jumlah template minimal pada tier"
                  value={tier.minItems}
                  onChange={(e) =>
                    setBundleTiers((prev) =>
                      prev.map((item, i) =>
                        i === index ? { ...item, minItems: e.target.value.replace(/[^0-9]/g, '') } : item
                      )
                    )
                  }
                  className="w-16 rounded-lg border border-gray-300 px-2 py-1.5 text-center font-mono text-sm outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-100"
                />
                <span>template → diskon</span>
                <input
                  type="text"
                  inputMode="numeric"
                  aria-label="Persentase diskon tier"
                  value={tier.percent}
                  onChange={(e) =>
                    setBundleTiers((prev) =>
                      prev.map((item, i) =>
                        i === index ? { ...item, percent: e.target.value.replace(/[^0-9]/g, '') } : item
                      )
                    )
                  }
                  className="w-16 rounded-lg border border-gray-300 px-2 py-1.5 text-center font-mono text-sm outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-100"
                />
                <span>%</span>
                <button
                  type="button"
                  onClick={() => setBundleTiers((prev) => prev.filter((_, i) => i !== index))}
                  className="ml-auto rounded border border-gray-200 px-2 py-1 text-xs text-rose-600 hover:bg-rose-50"
                >
                  Hapus
                </button>
              </div>
            ))}
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setBundleTiers((prev) => [...prev, { minItems: '2', percent: '10' }])
              }
              disabled={bundleTiers.length >= 5}
              className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
            >
              + Tambah tier
            </button>
            <button
              onClick={() => void handleSaveBundle()}
              disabled={isLoading || isSavingBundle || !bundleDirty}
              className="flex items-center gap-2 rounded-lg bg-amber-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition-colors hover:bg-amber-700 disabled:opacity-50"
            >
              <Save size={15} />
              {isSavingBundle ? 'Menyimpan…' : 'Simpan Diskon Bundel'}
            </button>
          </div>
          {bundleError && <p className="mt-2 text-sm text-red-600">{bundleError}</p>}
          {bundleStatus && <p className="mt-2 text-sm text-emerald-600">{bundleStatus}</p>}
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5">
          <label
            htmlFor="owner-whatsapp"
            className="mb-1 block text-sm font-semibold text-gray-800"
            title="Khusus urusan transaksi: tombol WA di halaman status pesanan dan tombol Pesan di halaman jualan. Kontak publik diatur terpisah di Komunikasi → Contacts."
          >
            WhatsApp Transaksi
          </label>
          <p className="sr-only">
            Nomor untuk transaksi dan tombol Pesan. Kontak publik diatur terpisah di Komunikasi.
          </p>
          <input
            id="owner-whatsapp"
            type="text"
            inputMode="tel"
            autoComplete="off"
            value={waInput}
            onChange={(e) => setWaInput(e.target.value)}
            placeholder="6281234567890"
            className="w-full max-w-xs rounded-lg border border-gray-300 px-3 py-2 font-mono text-sm text-gray-900 outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-100"
          />
          <p className="mt-2 text-sm text-gray-600">
            {adminWhatsapp ? (
              <>
                Aktif: <strong>{adminWhatsapp}</strong>
                {waDirty && <span className="ml-2 text-amber-700">(berubah)</span>}
              </>
            ) : (
              <>Belum diisi — tombol &quot;Pesan&quot; mengarah ke halaman checkout.</>
            )}
          </p>
          <button
            onClick={() => void handleSaveWa()}
            disabled={isLoading || isSavingWa || !waDirty || waInvalid}
            className="mt-4 flex items-center gap-2 rounded-lg bg-amber-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition-colors hover:bg-amber-700 disabled:opacity-50"
          >
            <Save size={15} />
            {isSavingWa ? 'Menyimpan…' : 'Simpan Nomor'}
          </button>
          {waError && <p className="mt-2 text-sm text-red-600">{waError}</p>}
          {waStatus && <p className="mt-2 text-sm text-emerald-600">{waStatus}</p>}
        </div>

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

        <QuietDisclosure summary="Catatan harga">
          <ul className="list-disc space-y-1 pl-4">
            <li>Harga tampil di halaman jualan dan checkout; order yang sudah dibuat nominalnya tetap (terkunci di orders).</li>
            <li>Nominal tagihan tetap dihitung server dari database — bukan dari browser pengunjung.</li>
            <li>Guardrail input: Rp50.000 – Rp50.000.000 (bilangan bulat).</li>
            <li>Belum pernah disimpan → memakai harga bawaan <code>BASE_PRICE</code>.</li>
            <li>
              Nomor WhatsApp dipakai tombol &quot;Pesan&quot; (wa.me) di halaman jualan
              dan link konfirmasi di halaman order. Kosongkan untuk mengarahkan
              &quot;Pesan&quot; ke halaman checkout.
            </li>
          </ul>
        </QuietDisclosure>
      </div>
    </div>
  );
}
