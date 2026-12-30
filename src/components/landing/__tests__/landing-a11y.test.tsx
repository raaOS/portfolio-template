import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

beforeAll(() => {
  if (typeof globalThis.IntersectionObserver === 'undefined') {
    class MockIntersectionObserver implements IntersectionObserver {
      readonly root: Element | null = null;
      readonly rootMargin = '';
      readonly thresholds: ReadonlyArray<number> = [];
      disconnect() {}
      observe() {}
      takeRecords(): IntersectionObserverEntry[] {
        return [];
      }
      unobserve() {}
    }
    globalThis.IntersectionObserver = MockIntersectionObserver;
  }
});

vi.mock('@/app/fonts', () => ({
  archivoBlack: { variable: 'font-archivo' },
  dmSans: { variable: 'font-dm' },
}));

import LandingPage from '../LandingPage';
import { LiveTemplateInfoPanel } from '../LiveTemplateInfoPanel';
import { PublicShell } from '../PublicChrome';
import { TEMPLATES_DATA } from '../templates';

vi.mock('../MagazineShowcase', () => ({
  default: () => <div data-testid="magazine-showcase" />,
}));

vi.mock('../SpiralHero', () => ({
  default: () => <div data-testid="spiral-hero" />,
}));

vi.mock('../TunnelHero', () => ({
  default: () => <div data-testid="tunnel-hero" />,
}));

vi.mock('../PublicNav', () => ({
  PublicNav: () => <nav data-testid="public-nav" />,
}));

vi.mock('@/lib/storefront', () => ({
  isStorefrontDeployment: () => true,
}));

