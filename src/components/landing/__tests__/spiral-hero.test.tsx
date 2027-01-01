import React from 'react';
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import {
  clipPolygonToNearPlane,
  SPIRAL_REFERENCE_STAGE_W,
  spiralStagePerspective,
} from '../spiralCorridorScene';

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
    document.body.classList.remove('spiral-live-settled');
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('cold start tidak menampilkan grid 5 kartu; fallback hanya setelah WebGL gagal', async () => {
    const { container } = render(<SpiralHero images={IMAGES} />);
    expect(container.querySelector('img')).toBeNull();
    await waitFor(() => {
      expect(cardsOf(container)).toHaveLength(TEMPLATES_DATA.length);
    });
    const cards = cardsOf(container);
    expect(cards.map((c) => c.getAttribute('aria-label'))).toEqual(
      TEMPLATES_DATA.map((tpl) => `Buka demo ${tpl.name}`)
    );
    expect(cards[0].querySelector('img')?.getAttribute('src')).toBe(
      TEMPLATES_DATA[0].screenshot
    );
  });

  it('klik kartu membuka SATU iframe live preview + panel info + tombol Pesan', async () => {
    const { container } = render(<SpiralHero images={IMAGES} />);
    await waitFor(() => {
      expect(cardsOf(container)[0]?.querySelector('img')).not.toBeNull();
    });

    fireEvent.click(cardsOf(container)[0]);

    expect(document.body.classList.contains('mag-live-active')).toBe(true);
    expect(screen.getByRole('dialog', { name: /Demo live OS Desktop/i })).toBeInTheDocument();
    const iframes = container.querySelectorAll('iframe');
    expect(iframes).toHaveLength(1);
    expect(iframes[0].getAttribute('src')).toBe('/preview/os-desktop');
    expect(container.textContent).toContain('Memuat demo live');

    const pesan = screen.getByRole('link', { name: 'Pesan template OS Desktop' });
    expect(pesan).toHaveAttribute('href', '/checkout?template=os-desktop');

    fireEvent.load(iframes[0]);
    expect(container.textContent).not.toContain('Memuat demo live');
    expect(
      screen.queryByRole('complementary', { name: /Detail template OS Desktop/i })
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Lihat info template|Info/i }));
    expect(
      screen.getByRole('complementary', { name: /Detail template OS Desktop/i })
    ).toBeInTheDocument();
  });

  it('Spatial Gallery tidak melepas muat hanya karena onLoad selama penanda deferred ada', async () => {
    const { container } = render(<SpiralHero images={IMAGES} />);
    await waitFor(() => {
      expect(cardsOf(container)[0]?.querySelector('img')).not.toBeNull();
    });
    const spatialIndex = TEMPLATES_DATA.findIndex((tpl) => tpl.id === 'spatial-gallery');

    fireEvent.click(cardsOf(container)[spatialIndex]);
    const iframe = container.querySelector('iframe') as HTMLIFrameElement;
    expect(iframe.getAttribute('src')).toBe('/preview/spatial-gallery');
    expect(container.textContent).toContain('Memuat demo live');

    const fakeDoc = document.implementation.createHTMLDocument('spatial');
    const loader = fakeDoc.createElement('div');
    loader.setAttribute('data-preview-loading', '');
    fakeDoc.body.appendChild(loader);
    Object.defineProperty(fakeDoc, 'readyState', {
      value: 'interactive',
      configurable: true,
    });
    Object.defineProperty(iframe, 'contentDocument', {
      value: fakeDoc,
      configurable: true,
    });
    Object.defineProperty(iframe, 'contentWindow', {
      value: { location: { pathname: '/preview/spatial-gallery' } },
      configurable: true,
    });

    fireEvent.load(iframe);
    await new Promise((resolve) => setTimeout(resolve, 250));
    expect(container.textContent).toContain('Memuat demo live');

    loader.remove();
    await waitFor(() => {
      expect(container.textContent).not.toContain('Memuat demo live');
    });
  });

  it('template demo (orderable: false) tidak menampilkan tombol Pesan', async () => {
    const { container } = render(<SpiralHero images={IMAGES} />);
    await waitFor(() => {
      expect(cardsOf(container)[0]?.querySelector('img')).not.toBeNull();
    });
    const depthIndex = TEMPLATES_DATA.findIndex((tpl) => tpl.id === 'depth-scroll');

    fireEvent.click(cardsOf(container)[depthIndex]);

    expect(container.querySelector('iframe')?.getAttribute('src')).toBe(
      '/preview/depth-scroll'
    );
    expect(
      screen.queryByRole('link', { name: /Pesan template Depth Scroll/i })
    ).not.toBeInTheDocument();
  });

  it('tombol tutup melepas iframe, dialog, dan class body', async () => {
    const { container } = render(<SpiralHero images={IMAGES} />);
    await waitFor(() => {
      expect(cardsOf(container)[0]?.querySelector('img')).not.toBeNull();
    });

    fireEvent.click(cardsOf(container)[0]);
    expect(container.querySelector('iframe')).not.toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Tutup demo live' }));

    expect(container.querySelector('iframe')).toBeNull();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(document.body.classList.contains('mag-live-active')).toBe(false);
  });

  it('membuka kartu setelah tutup tetap hanya memasang satu iframe (tidak 5 sekaligus)', async () => {
    const { container } = render(<SpiralHero images={IMAGES} />);
    await waitFor(() => {
      expect(cardsOf(container)[0]?.querySelector('img')).not.toBeNull();
    });

    fireEvent.click(cardsOf(container)[0]);
    fireEvent.click(screen.getByRole('button', { name: 'Tutup demo live' }));
    fireEvent.click(cardsOf(container)[1]);

    const iframes = container.querySelectorAll('iframe');
    expect(iframes).toHaveLength(1);
    expect(iframes[0].getAttribute('src')).toBe('/preview/infinite-canvas');
  });

  it('prefers-reduced-motion: reduce -> tetap fallback grid dan klik membuka live preview', async () => {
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
    await waitFor(() => {
      expect(cardsOf(container)).toHaveLength(TEMPLATES_DATA.length);
    });
    const cards = cardsOf(container);
    expect(cards).toHaveLength(TEMPLATES_DATA.length);

    fireEvent.click(cards[2]);
    expect(container.querySelector('iframe')?.getAttribute('src')).toBe(
      '/preview/spatial-gallery'
    );
  });

  it('jarak kamera ikut lebar panggung supaya sudut pandang sama dengan pratinjau', () => {
    expect(spiralStagePerspective(SPIRAL_REFERENCE_STAGE_W)).toBe(720);
    expect(spiralStagePerspective(SPIRAL_REFERENCE_STAGE_W * 2)).toBe(1440);
  });

  it('clipPolygonToNearPlane menjaga kartu depan yang melewati near-plane tetap punya area klik valid', () => {
    const inside = [
      { x: -10, y: -10, z: -20 },
      { x: 10, y: -10, z: -20 },
      { x: 10, y: 10, z: -20 },
      { x: -10, y: 10, z: -20 },
    ];
    expect(clipPolygonToNearPlane(inside, 1)).toHaveLength(4);

    const crossing = [
      { x: -10, y: -10, z: 2 },
      { x: 10, y: -10, z: -10 },
      { x: 10, y: 10, z: -10 },
      { x: -10, y: 10, z: 2 },
    ];
    const clipped = clipPolygonToNearPlane(crossing, 1);
    expect(clipped.length).toBeGreaterThanOrEqual(4);
    for (const pt of clipped) {
      expect(pt.z).toBeLessThanOrEqual(-1);
    }

    const behind = [
      { x: -10, y: -10, z: 5 },
      { x: 10, y: -10, z: 5 },
      { x: 10, y: 10, z: 5 },
    ];
    expect(clipPolygonToNearPlane(behind, 1)).toEqual([]);
  });

  it('kanvas lorong spiral tetap tampil saat Live Web terbuka', () => {
    const css = fs
      .readFileSync(path.join(process.cwd(), 'src/components/landing/landing.css'), 'utf-8')
      .replace(/\r\n/g, '\n');
    expect(css).toContain('body.mag-live-active .mag-stage .spiral-hero-stage canvas');
    expect(css).toContain('visibility: visible;');
    expect(css).not.toContain(
      'body.spiral-live-settled .mag-stage .spiral-hero-stage canvas'
    );
    expect(css).toContain('.spiral-live-frame');
    expect(css).toContain(
      '.spiral-live-backdrop,\n.spiral-live-frame,\n.spiral-live-frame iframe {\n  transition: opacity 280ms ease;'
    );
    expect(css).toContain('.spiral-live-frame.is-closing');
    expect(css).toContain('.spiral-live-info-side.is-open');
    expect(css).toContain('transform 280ms ease, opacity 280ms ease');
    expect(css).not.toContain('.spiral-live-shot');
    expect(css).not.toContain('transform 560ms cubic-bezier(0.22, 0.61, 0.36, 1)');
  });
});
