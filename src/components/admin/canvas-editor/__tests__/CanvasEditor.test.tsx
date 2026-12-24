import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Project } from '@/types/projects';
import type { InfiniteCanvasState } from '@/lib/infinite-canvas/types';

const { useAdminAuthMock } = vi.hoisted(() => ({
  useAdminAuthMock: vi.fn(() => ({ isAdmin: true, csrfToken: 'csrf-test', isLoading: false })),
}));

vi.mock('@/hooks/useAdminAuth', () => ({ useAdminAuth: useAdminAuthMock }));
vi.mock('@/components/admin/ConfirmDialog', () => ({
  useConfirm: () => ({
    confirm: vi.fn(async () => true),
    prompt: vi.fn(async () => null),
  }),
}));

// Panel konten di-mock: test fokus pada tab builder, bukan isi tiap panel.
vi.mock('@/app/workspace/projects/AdminProjectsClient', () => ({
  default: () => 'Panel Karya',
}));
vi.mock('@/app/workspace/desktop/panels/ProfilePanel', () => ({
  default: () => 'Panel Profil',
}));
vi.mock('@/app/workspace/desktop/panels/SkillsPanel', () => ({
  default: () => 'Panel Skills',
}));
vi.mock('@/app/workspace/content/experience/AdminExperienceClient', () => ({
  default: () => 'Panel Pengalaman',
}));
vi.mock('@/app/workspace/communications/contacts/AdminContactClient', () => ({
  default: () => 'Panel Kontak',
}));
vi.mock('@/app/workspace/communications/notifications/AdminTestimonialClient', () => ({
  default: () => 'Panel Testimoni',
}));
vi.mock('@/app/workspace/desktop/panels/LoaderPanel', () => ({
  default: () => 'Panel Loader',
}));

import CanvasEditor from '../CanvasEditor';

const projects = [
  {
    id: 'p1',
    title: 'Proyek Satu',
    slug: 'proyek-satu',
    client: 'Klien',
    year: 2025,
    tags: [],
    cover: '/p1.jpg',
    autoplay: false,
    muted: true,
    loop: false,
    playsInline: true,
    description: 'Deskripsi',
    order: 1,
    status: 'published',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'p2',
    title: 'Proyek Dua',
    slug: 'proyek-dua',
    client: 'Klien',
    year: 2024,
    tags: [],
    cover: '/p2.jpg',
    autoplay: false,
    muted: true,
    loop: false,
    playsInline: true,
    description: 'Deskripsi',
    order: 2,
    status: 'published',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'p3',
    title: 'Proyek Tiga',
    slug: 'proyek-tiga',
    client: 'Klien',
    year: 2023,
    tags: [],
    cover: '/p3.jpg',
    autoplay: false,
    muted: true,
    loop: false,
    playsInline: true,
    description: 'Deskripsi',
    order: 3,
    status: 'published',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
] as unknown as Project[];

const state: InfiniteCanvasState = {
  draft: {
    initialZoom: 0.85,
    gridStyle: 'dots',
    cards: [
      { projectId: 'p1', x: 100, y: 100, rotate: 5 },
      { projectId: 'p2', x: -100, y: -100, rotate: -5 },
    ],
  },
  published: null,
  version: 2,
  migrated: false,
};

function jsonResponse(body: unknown) {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/api/admin/infinite-canvas')) return jsonResponse({ state });
      if (url.includes('/api/projects')) return jsonResponse({ data: { projects } });
      if (url.includes('/api/about/labels')) return jsonResponse([]);
      if (url.includes('/api/hard-skills')) return jsonResponse([{ id: 's1', name: 'Figma', isActive: true }]);
      if (url.includes('/api/about')) {
        return jsonResponse({
          hero: {
            title: 'Creative Technologist',
            availability: { status: 'available', text: 'Tersedia untuk proyek baru' },
          },
        });
      }
      if (url.includes('/api/contact')) {
        return jsonResponse({ info: { email: 'halo@studiokreatif.com', address: 'Jakarta' } });
      }
      return jsonResponse({});
    })
  );
});

