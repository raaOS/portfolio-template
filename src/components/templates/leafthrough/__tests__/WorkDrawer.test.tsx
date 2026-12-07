import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Project } from '@/types/projects';
import WorkDrawer from '../WorkDrawer';

const WORKS: Project[] = [
  {
    id: 'w1',
    title: 'Karya Pertama',
    slug: 'karya-pertama',
    client: 'Klien A',
    year: 2025,
    role: 'Art Director',
    tags: ['editorial'],
    cover: '/r2/assets/a.webp',
    autoplay: false,
    muted: true,
    loop: false,
    playsInline: true,
    coverWidth: 800,
    coverHeight: 600,
    likes: 0,
    shares: 0,
    allowComments: true,
    status: 'published',
    description: 'Deskripsi utama karya pertama.',
    order: 0,
    createdAt: '',
    updatedAt: '',
    narrative: {
      context: 'Deskripsi utama karya pertama.',
      solution: 'Solusi tipografi bersih.',
    },
  },
  {
    id: 'w2',
    title: 'Karya Kedua',
    slug: 'karya-kedua',
    client: 'Klien B',
    year: 2026,
    tags: [],
    cover: '/r2/assets/b.webp',
    autoplay: false,
    muted: true,
    loop: false,
    playsInline: true,
    coverWidth: 800,
    coverHeight: 600,
    likes: 0,
    shares: 0,
    allowComments: true,
    status: 'published',
    description: 'Deskripsi kedua.',
    order: 1,
    createdAt: '',
    updatedAt: '',
  },
];

describe('WorkDrawer', () => {
  it('merender detail karya, mendeduplikasi narasi, dan mendukung navigasi & tutup', () => {
    const onClose = vi.fn();
    const onSelect = vi.fn();

    render(<WorkDrawer works={WORKS} activeIndex={0} onClose={onClose} onSelect={onSelect} />);

    expect(screen.getByRole('heading', { name: 'Karya Pertama' })).toBeInTheDocument();
    expect(screen.getByText('Solusi tipografi bersih.')).toBeInTheDocument();
    expect(screen.getAllByText('Deskripsi utama karya pertama.')).toHaveLength(1);

    fireEvent.click(screen.getByRole('button', { name: /Berikutnya/i }));
    expect(onSelect).toHaveBeenCalledWith(1);

    fireEvent.click(screen.getByRole('button', { name: /Tutup cerita karya/i }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
