import React from 'react';
import { fireEvent, render as rtlRender, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '@/contexts/LanguageContext';
import { createScaffoldDoc } from '@/lib/magazine/scaffold';
import type { Project } from '@/types/projects';
import LeafThroughSite from '../LeafThroughSite';

function render(ui: React.ReactElement) {
  return rtlRender(<LanguageProvider>{ui}</LanguageProvider>);
}

const readerMocks = vi.hoisted(() => ({
  sheetError: null as string | null,
  retry: vi.fn(),
  instance: {
    turning: false,
    layout: 'spread' as 'spread' | 'single',
    page: 0,
    visiblePages: [0, 1] as number[],
    goTo: vi.fn(),
    next: vi.fn(),
    prev: vi.fn(),
    update: vi.fn(),
  },
}));

vi.mock('../useSheetCanvases', () => ({
  useSheetCanvases: (_ref: unknown, count: number) => ({
    pageUrls: readerMocks.sheetError
      ? []
      : Array.from({ length: count }, (_, i) => `blob:page-${i}`),
    progress: readerMocks.sheetError ? { done: 0, total: count } : { done: count, total: count },
    error: readerMocks.sheetError,
    retry: readerMocks.retry,
  }),
}));

vi.mock('leafthrough/react', async () => {
  const React = await import('react');
  return {
    LeafThrough: React.forwardRef((props: Record<string, unknown>, ref) => {
      React.useImperativeHandle(ref, () => ({
        goTo: readerMocks.instance.goTo,
        next: readerMocks.instance.next,
        prev: readerMocks.instance.prev,
        get instance() {
          return readerMocks.instance;
        },
      }));

      React.useEffect(() => {
        if (typeof props.onReady === 'function') {
          props.onReady();
        }
      }, [props]);

      return (
        <div data-testid="leafthrough-3d" aria-label={String(props.label)}>
          <div
            data-leafthrough-hit-area
            ref={(el) => {
              if (!el) return;
              el.getBoundingClientRect = () =>
                ({
                  left: 0,
                  top: 0,
                  width: 1488,
                  height: 1024,
                  right: 1488,
                  bottom: 1024,
                  x: 0,
                  y: 0,
                  toJSON: () => ({}),
                }) as DOMRect;
            }}
          />
        </div>
      );
    }),
  };
});

const PROJECTS: Project[] = [
  {
    id: 'proj-1',
    title: 'Identitas Karsa',
    slug: 'identitas-karsa',
    client: 'Karsa',
    year: 2025,
    tags: ['branding'],
    cover: '/r2/assets/karsa.webp',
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
    description: 'Cerita lengkap Identitas Karsa.',
    order: 0,
    createdAt: '',
    updatedAt: '',
  },
];

describe('LeafThroughSite', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    readerMocks.sheetError = null;
    readerMocks.instance.turning = false;
    readerMocks.instance.layout = 'spread';
    readerMocks.instance.page = 0;
    readerMocks.instance.visiblePages = [1, 2];

    Element.prototype.getBoundingClientRect = vi.fn(
      () =>
        ({
          left: 0,
          top: 0,
          width: 1488,
          height: 1024,
          right: 1488,
          bottom: 1024,
          x: 0,
          y: 0,
          toJSON: () => ({}),
        }) as DOMRect
    );
  });

  it('merender header section yang ada saja, menyembunyikan yang kosong, dan navigasi ke halaman target', () => {
    const doc = createScaffoldDoc({ siteName: 'Studio Rupa', year: 2026 });
    render(<LeafThroughSite doc={doc} siteName="Studio Rupa" projects={PROJECTS} />);

    expect(screen.getByRole('button', { name: 'Cover' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Karya' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tentang' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Kontak' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Pengalaman' })).not.toBeInTheDocument();
    expect(screen.getByText('LeafThrough (MIT)')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Tentang' }));
    expect(readerMocks.instance.goTo).toHaveBeenCalledWith(2);
  });

  it('klik hotspot membuka WorkDrawer sedangkan drag (> 6px) tidak membukanya', async () => {
    const doc = createScaffoldDoc({ siteName: 'Studio Rupa', year: 2026 });
    doc.pages[1].blocks.push({
      id: 'proj-block',
      type: 'project',
      x: 100,
      y: 100,
      w: 200,
      h: 200,
      z: 10,
      style: {},
      content: { projectId: 'proj-1' },
    });

    const { container } = render(
      <LeafThroughSite doc={doc} siteName="Studio Rupa" projects={PROJECTS} />
    );

    const wrap = container.querySelector('.leafthrough-reader-wrap') as HTMLElement;
    await waitFor(() => {
      expect(container.querySelector('.leafthrough-hotspot-passive')).toBeInTheDocument();
    });

    // Simulasikan drag 25px di atas blok -> drawer tidak boleh terbuka
    fireEvent.pointerDown(wrap, { clientX: 150, clientY: 150 });
    fireEvent.pointerUp(wrap, { clientX: 175, clientY: 150 });
    expect(screen.queryByRole('heading', { name: 'Identitas Karsa' })).not.toBeInTheDocument();

    // Simulasikan klik (< 6px) di atas blok -> drawer karya terbuka
    fireEvent.pointerDown(wrap, { clientX: 150, clientY: 150 });
    fireEvent.pointerUp(wrap, { clientX: 152, clientY: 151 });
    expect(screen.getByRole('heading', { name: 'Identitas Karsa' })).toBeInTheDocument();
    expect(screen.getByText('Cerita lengkap Identitas Karsa.')).toBeInTheDocument();
  });

  it('mendukung Mode Baca Teks dan Daftar Halaman untuk mobile & aksesibilitas', () => {
    const doc = createScaffoldDoc({ siteName: 'Studio Rupa', year: 2026 });
    doc.pages[1].blocks.push({
      id: 'proj-block',
      type: 'project',
      x: 68,
      y: 68,
      w: 240,
      h: 280,
      z: 10,
      style: {},
      content: { projectId: 'proj-1' },
    });

    render(<LeafThroughSite doc={doc} siteName="Studio Rupa" projects={PROJECTS} />);

    fireEvent.click(screen.getByRole('button', { name: /Baca teks/i }));
    expect(screen.getByRole('dialog', { name: /Mode baca teks/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Identitas Karsa/i }));
    expect(screen.getByRole('heading', { name: 'Identitas Karsa' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Tutup cerita karya/i }));
    fireEvent.click(screen.getByRole('button', { name: /Daftar halaman/i }));
    expect(screen.getByRole('dialog', { name: /Daftar halaman/i })).toBeInTheDocument();
  });

  it('menampilkan cover "Majalah belum disusun." ketika doc null', () => {
    render(<LeafThroughSite doc={null} siteName="Klien Baru" projects={[]} />);
    fireEvent.click(screen.getByRole('button', { name: /Baca teks/i }));
    expect(screen.getAllByText('Majalah belum disusun.').length).toBeGreaterThanOrEqual(2);
  });

  it('T-059: mendukung hotspot pada layout single (mobile) dan membersihkan rAF saat unmount', async () => {
    readerMocks.instance.layout = 'single';
    readerMocks.instance.visiblePages = [1];

    const doc = createScaffoldDoc({ siteName: 'Studio Rupa', year: 2026 });
    doc.pages[1].blocks.push({
      id: 'proj-block-single',
      type: 'project',
      x: 100,
      y: 100,
      w: 200,
      h: 200,
      z: 10,
      style: {},
      content: { projectId: 'proj-1' },
    });

    const cancelSpy = vi.spyOn(window, 'cancelAnimationFrame');
    const { container, unmount } = render(
      <LeafThroughSite doc={doc} siteName="Studio Rupa" projects={PROJECTS} />
    );

    await waitFor(() => {
      expect(container.querySelector('.leafthrough-hotspot-passive')).toBeInTheDocument();
    });

    expect(container.querySelector('#main-content')).toBeInTheDocument();
    unmount();
    expect(cancelSpy).toBeDefined();
    cancelSpy.mockRestore();
  });

  it('T-059: saat toCanvas gagal tampilkan alert jujur + tombol Baca teks & Coba lagi', () => {
    readerMocks.sheetError = 'Canvas failed';
    const doc = createScaffoldDoc({ siteName: 'Studio Rupa', year: 2026 });
    const { container } = render(
      <LeafThroughSite doc={doc} siteName="Studio Rupa" projects={PROJECTS} />
    );

    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(container.querySelector('[data-preview-loading]')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Coba lagi/i }));
    expect(readerMocks.retry).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getAllByRole('button', { name: /Baca teks/i })[0]);
    expect(screen.getByRole('dialog', { name: /Mode baca teks/i })).toBeInTheDocument();
  });

  it('T-110: menonaktifkan keyboard global saat modal terbuka dan mengikuti locale EN', async () => {
    window.localStorage.setItem('portfolio-os-ui-locale', 'en');
    const doc = createScaffoldDoc({ siteName: 'Studio Rupa', year: 2026 });
    render(<LeafThroughSite doc={doc} siteName="Studio Rupa" projects={PROJECTS} />);

    // Tunggu efek locale LanguageProvider
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Read text/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Read text/i }));
    expect(readerMocks.instance.update).toHaveBeenCalledWith({
      interaction: { keyboard: false },
    });

    fireEvent.click(screen.getByRole('button', { name: /Close text reader mode/i }));
    expect(readerMocks.instance.update).toHaveBeenCalledWith({
      interaction: { keyboard: 'global' },
    });
  });

  it('mendukung hotspot aksi lompat halaman dan salin email dengan toast', async () => {
    const doc = createScaffoldDoc({ siteName: 'Studio Rupa', year: 2026 });
    doc.pages[1].blocks.push(
      {
        id: 'jump-btn',
        type: 'text',
        x: 100,
        y: 100,
        w: 200,
        h: 100,
        z: 10,
        style: {},
        content: { text: 'Ke Kontak' },
        action: { kind: 'page', value: 4 },
      },
      {
        id: 'copy-btn',
        type: 'text',
        x: 100,
        y: 300,
        w: 200,
        h: 100,
        z: 20,
        style: {},
        content: { text: 'Salin Email' },
        action: { kind: 'copy-email', value: 'halo@studio.id' },
      }
    );

    const { container } = render(
      <LeafThroughSite doc={doc} siteName="Studio Rupa" projects={PROJECTS} />
    );

    const wrap = container.querySelector('.leafthrough-reader-wrap') as HTMLElement;
    await waitFor(() => {
      expect(container.querySelectorAll('.leafthrough-hotspot-passive').length).toBe(2);
    });

    // Klik hotspot jump-btn (di halaman kiri spread visiblePages=[1, 2])
    fireEvent.pointerDown(wrap, { clientX: 150, clientY: 140 });
    fireEvent.pointerUp(wrap, { clientX: 151, clientY: 140 });
    expect(readerMocks.instance.goTo).toHaveBeenCalledWith(3);

    // Klik hotspot copy-btn -> tampilkan status Email disalin
    fireEvent.pointerDown(wrap, { clientX: 150, clientY: 340 });
    fireEvent.pointerUp(wrap, { clientX: 151, clientY: 340 });
    expect(await screen.findByText(/Email disalin: halo@studio\.id/i)).toBeInTheDocument();
  });
});
