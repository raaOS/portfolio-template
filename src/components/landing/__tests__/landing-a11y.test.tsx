import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';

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

vi.mock('../PublicNav', () => ({
  PublicNav: () => <nav data-testid="public-nav" />,
}));

vi.mock('@/lib/storefront', () => ({
  isStorefrontDeployment: () => true,
}));

describe('Landing & PublicChrome A11y (T-112)', () => {
  it('LandingPage memiliki #main-content, heading terlihat, dan Escape menutup menu mobile', () => {
    const { container } = render(<LandingPage basePrice={249000} />);

    expect(container.querySelector('main#main-content')).toBeInTheDocument();
    const h1 = screen.getByRole('heading', { level: 1 });
    expect(h1).toHaveTextContent(/Portofolio interaktif sekali bayar/i);
    expect(h1).not.toHaveClass('sr-only');
    expect(screen.getAllByText(/Rp 249\.000/i).length).toBeGreaterThan(0);

    const burger = screen.getByRole('button', { name: 'Buka menu' });
    fireEvent.click(burger);
    expect(container.querySelector('#wave-nav-sheet')).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(container.querySelector('#wave-nav-sheet')).not.toBeInTheDocument();
  });

  it('Section interaktif homepage (pipeline Cloudflare, Workspace, FAQ) dan panel info Live Web bekerja', async () => {
    render(<LandingPage />);

    // Hero hanya memiliki 1 tombol utama (tanpa tombol "Lihat 4 Gaya Demo")
    expect(screen.queryByRole('link', { name: /Lihat 4 Gaya Demo/i })).not.toBeInTheDocument();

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