describe('Landing & PublicChrome A11y (T-112)', () => {
  afterEach(() => {
    window.history.replaceState(null, '', '/');
    document.body.classList.remove('sp-home-locked', 'sp-panel-active', 'mag-live-active');
  });

  it('LandingPage memiliki #main-content, h1 sr-only tetap ada, dan Escape menutup menu mobile', () => {
    const { container } = render(<LandingPage basePrice={249000} />);

    expect(container.querySelector('main#main-content')).toBeInTheDocument();
    // v1.6.25 — blok hero copy dihapus; h1 dipertahankan sr-only untuk
    // pembaca layar & SEO tanpa tampil visual.
    const h1 = screen.getByRole('heading', { level: 1 });
    expect(h1).toHaveTextContent(/Portofolio interaktif sekali bayar/i);
    expect(h1).toHaveClass('sr-only');
    expect(container.querySelector('.wave-hero-copy')).toBeNull();
    expect(screen.getAllByText(/Rp 249\.000/i).length).toBeGreaterThan(0);

    const burger = screen.getByRole('button', { name: 'Buka menu' });
    fireEvent.click(burger);
    expect(container.querySelector('#wave-nav-sheet')).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(container.querySelector('#wave-nav-sheet')).not.toBeInTheDocument();
  });

  it('gaya hero memilih tumpukan, spiral, atau lorong variasi 4', () => {
    const stack = render(<LandingPage />);
    expect(screen.getByTestId('magazine-showcase')).toBeInTheDocument();
    expect(screen.queryByTestId('spiral-hero')).not.toBeInTheDocument();
    stack.unmount();

    const spiral = render(<LandingPage heroStyle="spiral" />);
    expect(screen.getByTestId('spiral-hero')).toBeInTheDocument();
    expect(screen.queryByTestId('magazine-showcase')).not.toBeInTheDocument();
    spiral.unmount();

    render(<LandingPage heroStyle="tunnel" />);
    expect(screen.getByTestId('tunnel-hero')).toBeInTheDocument();
    expect(screen.queryByTestId('magazine-showcase')).not.toBeInTheDocument();
    expect(screen.queryByTestId('spiral-hero')).not.toBeInTheDocument();
  });

  it('blok hero copy (judul/subjudul/CTA) tidak lagi dirender di hero', () => {
    const { container } = render(<LandingPage basePrice={249000} />);

    expect(container.querySelector('.wave-hero-copy')).toBeNull();
    expect(container.querySelector('.wave-hero-title')).toBeNull();
    expect(container.querySelector('.wave-hero-btn')).toBeNull();
    // Toggle pola Dot/Grid tetap dipertahankan; tombol CTA "Pesan" di header
    // (dan sheet HP) dihapus; pintu masuk checkout tetap di section bawah.
    expect(container.querySelector('.wave-nav-center')).not.toBeNull();
    expect(container.querySelector('.wave-pattern-switcher')).not.toBeNull();
    expect(screen.getByRole('button', { name: /Dot/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Grid/i })).toBeInTheDocument();
    expect(container.querySelector('.wave-nav-cta')).toBeNull();
    expect(container.querySelector('.wave-nav-sheet-cta')).toBeNull();
    expect(screen.queryByRole('link', { name: /^Pesan$/i })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Pesan Sekarang/i })).toBeInTheDocument();
  });

  it('Section interaktif homepage (pipeline Cloudflare, Workspace, FAQ) dibuka lewat pil panel', async () => {
    const { container } = render(<LandingPage />);

    // Hero hanya memiliki 1 tombol utama (tanpa tombol "Lihat 4 Gaya Demo")
    expect(screen.queryByRole('link', { name: /Lihat 4 Gaya Demo/i })).not.toBeInTheDocument();

    // Panel tertutup → section tersembunyi dari pembaca layar.
    expect(container.querySelector('.sp-sheet')).toHaveAttribute('hidden');

    // Pil bawah: 4 tombol section + CTA Pesan terpisah.
    const performaBtn = screen.getByRole('button', { name: 'Buka bagian Performa' });
    expect(screen.getByRole('button', { name: 'Buka bagian Jaminan' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Buka bagian Workspace' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Buka bagian FAQ' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Pesan sekarang' })).toHaveAttribute(
      'href',
      '/checkout'
    );

    fireEvent.click(performaBtn);
    expect(performaBtn).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('dialog')).toHaveAttribute(
      'aria-labelledby',
      'hm-performance-heading'
    );
    expect(container.querySelector('.sp-sheet')).not.toHaveAttribute('hidden');

    // 1. Pipeline Cloudflare (Framer-style)
    const compressTab = screen.getByRole('tab', { name: /Kompresi \+ Poster/i });
    fireEvent.click(compressTab);
    expect(compressTab).toHaveAttribute('aria-selected', 'true');
    expect(await screen.findByText('FFMPEG DI BROWSER')).toBeInTheDocument();

    // 2. Pratinjau Workspace mandiri
    const backupTab = screen.getByRole('tab', { name: /Cadangan 1 Klik/i });
    fireEvent.click(backupTab);
    expect(backupTab).toHaveAttribute('aria-selected', 'true');
    expect(await screen.findByText(/Snapshot Database D1/i)).toBeInTheDocument();

    // 3. Mini FAQ akordeon
    const secondFaq = screen.getByRole('button', {
      name: /Apakah wajib punya kartu kredit untuk mulai online\?/i,
    });
    expect(secondFaq).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(secondFaq);
    expect(secondFaq).toHaveAttribute('aria-expanded', 'true');

    // Tutup via tombol tutup → panel tersembunyi lagi, fokus kembali ke pil.
    fireEvent.click(screen.getByRole('button', { name: 'Tutup panel' }));
    expect(container.querySelector('.sp-sheet')).toHaveAttribute('hidden');
    expect(performaBtn).toHaveFocus();
  });

  it('deep-link ?panel=faq membuka panel FAQ dan Back menutupnya', () => {
    window.history.replaceState(null, '', '/?panel=faq');
    const { container } = render(<LandingPage />);
    expect(container.querySelector('.sp-sheet')).not.toHaveAttribute('hidden');
    expect(screen.getByRole('dialog')).toHaveAttribute('aria-labelledby', 'hm-faq-heading');
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(container.querySelector('.sp-sheet')).toHaveAttribute('hidden');
  });

  it('LiveTemplateInfoPanel menampilkan deskripsi, fitur, dan CTA Pesan template', () => {
    const tpl = TEMPLATES_DATA[0];
    const onClose = vi.fn();
    render(
      <LiveTemplateInfoPanel
        mode="sheet"
        onClose={onClose}
        img={{
          src: tpl.screenshot,
          alt: tpl.name,
          previewUrl: tpl.previewUrl,
          subtitle: tpl.subtitle,
          badge: tpl.badge,
          audience: tpl.audience,
          description: tpl.description,
          features: tpl.features,
          priceLabel: 'Rp 199.000 · sekali bayar',
        }}
      />
    );

    expect(screen.getByRole('heading', { name: tpl.name })).toBeInTheDocument();
    expect(screen.getByText(tpl.audience)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: new RegExp(`Pesan ${tpl.name}`, 'i') })).toHaveAttribute(
      'href',
      `/checkout?template=${tpl.id}`
    );
    fireEvent.click(screen.getByRole('button', { name: 'Kembali ke Demo Live' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('PublicShell memiliki main#main-content', () => {
    const { container } = render(
      <PublicShell>
        <p>Konten</p>
      </PublicShell>
    );

    expect(container.querySelector('main#main-content')).toBeInTheDocument();
  });
});
