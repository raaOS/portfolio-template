import {
  FolderKanban,
  User,
  BriefcaseBusiness,
  Brain,
  Compass,
  Camera,
  FolderOpen,
  Monitor,
  Palette,
  Layout,
  LayoutGrid,
  StickyNote,
  MessageSquare,
  PhoneCall,
  MessageSquareText,
  Image as ImageIcon,
  BarChart3,
  ScrollText,
  DatabaseBackup,
  Banknote,
  CreditCard,
  Receipt,
  TicketPercent,
  MonitorPlay,
  Clapperboard,
  Map as MapIcon,
  BookOpen,
  Frame,
} from 'lucide-react';
import type { AdminNavGroup, AdminZone } from './types';

const ABOUT_ME_NAV_GROUP: AdminNavGroup = {
  id: 'aboutMe',
  label: 'About Me',
  icon: User,
};

const DESKTOP_NAV_GROUP: AdminNavGroup = {
  id: 'desktop',
  label: 'Desktop',
  icon: Monitor,
};

const OWNER_OPS_NAV_GROUP: AdminNavGroup = {
  id: 'ownerOps',
  label: 'Operasi',
  icon: BarChart3,
};

const OWNER_SALES_NAV_GROUP: AdminNavGroup = {
  id: 'ownerSales',
  label: 'Jualan',
  icon: Receipt,
};

const OWNER_STORE_NAV_GROUP: AdminNavGroup = {
  id: 'ownerStore',
  label: 'Toko',
  icon: Clapperboard,
};

const COMMUNICATIONS_NAV_GROUP: AdminNavGroup = {
  id: 'communications',
  label: 'Pesan',
  icon: MessageSquare,
};

/**
 * Nilai ter-inline saat build: site klien selalu `false` (pipeline deploy
 * memaksa `NEXT_PUBLIC_OWNER_MODE='false'`), jadi app `ownerOnly` tidak
 * pernah tampil di desktop admin klien.
 */
const IS_OWNER_DEPLOYMENT = process.env.NEXT_PUBLIC_OWNER_MODE === 'true';

/** Owner boleh memilih konteks template di menubar Workspace. */
export const OWNER_DEPLOYMENT = IS_OWNER_DEPLOYMENT;

