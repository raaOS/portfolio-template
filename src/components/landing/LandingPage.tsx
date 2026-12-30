'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Gauge,
  Grid,
  HelpCircle,
  LayoutGrid,
  Menu,
  ShieldCheck,
  ShoppingBag,
  X,
} from 'lucide-react';
import { archivoBlack } from '@/app/fonts';
import { BASE_PRICE } from '@/constants/pricing';
import { DEFAULT_BUNDLE_TIERS, type BundleTier } from '@/lib/services/checkoutPricing';
import {
  DEFAULT_HERO_SPIRAL,
  DEFAULT_HERO_TUNNEL,
  type HeroSpiralSettings,
  type HeroStyle,
  type HeroTunnelSettings,
} from '@/lib/services/heroStyleService';
import { TEMPLATES_DATA } from './templates';
import MagazineShowcase from './MagazineShowcase';
import SpiralHero from './SpiralHero';
import TunnelHero from './TunnelHero';
import LandingSections from './LandingSections';
import './landing.css';

/**
 * Homepage storefront single-page.
 *
 * Hero WebGL (Spiral Museum Ramp / Stack koridor majalah) memenuhi satu
 * layar dan menjadi satu-satunya panggung gulir. Empat section marketing
 * dirender di DOM (tetap ada untuk SEO) dan dibuka sebagai panel overlay
 * lewat pil navigasi bawah (ikon + label di desktop; ikon + bubble label
 * saat ditekan di HP) + tombol CTA "Pesan".
 *
 * Deep-link `/ ?panel=jaminan|performa|workspace|faq`; tombol Back menutup
 * panel lewat `popstate`.
 */
const PUBLIC_LINKS = [
  { href: '/fitur', label: 'Fitur' },
  { href: '/harga', label: 'Harga' },
  { href: '/cara-pesan', label: 'Cara Pesan' },
] as const;

type PanelId = 'jaminan' | 'performa' | 'workspace' | 'faq';

const PANEL_ITEMS: ReadonlyArray<{
  id: PanelId;
  label: string;
  tip: string;
  headingId: string;
  icon: typeof ShieldCheck;
}> = [
  {
    id: 'jaminan',
    label: 'Jaminan',
    tip: 'Jaminan',
    headingId: 'hm-guarantees-heading',
    icon: ShieldCheck,
  },
  {
    id: 'performa',
    label: 'Performa',
    tip: 'Performa',
    headingId: 'hm-performance-heading',
    icon: Gauge,
  },
  {
    id: 'workspace',
    label: 'Workspace',
    tip: 'Workspace',
    headingId: 'hm-workspace-heading',
    icon: LayoutGrid,
  },
  {
    id: 'faq',
    label: 'FAQ',
    tip: 'FAQ & Pesan',
    headingId: 'hm-faq-heading',
    icon: HelpCircle,
  },
];

const PANEL_IDS = PANEL_ITEMS.map((item) => item.id);

function panelFromLocation(): PanelId | null {
  if (typeof window === 'undefined') return null;
  const value = new URLSearchParams(window.location.search).get('panel');
  return PANEL_IDS.includes(value as PanelId) ? (value as PanelId) : null;
}