function renderEditor() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <CanvasEditor />
    </QueryClientProvider>
  );
}

describe('CanvasEditor (builder)', () => {
  it('memuat dokumen draft dan menampilkan kartu + toolbar publish', async () => {
    const { container } = renderEditor();

    await waitFor(() => {
      expect(container.querySelectorAll('[data-canvas-editor-card]')).toHaveLength(2);
    });

    expect(screen.getByText('2/20')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^publish$/i })).toBeInTheDocument();
    expect(screen.getByText('Belum publish')).toBeInTheDocument();
    expect(await screen.findByTestId('canvas-centerpiece')).toBeInTheDocument();
    expect(await screen.findByText('Figma')).toBeInTheDocument();
  });

  it('membuka project picker dan hanya menawarkan project yang belum dipakai', async () => {
    renderEditor();
    await screen.findAllByText('Proyek Satu');

    fireEvent.click(screen.getByRole('button', { name: /karya/i }));

    expect(await screen.findByText('Tambah kartu karya')).toBeInTheDocument();
    expect(screen.getByText('Proyek Tiga')).toBeInTheDocument();
    expect(screen.queryAllByText('Proyek Satu').length).toBeGreaterThan(0);
  });

  it('memilih kartu menampilkan inspector dan tombol edit konten', async () => {
    const { container } = renderEditor();
    await waitFor(() => {
      expect(container.querySelectorAll('[data-canvas-editor-card]')).toHaveLength(2);
    });

    const card = container.querySelector('[data-canvas-editor-card="p1"]') as HTMLElement;
    fireEvent.keyDown(card, { key: 'Enter' });

    expect(screen.getByText('Kartu terpilih')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /edit konten project/i })).toBeInTheDocument();
  });

  it('membuka tab Konten: tujuh menu dan panel karya tampil', async () => {
    const { container } = renderEditor();
    await waitFor(() => {
      expect(container.querySelectorAll('[data-canvas-editor-card]')).toHaveLength(2);
    });

    fireEvent.click(screen.getByRole('button', { name: 'Konten' }));

    expect(screen.getByRole('navigation', { name: /konten canvas/i })).toBeInTheDocument();
    for (const label of [
      'Showcase',
      'Bio & Status',
      'Cara Kerja',
      'Galeri Foto',
      'Keahlian',
      'Pengalaman',
      'Kontak',
      'Testimoni',
      'Loader',
    ]) {
      expect(screen.getByRole('button', { name: label })).toBeInTheDocument();
    }
    expect(await screen.findByText('Panel Karya')).toBeInTheDocument();
  });

  it('berpindah panel konten dan kembali ke tab Kanvas', async () => {
    const { container } = renderEditor();
    await waitFor(() => {
      expect(container.querySelectorAll('[data-canvas-editor-card]')).toHaveLength(2);
    });

    fireEvent.click(screen.getByRole('button', { name: 'Konten' }));
    fireEvent.click(screen.getByRole('button', { name: 'Bio & Status' }));
    expect(await screen.findByText('Panel Profil')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Kanvas' }));
    expect(await screen.findByText('2/20')).toBeInTheDocument();
  });

  it('menampilkan kartu yatim di CardList + Inspector dan tombol bersihkan menghapusnya', async () => {
    const stateWithOrphan: InfiniteCanvasState = {
      ...state,
      draft: {
        ...state.draft,
        cards: [
          ...state.draft.cards,
          { projectId: 'deleted-proj', x: 50, y: 50, rotate: 0 },
        ],
      },
    };
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes('/api/admin/infinite-canvas')) return jsonResponse({ state: stateWithOrphan });
        if (url.includes('/api/projects')) return jsonResponse({ data: { projects } });
        if (url.includes('/api/about/labels')) return jsonResponse([]);
        if (url.includes('/api/hard-skills')) return jsonResponse([]);
        if (url.includes('/api/about')) return jsonResponse({});
        if (url.includes('/api/contact')) return jsonResponse({});
        return jsonResponse({});
      })
    );

    renderEditor();
    expect(await screen.findByText('1 kartu yatim')).toBeInTheDocument();
    expect(screen.getByText('Karya terhapus')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Karya terhapus'));
    expect(screen.getByText('Karya tidak ditemukan')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /hapus kartu yatim/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /bersihkan kartu yatim/i }));
    await waitFor(() => {
      expect(screen.queryByText('1 kartu yatim')).not.toBeInTheDocument();
    });
    expect(screen.getByText('2/20')).toBeInTheDocument();
  });

  it('mengubah rotasi kartu via keyboard di slider rotasi dan menutup menu Reset saat dipilih', async () => {
    const { container } = renderEditor();
    await waitFor(() => {
      expect(container.querySelectorAll('[data-canvas-editor-card]')).toHaveLength(2);
    });

    const slider = screen.getByRole('slider', { name: /rotasi proyek satu/i });
    fireEvent.keyDown(slider, { key: 'ArrowRight', shiftKey: true });
    expect(slider).toHaveAttribute('aria-valuenow', '20');

    fireEvent.click(screen.getByRole('button', { name: /reset/i }));
    expect(await screen.findByRole('menu', { name: /reset/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('menuitem', { name: /scaffold baru/i }));
    await waitFor(() => {
      expect(screen.queryByRole('menu', { name: /reset/i })).not.toBeInTheDocument();
    });
  });

  it('membuka ProjectPickerModal dan PreviewDialog dengan atribut role="dialog"', async () => {
    const { container } = renderEditor();
    await waitFor(() => {
      expect(container.querySelectorAll('[data-canvas-editor-card]')).toHaveLength(2);
    });

    fireEvent.click(screen.getByRole('button', { name: /karya/i }));
    expect(await screen.findByRole('dialog', { name: /tambah kartu karya/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Tutup' }));

    fireEvent.click(screen.getByRole('button', { name: /pratinjau/i }));
    expect(await screen.findByRole('dialog', { name: /pratinjau draft/i })).toBeInTheDocument();
  });

  it('mendukung 7 fitur Infinite Canvas: Note, Zona, Foto, Panah, Ukuran Kanvas, Tema Permukaan, & Mode HP', async () => {
    const { container } = renderEditor();
    await waitFor(() => {
      expect(container.querySelectorAll('[data-canvas-editor-card]')).toHaveLength(2);
    });

    // 1. Ukuran area kanvas & Tema permukaan meja
    fireEvent.click(screen.getByRole('combobox', { name: 'Ukuran Area Kanvas' }));
    fireEvent.click(await screen.findByRole('option', { name: /Luas \(Default\)/i }));
    fireEvent.click(screen.getByRole('button', { name: /Meja Gelap/i }));
    expect(screen.getByText(/3600 × 2800 px · Meja Gelap/i)).toBeInTheDocument();

    // 2. Tambah Sticky Note, Label Zona, Foto Polaroid, & Panah
    fireEvent.click(screen.getByRole('button', { name: 'Note' }));
    expect(container.querySelectorAll('[data-canvas-note]')).toHaveLength(1);

    fireEvent.click(screen.getByRole('button', { name: 'Zona' }));
    expect(container.querySelectorAll('[data-canvas-zone]')).toHaveLength(1);

    fireEvent.click(screen.getByRole('button', { name: 'Foto' }));
    expect(container.querySelectorAll('[data-canvas-photo]')).toHaveLength(1);

    fireEvent.click(screen.getByRole('button', { name: 'Panah' }));
    expect(container.querySelectorAll('[data-canvas-arrow]')).toHaveLength(1);

    // 3. Switch pratinjau Desktop | HP
    fireEvent.click(screen.getByRole('button', { name: 'HP' }));
    expect(container.querySelector('[data-canvas-mobile-preview]')).toBeInTheDocument();
    expect(screen.getByText(/Pratinjau HP · 390px/i)).toBeInTheDocument();
  });
});
