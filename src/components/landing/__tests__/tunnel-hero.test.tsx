import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import type { MagazineImage } from '../magazine/magazineConfig';

vi.mock('three', () => ({}));

vi.mock('../tunnelHeroScene', () => ({
  createTunnelHeroScene: () => ({ dispose() {} }),
}));

import TunnelHero from '../TunnelHero';

const IMAGES: MagazineImage[] = [
  {
    src: '/landing/os-desktop.webp',
    alt: 'OS Desktop',
    previewUrl: '/preview/os-desktop',
  },
  {
    src: '/landing/infinite-canvas.webp',
    alt: 'Infinite Canvas',
    previewUrl: '/preview/infinite-canvas',
  },
];

function matchMediaReduce(matches: boolean) {
  return (query: string) =>
    ({
      matches: matches && query.includes('prefers-reduced-motion'),
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }) as MediaQueryList;
}

describe('TunnelHero', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('reduced-motion menampilkan grid 5 aset template, bukan foto Codrops', () => {
    vi.spyOn(window, 'matchMedia').mockImplementation(matchMediaReduce(true));
    render(<TunnelHero images={IMAGES} />);
    expect(screen.getByRole('button', { name: 'Buka demo OS Desktop' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'OS Desktop' })).toHaveAttribute(
      'src',
      '/landing/os-desktop.webp'
    );
    expect(screen.getByRole('img', { name: 'Infinite Canvas' })).toHaveAttribute(
      'src',
      '/landing/infinite-canvas.webp'
    );
  });

  it('menawarkan tombol demo dan petunjuk tahan untuk terbang', () => {
    vi.spyOn(window, 'matchMedia').mockImplementation(matchMediaReduce(false));
    render(<TunnelHero images={IMAGES} />);
    expect(screen.getByRole('button', { name: 'Buka demo OS Desktop' })).toBeInTheDocument();
    expect(screen.getByText('Tahan untuk terbang cepat')).toBeInTheDocument();
  });
});
