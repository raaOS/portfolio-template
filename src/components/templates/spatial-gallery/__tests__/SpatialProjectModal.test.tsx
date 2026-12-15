import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SpatialProjectModal } from '../SpatialProjectModal';
import type { Project } from '@/types/projects';

// Panel detail asli berat (tab, galeri, lightbox) — perilaku Escape diuji di sini.
vi.mock('@/components/projects/ProjectDetailTwoColumn', () => ({
  default: () => <div data-testid="detail-two-column" />,
}));

const project = {
  id: 'p1',
  title: 'Karya Uji',
  cover: '/tube/im1.jpg',
} as unknown as Project;

afterEach(() => {
  document.querySelectorAll('[data-lightbox-root]').forEach((el) => el.remove());
});

describe('SpatialProjectModal — Escape', () => {
  it('menutup panel saat tidak ada lightbox', () => {
    const onClose = vi.fn();
    render(<SpatialProjectModal project={project} onClose={onClose} />);

    fireEvent.keyDown(window, { key: 'Escape' });

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('tidak menutup panel selama lightbox galeri terbuka', () => {
    const onClose = vi.fn();
    const lightbox = document.createElement('div');
    lightbox.setAttribute('data-lightbox-root', '');
    document.body.appendChild(lightbox);

    render(<SpatialProjectModal project={project} onClose={onClose} />);
    fireEvent.keyDown(window, { key: 'Escape' });

    expect(onClose).not.toHaveBeenCalled();
  });

  it('skip-link global (kelas z-[100000]) tidak menghalangi Escape', () => {
    const onClose = vi.fn();
    const skipLink = document.createElement('a');
    skipLink.className =
      'sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100000]';
    skipLink.href = '#main-content';
    skipLink.textContent = 'Lewati ke konten';
    document.body.appendChild(skipLink);

    render(<SpatialProjectModal project={project} onClose={onClose} />);
    fireEvent.keyDown(window, { key: 'Escape' });

    expect(onClose).toHaveBeenCalledTimes(1);
    skipLink.remove();
  });

  it('tombol Tutup memanggil onClose', () => {
    const onClose = vi.fn();
    render(<SpatialProjectModal project={project} onClose={onClose} />);

    fireEvent.click(screen.getByRole('button', { name: 'Tutup' }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('pop-up memakai mode terang (tanpa kelas dark) dan memiliki data-spatial-project-modal', () => {
    render(<SpatialProjectModal project={project} onClose={vi.fn()} />);

    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAttribute('data-spatial-project-modal');
    expect(dialog.className.split(/\s+/)).not.toContain('dark');
  });
});