function panelUrl(id: PanelId | null): string {
  if (typeof window === 'undefined') return '/';
  const url = new URL(window.location.href);
  if (id) url.searchParams.set('panel', id);
  else url.searchParams.delete('panel');
  return `${url.pathname}${url.search}${url.hash}`;
}

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export default function LandingPage({
  heroVideos,
  heroPosters,
  heroStyle = 'stack',
  heroSpiral = DEFAULT_HERO_SPIRAL,
  heroTunnel = DEFAULT_HERO_TUNNEL,
  basePrice = BASE_PRICE,
  bundleTiers = DEFAULT_BUNDLE_TIERS,
}: {
  heroVideos?: Record<string, string>;
  heroPosters?: Record<string, string>;
  /** Gaya hero homepage (owner): `stack` koridor, `spiral` lorong, `tunnel` variasi 4. */
  heroStyle?: HeroStyle;
  heroSpiral?: HeroSpiralSettings;
  heroTunnel?: HeroTunnelSettings;
  basePrice?: number;
  bundleTiers?: BundleTier[];
}) {
  const [bgPattern, setBgPattern] = useState<'grid' | 'dots'>('dots');
  const [menuOpen, setMenuOpen] = useState(false);
  const [panel, setPanel] = useState<PanelId | null>(null);
  const [panelMotion, setPanelMotion] = useState<'in' | 'shown' | 'switch' | 'out'>('in');
  const pendingPanelRef = useRef<PanelId | null>(null);
  const reduceMotionRef = useRef(false);
  const burgerRef = useRef<HTMLButtonElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const pillRefs = useRef<Partial<Record<PanelId, HTMLButtonElement | null>>>({});
  const lastTriggerRef = useRef<HTMLElement | null>(null);
  const pushedPanelRef = useRef(false);
  const prevPanelRef = useRef<PanelId | null>(null);
  const [tabIndex, setTabIndex] = useState<number | null>(null);

  // Kunci gulir window selama homepage single-page hidup + baca deep-link
  // `?panel=` setelah mount (hindari hydration mismatch) + sinkron popstate.
  useEffect(() => {
    document.body.classList.add('sp-home-locked');
    reduceMotionRef.current =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const initial = panelFromLocation();
    if (initial) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setPanel(initial);
      setPanelMotion(reduceMotionRef.current ? 'shown' : 'in');
    }
    const onPopState = () => {
      pushedPanelRef.current = false;
      const next = panelFromLocation();
      setPanel(next);
      setPanelMotion(next ? (reduceMotionRef.current ? 'shown' : 'in') : 'in');
    };
    window.addEventListener('popstate', onPopState);
    return () => {
      window.removeEventListener('popstate', onPopState);
      document.body.classList.remove('sp-home-locked');
    };
  }, []);

  useEffect(() => {
    document.body.classList.toggle('sp-panel-active', panel !== null);
    return () => {
      document.body.classList.remove('sp-panel-active');
    };
  }, [panel]);

  // Fokus masuk ke panel saat dibuka, kembali ke pemicu pil saat ditutup.
  useEffect(() => {
    if (panel) {
      closeBtnRef.current?.focus({ preventScroll: true });
    } else if (prevPanelRef.current) {
      const trigger = lastTriggerRef.current ?? pillRefs.current[prevPanelRef.current];
      trigger?.focus?.({ preventScroll: true });
    }
    prevPanelRef.current = panel;
  }, [panel]);

  const finishClose = useCallback(() => {
    if (typeof window !== 'undefined') {
      if (pushedPanelRef.current) {
        pushedPanelRef.current = false;
        window.history.back();
      } else {
        window.history.replaceState(window.history.state, '', panelUrl(null));
      }
    }
    pendingPanelRef.current = null;
    setPanel(null);
    setPanelMotion('in');
  }, []);

  const panelTransitionMs = () => {
    if (!panelRef.current) return 0;
    const raw = getComputedStyle(panelRef.current).transitionDuration;
    const first = raw.split(',')[0]?.trim() ?? '0s';
    if (!first || first === '0s') return 0;
    return first.endsWith('ms') ? parseFloat(first) : parseFloat(first) * 1000;
  };

  const closePanel = useCallback(() => {
    if (reduceMotionRef.current || panelTransitionMs() === 0) {
      finishClose();
      return;
    }
    setPanelMotion('out');
  }, [finishClose]);

  const openPanel = (id: PanelId) => {
    if (panel === id) {
      closePanel();
      return;
    }
    const activeEl = document.activeElement;
    lastTriggerRef.current =
      activeEl instanceof HTMLElement && activeEl !== document.body ? activeEl : null;
    setMenuOpen(false);
    if (typeof window !== 'undefined') {
      if (panel === null) {
        window.history.pushState(
          { ...(window.history.state || {}), spPanel: id },
          '',
          panelUrl(id)
        );
        pushedPanelRef.current = true;
      } else {
        window.history.replaceState(
          { ...(window.history.state || {}), spPanel: id },
          '',
          panelUrl(id)
        );
      }
    }
    if (panel !== null && !reduceMotionRef.current && panelTransitionMs() > 0) {
      pendingPanelRef.current = id;
      setPanelMotion('switch');
      return;
    }
    setPanel(id);
    setPanelMotion(reduceMotionRef.current ? 'shown' : 'in');
  };

  useEffect(() => {
    if (!panel || panelMotion !== 'in') return;
    const frame = window.requestAnimationFrame(() => setPanelMotion('shown'));
    return () => window.cancelAnimationFrame(frame);
  }, [panel, panelMotion]);

  const onPanelTransitionEnd = (event: React.TransitionEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) return;
    if (event.propertyName !== 'transform') return;
    if (panelMotion === 'in') {
      setPanelMotion('shown');
      return;
    }
    if (panelMotion === 'switch') {
      const next = pendingPanelRef.current;
      pendingPanelRef.current = null;
      if (next) setPanel(next);
      setPanelMotion('in');
      return;
    }
    if (panelMotion === 'out') {
      finishClose();
    }
  };

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (panel) {
        event.preventDefault();
        closePanel();
        return;
      }
      if (menuOpen) {
        setMenuOpen(false);
        burgerRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [menuOpen, panel, closePanel]);

  // Jepit fokus Tab di dalam panel (aria-modal) agar tidak bocor ke belakang.
  const onPanelKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Tab') return;
    const root = panelRef.current;
    if (!root) return;
    const focusables = Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
    if (focusables.length === 0) {
      event.preventDefault();
      return;
    }
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    const active = document.activeElement;
    if (event.shiftKey) {
      if (active === first || active === root || !root.contains(active)) {
        event.preventDefault();
        last.focus();
      }
    } else if (active === last) {
      event.preventDefault();
      first.focus();
    }
  };

  const priceLabel = `Rp ${basePrice.toLocaleString('id-ID')}`;

  const heroImages = TEMPLATES_DATA.map((tpl) => ({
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
    priceLabel:
      tpl.orderable === false ? undefined : `${priceLabel} · sekali bayar`,
  }));

  const activePanelMeta = panel
    ? PANEL_ITEMS.find((item) => item.id === panel) ?? null
    : null;
  const backgroundInert = panel !== null;

  return (
    <main
      id="main-content"
      className={`wave-landing-page sp-single-page ${archivoBlack.variable}`}
    >
      {/* Fixed Top Navbar — halaman terpisah (Fitur/Harga/Cara Pesan) + toggle pola */}
      <header className="wave-nav-floating" inert={backgroundInert}>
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
      {menuOpen && !panel && (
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
        </nav>
      )}

      {/* ================================================================
          SECTION 1 — HERO: TUMPUKAN / SPIRAL / WARP TUNNEL
         ================================================================ */}
      <section
        className={`wave-hero-viewport pattern-${bgPattern}`}
        inert={backgroundInert}
      >
        {/* Hero copy block dihapus (v1.6.25); heading tetap tersedia untuk
            pembaca layar & mesin pencari tanpa tampil visual. */}
        <h1 className="sr-only">
          Portofolio interaktif sekali bayar — milikmu selamanya.
        </h1>

        <div className="mag-stage">
          {heroStyle === 'spiral' ? (
            <SpiralHero
              images={heroImages}
              paused={backgroundInert}
              settings={heroSpiral}
            />
          ) : heroStyle === 'tunnel' ? (
            <TunnelHero
              images={heroImages}
              paused={backgroundInert}
              settings={heroTunnel}
            />
          ) : (
            <MagazineShowcase images={heroImages} paused={backgroundInert} />
          )}
        </div>
      </section>

      {/* ================================================================
          PIL NAVIGASI BAWAH — 4 ikon section + CTA "Pesan" terpisah
         ================================================================ */}
      <nav
        className="sp-pill"
        aria-label="Bagian homepage"
      >
        <div className="sp-pill-track">
          {PANEL_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                ref={(el) => {
                  pillRefs.current[item.id] = el;
                }}
                className={`sp-pill-btn${panel === item.id ? ' is-active' : ''}`}
                aria-label={`Buka bagian ${item.label}`}
                aria-haspopup="dialog"
                aria-controls="sp-panel"
                aria-expanded={panel === item.id}
                data-tip={item.tip}
                onClick={() => openPanel(item.id)}
              >
                <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
                <span className="sp-pill-label">{item.label}</span>
              </button>
            );
          })}
          <span className="sp-pill-divider" aria-hidden="true" />
          <Link
            href="/checkout"
            className="sp-pill-cta"
            aria-label="Pesan sekarang"
            data-tip="Pesan"
          >
            <ShoppingBag size={18} strokeWidth={1.9} aria-hidden="true" />
            <span className="sp-pill-label">Pesan</span>
          </Link>
        </div>
      </nav>

      {/* ================================================================
          SECTION 2–5 — PANEL OVERLAY (tetap dirender di DOM untuk SEO;
          hidden saat tertutup, hanya section aktif yang tampil saat dibuka)
         ================================================================ */}
      <div
        className={`sp-sheet is-${panelMotion}`}
        hidden={!panel}
      >
        <div
          className="sp-sheet-backdrop"
          aria-hidden="true"
          onClick={closePanel}
        />
        <div
          ref={panelRef}
          id="sp-panel"
          className="sp-panel"
          role="dialog"
          aria-modal="true"
          aria-labelledby={activePanelMeta?.headingId}
          tabIndex={-1}
          onKeyDown={onPanelKeyDown}
          onTransitionEnd={onPanelTransitionEnd}
        >
          <button
            ref={closeBtnRef}
            type="button"
            className="sp-panel-close"
            aria-label="Tutup panel"
            onClick={closePanel}
          >
            <X size={20} strokeWidth={1.8} aria-hidden="true" />
          </button>
          <div className="sp-panel-body">
            <LandingSections
              panelMode
              activePanel={panel}
              basePrice={basePrice}
              bundleTiers={bundleTiers}
            />
          </div>
        </div>
      </div>
    </main>
  );
}
