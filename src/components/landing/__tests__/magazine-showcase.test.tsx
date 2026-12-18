/**
 * Test `MagazineShowcase` — panggung hero koridor majalah WebGL
 * (v1.3.48: luncur → berhenti → demo LIVE di lembaran terangkat).
 *
 * Di jsdom WebGL TIDAK tersedia → konstruktor scene melempar → komponen
 * jatuh ke jalur fallback (grid kartu statis). Yang dikunci di sini:
 * - Fallback render SATU kartu per gambar dengan tombol berlabel
 *   "Buka demo <nama>".
 * - Klik kartu MAUPUN tombol nav keyboard sr-only → membuka `previewUrl`
 *   di TAB BARU (window.open) — tanpa popup (keputusan owner v1.3.48,
 *   menggantikan TemplateDetailModal).
 * - `prefers-reduced-motion: reduce` TETAP memilih fallback (cabang JS
 *   matchMedia terbukti terpanggil, bukan kebetulan WebGL yang gagal).
 * - Urutan & sumber gambar atlas tetap benar.
 *
 * Jalur live-on-focus (scene → onLive → iframe tumpangan) membutuhkan
 * WebGL nyata sehingga tidak bisa diuji di jsdom — diverifikasi lewat
 * pemeriksaan DOM langsung di produksi setelah deploy (lihat tracker #171).
 */
