export interface TemplateItem {
  id: string;
  name: string;
  subtitle: string;
  badge: string;
  /** Ringkasan audiens cocok-untuk, ditampilkan di panel info samping Live Web. */
  audience: string;
  description: string;
  features: string[];
  previewUrl: string;
  /** Tangkapan layar demo (hero MagazineShowcase) — diperebutkan dari preview live. */
  screenshot: string;
  /**
   * v1.3.104 — `false` = demo pameran saja: tampil di koridor hero, tapi
   * TIDAK dijual (tombol "Pesan" disembunyikan). Dipakai LeafThrough.
   */
  orderable?: boolean;
}

export const TEMPLATES_DATA: TemplateItem[] = [
  {
    id: 'os-desktop',
    name: 'OS Desktop',
    subtitle: 'macOS Desktop Simulator',
    badge: 'Paling Populer',
    audience: 'Desainer produk, creative developer, & studio digital',
    description:
      'Pengalaman portofolio layaknya sistem operasi desktop Apple: multi-window multitasking, dock aplikasi animasi, Dynamic Island, music player, dan terminal interaktif.',
    features: [
      'Window manager & draggable apps',
      'Dock bar & Dynamic Island audio',
      'Cloudflare D1 SQL & R2 Storage',
      'Workspace mandiri & AI Chatbot',
    ],
    previewUrl: '/preview/os-desktop',
    screenshot: '/landing/os-desktop.webp',
  },
  {
    id: 'infinite-canvas',
    name: 'Infinite Canvas',
    subtitle: 'Freeform Visual Board',
    badge: 'Desainer & Kreatif',
    audience: 'Ilustrator, fotografer, art director, & brand designer',
    description:
      'Kanvas tak terbatas untuk memamerkan karya visual, desain grafis, dan portofolio kreatif. Bebas drag, zoom, dan eksplorasi project cards tanpa batas ruang.',
    features: [
      'Smooth pan & zoom inertia',
      'Scattered interactive project cards',
      'Filter kategori real-time',
      'Ringan dan responsif di mobile & desktop',
    ],
    previewUrl: '/preview/infinite-canvas',
    screenshot: '/landing/infinite-canvas.webp',
  },
  {
    id: 'spatial-gallery',
    name: 'Spatial Gallery',
    subtitle: '3D Cylindrical Exhibition',
    badge: 'Futuristik 3D',
    audience: 'Seniman 3D, arsitek, motion designer, & pameran virtual',
    description:
      'Eksibisi seni 3D imersif dengan silinder spatial berputar dan orbital artwork. Menghadirkan kesan futuristik dan kurasi level galeri virtual kontemporer.',
    features: [
      '3D Cylindrical rotating carousel',
      'Interaksi orbital spotlight & zoom',
      'Shader lighting & shadow dinamis',
      'Dukungan media video loop & poster',
    ],
    previewUrl: '/preview/spatial-gallery',
    screenshot: '/landing/spatial-gallery.webp',
  },
  {
    id: 'leafthrough',
    name: 'LeafThrough',
    subtitle: '3D Magazine Portfolio + Editor',
    badge: 'Majalah 3D',
    audience: 'Editorial, penulis visual, fashion, & creative director',
    description:
      'Portofolio berbentuk majalah 3D dengan editor halaman bebas. Susun teks, gambar, karya, dan kontak di halaman 744×1024, lalu pengunjung membalik halaman seperti kertas sungguhan.',
    features: [
      'Editor halaman bebas (drag, resize, snap guides)',
      'Hingga 24 halaman + pratinjau 3D langsung',
      'Blok teks, gambar, karya project & kontak',
      'Flipbook 3D + mode baca teks & mobile',
    ],
    previewUrl: '/preview/leafthrough',
    screenshot: '/landing/leafthrough.webp',
    orderable: true,
  },
  {
    id: 'depth-scroll',
    name: 'Depth Scroll',
    subtitle: 'Depth Scroll Effects · 12 Variasi',
    badge: 'Baru · 12 Variasi',
    audience: 'Creative developer, fotografer, galeri digital, & eksperimen visual 3D',
    description:
      'Dua belas pengalaman scroll 3D mendalam: koridor foto, flythrough galeri, field, tunnel, spiral, drain, pleats, riffle, enfilade, easels, hills, dan turns. Dibangun dengan three.js WebGPU, GSAP, dan Lenis.',
    features: [
      '12 variasi efek scroll dalam satu situs',
      'Koridor foto, galeri putih, tunnel, spiral, & banyak lagi',
      'three.js WebGPU/WebGL, GSAP, Lenis, dan Observer',
      'Navigasi antarvariasi langsung dari header demo',
    ],
    previewUrl: '/preview/depth-scroll',
    screenshot: '/landing/depth-scroll.webp',
    orderable: false,
  },
];
