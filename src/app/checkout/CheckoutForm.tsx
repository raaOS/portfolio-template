'use client';

import './checkout.css';

import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ArrowLeft } from 'lucide-react';
import { BASE_PRICE, formatIdr } from '@/constants/pricing';
import { CheckMark, SF_EASE } from '@/components/storefront/StorefrontMotion';
import { VacationModeBanner } from '@/components/storefront/VacationModeBanner';
import { DEFAULT_BUNDLE_TIERS, type BundleTier } from '@/lib/services/checkoutPricing';
import type { VacationModeConfig } from '@/lib/services/vacationModeService';
import { TEMPLATES } from '@/lib/templates/registry';

const ORDERABLE_TEMPLATES = TEMPLATES.filter((t) => t.orderable !== false);
const TURNSTILE_SITE_KEY = (process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || '').trim();
const TURNSTILE_SCRIPT_ID = 'cf-turnstile-script';

interface TurnstileApi {
  render: (
    container: HTMLElement,
    options: {
      sitekey: string;
      action?: string;
      theme?: 'light' | 'dark' | 'auto';
      size?: 'normal' | 'compact' | 'flexible';
      callback?: (token: string) => void;
      'expired-callback'?: () => void;
      'error-callback'?: () => void;
    }
  ) => string;
  reset: (widgetId?: string) => void;
  remove: (widgetId?: string) => void;
}

type WindowWithTurnstile = Window & { turnstile?: TurnstileApi };

/**
 * Form checkout (client). Gerbang `isStorefrontDeployment()` ada di
 * `page.tsx` (server) — komponen ini tidak boleh dipanggil di situs klien.
 *
 * Sejak v1.3.93 pembeli boleh memilih SATU ATAU BEBERAPA template dalam satu
 * checkout (satu order, satu pembayaran QRIS). Harga & diskon di layar adalah
 * hasil `/api/billing/quote` (dihitung server dari D1 owner); nominal yang
 * ditagih selalu dihitung ulang oleh `createOrder` dengan modul yang sama.
 */
interface QuoteItem {
  templateId: string;
  name: string;
  listPrice: number;
  discount: number;
  finalPrice: number;
}

interface QuoteData {
  success: boolean;
  items: QuoteItem[];
  itemCount: number;
  subtotal: number;
  bundlePercent: number;
  bundleDiscount: number;
  couponCode: string | null;
  couponDiscount: number;
  appliedDiscount: number;
  appliedSource: 'none' | 'bundle' | 'coupon';
  total: number;
  couponMessage: string | null;
}

const NORMALIZE_COUPON = (value: string) =>
  value.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');