const ALL_ADMIN_ZONES: AdminZone[] = [
  {
    id: 'content',
    label: 'Konten & Berkas',
    description: 'Kelola profil, pengalaman, keahlian, dan galeri karya',
    icon: FolderKanban,
    iconColor: 'text-blue-600',
    iconBg: 'bg-blue-500',
    gradient: 'bg-blue-600',
    apps: [
      {
        id: 'projects',
        label: 'Showcase',
        icon: FolderKanban,
        iconColor: 'text-purple-600',
        iconBg: 'bg-purple-100',
        defaultWidth: 1100,
        defaultHeight: 700,
        // Template canvas & majalah mengelola konten di dalam builder-nya sendiri.
        templateScope: ['os-desktop', 'spatial-gallery'],
      },
      {
        id: 'profile',
        label: 'Bio & Status',
        icon: User,
        iconColor: 'text-emerald-600',
        iconBg: 'bg-emerald-100',
        defaultWidth: 900,
        defaultHeight: 650,
        navGroup: ABOUT_ME_NAV_GROUP,
        templateScope: ['os-desktop', 'spatial-gallery'],
      },
      {
        id: 'experience',
        label: 'Pengalaman & CV',
        icon: BriefcaseBusiness,
        iconColor: 'text-emerald-600',
        iconBg: 'bg-emerald-100',
        defaultWidth: 900,
        defaultHeight: 650,
        navGroup: ABOUT_ME_NAV_GROUP,
        templateScope: ['os-desktop', 'spatial-gallery'],
      },
      {
        id: 'skills',
        label: 'Keahlian',
        icon: Brain,
        iconColor: 'text-violet-600',
        iconBg: 'bg-violet-100',
        defaultWidth: 900,
        defaultHeight: 650,
        navGroup: ABOUT_ME_NAV_GROUP,
        templateScope: ['os-desktop', 'spatial-gallery'],
      },
      {
        id: 'workflow',
        label: 'Cara Kerja',
        icon: Compass,
        iconColor: 'text-blue-600',
        iconBg: 'bg-blue-100',
        defaultWidth: 900,
        defaultHeight: 650,
        navGroup: ABOUT_ME_NAV_GROUP,
        templateScope: ['os-desktop', 'spatial-gallery'],
      },
      {
        id: 'archive',
        label: 'Galeri Foto',
        icon: Camera,
        iconColor: 'text-indigo-600',
        iconBg: 'bg-indigo-100',
        defaultWidth: 960,
        defaultHeight: 680,
        navGroup: ABOUT_ME_NAV_GROUP,
        templateScope: ['os-desktop', 'spatial-gallery'],
      },
      {
        id: 'explorer',
        label: 'Folder Project',
        icon: FolderOpen,
        iconColor: 'text-indigo-600',
        iconBg: 'bg-indigo-100',
        defaultWidth: 950,
        defaultHeight: 650,
        templateScope: ['os-desktop'],
      },
      {
        id: 'magazine',
        label: 'Majalah',
        icon: BookOpen,
        iconColor: 'text-amber-700',
        iconBg: 'bg-amber-100',
        defaultWidth: 1280,
        defaultHeight: 800,
        // Owner menyiapkan demo lewat pemilih konteks template di menubar.
        templateScope: ['leafthrough'],
      },
      {
        id: 'canvas',
        label: 'Canvas',
        icon: Frame,
        iconColor: 'text-slate-700',
        iconBg: 'bg-slate-100',
        defaultWidth: 1280,
        defaultHeight: 800,
        templateScope: ['infinite-canvas'],
      },
    ],
  },
  {
    id: 'system',
    label: 'Sistem Owner',
    description:
      'Statistik pengunjung, log aktivitas, backup, harga jual, pesanan, kupon diskon, dan video hero',
    icon: Monitor,
    iconColor: 'text-cyan-600',
    iconBg: 'bg-cyan-500',
    gradient: 'bg-cyan-600',
    apps: [
      {
        id: 'analytics',
        label: 'Statistik Pengunjung',
        icon: BarChart3,
        iconColor: 'text-teal-600',
        iconBg: 'bg-teal-100',
        defaultWidth: 950,
        defaultHeight: 680,
        navGroup: OWNER_OPS_NAV_GROUP,
      },
      {
        id: 'activityLog',
        label: 'Log Aktivitas',
        icon: ScrollText,
        iconColor: 'text-slate-600',
        iconBg: 'bg-slate-100',
        defaultWidth: 900,
        defaultHeight: 650,
        navGroup: OWNER_OPS_NAV_GROUP,
      },
      {
        id: 'backup',
        label: 'Backup Database',
        icon: DatabaseBackup,
        iconColor: 'text-emerald-600',
        iconBg: 'bg-emerald-100',
        defaultWidth: 900,
        defaultHeight: 600,
        navGroup: OWNER_OPS_NAV_GROUP,
      },
      {
        id: 'harga',
        label: 'Harga Jual',
        icon: Banknote,
        iconColor: 'text-amber-600',
        iconBg: 'bg-amber-100',
        defaultWidth: 800,
        defaultHeight: 560,
        ownerOnly: true,
        navGroup: OWNER_SALES_NAV_GROUP,
      },
      {
        id: 'payment',
        label: 'Pembayaran',
        icon: CreditCard,
        iconColor: 'text-emerald-600',
        iconBg: 'bg-emerald-100',
        defaultWidth: 960,
        defaultHeight: 720,
        ownerOnly: true,
        navGroup: OWNER_SALES_NAV_GROUP,
      },
      {
        id: 'orders',
        label: 'Order & Pembayaran',
        icon: Receipt,
        iconColor: 'text-emerald-600',
        iconBg: 'bg-emerald-100',
        defaultWidth: 1100,
        defaultHeight: 720,
        ownerOnly: true,
        navGroup: OWNER_SALES_NAV_GROUP,
      },
      {
        // Kupon diskon checkout — alat penjualan owner (bukan konten klien).
        // API `/api/admin/coupons` dijaga requireOwnerMode() → 404 di situs klien.
        id: 'coupons',
        label: 'Kupon Diskon',
        icon: TicketPercent,
        iconColor: 'text-rose-600',
        iconBg: 'bg-rose-100',
        defaultWidth: 1000,
        defaultHeight: 720,
        ownerOnly: true,
        navGroup: OWNER_SALES_NAV_GROUP,
      },
      {
        // Peta referensi: app CRUD mana yang kontennya tampil di template mana.
        // Informasional (read-only), jawaban atas kebingungan owner soal
        // "CRUD ini punya template mana" — pasangan filter templateScope.
        id: 'petaFitur',
        label: 'Peta Fitur & Template',
        icon: MapIcon,
        iconColor: 'text-slate-600',
        iconBg: 'bg-slate-100',
        defaultWidth: 980,
        defaultHeight: 720,
        navGroup: OWNER_STORE_NAV_GROUP,
      },
      {
        // Video preview lembaran hero halaman jualan (storefront milik
        // owner) — rekaman demo yang di-upload owner. Konten bisnis owner,
        // jadi ownerOnly: app tidak tampil di desktop admin klien (saringan
        // getAdminZones membuang app ownerOnly), dan API-nya dibalas 404 di
        // deployment klien (requireOwnerMode).
        id: 'heroVideos',
        label: 'Video Hero',
        icon: Clapperboard,
        iconColor: 'text-rose-600',
        iconBg: 'bg-rose-100',
        defaultWidth: 860,
        defaultHeight: 620,
        ownerOnly: true,
        navGroup: OWNER_STORE_NAV_GROUP,
      },
      {
        // Peta Bisnis — alur jualan & peta aset. Pindah penuh dari portal
        // PENGELOLA_KLIEN di v1.3.79 (flow berubah di v1.3.78 deferred R2).
        // Informasi internal bisnis owner → ownerOnly.
        id: 'petaBisnis',
        label: 'Peta Bisnis',
        icon: MapIcon,
        iconColor: 'text-sky-600',
        iconBg: 'bg-sky-100',
        defaultWidth: 1180,
        defaultHeight: 780,
        ownerOnly: true,
        navGroup: OWNER_STORE_NAV_GROUP,
      },
    ],
  },
  {
    id: 'display',
    label: 'Tampilan',
    description: 'Ganti wallpaper, susun dock, dan atur widget',
    icon: Palette,
    iconColor: 'text-violet-600',
    iconBg: 'bg-violet-500',
    gradient: 'bg-violet-600',
    apps: [
      {
        id: 'appearance',
        label: 'Wallpaper',
        icon: ImageIcon,
        iconColor: 'text-cyan-600',
        iconBg: 'bg-cyan-100',
        defaultWidth: 900,
        defaultHeight: 650,
        navGroup: DESKTOP_NAV_GROUP,
        // Split: wallpaper = macOS, objek 3D tengah (spatialGalleryConfig) = spatial
        templateScope: ['os-desktop', 'spatial-gallery'],
      },
      {
        id: 'desktopIcons',
        label: 'Tata Letak Desktop',
        icon: LayoutGrid,
        iconColor: 'text-blue-600',
        iconBg: 'bg-blue-100',
        defaultWidth: 900,
        defaultHeight: 650,
        navGroup: DESKTOP_NAV_GROUP,
        templateScope: ['os-desktop'],
      },
      {
        id: 'dock',
        label: 'Dock',
        icon: Layout,
        iconColor: 'text-indigo-600',
        iconBg: 'bg-indigo-100',
        defaultWidth: 850,
        defaultHeight: 600,
        navGroup: DESKTOP_NAV_GROUP,
        templateScope: ['os-desktop'],
      },
      {
        id: 'widgets',
        label: 'Catatan Tempel',
        icon: StickyNote,
        iconColor: 'text-yellow-600',
        iconBg: 'bg-yellow-100',
        defaultWidth: 900,
        defaultHeight: 650,
        navGroup: DESKTOP_NAV_GROUP,
        templateScope: ['os-desktop'],
      },
      {
        id: 'loader',
        label: 'Loader Animasi',
        icon: MonitorPlay,
        iconColor: 'text-violet-600',
        iconBg: 'bg-violet-100',
        defaultWidth: 950,
        defaultHeight: 700,
        templateScope: ['os-desktop', 'spatial-gallery'],
      },
    ],
  },
  {
    id: 'communications',
    label: 'Komunikasi',
    description: 'Kelola pesan masuk, testimonial, dan info kontak',
    icon: MessageSquare,
    iconColor: 'text-green-600',
    iconBg: 'bg-green-500',
    gradient: 'bg-green-600',
    apps: [
      {
        id: 'notifications',
        label: 'WhatsApp & Testimoni',
        icon: MessageSquare,
        iconColor: 'text-green-600',
        iconBg: 'bg-green-100',
        defaultWidth: 1000,
        defaultHeight: 700,
        navGroup: COMMUNICATIONS_NAV_GROUP,
        templateScope: ['os-desktop', 'spatial-gallery'],
      },
      {
        id: 'feedback',
        label: 'Feedback',
        icon: MessageSquareText,
        iconColor: 'text-emerald-600',
        iconBg: 'bg-emerald-100',
        defaultWidth: 900,
        defaultHeight: 650,
        navGroup: COMMUNICATIONS_NAV_GROUP,
        templateScope: ['os-desktop'],
      },
      {
        id: 'contacts',
        label: 'Info Kontak',
        icon: PhoneCall,
        iconColor: 'text-amber-600',
        iconBg: 'bg-amber-100',
        defaultWidth: 850,
        defaultHeight: 600,
        navGroup: COMMUNICATIONS_NAV_GROUP,
        templateScope: ['os-desktop', 'spatial-gallery'],
      },
    ],
  },
];

