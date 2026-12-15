import React from 'react';
import { render as rtlRender, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '@/contexts/LanguageContext';
import InfiniteCanvasRenderer from '../InfiniteCanvasRenderer';
import type { PortfolioTemplateData } from '@/types/template';
import type { Project } from '@/types/projects';
import type { InfiniteCanvasDoc } from '@/lib/infinite-canvas/types';

function render(ui: React.ReactElement) {
  return rtlRender(<LanguageProvider>{ui}</LanguageProvider>);
}

vi.mock('@/components/os/ui/ProjectDetailWrapper', () => ({
  default: ({ project }: { project: Project }) => (
    <div data-testid="project-detail-wrapper">Detail: {project.title}</div>
  ),
}));

vi.mock('@/components/chat/FullPageChat', () => ({
  default: ({ contactInfo }: { contactInfo?: { email?: string } }) => (
    <div data-testid="full-page-chat">Chat: {contactInfo?.email ?? ''}</div>
  ),
}));

vi.mock('@/components/ui/FlowchartProcess', () => ({
  FlowchartProcess: ({ workflowSteps }: { workflowSteps: unknown[] }) => (
    <div data-testid="flowchart-process">{workflowSteps.length} langkah</div>
  ),
}));

function createMockData(projectCount: number = 21): PortfolioTemplateData {
  const projects: Project[] = Array.from({ length: projectCount }, (_, i) => ({
    id: `project-${i + 1}`,
    title: `Proyek ${i + 1}`,
    slug: `proyek-${i + 1}`,
    client: `Klien ${i + 1}`,
    year: 2025,
    tags: ['Design', 'Web'],
    cover: `/cover-${i + 1}.jpg`,
    autoplay: false,
    muted: true,
    loop: false,
    playsInline: true,
    coverWidth: 1200,
    coverHeight: 800,
    description: `Deskripsi Proyek ${i + 1}`,
    order: i + 1,
    status: 'published',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  }));

  return {
    site: {
      id: 'default-site',
      slug: 'default-site',
      title: 'Studio Kreatif',
      description: 'Portofolio interaktif',
      avatarUrl: '/avatar.jpg',
      activeTemplateKey: 'infinite-canvas',
    },
    about: {
      hero: {
        title: 'Creative Technologist',
        backgroundTrail: ['/trail-1.jpg'],
        availability: {
          status: 'available',
          text: 'Tersedia untuk proyek baru',
        },
      },
      professional: {
        motto: {
          badge: 'Creative Technologist',
          quote: 'Building digital experiences',
        },
        bio: {
          content: 'Desainer dan engineer yang berfokus pada web modern.',
        },
      },
      softSkills: {
        items: [
          {
            text: 'Komunikasi',
            description: 'Menjelaskan ide dengan jelas.',
          },
        ],
      },
      designPhilosophy: {
        heading: 'Design Philosophy',
        subheading: 'Strategic Thinking Framework',
        workflowSteps: [
          {
            id: 'step-1',
            number: '01',
            title: 'Riset',
            subtitle: 'Pahami masalah',
            description: 'Riset pengguna dan konteks.',
            type: 'phase',
            color: 'amber',
            icon: 'search',
            subSteps: [],
            nextSteps: [],
            loopTargets: [],
          },
        ],
      },
      lastUpdated: '2026-01-01T00:00:00.000Z',
    },
    projects,
    hardSkills: [
      {
        id: '1',
        name: 'TypeScript',
        level: 'Expert',
        iconUrl: '/icons/ts.svg',
        order: 1,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
    ],
    experiences: [
      {
        id: '1',
        position: 'Lead Designer',
        company: 'Acme Corp',
        year: '2024 - Sekarang',
        duration: '1 tahun',
        description: ['Memimpin tim desain produk.'],
        imageUrl: '/images/exp-1.jpg',
      },
    ],
    events: [],
    contact: {
      info: {
        email: 'halo@studiokreatif.com',
        phone: '+628123456789',
        address: 'Jakarta, Indonesia',
        socialMedia: { instagram: 'https://instagram.com/studio' },
      },
      formSettings: {
        enabled: true,
        fields: {
          name: { required: true, label: 'Nama' },
          email: { required: true, label: 'Email' },
          phone: { required: false, label: 'Telepon' },
          company: { required: false, label: 'Perusahaan' },
          subject: { required: false, label: 'Subjek' },
          message: { required: true, label: 'Pesan' },
        },
        submitButtonText: 'Kirim Pesan',
        successMessage: 'Pesan terkirim',
        errorMessage: 'Gagal mengirim pesan',
      },
      lastUpdated: '2026-01-01T00:00:00.000Z',
    },
    testimonials: [
      {
        id: '1',
        name: 'Budi Santoso',
        company: 'CEO Startup',
        notificationText: 'Hasil kerja sangat profesional dan memuaskan.',
        content: 'Hasil kerja sangat profesional dan memuaskan.',
      },
    ],
    lastUpdated: '2026-01-01T00:00:00.000Z',
  };
}

function makeDoc(): InfiniteCanvasDoc {
  return {
    initialZoom: 0.6,
    gridStyle: 'dots',
    cards: [
      { projectId: 'project-1', x: 100, y: -50, rotate: 7, attachment: 'tape' },
      { projectId: 'project-2', x: -200, y: 150, rotate: -4, attachment: 'pin' },
      { projectId: 'project-3', x: 300, y: 220, rotate: 2, attachment: 'none' },
    ],
  };
}

describe('InfiniteCanvasRenderer (published document)', () => {
  it('merender kartu sesuai dokumen published beserta posisi/rotasinya', () => {
    const data = createMockData(10);
    render(<InfiniteCanvasRenderer data={data} doc={makeDoc()} />);

    const first = screen.getByTestId('canvas-project-project-1');
    expect(first.style.left).toContain('100px');
    expect(first.style.top).toBe('calc(50% - 50px)');
    expect(first.style.transform).toContain('rotate(7deg)');

    expect(screen.getByLabelText('Proyek 2')).toBeInTheDocument();
    expect(screen.getByLabelText('Proyek 3')).toBeInTheDocument();
    expect(screen.queryByLabelText('Proyek 4')).not.toBeInTheDocument();
  });

  it('mengabaikan kartu yang project-nya tidak ada tanpa error', () => {
    const data = createMockData(10);
    const doc: InfiniteCanvasDoc = {
      ...makeDoc(),
      cards: [
        { projectId: 'project-1', x: 0, y: 0, rotate: 0 },
        { projectId: 'project-tidak-ada', x: 200, y: 200, rotate: 0 },
      ],
    };

    render(<InfiniteCanvasRenderer data={data} doc={doc} />);
    expect(screen.getByLabelText('Proyek 1')).toBeInTheDocument();
    expect(screen.queryByLabelText('project-tidak-ada')).not.toBeInTheDocument();
  });

  it('tanpa dokumen, memakai fallback 10 karya pertama (bukan 21)', () => {
    const data = createMockData(21);
    render(<InfiniteCanvasRenderer data={data} />);

    for (let i = 1; i <= 10; i += 1) {
      expect(screen.getByLabelText(`Proyek ${i}`)).toBeInTheDocument();
    }
    expect(screen.queryByLabelText('Proyek 11')).not.toBeInTheDocument();
  });

  it('memakai zoom awal dari dokumen published', () => {
    const data = createMockData(10);
    render(<InfiniteCanvasRenderer data={data} doc={makeDoc()} />);

    expect(screen.getAllByText('60%').length).toBeGreaterThan(0);
  });

  it('menampilkan tempelan dari dokumen, dan menyembunyikan yang "none"', () => {
    const data = createMockData(10);
    const { container } = render(<InfiniteCanvasRenderer data={data} doc={makeDoc()} />);

    const attachments = Array.from(container.querySelectorAll('[data-attachment]')).map(
      (node) => node.getAttribute('data-attachment')
    );

    expect(attachments).toEqual(['tape', 'pin']);
  });

  it('tidak lagi menampilkan UI mode admin/visitor', () => {
    const data = createMockData(10);
    render(<InfiniteCanvasRenderer data={data} doc={makeDoc()} />);

    expect(screen.queryByText('Mode Admin')).not.toBeInTheDocument();
    expect(screen.queryByText('Pratinjau Visitor')).not.toBeInTheDocument();
    expect(screen.queryByRole('slider')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /simpan posisi/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /ganti tempelan/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /acak posisi/i })).not.toBeInTheDocument();
  });

  it('membingkai foto putih tanpa radius dan detail di dalam bingkai', () => {
    const data = createMockData(10);
    render(<InfiniteCanvasRenderer data={data} doc={makeDoc()} />);

    const card = screen.getByTestId('canvas-project-project-1');
    const frame = within(card).getByTestId('canvas-project-frame-project-1');
    expect(frame).toHaveClass('bg-white');
    expect(frame).not.toHaveClass('rounded-md');
    expect(within(card).getByText('2025')).toBeInTheDocument();
  });

  it('merender macOS Dock dengan 5 tombol ikon utama', () => {
    const data = createMockData(10);
    render(<InfiniteCanvasRenderer data={data} doc={makeDoc()} />);

    const dock = screen.getByRole('navigation', { name: /interactive macos dock/i });
    expect(dock).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /about me/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^wa$/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /project/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /hubungi saya/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /noted/i })).toBeInTheDocument();
  });

  it('membuka drawer About Me dari dock', () => {
    const data = createMockData(10);
    render(<InfiniteCanvasRenderer data={data} doc={makeDoc()} />);

    fireEvent.click(screen.getByRole('button', { name: /about me/i }));

    const drawer = screen.getByRole('dialog', { name: /about me/i });
    expect(within(drawer).getByText('Tentang Saya')).toBeInTheDocument();
    expect(within(drawer).getByText('TypeScript')).toBeInTheDocument();
    expect(within(drawer).getByText('Lead Designer')).toBeInTheDocument();
    expect(screen.getByTestId('flowchart-process')).toHaveTextContent('1 langkah');
  });

  it('membuka drawer Hubungi Saya dengan chat macOS', () => {
    const data = createMockData(10);
    render(<InfiniteCanvasRenderer data={data} doc={makeDoc()} />);

    fireEvent.click(screen.getByRole('button', { name: /hubungi saya/i }));
    const drawer = screen.getByRole('dialog', { name: /hubungi saya/i });
    expect(within(drawer).getByText('halo@studiokreatif.com')).toBeInTheDocument();
    expect(screen.getByTestId('full-page-chat')).toHaveTextContent(
      'Chat: halo@studiokreatif.com'
    );
  });

  it('membuka slide-over detail ketika kartu diklik', async () => {
    const data = createMockData(10);
    render(<InfiniteCanvasRenderer data={data} doc={makeDoc()} />);

    fireEvent.click(screen.getByLabelText('Proyek 1'));
    expect(screen.getByText('Portfolio: Proyek 1')).toBeInTheDocument();
    expect(screen.getByTestId('project-detail-wrapper')).toHaveTextContent('Detail: Proyek 1');
  });

  it('mengganti bahasa ID/EN dari language switch', () => {
    const data = createMockData(10);
    render(<InfiniteCanvasRenderer data={data} doc={makeDoc()} />);

    const enBtn = screen.getByRole('button', { name: 'EN' });
    fireEvent.click(enBtn);

    expect(screen.getByRole('button', { name: 'Contact Me' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Notes' })).toBeInTheDocument();
  });

  it('menampilkan centerpiece gaya struk dengan tools, total karya, dan status', () => {
    const data = createMockData(10);
    render(<InfiniteCanvasRenderer data={data} doc={makeDoc()} />);

    expect(screen.getByRole('heading', { name: 'Studio Kreatif' })).toBeInTheDocument();
    expect(
      screen.getByText(/Creative Technologist × Studio Kreatif/i)
    ).toBeInTheDocument();
    expect(screen.getByText('TypeScript')).toBeInTheDocument();
    expect(screen.getByText('10 KARYA')).toBeInTheDocument();
    expect(screen.getByText('Tersedia untuk proyek baru')).toBeInTheDocument();
    expect(screen.getByText('halo@studiokreatif.com')).toBeInTheDocument();
    expect(screen.getByText('Jakarta, Indonesia')).toBeInTheDocument();
  });

  it('menampilkan centerpiece dan mini-map sesuai dokumen', async () => {
    const data = createMockData(10);
    render(<InfiniteCanvasRenderer data={data} doc={makeDoc()} />);

    expect(screen.getByRole('heading', { name: 'Studio Kreatif' })).toBeInTheDocument();

    const miniMap = await screen.findByRole('group', { name: /peta mini kanvas/i });
    expect(within(miniMap).getByRole('button', { name: 'Lompat ke Proyek 1' })).toBeInTheDocument();
    expect(within(miniMap).getAllByRole('button')).toHaveLength(3);
  });

  it('membuka pop-up About Me bertab ketika struk di tengah diklik dan mendukung pindah tab', async () => {
    const data = createMockData(10);
    render(<InfiniteCanvasRenderer data={data} doc={makeDoc()} />);

    const receipt = screen.getByTestId('canvas-centerpiece');
    expect(receipt.className).not.toContain('hover:-translate-y');
    fireEvent.click(receipt);

    const modal = screen.getByTestId('canvas-about-modal');
    expect(modal).toBeInTheDocument();
    expect(modal.className).toContain('aspect-[4/5]');
    expect(modal.className).toContain('56rem');
    expect(
      within(modal).getByRole('button', { name: /tutup pop-up profil/i }).className
    ).toContain('-top-11');
    expect(within(modal).getByRole('tabpanel').className).toContain('[scrollbar-width:none]');
    const slider = within(modal).getByTestId('about-tab-slider');
    expect(slider).toHaveStyle({ transform: 'translateX(0%)' });
    expect(
      within(modal).getByText('Desainer dan engineer yang berfokus pada web modern.')
    ).toBeInTheDocument();
    expect(within(modal).queryByText(/Lead Designer/)).not.toBeInTheDocument();

    fireEvent.click(within(modal).getByRole('tab', { name: 'Pengalaman' }));
    expect(slider).toHaveStyle({ transform: 'translateX(200%)' });
    expect(within(modal).getByText(/Lead Designer/)).toBeInTheDocument();
    expect(
      within(modal).queryByText('Desainer dan engineer yang berfokus pada web modern.')
    ).not.toBeInTheDocument();

    fireEvent.click(within(modal).getByRole('tab', { name: 'Keahlian' }));
    expect(slider).toHaveStyle({ transform: 'translateX(100%)' });
    expect(within(modal).getByText('TypeScript (Expert)')).toBeInTheDocument();
    expect(within(modal).getByText('Komunikasi')).toBeInTheDocument();

    fireEvent.click(within(modal).getByRole('tab', { name: 'Filosofi' }));
    expect(slider).toHaveStyle({ transform: 'translateX(300%)' });
    expect(within(modal).getByText('Riset')).toBeInTheDocument();

    fireEvent.click(within(modal).getByRole('button', { name: /tutup pop-up profil/i }));
    await waitFor(() => {
      expect(screen.queryByTestId('canvas-about-modal')).not.toBeInTheDocument();
    });
  });
});
