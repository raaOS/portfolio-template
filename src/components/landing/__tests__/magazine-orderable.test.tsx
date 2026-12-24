/**
 * v1.4.0 — LeafThrough kini template yang dijual (`orderable: true`).
 * Overlay demo live menampilkan tombol "Pesan" ke `/checkout?template=leafthrough`.
 *
 * Jalur live butuh WebGL nyata, jadi `MagazineScene` dimock: test memanggil
 * `onLive` langsung seperti yang dilakukan scene asli saat lembaran terangkat.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render } from '@testing-library/react';

const { scenes } = vi.hoisted(() => ({
  scenes: [] as Array<{
    onLive?: (index: number, rect: { left: number; top: number; width: number; height: number }) => void;
    onFocusStart?: (index: number) => void;
    onLiveEnd?: () => void;
    onContextLost?: () => void;
    updateConfigCalls: number;
    setInViewCalls: boolean[];
  }>,
}));

vi.mock('@/components/landing/magazine/MagazineScene', () => ({
  MagazineScene: class {
    onFocusStart?: (index: number) => void;
    onLive?: (index: number, rect: { left: number; top: number; width: number; height: number }) => void;
    onLiveEnd?: () => void;
    onContextLost?: () => void;
    updateConfigCalls = 0;
    setInViewCalls: boolean[] = [];
    constructor() {
      scenes.push(this as never);
    }
    setSize() {}
    start() {}
    dispose() {}
    updateConfig() {
      this.updateConfigCalls += 1;
    }
    releaseFocus() {}
    setInView(visible: boolean) {
      this.setInViewCalls.push(visible);
    }
  },
}));

import MagazineShowcase, { type MagazineImage } from '@/components/landing/MagazineShowcase';

const IMAGES: MagazineImage[] = [
  { src: '/landing/os-desktop.webp', alt: 'OS Desktop', previewUrl: '/preview/os-desktop' },
  { src: '/landing/infinite-canvas.webp', alt: 'Infinite Canvas', previewUrl: '/preview/infinite-canvas' },
  { src: '/landing/spatial-gallery.webp', alt: 'Spatial Gallery', previewUrl: '/preview/spatial-gallery' },
  {
    src: '/landing/leafthrough.webp',
    alt: 'LeafThrough',
    previewUrl: '/preview/leafthrough',
    orderable: true,
  },
];

const RECT = { left: 10, top: 10, width: 800, height: 500 };

function openLive(index: number) {
  const { container } = render(<MagazineShowcase images={IMAGES} />);
  act(() => scenes[0].onLive?.(index, RECT));
  return container;
}

const pesanLinks = (container: HTMLElement) =>
  Array.from(container.querySelectorAll('a')).filter(
    (a) => a.textContent?.trim() === 'Pesan'
  );

describe('MagazineShowcase — LeafThrough dijual (orderable: true)', () => {
  beforeEach(() => {
    scenes.length = 0;
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      }
    );
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('demo LeafThrough bisa dibuka live dan menampilkan tombol "Pesan" ke checkout', () => {
    const container = openLive(3);

    expect(container.textContent).toContain('LeafThrough');
    const links = pesanLinks(container);
    expect(links).toHaveLength(1);
    expect(links[0].getAttribute('href')).toBe('/checkout?template=leafthrough');
    expect(container.querySelector('iframe')?.getAttribute('src')).toBe(
      '/preview/leafthrough'
    );
  });

  it('template yang dijual tetap menampilkan tombol "Pesan" ke checkout', () => {
    const container = openLive(0);

    const links = pesanLinks(container);
    expect(links).toHaveLength(1);
    expect(links[0].getAttribute('href')).toBe('/checkout?template=os-desktop');
  });
});

// v1.5.7 — demo live dimuat HANYA saat lembaran diketuk. Dulu iframe "hangat"
// otomatis (1 dtk) + prefetch semua /preview/* menyedot 22–39 MB di buka pertama.
describe('MagazineShowcase — demo live dimuat saat diketuk', () => {
  beforeEach(() => {
    scenes.length = 0;
    vi.useFakeTimers();
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      }
    );
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('tanpa ketukan: tidak ada iframe demo maupun prefetch /preview/* walau ditunggu', () => {
    const { container } = render(<MagazineShowcase images={IMAGES} />);
    act(() => {
      vi.advanceTimersByTime(10_000);
    });
    expect(container.querySelector('iframe')).toBeNull();
    expect(document.head.querySelector('link[rel="prefetch"]')).toBeNull();
    // Pil petunjuk "geser · ketuk lembaran…" sudah dihapus dari hero.
    expect(container.textContent).not.toContain('ketuk lembaran untuk mencoba web live');
  });

  it('ketukan lembaran langsung memasang iframe demo template itu tanpa link prefetch ganda', () => {
    const { container } = render(<MagazineShowcase images={IMAGES} />);
    act(() => scenes[0].onFocusStart?.(1));
    expect(container.querySelector('iframe')?.getAttribute('src')).toBe(
      '/preview/infinite-canvas'
    );
    expect(document.head.querySelector('link[rel="prefetch"]')).toBeNull();
  });

  it('batal saat arming (onLiveEnd sebelum onLive) membersihkan pil loading & iframe', () => {
    const { container } = render(<MagazineShowcase images={IMAGES} />);
    act(() => scenes[0].onFocusStart?.(1));
    expect(container.textContent).toContain('Menyiapkan demo live');
    expect(container.querySelector('iframe')).not.toBeNull();

    act(() => scenes[0].onLiveEnd?.());
    expect(container.textContent).not.toContain('Menyiapkan demo live');
    expect(container.querySelector('iframe')).toBeNull();
  });

  it('template non-spatial melepas spinner begitu dokumen iframe interactive (tanpa tunggu onLoad)', () => {
    const { container } = render(<MagazineShowcase images={IMAGES} />);
    act(() => {
      scenes[0].onFocusStart?.(1);
      scenes[0].onLive?.(1, RECT);
    });
    const iframe = container.querySelector('iframe') as HTMLIFrameElement;
    expect(container.textContent).toContain('Memuat demo live');

    const fakeDoc = document.implementation.createHTMLDocument('preview');
    fakeDoc.body.appendChild(fakeDoc.createElement('main'));
    Object.defineProperty(fakeDoc, 'readyState', { value: 'interactive', configurable: true });
    Object.defineProperty(iframe, 'contentDocument', { value: fakeDoc, configurable: true });
    Object.defineProperty(iframe, 'contentWindow', {
      value: { location: { pathname: '/preview/infinite-canvas' } },
      configurable: true,
    });

    act(() => {
      vi.advanceTimersByTime(120);
    });
    expect(container.textContent).not.toContain('Memuat demo live');
  });

  it('template non-spatial tidak macet di spinner bila onLoad tidak pernah datang (timeout 4 dtk)', () => {
    const { container } = render(<MagazineShowcase images={IMAGES} />);
    act(() => {
      scenes[0].onFocusStart?.(0);
      scenes[0].onLive?.(0, RECT);
    });
    expect(container.textContent).toContain('Memuat demo live');

    act(() => {
      vi.advanceTimersByTime(4200);
    });
    expect(container.textContent).not.toContain('Memuat demo live');
  });

  it('keep-alive 1 iframe non-WebGL (Infinite Canvas): buka ulang instan & otomatis bersih setelah 60 dtk', () => {
    const { container } = render(<MagazineShowcase images={IMAGES} />);
    act(() => {
      scenes[0].onFocusStart?.(1);
      scenes[0].onLive?.(1, RECT);
    });
    const iframe = container.querySelector('iframe') as HTMLIFrameElement;
    act(() => {
      fireEvent.load(iframe);
    });
    expect(container.textContent).not.toContain('Memuat demo live');

    const closeBtn = container.querySelector('button[aria-label="Tutup demo live"]') as HTMLButtonElement;
    act(() => {
      fireEvent.click(closeBtn);
    });
    // Iframe non-WebGL tetap diparkir 1x1 agar buka ulang instan.
    expect(container.querySelector('iframe')).not.toBeNull();

    // Buka ulang template yang sama → langsung siap tanpa spinner.
    act(() => {
      scenes[0].onFocusStart?.(1);
      scenes[0].onLive?.(1, RECT);
    });
    expect(container.textContent).not.toContain('Memuat demo live');

    // Tutup lalu tunggu TTL 60 dtk → iframe diparkir dibersihkan otomatis.
    const closeBtn2 = container.querySelector('button[aria-label="Tutup demo live"]') as HTMLButtonElement;
    act(() => {
      fireEvent.click(closeBtn2);
      vi.advanceTimersByTime(60_500);
    });
    expect(container.querySelector('iframe')).toBeNull();
  });

  it('template WebGL (Spatial Gallery) langsung di-unmount saat ditutup (tanpa keep-alive)', () => {
    const { container } = render(<MagazineShowcase images={IMAGES} />);
    act(() => {
      scenes[0].onFocusStart?.(2);
      scenes[0].onLive?.(2, RECT);
    });
    act(() => {
      vi.advanceTimersByTime(12_100);
    });
    const closeBtn = container.querySelector('button[aria-label="Tutup demo live"]') as HTMLButtonElement;
    act(() => {
      fireEvent.click(closeBtn);
    });
    expect(container.querySelector('iframe')).toBeNull();
  });

  it('tidak memanggil updateConfig ganda saat mount awal (cegah double setupVideos)', () => {
    render(<MagazineShowcase images={IMAGES} />);
    expect(scenes[0].updateConfigCalls).toBe(0);
  });

  it('dialog Live Web (role="dialog") terpisah dari kanvas role="img" & spinner berada di dalam viewport iframe', () => {
    const { container } = render(
      <MagazineShowcase
        images={IMAGES.map((img) => ({
          ...img,
          description: 'Deskripsi demo',
          features: ['Fitur 1'],
        }))}
      />
    );
    act(() => {
      scenes[0].onFocusStart?.(0);
      scenes[0].onLive?.(0, RECT);
    });
    const imgHost = container.querySelector('[role="img"]');
    const dialog = container.querySelector('[role="dialog"]');
    expect(imgHost).not.toBeNull();
    expect(dialog).not.toBeNull();
    expect(imgHost?.contains(dialog!)).toBe(false);

    const spinner = container.querySelector('.mag-live-loading');
    const iframe = container.querySelector('iframe');
    expect(spinner).not.toBeNull();
    expect(iframe).not.toBeNull();
    // Spinner harus se-kontainer dengan viewport iframe, bukan di atas panel samping.
    expect(spinner?.parentElement?.contains(iframe!)).toBe(true);
  });

  it('LeafThrough menunggu penanda [data-preview-loading] (tidak melepas spinner lebih awal)', () => {
    const { container } = render(<MagazineShowcase images={IMAGES} />);
    act(() => {
      scenes[0].onFocusStart?.(3);
      scenes[0].onLive?.(3, RECT);
    });
    const iframe = container.querySelector('iframe') as HTMLIFrameElement;
    const fakeDoc = document.implementation.createHTMLDocument('leafthrough');
    const loader = fakeDoc.createElement('div');
    loader.setAttribute('data-preview-loading', '');
    fakeDoc.body.appendChild(loader);
    Object.defineProperty(fakeDoc, 'readyState', { value: 'interactive', configurable: true });
    Object.defineProperty(iframe, 'contentDocument', { value: fakeDoc, configurable: true });
    Object.defineProperty(iframe, 'contentWindow', {
      value: { location: { pathname: '/preview/leafthrough' } },
      configurable: true,
    });

    // Di 500 ms (bahkan setelah onLoad), spinner tetap tampil selama [data-preview-loading] ada.
    act(() => {
      fireEvent.load(iframe);
      vi.advanceTimersByTime(500);
    });
    expect(container.textContent).toContain('Memuat demo live');

    // Begitu [data-preview-loading] dilepas, spinner langsung menghilang.
    loader.remove();
    act(() => {
      vi.advanceTimersByTime(150);
    });
    expect(container.textContent).not.toContain('Memuat demo live');
  });

  it('pauseIframeMedia menjeda elemen <audio> di dokumen iframe & unmount saat #hidden-youtube-player aktif', () => {
    const { container } = render(<MagazineShowcase images={IMAGES} />);
    act(() => {
      scenes[0].onFocusStart?.(0);
      scenes[0].onLive?.(0, RECT);
    });
    const iframe = container.querySelector('iframe') as HTMLIFrameElement;
    const fakeDoc = document.implementation.createHTMLDocument('os');
    const audio = fakeDoc.createElement('audio');
    const pauseSpy = vi.fn();
    Object.defineProperty(audio, 'paused', { value: false, configurable: true });
    Object.defineProperty(audio, 'pause', { value: pauseSpy, configurable: true });
    fakeDoc.body.appendChild(audio);
    Object.defineProperty(iframe, 'contentDocument', { value: fakeDoc, configurable: true });

    act(() => {
      fireEvent.load(iframe);
    });
    const closeBtn = container.querySelector('button[aria-label="Tutup demo live"]') as HTMLButtonElement;
    act(() => {
      fireEvent.click(closeBtn);
    });
    expect(pauseSpy).toHaveBeenCalledTimes(1);

    // Jika #hidden-youtube-player aktif, iframe langsung di-unmount saat ditutup.
    act(() => {
      scenes[0].onFocusStart?.(0);
      scenes[0].onLive?.(0, RECT);
    });
    const ytDiv = fakeDoc.createElement('div');
    ytDiv.id = 'hidden-youtube-player';
    fakeDoc.body.appendChild(ytDiv);
    const closeBtn2 = container.querySelector('button[aria-label="Tutup demo live"]') as HTMLButtonElement;
    act(() => {
      fireEvent.click(closeBtn2);
    });
    expect(container.querySelector('iframe')).toBeNull();
  });

  it('lebar tablet sempit (650×800) menyembunyikan badge Live Web & label Tab Baru agar header tidak penuh, dan mobile (390×844) menyamakan tinggi tombol Pesan = 32px', () => {
    vi.stubGlobal('innerWidth', 650);
    vi.stubGlobal('innerHeight', 800);
    const { container, unmount } = render(<MagazineShowcase images={IMAGES} />);
    act(() => {
      scenes[0].onFocusStart?.(0);
      scenes[0].onLive?.(0, RECT);
    });
    expect(container.textContent).not.toContain('Live Web');
    expect(container.textContent).not.toContain('Tab Baru');
    unmount();

    scenes.length = 0;
    vi.stubGlobal('innerWidth', 390);
    vi.stubGlobal('innerHeight', 844);
    const mobile = render(<MagazineShowcase images={IMAGES} />);
    act(() => {
      scenes[0].onFocusStart?.(0);
      scenes[0].onLive?.(0, RECT);
    });
    const pesanLink = mobile.container.querySelector('a[href="/checkout?template=os-desktop"]') as HTMLElement;
    expect(pesanLink.style.height).toBe('32px');
  });
});
