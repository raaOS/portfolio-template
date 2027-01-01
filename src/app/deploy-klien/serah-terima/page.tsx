'use client';

import React, { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';

interface HandoverPayload {
  orderId: string;
  slug: string;
  buyerName: string;
  waNumber: string;
  siteUrl: string;
  commitSha: string | null;
  appVersion: string | null;
  r2Pending: boolean;
  adminEmail: string;
  adminPassword: string;
  cfAccountEmail: string;
  cfAccountPassword: string;
  wizardUrl: string | null;
  message: string;
}

function HandoverInner() {
  const params = useSearchParams();
  const token = (params.get('t') || '').trim();

  const [pin, setPin] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [data, setData] = useState<HandoverPayload | null>(null);
  const [copied, setCopied] = useState(false);

  async function handleUnlock(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/owner/client-deploy/handover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, pin }),
      });
      const json = (await res.json().catch(() => ({}))) as HandoverPayload & { error?: string };
      if (!res.ok) {
        setError(json.error || 'Gagal membuka serah terima.');
        return;
      }
      setData(json);
    } catch {
      setError('Koneksi terputus. Coba lagi.');
    } finally {
      setLoading(false);
    }
  }

  async function handleCopy() {
    if (!data) return;
    try {
      await navigator.clipboard.writeText(data.message);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setError('Browser memblokir salin otomatis. Salin manual dari kotak teks.');
    }
  }

  return (
    <main className="min-h-screen bg-neutral-100 px-4 py-8 text-neutral-900">
      <div className="mx-auto max-w-lg rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
          Owner Console · Serah Terima Sekali Baca
        </p>
        <h1 className="mt-1 text-xl font-semibold">Kredensial &amp; Pesan WhatsApp Klien</h1>

        {!token && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            Tautan serah terima tidak memiliki token.
          </div>
        )}

        {token && !data && (
          <form onSubmit={handleUnlock} className="mt-4 space-y-4">
            <p className="text-sm text-neutral-600">
              Masukkan PIN Owner untuk membuka kredensial klien. Tautan ini bersifat sekali baca dan
              langsung hangus setelah dibuka.
            </p>
            <div>
              <label htmlFor="pin" className="block text-xs font-medium text-neutral-700">
                PIN Owner (4 digit)
              </label>
              <input
                id="pin"
                type="password"
                inputMode="numeric"
                maxLength={4}
                pattern="\d{4}"
                required
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                className="mt-1 w-32 rounded-lg border border-neutral-300 px-3 py-2 font-mono text-base tracking-widest focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600"
              />
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-neutral-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-neutral-800 disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
            >
              {loading ? 'Membuka brankas...' : 'Buka Data Serah Terima'}
            </button>
          </form>
        )}

        {data && (
          <div className="mt-4 space-y-4">
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              Tautan sekali baca ini sekarang sudah hangus. Salin pesan di bawah sebelum menutup
              halaman.
            </div>

            <dl className="grid grid-cols-2 gap-2 rounded-xl bg-neutral-50 p-3 text-xs">
              <div>
                <dt className="text-neutral-500">Order / Slug</dt>
                <dd className="font-mono font-medium">
                  {data.orderId} · {data.slug}
                </dd>
              </div>
              <div>
                <dt className="text-neutral-500">Versi Build</dt>
                <dd className="font-mono font-medium">
                  {[data.appVersion, data.commitSha?.slice(0, 7)].filter(Boolean).join(' · ') || '-'}
                </dd>
              </div>
              <div className="col-span-2">
                <dt className="text-neutral-500">Alamat Situs</dt>
                <dd className="font-mono font-medium break-all">{data.siteUrl}</dd>
              </div>
              <div className="col-span-2">
                <dt className="text-neutral-500">Status Media R2</dt>
                <dd className="font-medium">
                  {data.r2Pending ? 'Menunggu aktivasi R2 klien (tautan ada di pesan)' : 'R2 aktif'}
                </dd>
              </div>
            </dl>

            <div>
              <label htmlFor="waMessage" className="block text-xs font-medium text-neutral-700">
                Pesan Serah Terima Siap Kirim
              </label>
              <textarea
                id="waMessage"
                readOnly
                rows={12}
                value={data.message}
                className="mt-1 w-full rounded-xl border border-neutral-300 bg-neutral-50 p-3 font-mono text-xs leading-relaxed focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="flex-1 rounded-xl bg-neutral-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-neutral-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
              >
                {copied ? 'Tersalin ke Clipboard' : 'Salin Pesan Serah Terima'}
              </button>
              {data.waNumber && (
                <a
                  href={`https://wa.me/${encodeURIComponent(data.waNumber)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-xl border border-neutral-300 bg-white px-4 py-2.5 text-sm font-semibold text-neutral-900 hover:bg-neutral-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                >
                  Buka Chat WA
                </a>
              )}
            </div>
            <p className="text-xs text-neutral-500">
              Catatan: tombol &ldquo;Buka Chat WA&rdquo; hanya membuka ruang obrolan pembeli (tanpa
              menaruh password di URL). Tempel pesan yang sudah disalin langsung di WhatsApp.
            </p>
          </div>
        )}
      </div>
    </main>
  );
}

export default function HandoverPage() {
  return (
    <Suspense fallback={<main className="p-8 text-sm text-neutral-600">Memuat...</main>}>
      <HandoverInner />
    </Suspense>
  );
}
