import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

vi.mock('three', () => ({
  WebGLRenderer: class {
    constructor() {
      throw new Error('WebGL tidak tersedia di jsdom');
    }
  },
}));

import SpiralHero from '../SpiralHero';
import { TEMPLATES_DATA } from '../templates';
import type { MagazineImage } from '../magazine/magazineConfig';

const IMAGES: MagazineImage[] = TEMPLATES_DATA.map((tpl) => ({
  src: tpl.screenshot,
  alt: tpl.name,
  previewUrl: tpl.previewUrl,
  orderable: tpl.orderable,
  description: tpl.description,
  features: tpl.features,
}));

const cardsOf = (container: HTMLElement) =>
  Array.from(
    container.querySelectorAll<HTMLButtonElement>('button[aria-label^="Buka demo"]')
  );

describe('SpiralHero (v1.6.25)', () => {
  beforeEach(() => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    cleanup();
    document.body.classList.remove('mag-live-active');
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('fallback grid menampilkan 5 kartu template berlabel "Buka demo <nama>"', () => {
    const { container } = render(<SpiralHero images={IMAGES} />);
    const cards = cardsOf(container);
    expect(cards).toHaveLength(TEMPLATES_DATA.length);
    expect(cards.map((c) => c.getAttribute('aria-label'))).toEqual(
      TEMPLATES_DATA.map((tpl) => `Buka demo ${tpl.name}`)
    );
    expect(cards[0].querySelector('img')?.getAttribute('src')).toBe(
      TEMPLATES_DATA[0].screenshot
    );
  });

  it('klik kartu membuka SATU iframe live preview + panel info + tombol Pesan', () => {
    const { container } = render(<SpiralHero images={IMAGES} />);

    fireEvent.click(cardsOf(container)[0]);

    expect(document.body.classList.contains('mag-live-active')).toBe(true);
    expect(screen.getByRole('dialog', { name: /Demo live OS Desktop/i })).toBeInTheDocument();
    const iframes = container.querySelectorAll('iframe');
    expect(iframes).toHaveLength(1);
    expect(iframes[0].getAttribute('src')).toBe('/preview/os-desktop');

    const pesan = screen.getByRole('link', { name: 'Pesan template OS Desktop' });
    expect(pesan).toHaveAttribute('href', '/checkout?template=os-desktop');

    fireEvent.load(iframes[0]);
    expect(container.textContent).not.toContain('Memuat demo live');
  });

  it('template demo (orderable: false) tidak menampilkan tombol Pesan', () => {
    const { container } = render(<SpiralHero images={IMAGES} />);
    const depthIndex = TEMPLATES_DATA.findIndex((tpl) => tpl.id === 'depth-scroll');

    fireEvent.click(cardsOf(container)[depthIndex]);

    expect(container.querySelector('iframe')?.getAttribute('src')).toBe(
      '/preview/depth-scroll'
    );
    expect(
      screen.queryByRole('link', { name: /Pesan template Depth Scroll/i })
    ).not.toBeInTheDocument();
  });

  it('tombol tutup melepas iframe, dialog, dan class body', () => {
    const { container } = render(<SpiralHero images={IMAGES} />);

    fireEvent.click(cardsOf(container)[0]);
    expect(container.querySelector('iframe')).not.toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Tutup demo live' }));

    expect(container.querySelector('iframe')).toBeNull();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(document.body.classList.contains('mag-live-active')).toBe(false);
  });

  it('membuka kartu setelah tutup tetap hanya memasang satu iframe (tidak 5 sekaligus)', () => {
    const { container } = render(<SpiralHero images={IMAGES} />);

    fireEvent.click(cardsOf(container)[0]);
    fireEvent.click(screen.getByRole('button', { name: 'Tutup demo live' }));
    fireEvent.click(cardsOf(container)[1]);

    const iframes = container.querySelectorAll('iframe');
    expect(iframes).toHaveLength(1);
    expect(iframes[0].getAttribute('src')).toBe('/preview/infinite-canvas');
  });

  it('prefers-reduced-motion: reduce -> tetap fallback grid dan klik membuka live preview', () => {
    vi.stubGlobal(
      'matchMedia',
      vi.fn().mockImplementation((query: string) => ({
        matches: query.includes('prefers-reduced-motion'),
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }))
    );

    const { container } = render(<SpiralHero images={IMAGES} />);
    const cards = cardsOf(container);
    expect(cards).toHaveLength(TEMPLATES_DATA.length);

    fireEvent.click(cards[2]);
    expect(container.querySelector('iframe')?.getAttribute('src')).toBe(
      '/preview/spatial-gallery'
    );
  });
});
