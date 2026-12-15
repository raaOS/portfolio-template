import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/app/fonts', () => ({
  archivoBlack: { variable: 'font-archivo' },
  dmSans: { variable: 'font-dm' },
}));

import LandingPage from '../LandingPage';
import { PublicShell } from '../PublicChrome';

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
  it('LandingPage memiliki #main-content dan tombol Escape menutup menu mobile', () => {
    const { container } = render(<LandingPage />);

    expect(container.querySelector('main#main-content')).toBeInTheDocument();

    const burger = screen.getByRole('button', { name: 'Buka menu' });
    fireEvent.click(burger);
    expect(container.querySelector('#wave-nav-sheet')).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(container.querySelector('#wave-nav-sheet')).not.toBeInTheDocument();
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
