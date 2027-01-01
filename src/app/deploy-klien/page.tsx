'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';

interface TicketInfo {
  orderId: string;
  slug: string;
  status: string;
  expiresAt: string;
  cfAccountEmail: string;
  buyerName: string;
  buyerEmail: string;
  templateId: string;
  orderStatus: string;
}

interface PermCheck {
  key: string;
  label: string;
  ok: boolean;
  note: string;
}

function DeployClientFormInner() {
  const params = useSearchParams();
  const token = (params.get('t') || '').trim();

  const [ticket, setTicket] = useState<TicketInfo | null>(null);
  const [loadError, setLoadError] = useState<string>(
    token ? '' : 'Tautan tidak memiliki token deploy.'
  );
  const [loading, setLoading] = useState<boolean>(Boolean(token));

  const [accountId, setAccountId] = useState('');
  const [apiToken, setApiToken] = useState('');
  const [showToken, setShowToken] = useState(false);
  const [cfAccountPassword, setCfAccountPassword] = useState('');
  const [pin, setPin] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [checks, setChecks] = useState<PermCheck[]>([]);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!token) return;
    const ctrl = new AbortController();
    fetch(`/api/owner/client-deploy/submit?t=${encodeURIComponent(token)}`, {
      signal: ctrl.signal,
    })
      .then(async (res) => {
        const data = (await res.json().catch(() => ({}))) as TicketInfo & { error?: string };
        if (!res.ok) throw new Error(data.error || 'Tautan tidak valid atau kedaluwarsa.');
        setTicket(data);
      })
      .catch((err) => {
        if ((err as Error).name !== 'AbortError') {
          setLoadError((err as Error).message || 'Gagal memuat tiket deploy.');
        }
      })
      .finally(() => setLoading(false));

    return () => ctrl.abort();
  }, [token]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setSubmitError('');
    setChecks([]);
    try {
      const res = await fetch('/api/owner/client-deploy/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, pin, accountId, apiToken, cfAccountPassword }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        checks?: PermCheck[];
      };
      if (Array.isArray(data.checks)) setChecks(data.checks);
      if (!res.ok) {
        setSubmitError(data.error || 'Gagal memproses deploy.');
        return;
      }
      setDone(true);
    } catch {
      setSubmitError('Koneksi terputus. Coba kirim ulang.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen bg-neutral-100 px-4 py-8 text-neutral-900">
      <div className="mx-auto max-w-lg rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
          Owner Console · Deploy Klien
        </p>
        <h1 className="mt-1 text-xl font-semibold">Kirim Kredensial Cloudflare Klien</h1>

        {loading && <p className="mt-4 text-sm text-neutral-600">Memeriksa tautan tiket...</p>}

        {!loading && loadError && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            {loadError}
          </div>
        )}

        {!loading && ticket && done && (
          <div className="mt-4 space-y-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
            <p className="font-semibold">Brankas tersimpan &amp; GitHub Actions terpicu.</p>
            <p>
              Build untuk <code className="font-mono font-semibold">{ticket.slug}</code> sedang
              berjalan. Kamu bisa tutup halaman ini — progres akan masuk otomatis ke Telegram.
            </p>
          </div>
        )}

        {!loading && ticket && !done && (
          <>
            <dl className="mt-4 grid grid-cols-2 gap-2 rounded-xl bg-neutral-50 p-3 text-xs">
              <div>
                <dt className="text-neutral-500">Order</dt>
                <dd className="font-mono font-medium">{ticket.orderId}</dd>
              </div>
              <div>
                <dt className="text-neutral-500">Slug</dt>
                <dd className="font-mono font-medium">{ticket.slug}</dd>
              </div>
              <div>
                <dt className="text-neutral-500">Pembeli</dt>
                <dd className="font-medium">{ticket.buyerName}</dd>
              </div>
              <div>
                <dt className="text-neutral-500">Template</dt>
                <dd className="font-mono font-medium">{ticket.templateId || 'otomatis'}</dd>
              </div>
              <div className="col-span-2">
                <dt className="text-neutral-500">Email Akun Cloudflare Klien</dt>
                <dd className="font-mono font-medium">{ticket.cfAccountEmail}</dd>
              </div>
              <div className="col-span-2">
                <dt className="text-neutral-500">Email Login /workspace</dt>
                <dd className="font-mono font-medium">{ticket.buyerEmail || '-'}</dd>
              </div>
            </dl>

            <p className="mt-3 text-xs text-neutral-600">
              Pastikan ini akun Cloudflare khusus klien (bukan akun produksi owner). Token akan diuji
              5 izin (Account Settings Read, D1 Edit, Workers Edit, KV Edit, R2 Edit) lalu disimpan
              terenkripsi AES-256-GCM di Brankas R2.
            </p>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div>
                <label htmlFor="accountId" className="block text-xs font-medium text-neutral-700">
                  Cloudflare Account ID Klien (32 karakter)
                </label>
                <input
                  id="accountId"
                  type="text"
                  required
                  autoComplete="off"
                  spellCheck={false}
                  value={accountId}
                  onChange={(e) => setAccountId(e.target.value)}
                  placeholder="contoh: 1a2b3c4d..."
                  className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 font-mono text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600"
                />
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label htmlFor="apiToken" className="block text-xs font-medium text-neutral-700">
                    Cloudflare API Token Klien
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowToken((v) => !v)}
                    className="text-xs font-medium text-blue-700 underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600"
                  >
                    {showToken ? 'Sembunyikan' : 'Tampilkan'}
                  </button>
                </div>
                <input
                  id="apiToken"
                  type={showToken ? 'text' : 'password'}
                  required
                  autoComplete="off"
                  spellCheck={false}
                  value={apiToken}
                  onChange={(e) => setApiToken(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 font-mono text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600"
                />
              </div>

              <div>
                <label
                  htmlFor="cfAccountPassword"
                  className="block text-xs font-medium text-neutral-700"
                >
                  Password Akun Cloudflare Klien (opsional, untuk serah terima)
                </label>
                <input
                  id="cfAccountPassword"
                  type="password"
                  autoComplete="new-password"
                  value={cfAccountPassword}
                  onChange={(e) => setCfAccountPassword(e.target.value)}
                  placeholder="Kosongkan jika tidak perlu disimpan di brankas"
                  className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600"
                />
              </div>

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

              {submitError && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800"
                >
                  {submitError}
                </div>
              )}

              {checks.length > 0 && (
                <ul className="space-y-1.5 rounded-xl border border-neutral-200 bg-neutral-50 p-3 text-xs">
                  {checks.map((c) => (
                    <li key={c.key} className="flex items-start justify-between gap-2">
                      <span className="font-medium text-neutral-800">{c.label}</span>
                      <span className={c.ok ? 'text-emerald-700' : 'font-semibold text-red-700'}>
                        {c.ok ? 'OK' : 'GAGAL'} — {c.note}
                      </span>
                    </li>
                  ))}
                </ul>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-xl bg-neutral-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-neutral-800 disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
              >
                {submitting ? 'Menguji 5 izin & memicu build...' : 'Uji Token & Mulai Deploy'}
              </button>
            </form>
          </>
        )}
      </div>
    </main>
  );
}

export default function DeployClientPage() {
  return (
    <Suspense fallback={<main className="p-8 text-sm text-neutral-600">Memuat...</main>}>
      <DeployClientFormInner />
    </Suspense>
  );
}
