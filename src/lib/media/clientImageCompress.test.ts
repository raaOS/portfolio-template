import { afterEach, describe, expect, it, vi } from 'vitest';
import { compressImageFile } from './clientImageCompress';

describe('compressImageFile', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('melewati kompresi jika preset original atau format SVG/GIF', async () => {
    const jpg = new File([new Uint8Array(5000)], 'photo.jpg', { type: 'image/jpeg' });
    const svg = new File(['<svg></svg>'], 'icon.svg', { type: 'image/svg+xml' });
    const gif = new File([new Uint8Array(2000)], 'loop.gif', { type: 'image/gif' });

    const r1 = await compressImageFile(jpg, 'original');
    expect(r1.compressed).toBe(false);
    expect(r1.file).toBe(jpg);

    const r2 = await compressImageFile(svg, 'low');
    expect(r2.compressed).toBe(false);
    expect(r2.file).toBe(svg);

    const r3 = await compressImageFile(gif, 'medium');
    expect(r3.compressed).toBe(false);
    expect(r3.file).toBe(gif);
  });

  it('mengubah resolusi & format ke WebP ketika hasil lebih kecil dari file asli', async () => {
    const closeSpy = vi.fn();
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn(async () => ({ width: 4000, height: 2000, close: closeSpy }))
    );

    const drawImage = vi.fn();
    const fakeCanvas = {
      width: 0,
      height: 0,
      getContext: vi.fn(() => ({
        imageSmoothingEnabled: false,
        imageSmoothingQuality: 'low',
        drawImage,
      })),
      toBlob: vi.fn((cb: (b: Blob | null) => void, mime: string) => {
        cb(new Blob([new Uint8Array(400)], { type: mime }));
      }),
    };

    const origCreateElement = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
      if (tag === 'canvas') return fakeCanvas as unknown as HTMLCanvasElement;
      return origCreateElement(tag);
    });

    const input = new File([new Uint8Array(10_000)], 'hero-shot.png', { type: 'image/png' });
    const result = await compressImageFile(input, 'low', 'default');

    expect(result.compressed).toBe(true);
    expect(result.file.name).toBe('hero-shot.webp');
    expect(result.file.type).toBe('image/webp');
    expect(result.finalSize).toBe(400);
    // low default maxDimension = 1280 → 4000x2000 → 1280x640
    expect(result.width).toBe(1280);
    expect(result.height).toBe(640);
    expect(drawImage).toHaveBeenCalledWith(expect.anything(), 0, 0, 1280, 640);
  });

  it('tidak memperbesar ukuran file jika hasil WebP >= ukuran asli', async () => {
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn(async () => ({ width: 800, height: 600, close: vi.fn() }))
    );

    const fakeCanvas = {
      width: 0,
      height: 0,
      getContext: vi.fn(() => ({
        imageSmoothingEnabled: true,
        imageSmoothingQuality: 'high',
        drawImage: vi.fn(),
      })),
      toBlob: vi.fn((cb: (b: Blob | null) => void, mime: string) => {
        cb(new Blob([new Uint8Array(5000)], { type: mime }));
      }),
    };

    const origCreateElement = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
      if (tag === 'canvas') return fakeCanvas as unknown as HTMLCanvasElement;
      return origCreateElement(tag);
    });

    const smallInput = new File([new Uint8Array(1000)], 'tiny.webp', { type: 'image/webp' });
    const result = await compressImageFile(smallInput, 'medium', 'default');

    expect(result.compressed).toBe(false);
    expect(result.file).toBe(smallInput);
  });

  it('melindungi Animated WebP dan APNG agar animasinya tidak terpotong menjadi statis', async () => {
    // Header Animated WebP: RIFF (4) + size (4) + WEBP (4) + VP8X (4) + chunkSize (4) + flags (1: 0x02)
    const animWebpBytes = new Uint8Array([
      0x52, 0x49, 0x46, 0x46, 0x20, 0x00, 0x00, 0x00,
      0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x58,
      0x0a, 0x00, 0x00, 0x00, 0x02, 0x00, 0x00, 0x00,
    ]);
    const animWebp = new File([animWebpBytes], 'sticker.webp', { type: 'image/webp' });
    const rWebp = await compressImageFile(animWebp, 'low', 'default');
    expect(rWebp.compressed).toBe(false);
    expect(rWebp.file).toBe(animWebp);

    // Header APNG: PNG sig (8) + IHDR chunk (len 13 -> 25 bytes) + acTL chunk (len 8 -> 20 bytes)
    const apngBytes = new Uint8Array(64);
    apngBytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
    // IHDR: length 13 (0x0d) + "IHDR"
    apngBytes.set([0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52], 8);
    // acTL pada offset 8 + 12 + 13 = 33: length 8 + "acTL"
    apngBytes.set([0x00, 0x00, 0x00, 0x08, 0x61, 0x63, 0x54, 0x4c], 33);
    const apng = new File([apngBytes], 'anim.png', { type: 'image/png' });
    const rApng = await compressImageFile(apng, 'medium', 'default');
    expect(rApng.compressed).toBe(false);
    expect(rApng.file).toBe(apng);
  });

  it('melempar pesan error jujur ketika HEIC/HEIF gagal di-decode oleh browser non-Safari', async () => {
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn(async () => {
        throw new Error('Unsupported format');
      })
    );
    class FailingImage {
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      set src(_val: string) {
        queueMicrotask(() => this.onerror?.());
      }
    }
    vi.stubGlobal('Image', FailingImage as unknown as typeof Image);

    const heic = new File([new Uint8Array(2048)], 'iphone.heic', { type: 'image/heic' });
    await expect(compressImageFile(heic, 'medium', 'default')).rejects.toThrow(/HEIC\/HEIF/i);
  });
});