import { describe, it, expect, afterEach, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { render, cleanup, fireEvent } from '@testing-library/react';
import MagazineShowcase, {
  type MagazineImage,
  sameOriginMediaUrl,
  previewVideoOf,
  templateIdOf,
} from '@/components/landing/MagazineShowcase';
import {
  DRAG_THRESHOLD,
  TAP_SLOP,
  VIDEO_LAYERS,
  prefersStaticHero,
} from '@/components/landing/magazine/magazineConfig';
import { HelloIntro } from '@/components/shared/HelloIntro';

const IMAGES: MagazineImage[] = [
  { src: '/landing/os-desktop.webp', alt: 'OS Desktop', previewUrl: '/preview/os-desktop' },
  { src: '/landing/infinite-canvas.webp', alt: 'Infinite Canvas', previewUrl: '/preview/infinite-canvas' },
  { src: '/landing/spatial-gallery.webp', alt: 'Spatial Gallery', previewUrl: '/preview/spatial-gallery' },
];

function renderShowcase() {
  const openSpy = vi.fn();
  vi.stubGlobal('open', openSpy);
  const result = render(<MagazineShowcase images={IMAGES} />);
  return { ...result, openSpy };
}

const cardsOf = (container: HTMLElement) =>
  Array.from(
    container.querySelectorAll<HTMLButtonElement>('button[aria-label^="Buka demo"]')
  );

describe('MagazineShowcase', () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('fallback: satu kartu per gambar, berlabel "Buka demo <nama>"', () => {
    const { container } = renderShowcase();

    const cards = cardsOf(container);
    expect(cards).toHaveLength(3);
    expect(cards[0].getAttribute('aria-label')).toBe('Buka demo OS Desktop');
    expect(cards[2].getAttribute('aria-label')).toBe('Buka demo Spatial Gallery');
  });

  it('klik kartu fallback → buka previewUrl di tab baru (tanpa popup)', () => {
    const { container, openSpy } = renderShowcase();

    fireEvent.click(cardsOf(container)[1]);

    expect(openSpy).toHaveBeenCalledTimes(1);
    expect(openSpy).toHaveBeenCalledWith(
      '/preview/infinite-canvas',
      '_blank',
      'noopener,noreferrer'
    );
  });

  it('nav keyboard sr-only tersedia — jalur tanpa mouse ikut berfungsi', () => {
    const { container, openSpy } = renderShowcase();

    const nav = container.querySelector('nav[aria-label="Pilih template"]');
    expect(nav).not.toBeNull();
    const navButtons = Array.from(nav!.querySelectorAll('button'));
    expect(navButtons).toHaveLength(3);

    fireEvent.click(navButtons[2]);
    expect(openSpy).toHaveBeenCalledWith(
      '/preview/spatial-gallery',
      '_blank',
      'noopener,noreferrer'
    );
  });

  it('prefers-reduced-motion: reduce -> memilih jalur fallback', () => {
    vi.stubGlobal(
      'matchMedia',
      vi.fn().mockImplementation((query: string) => ({
        matches: query.includes('prefers-reduced-motion'),
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }))
    );

    const { container } = render(<MagazineShowcase images={IMAGES} />);

    expect(cardsOf(container)).toHaveLength(3);
  });

  it('setiap kartu menampilkan tangkapan layar template yang benar', () => {
    const { container } = renderShowcase();

    const imgs = Array.from(container.querySelectorAll('button img'));
    expect(imgs.map((img) => img.getAttribute('src'))).toEqual([
      '/landing/os-desktop.webp',
      '/landing/infinite-canvas.webp',
      '/landing/spatial-gallery.webp',
    ]);
  });

  it('demo tanpa previewUrl tidak membuka tab kosong', () => {
    const openSpy = vi.fn();
    vi.stubGlobal('open', openSpy);
    const { container } = render(
      <MagazineShowcase images={[{ src: '/landing/os-desktop.webp', alt: 'X' }]} />
    );

    fireEvent.click(cardsOf(container)[0]);

    expect(openSpy).not.toHaveBeenCalled();
  });

  // Guardregresi SecurityError texImage2D (video lintas domain jadi tekstur WebGL).
  describe('sameOriginMediaUrl', () => {
    it('URL R2 absolut lintas domain dialihkan ke proxy same-origin /r2/', () => {
      expect(
        sameOriginMediaUrl('https://pub-abc.r2.dev/assets/hero-videos/os-desktop.mp4')
      ).toBe('/r2/assets/hero-videos/os-desktop.mp4');
    });

    // v1.3.99 — query TIDAK boleh dibuang: respons /r2/ immutable 1 tahun,
    // jadi tanpa ?v= video/poster yang di-upload ulang tak sampai ke pengunjung.
    it('cache-buster ?v= ikut di URL proxy — key R2 tetap tanpa query', () => {
      expect(
        sameOriginMediaUrl(
          'https://cdn.example.com/assets/hero-videos/a.mp4?v=2026-10-23T01%3A02%3A03'
        )
      ).toBe('/r2/assets/hero-videos/a.mp4?v=2026-10-23T01%3A02%3A03');
    });

    it('path relatif & URL eksternal yang bukan media R2 tidak diubah', () => {
      expect(sameOriginMediaUrl('/landing/os-desktop.webp')).toBe('/landing/os-desktop.webp');
      expect(sameOriginMediaUrl('https://images.unsplash.com/photo-1.jpg')).toBe(
        'https://images.unsplash.com/photo-1.jpg'
      );
      expect(sameOriginMediaUrl('')).toBe('');
    });
  });

  // Guard `texImage2D SecurityError`: tekstur WebGL hanya boleh dari sumber
  // same-origin. URL eksternal non-R2 = video DILEWATI (pakai poster statis).
  describe('previewVideoOf', () => {
    it('video R2 lintas domain → /r2/ (same-origin, tetap diputar)', () => {
      expect(
        previewVideoOf({
          src: '/x.webp',
          previewVideo: 'https://pub-abc.r2.dev/assets/hero-videos/a.mp4?v=1',
        })
      ).toBe('/r2/assets/hero-videos/a.mp4?v=1');
    });

    it('video absolut same-origin dinormalkan ke jalur /r2/ (tetap dipakai)', () => {
      const same = `${window.location.origin}/assets/hero-videos/a.mp4`;
      expect(previewVideoOf({ src: '/x.webp', previewVideo: same })).toBe(
        '/r2/assets/hero-videos/a.mp4'
      );
    });

    it('video eksternal non-R2 DIKOSONGKAN — mencegah SecurityError tiap frame', () => {
      expect(
        previewVideoOf({
          src: '/x.webp',
          previewVideo: 'https://cdn.example.com/video/hero.mp4',
        })
      ).toBe('');
    });

    it('slot tanpa video tetap kosong', () => {
      expect(previewVideoOf({ src: '/x.webp' })).toBe('');
    });
  });

  // v1.3.82 — tautan "Pesan" di overlay demo memakai id dari previewUrl.
  describe('templateIdOf', () => {
    it('mengambil segmen terakhir previewUrl', () => {
      expect(templateIdOf({ src: '/x.webp', previewUrl: '/preview/os-desktop' })).toBe(
        'os-desktop'
      );
      expect(
        templateIdOf({ src: '/x.webp', previewUrl: '/preview/spatial-gallery?x=1' })
      ).toBe('spatial-gallery');
    });

    it('kosong bila lembaran tidak punya previewUrl', () => {
      expect(templateIdOf({ src: '/x.webp' })).toBe('');
    });
  });

  describe('konstanta interaksi & efisiensi video hero', () => {
    it('DRAG_THRESHOLD lebih kecil dari TAP_SLOP agar klik tipis tidak tercuri drag', () => {
      expect(DRAG_THRESHOLD).toBeGreaterThan(0);
      expect(DRAG_THRESHOLD).toBeLessThan(TAP_SLOP);
    });

    it('VIDEO_LAYERS = 1 — hanya satu Video Hero diputar berapa pun jumlah template', () => {
      expect(VIDEO_LAYERS).toBe(1);
    });

    // v1.5.7 — HP / layar pendek / hemat data: koridor tanpa Video Hero.
    it('prefersStaticHero: HP, layar pendek, dan Save-Data memilih poster saja', () => {
      const size = (w: number, h: number) => {
        vi.stubGlobal('innerWidth', w);
        vi.stubGlobal('innerHeight', h);
      };
      size(1440, 900);
      expect(prefersStaticHero()).toBe(false);
      size(390, 844);
      expect(prefersStaticHero()).toBe(true);
      size(900, 420);
      expect(prefersStaticHero()).toBe(true);
      size(1440, 900);
      vi.stubGlobal('navigator', { ...navigator, connection: { saveData: true } });
      expect(prefersStaticHero()).toBe(true);
    });

    it('HelloIntro dilewati otomatis saat berjalan di dalam iframe demo (window.self !== window.top)', () => {
      const topStub = {} as Window;
      vi.stubGlobal('top', topStub);
      const { container } = render(<HelloIntro />);
      expect(container.querySelector('[data-testid="hello-intro"]')).toBeNull();
    });

    // v1.4.5 — keputusan owner: demo live HANYA ditutup lewat tombol ✕.
    it('backdrop diam & Esc diabaikan saat live — hanya ✕ yang menutup', () => {
      const showcase = fs.readFileSync(
        path.join(process.cwd(), 'src/components/landing/MagazineShowcase.tsx'),
        'utf-8'
      );
      // Backdrop hanya scrim visual: tidak ada handler tutup / guard lama.
      expect(showcase).not.toContain('closeLive(true)');
      expect(showcase).not.toContain('closeLive(false)');
      expect(showcase).not.toContain('canDismissLive');
      // Satu-satunya tombol tutup tetap ada dan memanggil closeLive.
      expect(showcase).toContain('aria-label="Tutup demo live"');
      expect(showcase).toContain('onClick={closeLive}');
      // Umpan balik instan sejak tap (rise 0,43 dtk tanpa indikator = klik ganda).
      expect(showcase).toContain('Menyiapkan demo live');

      const scene = fs.readFileSync(
        path.join(process.cwd(), 'src/components/landing/magazine/MagazineScene.ts'),
        'utf-8'
      );
      expect(scene).not.toContain('canReleaseForEscape');
      // Esc hanya untuk lembaran yang belum live.
      expect(scene).toContain(
        "event.key === 'Escape' && this.focus.index >= 0 && !this.liveActive"
      );
      // Membatalkan lembaran saat masih naik (`wasRising`) tetap memanggil onLiveEnd.
      expect(scene).toContain('if (!options?.silent && (wasLive || wasRising))');
    });

    it('next.config.mjs menyelaraskan X-Frame-Options SAMEORIGIN dengan CSP frame-ancestors', () => {
      const nextConfig = fs.readFileSync(
        path.join(process.cwd(), 'next.config.mjs'),
        'utf-8'
      );
      expect(nextConfig).toContain("key: 'X-Frame-Options'");
      expect(nextConfig).toContain("value: 'SAMEORIGIN'");
    });

    it('root layout memblokir auto-translate (cegah mutasi DOM React saat live)', () => {
      const layout = fs.readFileSync(
        path.join(process.cwd(), 'src/app/layout.tsx'),
        'utf-8'
      );
      expect(layout).toContain('name="google"');
      expect(layout).toContain('content="notranslate"');
      expect(layout).toContain('translate="no"');
    });

    it('magazineAtlas tidak meng-cache kegagalan gambar (null) secara permanen', async () => {
      const { imageCache, imagePending, loadImage } = await import(
        '@/components/landing/magazine/magazineAtlas'
      );
      const OriginalImage = window.Image;
      class FailingImage {
        onload: (() => void) | null = null;
        onerror: (() => void) | null = null;
        set src(_v: string) {
          queueMicrotask(() => this.onerror?.());
        }
      }
      vi.stubGlobal('Image', FailingImage);
      const testUrl = '/landing/__transient-fail-test.webp';
      imageCache.delete(testUrl);
      imagePending.delete(testUrl);

      const res = await loadImage(testUrl);
      expect(res).toBeNull();
      expect(imageCache.has(testUrl)).toBe(false);
      expect(imagePending.has(testUrl)).toBe(false);

      vi.stubGlobal('Image', OriginalImage);
    });
  });
});
