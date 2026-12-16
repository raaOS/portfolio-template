import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createScaffoldDoc } from '@/lib/magazine/scaffold';
import MagazineEditor from '../MagazineEditor';

const showSuccessMock = vi.fn();
const showErrorMock = vi.fn();
const showWarningMock = vi.fn();
const confirmMock = vi.fn().mockResolvedValue(true);

vi.mock('@/hooks/useAdminAuth', () => ({
  useAdminAuth: () => ({
    isAdmin: true,
    csrfToken: 'csrf-test-token',
    isLoading: false,
  }),
}));

vi.mock('@/app/workspace/hooks/useAdminContent', () => ({
  useAdminContent: () => ({
    projects: [
      {
        id: 'proj-1',
        title: 'Identitas Karsa',
        slug: 'identitas-karsa',
        client: 'Karsa',
        year: 2025,
        tags: [],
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
        description: 'Studi identitas.',
      },
    ],
    contentData: {
      professional: {
        contacts: {
          email: 'halo@studio.id',
          whatsapp: '+62811111111',
          linkedin: '',
        },
      },
      wallpaperConfig: { collection: [] },
    },
    loading: false,
    isPlaceholderData: false,
    error: null,
  }),
}));

vi.mock('@/components/admin/ConfirmDialog', () => ({
  useConfirm: () => ({ confirm: confirmMock }),
}));

vi.mock('@/contexts/ToastContext', () => ({
  useToast: () => ({
    showSuccess: showSuccessMock,
    showError: showErrorMock,
    showWarning: showWarningMock,
  }),
}));

function renderEditor() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MagazineEditor />
    </QueryClientProvider>
  );
}

