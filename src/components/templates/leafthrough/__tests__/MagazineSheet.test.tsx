import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  MAGAZINE_PAGE_HEIGHT,
  MAGAZINE_PAGE_WIDTH,
  type MagazinePage,
} from '@/types/magazine';
import { createScaffoldDoc } from '@/lib/magazine/scaffold';
import MagazineDocument from '../MagazineDocument';
import MagazineSheet from '../MagazineSheet';

function buildFullPage(): MagazinePage {
  return {
    id: 'page-full',
    role: 'inner',
    section: 'work',
    background: { kind: 'paper' },
    blocks: [
      {
        id: 'b-text',
        type: 'text',
        x: 68,
        y: 80,
        w: 300,
        h: 40,
        z: 2,
        style: {},
        content: { text: '<script>alert(1)</script>' },
      },
      {
        id: 'b-heading',
        type: 'heading',
        x: 68,
        y: 20,
        w: 400,
        h: 50,
        z: 1,
        style: {},
        content: { text: 'Karya Pilihan' },
      },
      {
        id: 'b-quote',
        type: 'quote',
        x: 68,
        y: 140,
        w: 300,
        h: 60,
        z: 3,
        style: {},
        content: { text: 'Desain adalah kejelasan.' },
      },
      {
        id: 'b-image',
        type: 'image',
        x: 400,
        y: 20,
        w: 240,
        h: 180,
        z: 4,
        style: { fit: 'contain' },
        content: { mediaUrl: '/r2/assets/foto.jpg', alt: 'Foto studio' },
      },
      {
        id: 'b-project',
        type: 'project',
        x: 68,
        y: 240,
        w: 280,
        h: 320,
        z: 5,
        style: {},
        content: { projectId: 'proj-1' },
      },
      {
        id: 'b-project-missing',
        type: 'project',
        x: 380,
        y: 240,
        w: 280,
        h: 320,
        z: 6,
        style: {},
        content: { projectId: 'proj-deleted' },
      },
      {
        id: 'b-contact',
        type: 'contact',
        x: 68,
        y: 600,
        w: 300,
        h: 120,
        z: 7,
        style: {},
        content: {},
      },
      {
        id: 'b-divider',
        type: 'divider',
        x: 68,
        y: 740,
        w: 200,
        h: 4,
        z: 8,
        style: { background: '#1c1a17' },
        content: {},
      },
      {
        id: 'b-shape',
        type: 'shape',
        x: 68,
        y: 760,
        w: 80,
        h: 80,
        z: 9,
        style: { background: '#a9b79a', radius: 999 },
        content: {},
      },
    ],
  };
}

describe('MagazineSheet & MagazineDocument', () => {
  it('merender .lt-sheet berukuran tepat 744x1024 dan seluruh 8 tipe blok dengan binding', () => {
    const page = buildFullPage();
    const { container } = render(
      <MagazineSheet
        page={page}
        pageNumber={2}
        mode="editor"
        projectMap={{
          'proj-1': {
            id: 'proj-1',
            title: 'Identitas Visual Karsa',
            client: 'Karsa',
            year: 2025,
            coverUrl: '/r2/assets/karsa.webp',
          },
        }}
        contact={{ email: 'halo@karsa.id', whatsapp: '+62811111111' }}
      />
    );

    const sheet = container.querySelector('[data-magazine-sheet]') as HTMLElement;
    expect(sheet).toBeInTheDocument();
    expect(sheet.style.width).toBe(`${MAGAZINE_PAGE_WIDTH}px`);
    expect(sheet.style.height).toBe(`${MAGAZINE_PAGE_HEIGHT}px`);

    expect(screen.getByRole('heading', { name: 'Karya Pilihan' })).toBeInTheDocument();
    expect(screen.getByText('<script>alert(1)</script>')).toBeInTheDocument();
    expect(container.querySelector('script')).toBeNull();
    expect(screen.getByText('Desain adalah kejelasan.')).toBeInTheDocument();
    expect(screen.getByAltText('Foto studio')).toHaveAttribute('src', '/r2/assets/foto.jpg');
    expect(screen.getByText('Identitas Visual Karsa')).toBeInTheDocument();
    expect(screen.getByText('Karsa · 2025')).toBeInTheDocument();
    expect(screen.getByText('halo@karsa.id')).toBeInTheDocument();
    expect(screen.getByText('Pilih karya')).toBeInTheDocument();
  });

  it('mode public melewati blok project yang hilang tanpa menampilkan placeholder editor', () => {
    const page = buildFullPage();
    render(
      <MagazineSheet
        page={page}
        pageNumber={2}
        mode="public"
        projectMap={{}}
        contact={{}}
      />
    );

    expect(screen.queryByText('Pilih karya')).not.toBeInTheDocument();
    expect(screen.queryByText('Kontak belum diisi')).not.toBeInTheDocument();
  });

  it('MagazineDocument merender semua halaman scaffold dan mendukung hidden stage', () => {
    const doc = createScaffoldDoc({ siteName: 'Studio Rupa', year: 2026 });
    const { container } = render(<MagazineDocument doc={doc} />);

    const sheets = container.querySelectorAll('[data-magazine-sheet]');
    expect(sheets).toHaveLength(4);
    const root = container.querySelector('[data-magazine-document]') as HTMLElement;
    expect(root.style.left).toBe('-100000px');
  });

  it('merender Header & Footer Master hanya di halaman inner serta atribut efek appear saat animateEffects aktif', () => {
    const innerPage: MagazinePage = {
      id: 'p-inner',
      role: 'inner',
      blocks: [
        {
          id: 'b-eff',
          type: 'heading',
          x: 68,
          y: 120,
          w: 400,
          h: 60,
          z: 10,
          style: {},
          content: { text: 'Judul Muncul' },
          effect: { type: 'slide-up', delayMs: 250 },
        },
      ],
    };

    const master = {
      enabled: true,
      headerText: 'STUDIO RUPA · 2026',
      footerText: 'ARSIP PILIHAN',
      showPageNumbers: true,
    };

    const { container, rerender } = render(
      <MagazineSheet
        page={innerPage}
        pageNumber={2}
        master={master}
        animateEffects
      />
    );

    expect(container.querySelector('[data-magazine-master-header]')?.textContent).toBe(
      'STUDIO RUPA · 2026'
    );
    expect(container.querySelector('[data-magazine-master-footer]')?.textContent).toContain(
      'ARSIP PILIHAN'
    );
    expect(container.querySelector('[data-magazine-master-footer]')?.textContent).toContain('02');
    expect(container.querySelector('[data-magazine-effect="slide-up"]')).toBeInTheDocument();

    // Halaman cover tidak boleh menampilkan master header/footer
    rerender(
      <MagazineSheet
        page={{ ...innerPage, role: 'cover' }}
        pageNumber={1}
        master={master}
        animateEffects={false}
      />
    );
    expect(container.querySelector('[data-magazine-master-header]')).toBeNull();
    expect(container.querySelector('[data-magazine-master-footer]')).toBeNull();
    expect(container.querySelector('[data-magazine-effect]')).toBeNull();
  });
});
