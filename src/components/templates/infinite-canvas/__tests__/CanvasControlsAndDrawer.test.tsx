import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '@/contexts/LanguageContext';
import InfiniteCanvasRenderer from '../InfiniteCanvasRenderer';
import { CanvasControls } from '../components/CanvasControls';
import { CanvasLeftDrawer } from '../components/CanvasLeftDrawer';
import { CanvasProjectSlideOver } from '../components/CanvasProjectSlideOver';
import type { PortfolioTemplateData } from '@/types/template';
import type { Project } from '@/types/projects';

vi.mock('@/components/os/ui/ProjectDetailWrapper', () => ({
  default: ({ project }: { project: Project }) => (
    <div data-testid="project-detail-wrapper">{project.title}</div>
  ),
}));

vi.mock('@/components/chat/FullPageChat', () => ({
  default: () => <div data-testid="full-page-chat" />,
}));

vi.mock('@/components/ui/FlowchartProcess', () => ({
  FlowchartProcess: () => <div data-testid="flowchart-process" />,
}));

function makeEmptyData(): PortfolioTemplateData {
  return {
    site: {
      id: 's1',
      slug: 's1',
      title: 'Studio Kosong',
      description: '',
      activeTemplateKey: 'infinite-canvas',
    },
    about: {
      hero: { title: 'Designer', backgroundTrail: [] },
      professional: { motto: { badge: '', quote: '' }, bio: { content: '' } },
      softSkills: { texts: [] },
      lastUpdated: '',
    },
    projects: [],
    hardSkills: [],
    experiences: [],
    events: [],
    contact: {
      info: {
        email: '',
        phone: '',
        address: '',
        socialMedia: {},
      },
      formSettings: {
        enabled: false,
        fields: {
          name: { required: true, label: 'Nama' },
          email: { required: true, label: 'Email' },
          phone: { required: false, label: 'Telepon' },
          company: { required: false, label: 'Perusahaan' },
          subject: { required: false, label: 'Subjek' },
          message: { required: true, label: 'Pesan' },
        },
        submitButtonText: 'Kirim',
        successMessage: 'OK',
        errorMessage: 'Error',
      },
      lastUpdated: '',
    },
    testimonials: [],
    lastUpdated: '',
  };
}

describe('Infinite Canvas A11y & Security Fixes (T-060, T-061)', () => {
  afterEach(() => {
    document.querySelectorAll('[data-lightbox-root]').forEach((el) => el.remove());
  });

  it('T-060: InfiniteCanvasRenderer memasang touch-none, id=main-content, wheel passive:false, dan onPointerCancel', () => {
    const addListenerSpy = vi.spyOn(HTMLDivElement.prototype, 'addEventListener');
    const { container } = render(
      <LanguageProvider>
        <InfiniteCanvasRenderer data={makeEmptyData()} suppressIntro />
      </LanguageProvider>
    );

    const canvas = container.querySelector('#main-content') as HTMLElement;
    expect(canvas).toBeInTheDocument();
    expect(canvas.className).toContain('touch-none');

    const wheelCalls = addListenerSpy.mock.calls.filter(([type]) => type === 'wheel');
    expect(wheelCalls.some(([, , opts]) => (opts as AddEventListenerOptions)?.passive === false)).toBe(
      true
    );

    // Pointer down -> cancel tidak crash dan mereset dragging
    fireEvent.pointerDown(canvas, { button: 0, pointerId: 1, clientX: 10, clientY: 10 });
    expect(canvas.style.cursor).toBe('grabbing');
    fireEvent.pointerCancel(canvas, { pointerId: 1 });
    expect(canvas.style.cursor).toBe('grab');

    addListenerSpy.mockRestore();
  });

  it('T-060: CanvasProjectSlideOver Escape tidak menutup saat lightbox terbuka', () => {
    const onClose = vi.fn();
    const project = { id: 'p1', title: 'Proyek Uji' } as Project;

    const lightbox = document.createElement('div');
    lightbox.setAttribute('data-lightbox-root', '');
    document.body.appendChild(lightbox);

    render(
      <LanguageProvider>
        <CanvasProjectSlideOver project={project} projects={[project]} onClose={onClose} />
      </LanguageProvider>
    );

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).not.toHaveBeenCalled();

    lightbox.remove();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: /Maksimalkan ukuran/i })).toBeInTheDocument();
  });

  it('T-061: CanvasControls default loginUrl ke /workspace/login dan punya aria-label kontrol', () => {
    render(
      <LanguageProvider>
        <CanvasControls onZoomIn={vi.fn()} onZoomOut={vi.fn()} onReset={vi.fn()} zoom={1} />
      </LanguageProvider>
    );

    const loginLink = screen.getByRole('link', { name: 'Portfolio OS' });
    expect(loginLink).toHaveAttribute('href', '/workspace/login');
    expect(screen.getByRole('button', { name: /Reset kamera/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Perkecil kanvas/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Perbesar kanvas/i })).toBeInTheDocument();
  });

  it('T-061: CanvasLeftDrawer tidak menampilkan email palsu/WA href=# dan tombol Simpan Catatan kontras tinggi', () => {
    const { rerender } = render(
      <LanguageProvider>
        <CanvasLeftDrawer activePanel="contact" onClose={vi.fn()} />
      </LanguageProvider>
    );

    expect(screen.queryByText('contact@example.com')).not.toBeInTheDocument();
    expect(screen.getByText(/Detail kontak langsung belum tersedia/i)).toBeInTheDocument();

    rerender(
      <LanguageProvider>
        <CanvasLeftDrawer activePanel="wa" onClose={vi.fn()} />
      </LanguageProvider>
    );
    expect(screen.queryByRole('link', { name: /WhatsApp/i })).not.toBeInTheDocument();
    expect(screen.getByText(/Nomor WhatsApp belum diatur/i)).toBeInTheDocument();

    rerender(
      <LanguageProvider>
        <CanvasLeftDrawer activePanel="notes" onClose={vi.fn()} />
      </LanguageProvider>
    );
    const saveBtn = screen.getByRole('button', { name: /Simpan Catatan/i });
    expect(saveBtn.className).toContain('bg-amber-800');
    expect(saveBtn.className).not.toContain('bg-amber-500');
  });
});
