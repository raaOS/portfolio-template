/**
 * Registry Terpusat Metadata Multi-Template
 * @module
 */

export const SYSTEM_DEFAULT_TEMPLATE_ID = 'os-desktop';

export interface TemplateMeta {
  id: string;
  name: string;
  description: string;
  /**
   * Versi build minimum yang bisa mengaktifkan template ini. Dipakai gate
   * portal onboarding (`checkTemplateVersionGate`) supaya build lama tidak
   * diaktifkan ke template yang belum didukung build tersebut.
   */
  minBuild?: string;
  /**
   * Sakelar penjualan template (docs/operations/template-purchase-flow.md §12).
   * `false` = template TIDAK bisa dibeli lewat checkout publik (quote &
   * createOrder menolak). Absen = dianggap bisa dijual (default `true`).
   */
  orderable?: boolean;
}

/**
 * Daftar semua template yang tersedia.
 * Tambahkan template baru di sini.
 */
export const TEMPLATES: TemplateMeta[] = [
  {
    id: 'os-desktop',
    name: 'OS Desktop',
    description: 'Portfolio interaktif bergaya desktop macOS dengan window system, dock, dan efek visual.',
  },
  {
    id: 'infinite-canvas',
    name: 'Infinite Canvas',
    description: 'Infinite canvas dengan drag-to-explore dan zoom untuk melihat project.',
  },
  {
    id: 'spatial-gallery',
    name: 'Spatial Gallery',
    description: 'Portfolio 3D spatial gallery dengan curved grid, orbital artwork, dan central metallic sculpture.',
  },
  {
    id: 'leafthrough',
    name: 'LeafThrough',
    description:
      'Majalah portofolio 3D dengan editor halaman bebas: susun teks, gambar, karya, dan kontak dalam halaman 744×1024, lalu pengunjung membalik halaman seperti kertas sungguhan.',
    minBuild: '1.4.0',
    orderable: true,
  },
  {
    id: 'depth-scroll',
    name: 'Depth Scroll',
    description:
      'Depth Scroll Effects: 12 variasi efek scroll 3D mendalam — koridor foto, galeri putih, tunnel, spiral, dan banyak lagi.',
    orderable: false,
  },
];

/**
 * Cari metadata template berdasarkan ID.
 */
export function getTemplate(id: string): TemplateMeta | undefined {
  return TEMPLATES.find((t) => t.id === id);
}
