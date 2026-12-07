/**
 * v1.4.0 — LeafThrough kini template yang dijual (`orderable: true`).
 * Overlay demo live menampilkan tombol "Pesan" ke `/checkout?template=leafthrough`.
 *
 * Jalur live butuh WebGL nyata, jadi `MagazineScene` dimock: test memanggil
 * `onLive` langsung seperti yang dilakukan scene asli saat lembaran terangkat.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';

const { scenes } = vi.hoisted(() => ({
  scenes: [] as Array<{
    onLive?: (index: number, rect: { left: number; top: number; width: number; height: number }) => void;
  }>,
}));

vi.mock('@/components/landing/magazine/MagazineScene', () => ({
  MagazineScene: class {
    onFocusStart?: (index: number) => void;
    onLive?: (index: number, rect: { left: number; top: number; width: number; height: number }) => void;
    onLiveEnd?: () => void;
    constructor() {
      scenes.push(this as never);
    }
    setSize() {}
    start() {}
    dispose() {}
    updateConfig() {}
    getFrontIndex() {
      return 0;
    }
    releaseFocus() {}
  },
}));

import MagazineShowcase, { type MagazineImage } from '@/components/landing/MagazineShowcase';

const IMAGES: MagazineImage[] = [
  { src: '/landing/os-desktop.webp', alt: 'OS Desktop', previewUrl: '/preview/os-desktop' },
  { src: '/landing/infinite-canvas.webp', alt: 'Infinite Canvas', previewUrl: '/preview/infinite-canvas' },
  { src: '/landing/spatial-gallery.webp', alt: 'Spatial Gallery', previewUrl: '/preview/spatial-gallery' },
  {
    src: '/landing/leafthrough.webp',
    alt: 'LeafThrough',
    previewUrl: '/preview/leafthrough',
    orderable: true,
  },
];

const RECT = { left: 10, top: 10, width: 800, height: 500 };

function openLive(index: number) {
  const { container } = render(<MagazineShowcase images={IMAGES} />);
  act(() => scenes[0].onLive?.(index, RECT));
  return container;
}

const pesanLinks = (container: HTMLElement) =>
  Array.from(container.querySelectorAll('a')).filter(
    (a) => a.textContent?.trim() === 'Pesan'
  );

describe('MagazineShowcase — LeafThrough dijual (orderable: true)', () => {
  beforeEach(() => {
    scenes.length = 0;
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      }
    );
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('demo LeafThrough bisa dibuka live dan menampilkan tombol "Pesan" ke checkout', () => {
    const container = openLive(3);

    expect(container.textContent).toContain('LeafThrough');
    const links = pesanLinks(container);
    expect(links).toHaveLength(1);
    expect(links[0].getAttribute('href')).toBe('/checkout?template=leafthrough');
    expect(container.querySelector('iframe')?.getAttribute('src')).toBe(
      '/preview/leafthrough'
    );
  });

  it('template yang dijual tetap menampilkan tombol "Pesan" ke checkout', () => {
    const container = openLive(0);

    const links = pesanLinks(container);
    expect(links).toHaveLength(1);
    expect(links[0].getAttribute('href')).toBe('/checkout?template=os-desktop');
  });
});