/**
 * Zones yang ditampilkan ke admin deployment ini.
 * Di site klien (`NEXT_PUBLIC_OWNER_MODE` != 'true') app `ownerOnly`
 * disaring keluar; zone yang kehabisan app ikut hilang.
 */
export const ADMIN_ZONES: AdminZone[] = IS_OWNER_DEPLOYMENT
  ? ALL_ADMIN_ZONES
  : ALL_ADMIN_ZONES.map((zone) => ({
      ...zone,
      apps: zone.apps.filter((app) => !app.ownerOnly),
    })).filter((zone) => zone.apps.length > 0);

/**
 * Map from appId to the route path whose client content will be rendered
 * inside the admin desktop window.
 */
export const APP_ROUTE_MAP: Record<string, string> = {
  projects: '/workspace/projects',
  profile: '/workspace/content/profile',
  experience: '/workspace/content/experience',
  skills: '/workspace/content/skills',
  workflow: '/workspace/content/profile',
  archive: '/workspace/content/archive',
  labels: '/workspace/content/labels',
  explorer: '/workspace/projects/explorer',
  eventPages: '/workspace/projects/event-pages',
  appearance: '/workspace/system/appearance',
  desktopIcons: '/workspace/system/appearance',
  dock: '/workspace/system/dock',
  widgets: '/workspace/system/widgets',
  loader: '/workspace/system/loader',
  analytics: '/workspace/system/analytics',
  activityLog: '/workspace/system/activity-log',
  backup: '/workspace/system/backup',
  heroVideos: '/workspace/hero-videos',
  harga: '/workspace/harga',
  payment: '/workspace/system/payment',
  orders: '/workspace/system/orders',
  coupons: '/workspace/system/coupons',
  petaBisnis: '/workspace/system/peta-bisnis',
  notifications: '/workspace/communications/notifications',
  feedback: '/workspace/communications/feedback',
  contacts: '/workspace/communications/contacts',
  petaFitur: '/workspace/system/peta-fitur',
  magazine: '/workspace/system/magazine',
  canvas: '/workspace/system/canvas',
};