export default function CheckoutForm({
  initialTemplateId,
  initialTemplateIds,
  vacationMode,
}: {
  initialTemplateId?: string;
  initialTemplateIds?: string[];
  vacationMode?: VacationModeConfig | null;
}) {
  const router = useRouter();
  const prefersReducedMotion = useReducedMotion();
  const [printingIntro, setPrintingIntro] = useState(true);
  const [buyerName, setBuyerName] = useState('');
  const [buyerEmail, setBuyerEmail] = useState('');
  const [buyerWhatsapp, setBuyerWhatsapp] = useState('');
  const [desiredSlug, setDesiredSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [slugSuggestions, setSlugSuggestions] = useState<string[]>([]);
  const [slugStatus, setSlugStatus] = useState<{
    slug: string;
    state: 'idle' | 'checking' | 'available' | 'unavailable';
    message: string;
  }>({ slug: '', state: 'idle', message: '' });
  const [selectedIds, setSelectedIds] = useState<string[]>(() => {
    const candidates =
      initialTemplateIds && initialTemplateIds.length > 0
        ? initialTemplateIds
        : initialTemplateId
          ? [initialTemplateId]
          : [];
    const valid = Array.from(
      new Set(
        candidates.filter((id) => ORDERABLE_TEMPLATES.some((t) => t.id === id))
      )
    );
    if (valid.length > 0) return valid;
    const fallback = ORDERABLE_TEMPLATES[0]?.id ?? TEMPLATES[0].id;
    return [fallback];
  });
  const [couponInput, setCouponInput] = useState('');
  const [couponApplied, setCouponApplied] = useState<string | null>(null);
  const [couponOpen, setCouponOpen] = useState(false);
  const [quote, setQuote] = useState<QuoteData | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [paymentActive, setPaymentActive] = useState(true);
  const [termsAccepted, setTermsAccepted] = useState(false);
  // Anti-spam: field honeypot non-autofill + timer monotonik + token Cloudflare Turnstile.
  const [honeypotCode, setHoneypotCode] = useState('');
  const [formOpenedAt] = useState<number>(() =>
    typeof performance !== 'undefined' ? performance.now() : Date.now()
  );
  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileError, setTurnstileError] = useState('');
  const [turnstileRetryKey, setTurnstileRetryKey] = useState(0);
  const turnstileHostRef = useRef<HTMLDivElement | null>(null);
  const turnstileWidgetIdRef = useRef<string | null>(null);
  const submittingRef = useRef(false);

  // Harga tampil fallback; sumber sebenarnya adalah respons quote (D1 owner).
  const [basePrice, setBasePrice] = useState(BASE_PRICE);
  const [bundleTiers, setBundleTiers] = useState<BundleTier[]>(() =>
    [...DEFAULT_BUNDLE_TIERS].sort((a, b) => a.minItems - b.minItems)
  );

  useEffect(() => {
    if (prefersReducedMotion) {
      const id = window.setTimeout(() => setPrintingIntro(false), 0);
      return () => window.clearTimeout(id);
    }
    const timer = window.setTimeout(() => setPrintingIntro(false), 4150);
    return () => window.clearTimeout(timer);
  }, [prefersReducedMotion]);

  // Muat & render widget Cloudflare Turnstile hanya bila NEXT_PUBLIC_TURNSTILE_SITE_KEY aktif.
  useEffect(() => {
    if (!TURNSTILE_SITE_KEY) return;
    const host = turnstileHostRef.current;
    if (!host) return;

    let cancelled = false;
    const renderWidget = () => {
      if (cancelled || !host) return;
      const api = (window as WindowWithTurnstile).turnstile;
      if (!api || turnstileWidgetIdRef.current !== null) return;
      setTurnstileError('');
      turnstileWidgetIdRef.current = api.render(host, {
        sitekey: TURNSTILE_SITE_KEY,
        action: 'checkout',
        theme: 'light',
        size: 'flexible',
        callback: (token) => {
          if (!cancelled) {
            setTurnstileError('');
            setTurnstileToken(token);
          }
        },
        'expired-callback': () => {
          if (cancelled) return;
          setTurnstileToken('');
          if (turnstileWidgetIdRef.current !== null) {
            (window as WindowWithTurnstile).turnstile?.reset(turnstileWidgetIdRef.current);
          }
        },
        'error-callback': () => {
          if (!cancelled) {
            setTurnstileToken('');
            setTurnstileError('Verifikasi keamanan gagal dimuat. Klik coba ulang di bawah.');
          }
        },
      });
    };

    const handleScriptError = () => {
      // Hapus elemen script gagal agar tombol coba ulang bisa memuat ulang dengan bersih.
      document.getElementById(TURNSTILE_SCRIPT_ID)?.remove();
      if (!cancelled) {
        setTurnstileToken('');
        setTurnstileError(
          'Widget verifikasi tidak dapat dimuat (mungkin terblokir jaringan/adblocker). Coba muat ulang.'
        );
      }
    };

    const existing = document.getElementById(TURNSTILE_SCRIPT_ID) as HTMLScriptElement | null;
    if ((window as WindowWithTurnstile).turnstile) {
      renderWidget();
    } else if (existing) {
      existing.addEventListener('load', renderWidget);
      existing.addEventListener('error', handleScriptError);
    } else {
      const script = document.createElement('script');
      script.id = TURNSTILE_SCRIPT_ID;
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.async = true;
      script.defer = true;
      script.addEventListener('load', renderWidget);
      script.addEventListener('error', handleScriptError);
      document.head.appendChild(script);
    }

    return () => {
      cancelled = true;
      const scriptEl = document.getElementById(TURNSTILE_SCRIPT_ID);
      scriptEl?.removeEventListener('load', renderWidget);
      scriptEl?.removeEventListener('error', handleScriptError);
      const widgetId = turnstileWidgetIdRef.current;
      if (widgetId !== null) {
        (window as WindowWithTurnstile).turnstile?.remove(widgetId);
        turnstileWidgetIdRef.current = null;
      }
    };
  }, [turnstileRetryKey]);

  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const name = e.target.value;
    setBuyerName(name);

    const clean = name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 24)
      .replace(/-+$/g, '');

    if (clean) {
      const suggestions = [clean, `${clean}-portfolio`, `karya-${clean}`];
      setSlugSuggestions(suggestions);
      if (!slugTouched) {
        setDesiredSlug(clean);
      }
    } else {
      setSlugSuggestions([]);
      if (!slugTouched) {
        setDesiredSlug('');
      }
    }
  };

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch('/api/billing/payment-info');
        const data = await res.json();
        if (data.success && typeof data.isActive === 'boolean') {
          setPaymentActive(data.isActive);
        }
        if (typeof data.basePrice === 'number' && data.basePrice > 0) {
          setBasePrice(data.basePrice);
        }
        if (Array.isArray(data.bundleTiers)) {
          setBundleTiers(
            [...data.bundleTiers].sort((a: BundleTier, b: BundleTier) => a.minItems - b.minItems)
          );
        }
      } catch {
        // Keep default
      }
    })();
  }, []);

  // Cek ketersediaan slug real-time (debounce 600 ms + AbortController).
  useEffect(() => {
    const slug = desiredSlug.trim();
    if (slug.length < 3) return;

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSlugStatus({ slug, state: 'checking', message: 'Memeriksa ketersediaan alamat…' });
      try {
        const res = await fetch(`/api/billing/checkout?slug=${encodeURIComponent(slug)}`, {
          signal: controller.signal,
        });
        const data = await res.json();
        if (data.available) {
          setSlugStatus({
            slug,
            state: 'available',
            message: `Nama alamat "${data.slug ?? slug}" tersedia.`,
          });
        } else {
          setSlugStatus({
            slug,
            state: 'unavailable',
            message: data.reason || 'Alamat ini tidak bisa dipakai.',
          });
        }
      } catch (error: unknown) {
        if (error instanceof Error && error.name === 'AbortError') return;
        setSlugStatus({ slug, state: 'idle', message: '' });
      }
    }, 600);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [desiredSlug]);

  // Hitung ulang rincian harga setiap pilihan template / kupon berubah.
  const selectedKey = selectedIds.join(',');
  useEffect(() => {
    const ids = selectedKey ? selectedKey.split(',') : [];
    if (ids.length === 0) return;

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setQuoteLoading(true);
      try {
        const res = await fetch('/api/billing/quote', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ templateIds: ids, couponCode: couponApplied || undefined }),
          signal: controller.signal,
        });
        const data = (await res.json()) as QuoteData;
        if (res.ok && data.success) {
          setQuote(data);
          if (typeof data.items?.[0]?.listPrice === 'number' && data.items[0].listPrice > 0) {
            setBasePrice(data.items[0].listPrice);
          }
        }
      } catch (error: unknown) {
        if (error instanceof Error && error.name === 'AbortError') return;
      } finally {
        setQuoteLoading(false);
      }
    }, 250);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [selectedKey, couponApplied]);

  const toggleTemplate = (id: string) => {
    setErrorMessage('');
    setSelectedIds((prev) => {
      if (prev.includes(id)) {
        return prev.length === 1 ? prev : prev.filter((item) => item !== id);
      }
      return TEMPLATES.filter((t) => prev.includes(t.id) || t.id === id).map((t) => t.id);
    });
  };

  const applyCoupon = useCallback(() => {
    const code = NORMALIZE_COUPON(couponInput);
    setErrorMessage('');
    if (code.length < 3) {
      setCouponApplied(null);
      setErrorMessage('Kode kupon terlalu pendek.');
      return;
    }
    setCouponInput(code);
    setCouponApplied(code);
  }, [couponInput]);

  const clearCoupon = useCallback(() => {
    setCouponApplied(null);
    setCouponInput('');
  }, []);

  const slugCheck =
    slugStatus.slug === desiredSlug.trim() ? slugStatus : { state: 'idle' as const, message: '' };

  // Estimasi lokal sementara saat debounce quote (250ms) agar baris diskon bundel
  // mekar 1x halus tanpa lompat ganda; nilai resmi tetap dari server (/api/billing/quote).
  const isQuoteStale =
    !quote ||
    quote.itemCount !== selectedIds.length ||
    (couponApplied ?? null) !== (quote.couponCode ?? null) && !quote.couponMessage;

  const optimisticBundlePercent = useMemo(() => {
    if (selectedIds.length <= 1 || bundleTiers.length === 0) return 0;
    let best = 0;
    for (const tier of bundleTiers) {
      if (selectedIds.length >= tier.minItems && tier.percent > best) {
        best = tier.percent;
      }
    }
    return best;
  }, [selectedIds.length, bundleTiers]);

  const itemCount = isQuoteStale ? selectedIds.length : quote.itemCount;
  const subtotal = isQuoteStale ? basePrice * selectedIds.length : quote.subtotal;
  const displayBundlePercent = isQuoteStale
    ? optimisticBundlePercent
    : quote.appliedSource === 'bundle'
      ? quote.bundlePercent
      : 0;
  const displayBundleDiscount = isQuoteStale
    ? Math.round((subtotal * optimisticBundlePercent) / 100)
    : quote.appliedSource === 'bundle'
      ? quote.appliedDiscount
      : 0;
  const displayCouponDiscount =
    !isQuoteStale && quote.appliedSource === 'coupon' ? quote.appliedDiscount : 0;
  const displayDiscount = displayCouponDiscount > 0 ? displayCouponDiscount : displayBundleDiscount;
  const total = isQuoteStale ? Math.max(1000, subtotal - displayBundleDiscount) : quote.total;
  const showBreakdown = itemCount > 1 || displayDiscount > 0;

  const couponNotice = useMemo(() => {
    if (!quote) return null;
    if (quote.couponMessage) return couponApplied ? quote.couponMessage : null;
    if (quote.appliedSource === 'bundle' && couponApplied) {
      return 'Kupon valid, tetapi diskon bundel otomatis lebih besar — diskon bundel yang dipakai (tidak ditumpuk).';
    }
    if (quote.couponCode && quote.appliedSource === 'coupon') {
      return `Kupon ${quote.couponCode} dipakai — potongan ${formatIdr(quote.appliedDiscount)}.`;
    }
    return null;
  }, [quote, couponApplied]);

  const couponError = Boolean(couponApplied && quote?.couponMessage);
  const bundleHint = useMemo(() => {
    if (bundleTiers.length === 0) return null;
    const sorted = [...bundleTiers].sort((a, b) => a.minItems - b.minItems);
    const parts = sorted.map(
      (tier, idx) =>
        `${idx === sorted.length - 1 ? `${tier.minItems}+` : tier.minItems} template hemat ${tier.percent}%`
    );
    return `Beli ${parts.join(', ')}.`;
  }, [bundleTiers]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current || loading) return;
    setErrorMessage('');

    if (!paymentActive) {
      setErrorMessage('Pembayaran sedang tidak aktif. Silakan coba lagi nanti.');
      return;
    }

    if (couponError) {
      setErrorMessage(quote?.couponMessage || 'Kode kupon tidak valid.');
      return;
    }

    if (slugCheck.state === 'unavailable') {
      setErrorMessage(slugCheck.message || 'Alamat website tidak tersedia. Pilih alamat lain.');
      return;
    }

    const pendingCoupon = NORMALIZE_COUPON(couponInput);
    if (pendingCoupon && pendingCoupon !== couponApplied) {
      setErrorMessage(
        'Kode kupon belum diterapkan. Klik "Terapkan" untuk memakainya, atau kosongkan kolom kupon.'
      );
      return;
    }

    if (!termsAccepted) {
      setErrorMessage('Anda harus menyetujui Syarat & Ketentuan serta Kebijakan Privasi.');
      return;
    }

    if (TURNSTILE_SITE_KEY && !turnstileToken) {
      setErrorMessage('Verifikasi keamanan sedang berjalan. Tunggu sebentar lalu coba lagi.');
      return;
    }

    submittingRef.current = true;
    setLoading(true);

    try {
      const elapsedMs = Math.max(
        0,
        Math.round(
          (typeof performance !== 'undefined' ? performance.now() : Date.now()) - formOpenedAt
        )
      );
      const res = await fetch('/api/billing/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          buyerName: buyerName.trim(),
          buyerEmail: buyerEmail.trim(),
          buyerWhatsapp: buyerWhatsapp.trim(),
          desiredSlug: desiredSlug.trim().toLowerCase(),
          templateIds: selectedIds,
          couponCode: couponApplied || undefined,
          termsAccepted: true,
          mib_hp_code: honeypotCode,
          formElapsedMs: elapsedMs,
          turnstileToken: turnstileToken || undefined,
        }),
      });

      let data: { success?: boolean; error?: string; redirectUrl?: string } = {};
      try {
        data = (await res.json()) as typeof data;
      } catch {
        throw new Error('Server sedang sibuk. Silakan coba beberapa saat lagi.');
      }
      if (!res.ok || !data.success || !data.redirectUrl) {
        throw new Error(data.error || 'Gagal memproses pesanan');
      }

      router.push(data.redirectUrl);
    } catch (error: unknown) {
      setErrorMessage(error instanceof Error ? error.message : 'Terjadi kesalahan sistem');
      // Token Turnstile sekali pakai — reset agar pembeli bisa mencoba ulang tanpa refresh.
      if (turnstileWidgetIdRef.current !== null) {
        (window as WindowWithTurnstile).turnstile?.reset(turnstileWidgetIdRef.current);
        setTurnstileToken('');
      }
      submittingRef.current = false;
      setLoading(false);
    }
  };

  const machineStatusText = loading
    ? 'MENCETAK PESANAN…'
    : !paymentActive
      ? 'PEMBAYARAN JEDA'
      : printingIntro
        ? 'MENGELUARKAN STRUK…'
        : 'SIAP ISI';

  return (
    <div className="checkout-page">
      <header className="checkout-nav-wrap">
        <nav className="checkout-nav" aria-label="Navigasi checkout">
          <Link href="/" className="checkout-logo">
            <span className="checkout-logo-dot" aria-hidden="true" />
            <span>Make it Better Studio</span>
          </Link>
          <Link href="/harga" className="checkout-back-link">
            <ArrowLeft size={14} aria-hidden="true" />
            <span>Lihat Harga</span>
          </Link>
        </nav>
      </header>

      <main id="main-content" className="checkout-stage">
        <VacationModeBanner vacationMode={vacationMode} />
        {/* Bodi Mesin Cetak — lubang slot logam + struk meluncur keluar */}
        <section className="checkout-machine-head" aria-label="Mesin cetak pesanan">
          <div className="checkout-slot-telemetry">
            <span className="checkout-slot-status">
              <span
                className={`checkout-status-led${
                  loading || printingIntro ? ' is-busy' : !paymentActive ? ' is-off' : ''
                }`}
                aria-hidden="true"
              />
              <span>{machineStatusText}</span>
            </span>
            <span className="checkout-slot-counter">
              {itemCount} TEMPLATE · {quoteLoading && !quote ? '…' : formatIdr(total)}
            </span>
          </div>

          {/* Celah Lubang Logam (bevel metalik) + Kertas keluar dari DALAM lubang */}
          <div className="checkout-slot-assembly">
            <div className="checkout-slot-bezel" aria-hidden="true">
              <div className="checkout-slot-mouth" />
            </div>

            <div className="checkout-paper-chute">
              <motion.div
                className="checkout-paper"
                initial={prefersReducedMotion ? false : { y: '-96%' }}
                animate={{ y: '0%' }}
                transition={{
                  duration: prefersReducedMotion ? 0 : 3.8,
                  delay: prefersReducedMotion ? 0 : 0.3,
                  ease: [0.25, 0.46, 0.45, 0.94],
                }}
              >
                {/* Efek lengkung kertas + bayangan dalam mulut lubang */}
                <div className="checkout-paper-curve" aria-hidden="true" />

                <div className="checkout-paper-inner">
                  <h1 className="sr-only">Checkout</h1>

                  <div className="checkout-receipt-meta">
                    <span>MAKE IT BETTER STUDIO</span>
                    <span>STRUK PESANAN</span>
                  </div>

                  <form onSubmit={handleSubmit} className="checkout-form">
                    {/* Honeypot anti-bot: nama acak agar tidak terisi autofill browser manusia */}
                    <div className="checkout-hp" aria-hidden="true">
                      <input
                        id="checkout-mib-hp-code"
                        name="mib_hp_code"
                        type="text"
                        tabIndex={-1}
                        autoComplete="new-password"
                        value={honeypotCode}
                        onChange={(e) => setHoneypotCode(e.target.value)}
                      />
                    </div>

                    {/* 01 — Pilih Template (grid 2×2 kompak) */}
                    <fieldset className="checkout-field checkout-templates">
                      <div className="checkout-section-head">
                        <span className="checkout-section-num" aria-hidden="true">01</span>
                        <legend>Pilih template (boleh lebih dari satu)</legend>
                      </div>
                      {bundleHint && <p className="checkout-hint">{bundleHint}</p>}

                      <div className="checkout-template-grid">
                        {ORDERABLE_TEMPLATES.map((t) => {
                          const active = selectedIds.includes(t.id);
                          return (
                            <button
                              key={t.id}
                              type="button"
                              aria-pressed={active}
                              onClick={() => toggleTemplate(t.id)}
                              className={`checkout-template-tile${active ? ' active' : ''}`}
                            >
                              <span className="checkout-template-tile-top">
                                <span className="checkout-template-check" aria-hidden="true">
                                  {active && <CheckMark />}
                                </span>
                                {active && <span className="checkout-template-tag">Dipilih</span>}
                              </span>
                              <span className="checkout-template-name">{t.name}</span>
                              <span className="checkout-template-price">{formatIdr(basePrice)}</span>
                            </button>
                          );
                        })}
                      </div>
                    </fieldset>

                    <hr className="checkout-perforation" />

                    {/* 02 — Data Pemesan & Alamat Situs */}
                    <div className="checkout-section-group">
                      <div className="checkout-section-head">
                        <span className="checkout-section-num" aria-hidden="true">02</span>
                        <h2 className="checkout-section-title">Data pemesan &amp; alamat situs</h2>
                      </div>

                      <div className="checkout-field">
                        <label htmlFor="checkout-name">Nama lengkap</label>
                        <input
                          id="checkout-name"
                          type="text"
                          required
                          placeholder="Nama Anda"
                          value={buyerName}
                          onChange={handleNameChange}
                        />
                      </div>

                      <div className="checkout-field">
                        <label htmlFor="checkout-slug">Alamat website yang diinginkan (Slug URL)</label>
                        <input
                          id="checkout-slug"
                          type="text"
                          required
                          placeholder="contoh: budi-kreatif"
                          value={desiredSlug}
                          onChange={(e) => {
                            setSlugTouched(true);
                            setDesiredSlug(
                              e.target.value
                                .toLowerCase()
                                .replace(/[^a-z0-9-]/g, '')
                                .replace(/^-+/, '')
                            );
                          }}
                        />
                        <div className="checkout-slug-help">
                          Slug situs: <code className="checkout-slug-code">{desiredSlug || 'nama-anda'}</code> ·
                          aktif maks. 1×24 jam setelah verifikasi &amp; bisa disambungkan ke domain pribadi (.com/.id).
                        </div>

                        {slugCheck.state !== 'idle' && (
                          <div
                            role="status"
                            aria-live="polite"
                            className={`checkout-slug-status is-${slugCheck.state}`}
                          >
                            {slugCheck.state === 'available'
                              ? '✓ '
                              : slugCheck.state === 'unavailable'
                                ? '✕ '
                                : ''}
                            {slugCheck.message}
                          </div>
                        )}

                        {slugSuggestions.length > 0 && (
                          <div className="checkout-slug-suggestions">
                            <span className="checkout-slug-sug-label">Saran:</span>
                            <div className="checkout-slug-sug-list">
                              {slugSuggestions.map((sug) => (
                                <button
                                  key={sug}
                                  type="button"
                                  onClick={() => {
                                    setDesiredSlug(sug);
                                    setSlugTouched(true);
                                  }}
                                  className={`checkout-slug-pill${desiredSlug === sug ? ' active' : ''}`}
                                >
                                  {sug}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="checkout-field-row">
                        <div className="checkout-field">
                          <label htmlFor="checkout-email">Email</label>
                          <input
                            id="checkout-email"
                            type="email"
                            required
                            placeholder="email@contoh.com"
                            value={buyerEmail}
                            onChange={(e) => setBuyerEmail(e.target.value)}
                          />
                        </div>

                        <div className="checkout-field">
                          <label htmlFor="checkout-wa">Nomor WhatsApp</label>
                          <input
                            id="checkout-wa"
                            type="tel"
                            required
                            placeholder="6281234567890"
                            value={buyerWhatsapp}
                            onChange={(e) => setBuyerWhatsapp(e.target.value)}
                          />
                        </div>
                      </div>
                    </div>

                    <hr className="checkout-perforation" />

                    {/* 03 — Total Pembayaran & Kupon Opsional */}
                    <div className="checkout-section-group">
                      <div className="checkout-section-head checkout-section-head-split">
                        <span className="checkout-section-head-left">
                          <span className="checkout-section-num" aria-hidden="true">03</span>
                          <h2 className="checkout-section-title">Total pembayaran</h2>
                        </span>
                        {!couponOpen && !couponApplied && (
                          <button
                            type="button"
                            className="checkout-coupon-toggle"
                            onClick={() => setCouponOpen(true)}
                          >
                            + Punya kode kupon?
                          </button>
                        )}
                      </div>

                      <AnimatePresence initial={false}>
                        {(couponOpen || couponApplied || couponNotice) && (
                          <motion.div
                            key="checkout-coupon-panel"
                            initial={prefersReducedMotion ? false : { height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={prefersReducedMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
                            transition={{
                              duration: prefersReducedMotion ? 0 : 0.28,
                              ease: SF_EASE,
                            }}
                            style={{ overflow: 'hidden' }}
                          >
                            <div className="checkout-field" style={{ paddingTop: 2, paddingBottom: 2 }}>
                              <label htmlFor="checkout-coupon">Kode kupon (opsional)</label>
                              <div className="checkout-coupon-row">
                                <input
                                  id="checkout-coupon"
                                  type="text"
                                  placeholder="HEMAT-XXXXX"
                                  value={couponInput}
                                  onChange={(e) => {
                                    const next = e.target.value.toUpperCase();
                                    setCouponInput(next);
                                    if (couponApplied && NORMALIZE_COUPON(next) !== couponApplied) {
                                      setCouponApplied(null);
                                    }
                                  }}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      e.preventDefault();
                                      applyCoupon();
                                    }
                                  }}
                                  autoComplete="off"
                                />
                                {couponApplied ? (
                                  <button type="button" className="checkout-coupon-btn" onClick={clearCoupon}>
                                    Hapus
                                  </button>
                                ) : (
                                  <button type="button" className="checkout-coupon-btn" onClick={applyCoupon}>
                                    Terapkan
                                  </button>
                                )}
                              </div>
                              {couponNotice && (
                                <div
                                  role={couponError ? 'alert' : 'status'}
                                  aria-live="polite"
                                  className={`checkout-coupon-note${couponError ? ' error' : ''}`}
                                >
                                  {couponNotice}
                                </div>
                              )}
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>

                      <div className="checkout-summary" aria-live="polite">
                        <AnimatePresence initial={false}>
                          {showBreakdown && (
                            <motion.div
                              key="summary-breakdown"
                              className="checkout-summary-breakdown"
                              initial={prefersReducedMotion ? false : { height: 0, opacity: 0, y: -4 }}
                              animate={{ height: 'auto', opacity: 1, y: 0 }}
                              exit={prefersReducedMotion ? { opacity: 0 } : { height: 0, opacity: 0, y: -4 }}
                              transition={{
                                duration: prefersReducedMotion ? 0 : 0.34,
                                ease: SF_EASE,
                              }}
                            >
                              <div className="checkout-summary-breakdown-inner">
                                <div className="checkout-summary-row">
                                  <span>Subtotal ({itemCount} template)</span>
                                  <span className="checkout-tabular">{formatIdr(subtotal)}</span>
                                </div>
                                <AnimatePresence initial={false}>
                                  {displayBundleDiscount > 0 && displayCouponDiscount === 0 && (
                                    <motion.div
                                      key={`bundle-${displayBundlePercent}`}
                                      className="checkout-summary-row discount"
                                      initial={prefersReducedMotion ? false : { height: 0, opacity: 0 }}
                                      animate={{ height: 'auto', opacity: 1 }}
                                      exit={prefersReducedMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
                                      transition={{
                                        duration: prefersReducedMotion ? 0 : 0.26,
                                        ease: SF_EASE,
                                      }}
                                      style={{ overflow: 'hidden' }}
                                    >
                                      <span>Diskon bundel {displayBundlePercent}%</span>
                                      <span className="checkout-tabular">−{formatIdr(displayBundleDiscount)}</span>
                                    </motion.div>
                                  )}
                                  {displayCouponDiscount > 0 && quote?.couponCode && (
                                    <motion.div
                                      key={`coupon-${quote.couponCode}`}
                                      className="checkout-summary-row discount"
                                      initial={prefersReducedMotion ? false : { height: 0, opacity: 0 }}
                                      animate={{ height: 'auto', opacity: 1 }}
                                      exit={prefersReducedMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
                                      transition={{
                                        duration: prefersReducedMotion ? 0 : 0.26,
                                        ease: SF_EASE,
                                      }}
                                      style={{ overflow: 'hidden' }}
                                    >
                                      <span>Kupon {quote.couponCode}</span>
                                      <span className="checkout-tabular">−{formatIdr(displayCouponDiscount)}</span>
                                    </motion.div>
                                  )}
                                </AnimatePresence>
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>

                        <div
                          className={`checkout-summary-row total${showBreakdown ? ' has-breakdown' : ''}`}
                        >
                          <span>Total ({itemCount} template)</span>
                          <span className="checkout-summary-total-slot">
                            <AnimatePresence mode="popLayout" initial={false}>
                              <motion.span
                                key={total}
                                className="checkout-tabular"
                                initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                                transition={{
                                  duration: prefersReducedMotion ? 0 : 0.22,
                                  ease: SF_EASE,
                                }}
                                style={{ display: 'inline-block' }}
                              >
                                {formatIdr(total)}
                              </motion.span>
                            </AnimatePresence>
                          </span>
                        </div>
                        <p className="checkout-summary-hint">
                          Kode unik QRIS (≤ Rp999) ditambahkan di halaman pembayaran.
                        </p>
                      </div>

                      {errorMessage && (
                        <div role="alert" className="checkout-error">
                          {errorMessage}
                        </div>
                      )}

                      {!paymentActive && !errorMessage && (
                        <div className="checkout-warning">Pembayaran sedang tidak aktif.</div>
                      )}

                      <label className="checkout-consent-label">
                        <input
                          type="checkbox"
                          checked={termsAccepted}
                          onChange={(e) => {
                            setTermsAccepted(e.target.checked);
                            if (e.target.checked) setErrorMessage('');
                          }}
                        />
                        <span>
                          Saya telah membaca dan menyetujui{' '}
                          <Link href="/syarat-ketentuan" target="_blank" rel="noopener noreferrer">
                            Syarat &amp; Ketentuan
                          </Link>{' '}
                          dan{' '}
                          <Link href="/kebijakan-privasi" target="_blank" rel="noopener noreferrer">
                            Kebijakan Privasi
                          </Link>{' '}
                          Make it Better Studio.
                        </span>
                      </label>

                      {TURNSTILE_SITE_KEY && (
                        <div className="checkout-turnstile-wrap">
                          <div ref={turnstileHostRef} />
                          {turnstileError && (
                            <div role="alert" className="checkout-error">
                              <span>{turnstileError}</span>{' '}
                              <button
                                type="button"
                                className="checkout-coupon-btn"
                                onClick={() => {
                                  setTurnstileError('');
                                  setTurnstileRetryKey((k) => k + 1);
                                }}
                              >
                                Muat ulang verifikasi
                              </button>
                            </div>
                          )}
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={
                          loading ||
                          !paymentActive ||
                          couponError ||
                          !termsAccepted ||
                          Boolean(TURNSTILE_SITE_KEY && !turnstileToken)
                        }
                        className="checkout-btn"
                      >
                        {loading ? 'Memproses...' : `Pesan — ${formatIdr(total)}`}
                      </button>
                    </div>
                  </form>

                  {/* Kaki Struk Cetak */}
                  <div className="checkout-receipt-footer" aria-hidden="true">
                    <div className="checkout-barcode" />
                    <span>MAKE IT BETTER STUDIO</span>
                  </div>
                </div>

                {/* Sobekan Zigzag Ujung Bawah Struk — latar transparan agar terpotong nyata */}
                <svg
                  className="checkout-paper-tear"
                  viewBox="0 0 460 12"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <path
                    d="M0,0 L460,0 L460,11 L448.5,2 L437,11 L425.5,2 L414,11 L402.5,2 L391,11 L379.5,2 L368,11 L356.5,2 L345,11 L333.5,2 L322,11 L310.5,2 L299,11 L287.5,2 L276,11 L264.5,2 L253,11 L241.5,2 L230,11 L218.5,2 L207,11 L195.5,2 L184,11 L172.5,2 L161,11 L149.5,2 L138,11 L126.5,2 L115,11 L103.5,2 L92,11 L80.5,2 L69,11 L57.5,2 L46,11 L34.5,2 L23,11 L11.5,2 L0,11 Z"
                    fill="#FFFFFF"
                  />
                </svg>
              </motion.div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
