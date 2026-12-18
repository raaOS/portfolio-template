/**
 * Atlas tekstur lembaran majalah: pemuat gambar, placeholder, blank texture.
 *
 * Diekstrak mekanis dari MagazineShowcase.tsx (v1.3.94) — tanpa
 * perubahan logika; hanya dipindah agar file komponen tidak 2.000+ baris.
 */

import * as THREE from 'three';

import { ATLAS_MAX, CELL_MAX, PLACEHOLDER_ASPECTS } from './magazineConfig';

export interface Cell {
  rect: [number, number, number, number];
  aspect: number;
}

export interface Atlas {
  texture: THREE.Texture;
  cells: Cell[];
}

export const imageCache = new Map<string, HTMLImageElement | null>();
export const imagePending = new Map<string, Promise<HTMLImageElement | null>>();

export function loadImage(url: string): Promise<HTMLImageElement | null> {
  if (imageCache.has(url)) return Promise.resolve(imageCache.get(url) ?? null);
  const pending = imagePending.get(url);
  if (pending) return pending;
  const p = new Promise<HTMLImageElement | null>((resolve) => {
    const img = new window.Image();
    if (url.startsWith('http://') || url.startsWith('https://')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => {
      imagePending.delete(url);
      imageCache.set(url, img);
      resolve(img);
    };
    img.onerror = () => {
      // Jangan cache kegagalan permanen: gangguan jaringan sesaat/R2 503 harus
      // bisa pulih otomatis saat pengunjung kembali ke `/` (SPA).
      imagePending.delete(url);
      resolve(null);
    };
    img.src = url;
  });
  imagePending.set(url, p);
  return p;
}

export function drawPlaceholder(
  ctx: CanvasRenderingContext2D,
  index: number,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const hue = (index * 47) % 360;
  const grad = ctx.createLinearGradient(x, y, x + w, y + h);
  grad.addColorStop(0, `hsl(${hue}, 22%, 27%)`);
  grad.addColorStop(0.55, `hsl(${hue}, 18%, 13%)`);
  grad.addColorStop(1, `hsl(${(hue + 40) % 360}, 24%, 23%)`);
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = Math.max(1, Math.round(w * 0.008));
  ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
  ctx.fillStyle = 'rgba(255,255,255,0.68)';
  ctx.font = `500 ${Math.round(Math.min(w, h) * 0.26)}px ui-sans-serif, system-ui, -apple-system, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(index + 1).padStart(2, '0'), x + w / 2, y + h / 2);
}

export async function buildAtlas(
  sources: string[],
  maxAnisotropy: number
): Promise<Atlas | null> {
  const n = Math.max(1, sources.length);
  const images = await Promise.all(
    sources.map((src) => (src ? loadImage(src) : Promise.resolve(null)))
  );

  const cols = Math.ceil(Math.sqrt(n));
  const rows = Math.ceil(n / cols);
  const cell = Math.min(CELL_MAX, Math.floor(ATLAS_MAX / Math.max(cols, rows)));
  const canvas = document.createElement('canvas');
  canvas.width = cols * cell;
  canvas.height = rows * cell;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const paint = (useImages: boolean): Cell[] => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const cells: Cell[] = [];
    for (let i = 0; i < n; i++) {
      const cx = (i % cols) * cell;
      const cy = Math.floor(i / cols) * cell;
      const img = useImages ? images[i] : null;
      const aspect =
        img && img.naturalHeight > 0
          ? img.naturalWidth / img.naturalHeight
          : PLACEHOLDER_ASPECTS[i % PLACEHOLDER_ASPECTS.length];

      const w = aspect >= 1 ? cell : cell * aspect;
      const h = aspect >= 1 ? cell / aspect : cell;
      const dx = cx + (cell - w) / 2;
      const dy = cy + (cell - h) / 2;
      if (img) ctx.drawImage(img, dx, dy, w, h);
      else drawPlaceholder(ctx, i, dx, dy, w, h);

      const u0 = (dx + 1) / canvas.width;
      const u1 = (dx + w - 1) / canvas.width;
      const vTop = 1 - (dy + 1) / canvas.height;
      const vBottom = 1 - (dy + h - 1) / canvas.height;
      cells.push({ rect: [u0, vBottom, u1, vTop], aspect });
    }
    return cells;
  };

  let cells = paint(true);
  // Hindari GPU→CPU readback sinkron (getImageData pada kanvas 3072×3072) jika
  // semua gambar yang berhasil dimuat berasal dari same-origin (tidak mungkin taint).
  const hasCrossOriginImage = images.some((img, idx) => {
    if (!img) return false;
    const src = sources[idx];
    if (!src || !/^https?:\/\//i.test(src)) return false;
    try {
      return new URL(src).origin !== window.location.origin;
    } catch {
      return true;
    }
  });
  if (hasCrossOriginImage) {
    try {
      ctx.getImageData(0, 0, 1, 1);
    } catch {
      cells = paint(false);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.NoColorSpace;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return { texture, cells };
}

export function blankTexture(): THREE.DataTexture {
  const t = new THREE.DataTexture(
    new Uint8Array([46, 46, 48, 255]),
    1,
    1,
    THREE.RGBAFormat
  );
  t.needsUpdate = true;
  return t;
}