describe('MagazineEditor (MVP)', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('fetch', fetchMock);

    const scaffold = createScaffoldDoc({ siteName: 'Studio Rupa', year: 2026 });
    fetchMock.mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url === '/api/contact') {
        return new Response(JSON.stringify({ info: { email: 'halo@studio.id' } }), {
          status: 200,
        });
      }
      if (url === '/api/admin/leafthrough' && (!init?.method || init.method === 'GET')) {
        return new Response(
          JSON.stringify({
            success: true,
            draft: scaffold,
            published: null,
            version: 1,
          }),
          { status: 200 }
        );
      }
      if (url === '/api/admin/leafthrough' && init?.method === 'PUT') {
        const body = JSON.parse(String(init.body));
        return new Response(
          JSON.stringify({
            success: true,
            draft: body.doc,
            published: null,
            version: body.baseVersion + 1,
          }),
          { status: 200 }
        );
      }
      if (url === '/api/admin/leafthrough/publish') {
        const body = JSON.parse(String(init?.body));
        return new Response(
          JSON.stringify({
            success: true,
            draft: scaffold,
            published: scaffold,
            version: body.baseVersion + 1,
            warnings: [],
          }),
          { status: 200 }
        );
      }
      return new Response(JSON.stringify({ error: 'Not mocked' }), { status: 404 });
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('memuat scaffold 4 halaman, menambah blok teks XSS-safe, dan undo/redo bekerja', async () => {
    const { container } = renderEditor();

    await waitFor(() => {
      expect(screen.getByText('Halaman (4/24)')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Teks' }));
    const textarea = await screen.findByPlaceholderText(/Ketik plain text/i);
    fireEvent.change(textarea, { target: { value: '<script>alert(1)</script>' } });

    const sheetTexts = Array.from(container.querySelectorAll('.lt-block-text')).map(
      (el) => el.textContent
    );
    expect(sheetTexts).toContain('<script>alert(1)</script>');
    expect(container.querySelector('script')).toBeNull();

    // Undo kembali ke teks default, lalu redo kembali ke <script>
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(screen.queryByText('<script>alert(1)</script>')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Redo' }));
    expect(
      Array.from(container.querySelectorAll('.lt-block-text')).map((el) => el.textContent)
    ).toContain('<script>alert(1)</script>');
  });

  it('mendukung nudge panah 1px/10px, binding project, kontak, dan pemilihan section halaman', async () => {
    const { container } = renderEditor();

    await waitFor(() => {
      expect(screen.getByText('Halaman (4/24)')).toBeInTheDocument();
    });

    // Pilih section halaman di inspector (saat tidak ada blok terpilih)
    fireEvent.click(
      screen.getByRole('combobox', { name: /Target Navigasi Header/i })
    );
    fireEvent.click(
      await screen.findByRole('option', { name: /Experience \(#experience\)/i })
    );
    expect(await screen.findByText('#experience')).toBeInTheDocument();

    // Tambah blok Karya lalu pilih karya dari picker
    fireEvent.click(screen.getByRole('button', { name: 'Karya' }));
    const projectBtn = await screen.findByRole('button', { name: /Identitas Karsa/i });
    fireEvent.click(projectBtn);
    expect(container.querySelector('.lt-project-meta')?.textContent).toBe('Karsa · 2025');

    // Nudge blok Karya yang baru ditambahkan dengan ArrowRight (1px) dan Shift+ArrowDown (10px)
    const blockOverlays = container.querySelectorAll('[data-editor-block-id]');
    const blockOverlay = blockOverlays[blockOverlays.length - 1] as HTMLElement;
    const beforeLeft = parseInt(blockOverlay.style.left, 10);
    const beforeTop = parseInt(blockOverlay.style.top, 10);

    fireEvent.keyDown(window, { key: 'ArrowRight' });
    fireEvent.keyDown(window, { key: 'ArrowDown', shiftKey: true });

    await waitFor(() => {
      const updated = container.querySelector(
        `[data-editor-block-id="${blockOverlay.dataset.editorBlockId}"]`
      ) as HTMLElement;
      expect(parseInt(updated.style.left, 10)).toBe(beforeLeft + 1);
      expect(parseInt(updated.style.top, 10)).toBe(beforeTop + 10);
    });

    // Tambah blok Kontak dan pastikan kontak terikat dari D1 mock tampil
    fireEvent.click(screen.getByRole('button', { name: 'Kontak' }));
    expect(screen.getAllByText('halo@studio.id').length).toBeGreaterThanOrEqual(1);
  });

  it('menangani tambah spread, sisip 1 (ganjil blokir publish), dan tombol Rapikan', async () => {
    renderEditor();

    await waitFor(() => {
      expect(screen.getByText('Halaman (4/24)')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Spread (2)' }));
    expect(screen.getByText('Halaman (6/24)')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Sisip 1' }));
    expect(screen.getByText('Halaman (7/24)')).toBeInTheDocument();
    expect(screen.getByText('Jumlah halaman ganjil')).toBeInTheDocument();

    const publishBtn = screen.getByRole('button', { name: 'Publish' });
    expect(publishBtn).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: 'Ganjil — Rapikan' }));
    expect(screen.getByText('Halaman (8/24)')).toBeInTheDocument();
    expect(publishBtn).not.toBeDisabled();
  });

  it('autosave mengirim PUT setelah 1,5 detik dengan CSRF & menangani konflik 409', async () => {
    renderEditor();

    await waitFor(() => {
      expect(screen.getByText('Halaman (4/24)')).toBeInTheDocument();
    });

    vi.useFakeTimers();
    fireEvent.click(screen.getByRole('button', { name: 'Judul' }));

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1600);
    });

    const putCall = fetchMock.mock.calls.find(
      ([url, init]) => url === '/api/admin/leafthrough' && init?.method === 'PUT'
    );
    expect(putCall).toBeDefined();
    expect((putCall![1]?.headers as Record<string, string>)['X-CSRF-Token']).toBe(
      'csrf-test-token'
    );

    // Simulasikan konflik 409 pada autosave berikutnya
    fetchMock.mockImplementationOnce(async () =>
      new Response(JSON.stringify({ error: 'Konflik versi' }), { status: 409 })
    );
    fireEvent.click(screen.getByRole('button', { name: 'Garis' }));

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1600);
    });

    expect(screen.getByRole('button', { name: /Konflik — Muat Ulang/i })).toBeInTheDocument();
  });

  it('publish menyertakan versi terbaru setelah flushSave', async () => {
    renderEditor();

    await waitFor(() => {
      expect(screen.getByText('Halaman (4/24)')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Bentuk' }));
    fireEvent.click(screen.getByRole('button', { name: 'Publish' }));

    await waitFor(() => {
      const pubCall = fetchMock.mock.calls.find(
        ([url]) => url === '/api/admin/leafthrough/publish'
      );
      expect(pubCall).toBeDefined();
      const body = JSON.parse(String(pubCall![1]?.body));
      expect(body.baseVersion).toBe(2);
    });
  });

  it('mendukung 7 fitur Framer: Tema 1 Klik, Master Header/Footer, Efek & Interaksi, Multi-Select + Stack, Alt+Hover jarak, dan mode HP', async () => {
    const { container } = renderEditor();

    await waitFor(() => {
      expect(screen.getByText('Halaman (4/24)')).toBeInTheDocument();
    });

    // 1. Tema Global 1 Klik & Header/Footer Master pada halaman isi
    fireEvent.click(screen.getByRole('button', { name: /Hal\. 2/i }));
    fireEvent.click(screen.getByRole('button', { name: /Minimal Brutalism/i }));
    fireEvent.click(screen.getByLabelText(/Aktifkan Header & Footer Master/i));
    fireEvent.change(screen.getByPlaceholderText(/STUDIO RUPA — EDISI 2026/i), {
      target: { value: 'STUDIO RUPA — 2026' },
    });
    expect(container.querySelector('[data-magazine-master-header]')?.textContent).toBe(
      'STUDIO RUPA — 2026'
    );

    // 2. Tambah 2 blok lalu atur Efek Muncul, Hover, dan Aksi Lompat Halaman via SmoothSelect
    fireEvent.click(screen.getByRole('button', { name: 'Judul' }));
    fireEvent.click(screen.getByRole('combobox', { name: 'Efek Muncul Blok' }));
    fireEvent.click(await screen.findByRole('option', { name: 'Slide Up' }));

    fireEvent.click(screen.getByRole('combobox', { name: 'Efek Hover Blok' }));
    fireEvent.click(await screen.findByRole('option', { name: 'Angkat (Lift)' }));

    fireEvent.click(screen.getByRole('combobox', { name: 'Aksi Klik Blok' }));
    fireEvent.click(await screen.findByRole('option', { name: 'Lompat ke Halaman' }));
    expect(screen.getByRole('combobox', { name: 'Halaman Tujuan' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Teks' }));

    // 3. Alt + Hover ukur jarak antar-blok
    const overlays = container.querySelectorAll('[data-editor-block-id]');
    expect(overlays.length).toBeGreaterThanOrEqual(2);
    const firstBlockEl = overlays[overlays.length - 2] as HTMLElement;
    fireEvent.keyDown(window, { key: 'Alt' });
    fireEvent.pointerEnter(firstBlockEl);
    expect(container.querySelectorAll('[data-distance-guide]').length).toBeGreaterThanOrEqual(1);
    fireEvent.keyUp(window, { key: 'Alt' });

    // 4. Shift + PointerDown untuk Multi-Select -> muncul toolbar Align & Buat Stack
    fireEvent.pointerDown(firstBlockEl, { button: 0, shiftKey: true });
    expect(container.querySelector('[data-multiselect-toolbar]')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Buat Stack/i }));
    expect(screen.getByText('Stack (Susunan Otomatis)')).toBeInTheDocument();

    // 5. Switch tampilan Desktop | HP langsung di toolbar
    fireEvent.click(screen.getByRole('button', { name: 'HP' }));
    expect(container.querySelector('[data-mobile-reader-preview]')).toBeInTheDocument();
    expect(screen.getByText(/Pratinjau HP · 390px/i)).toBeInTheDocument();
  });
});
