'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Grid, Menu, X } from 'lucide-react';
import { archivoBlack } from '@/app/fonts';
import { StorefrontScrollProgress } from '@/components/storefront/StorefrontMotion';
import { BASE_PRICE } from '@/constants/pricing';
import { DEFAULT_BUNDLE_TIERS, type BundleTier } from '@/lib/services/checkoutPricing';
import { TEMPLATES_DATA } from './templates';
import MagazineShowcase from './MagazineShowcase';
import LandingSections from './LandingSections';
import './landing.css';

/**
 * Homepage storefront.
 *
 * Section 1 (Hero): kombinasi copywriting EBT (sekali bayar, tanpa sewa
 * bulanan, 10 GB Cloudflare R2) + panggung koridor majalah WebGL
 * (MagazineShowcase) yang tetap bisa digeser & diketuk untuk Demo Live.
 *
 * Section 2–6 (`LandingSections`): 4 kartu jaminan konkret, pemilih 4 gaya
 * portofolio, arsitektur kecepatan & keamanan Cloudflare, pratinjau
 * Workspace mandiri + perbandingan jujur, serta mini FAQ + CTA penutup.
 */
const PUBLIC_LINKS = [
  { href: '/fitur', label: 'Fitur' },
  { href: '/harga', label: 'Harga' },
  { href: '/cara-pesan', label: 'Cara Pesan' },
] as const;

export default function LandingPage({
  heroVideos,
  heroPosters,
  basePrice = BASE_PRICE,
  bundleTiers = DEFAULT_BUNDLE_TIERS,
}: {
  heroVideos?: Record<string, string>;
  heroPosters?: Record<string, string>;
  basePrice?: number;
  bundleTiers?: BundleTier[];
}) {
  const [bgPattern, setBgPattern] = useState<'grid' | 'dots'>('dots');
  const [menuOpen, setMenuOpen] = useState(false);
  const burgerRef = useRef<HTMLButtonElement>(null);
  const [tabIndex, setTabIndex] = useState<number | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
        burgerRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [menuOpen]);

  const priceLabel = `Rp ${basePrice.toLocaleString('id-ID')}`;

  return (
    <main id="main-content" className={`wave-landing-page ${archivoBlack.variable}`}>
      <StorefrontScrollProgress />

      {/* Fixed Top Navbar — selalu solid putih agar kontras di semua section (termasuk blok gelap) */}
      <header className="wave-nav-floating">
        <Link href="/" className="wave-brand">
          <span className="wave-brand-dot" aria-hidden="true" />
          <span className="wave-brand-title">Make it Better Studio</span>
        </Link>

        <nav
          className={`wave-nav-links${tabIndex === null ? ' is-idle' : ''}`}
          aria-label="Menu storefront"
          style={{ '--wave-active': tabIndex ?? 0 } as React.CSSProperties}
        >
          <span className="wave-nav-indicator" aria-hidden="true" />
          {PUBLIC_LINKS.map((item, index) => (
            <Link
              key={item.href}
              href={item.href}
              className={`wave-nav-link${tabIndex === index ? ' is-active' : ''}`}
              onClick={() => setTabIndex(index)}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="wave-nav-right">
          <div className="wave-nav-center">
            <div
              className={`wave-pattern-switcher is-${bgPattern}`}
              role="group"
              aria-label="Pilih background pattern"
              translate="no"
            >
              <span className="wave-pattern-indicator" aria-hidden="true" />

              <button
                type="button"
                onClick={() => setBgPattern('dots')}
                className={`wave-pattern-btn ${bgPattern === 'dots' ? 'active' : ''}`}
                title="Dot Pattern"
              >
                <span className="wave-pattern-dot-icon" />
                <span>Dot</span>
              </button>
              <button
                type="button"
                onClick={() => setBgPattern('grid')}
                className={`wave-pattern-btn ${bgPattern === 'grid' ? 'active' : ''}`}
                title="Grid Pattern"
              >
                <Grid size={11} />
                <span>Grid</span>
              </button>
            </div>
          </div>

          <Link href="/checkout" className="wave-nav-cta">
            Pesan
          </Link>

          <button
            ref={burgerRef}
            type="button"
            className="wave-nav-burger"
            onClick={() => setMenuOpen((open) => !open)}
            aria-expanded={menuOpen}
            aria-controls="wave-nav-sheet"
            aria-label={menuOpen ? 'Tutup menu' : 'Buka menu'}
          >
            {menuOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </header>

      {/* Sheet menu HP */}
      {menuOpen && (
        <nav id="wave-nav-sheet" className="wave-nav-sheet" aria-label="Menu storefront">
          {PUBLIC_LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="wave-nav-sheet-link"
              onClick={() => setMenuOpen(false)}
            >
              {item.label}
            </Link>
          ))}
          <Link
            href="/checkout"
            className="wave-nav-sheet-cta"
            onClick={() => setMenuOpen(false)}
          >
            Pesan Mulai {priceLabel}
          </Link>
        </nav>
      )}

      {/* ================================================================
          SECTION 1 — HERO EBT + PANGGUNG KORIDOR 3D INTERAKTIF
         ================================================================ */}
      <section className={`wave-hero-viewport pattern-${bgPattern}`}>
        <div className="wave-hero-copy">
          <h1 className="wave-hero-title">
            Portofolio interaktif sekali bayar — milikmu selamanya.
          </h1>
          <p className="wave-hero-sub">
            Tanpa sewa bulanan. Gratis 10 GB ruang media di akun Cloudflare pribadimu, aktif 1×24
            jam tanpa wajib kartu kredit untuk mulai online.
          </p>
          <div className="wave-hero-actions">
            <Link href="/checkout" className="wave-hero-btn wave-hero-btn-primary">
              <span>Pesan — {priceLabel}</span>
              <ArrowRight size={15} strokeWidth={1.75} aria-hidden="true" />
            </Link>
          </div>
        </div>

        <div className="mag-stage">
          <MagazineShowcase
            images={TEMPLATES_DATA.map((tpl) => ({
              src: heroPosters?.[tpl.id] || tpl.screenshot,
              alt: tpl.name,
              previewUrl: tpl.previewUrl,
              previewVideo: heroVideos?.[tpl.id],
              orderable: tpl.orderable,
              subtitle: tpl.subtitle,
              badge: tpl.badge,
              audience: tpl.audience,
              description: tpl.description,
              features: tpl.features,
              priceLabel: `${priceLabel} · sekali bayar`,
            }))}
          />
        </div>
      </section>

      {/* ================================================================
          SECTIONS 2–5 — JAMINAN, ARSITEKTUR CLOUDFLARE, WORKSPACE, FAQ
         ================================================================ */}
      <LandingSections basePrice={basePrice} bundleTiers={bundleTiers} />
    </main>
  );
}
