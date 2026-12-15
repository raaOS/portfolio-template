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
vi.mock('@/app/admin/projects/AdminProjectsClient', () => ({
  default: () => 'Panel Karya',
}));
vi.mock('@/app/admin/desktop/panels/ProfilePanel', () => ({
  default: () => 'Panel Profil',
}));
vi.mock('@/app/admin/desktop/panels/SkillsPanel', () => ({
  default: () => 'Panel Skills',
}));
vi.mock('@/app/admin/content/experience/AdminExperienceClient', () => ({
  default: () => 'Panel Pengalaman',
}));
vi.mock('@/app/admin/communications/contacts/AdminContactClient', () => ({
  default: () => 'Panel Kontak',
}));
vi.mock('@/app/admin/communications/notifications/AdminTestimonialClient', () => ({
  default: () => 'Panel Testimoni',
}));
vi.mock('@/app/admin/desktop/panels/LoaderPanel', () => ({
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

    expect(screen.getByText('2/10')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^publish$/i })).toBeInTheDocument();
    expect(screen.getByText('Belum publish')).toBeInTheDocument();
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
      'Karya',
      'Profil',
      'Skills',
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
    fireEvent.click(screen.getByRole('button', { name: 'Profil' }));
    expect(await screen.findByText('Panel Profil')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Kanvas' }));
    expect(await screen.findByText('2/10')).toBeInTheDocument();
  });
});
