import {
  FolderKanban,
  User,
  BriefcaseBusiness,
  Brain,
  Archive,
  Tag,
  Monitor,
  Palette,
  Layout,
  LayoutTemplate,
  Type,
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
import type { AdminZone } from './types';

/**
 * Nilai ter-inline saat build: site klien selalu `false` (pipeline deploy
 * memaksa `NEXT_PUBLIC_OWNER_MODE='false'`), jadi app `ownerOnly` tidak
 * pernah tampil di desktop admin klien.
 */
const IS_OWNER_DEPLOYMENT = process.env.NEXT_PUBLIC_OWNER_MODE === 'true';

/** Dipakai juga oleh filter `templateScope` untuk app `ownerVisible`. */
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
        label: 'Proyek Karya',
        icon: FolderKanban,
        iconColor: 'text-purple-600',
        iconBg: 'bg-purple-100',
        defaultWidth: 1100,
        defaultHeight: 700,
        // Template canvas mengelola konten di dalam builder-nya sendiri.
        templateScope: ['os-desktop', 'spatial-gallery', 'leafthrough'],
      },
      {
        id: 'profile',
        label: 'Info Profil',
        icon: User,
        iconColor: 'text-emerald-600',
        iconBg: 'bg-emerald-100',
        defaultWidth: 900,
        defaultHeight: 650,
        templateScope: ['os-desktop', 'spatial-gallery', 'leafthrough'],
      },
      {
        id: 'experience',
        label: 'Pengalaman',
        icon: BriefcaseBusiness,
        iconColor: 'text-emerald-600',
        iconBg: 'bg-emerald-100',
        defaultWidth: 900,
        defaultHeight: 650,
        templateScope: ['os-desktop', 'spatial-gallery', 'leafthrough'],
      },
      {
        id: 'skills',
        label: 'Keahlian',
        icon: Brain,
        iconColor: 'text-violet-600',
        iconBg: 'bg-violet-100',
        defaultWidth: 900,
        defaultHeight: 650,
        templateScope: ['os-desktop', 'spatial-gallery', 'leafthrough'],
      },
      {
        id: 'archive',
        label: 'Arsip Galeri',
        icon: Archive,
        iconColor: 'text-indigo-600',
        iconBg: 'bg-indigo-100',
        defaultWidth: 900,
        defaultHeight: 650,
        templateScope: ['os-desktop'],
      },
      {
        id: 'labels',
        label: 'Label & Tag',
        icon: Tag,
        iconColor: 'text-gray-600',
        iconBg: 'bg-gray-100',
        defaultWidth: 800,
        defaultHeight: 600,
        templateScope: ['os-desktop'],
      },
      {
        id: 'explorer',
        label: 'File Explorer',
        icon: Archive,
        iconColor: 'text-indigo-600',
        iconBg: 'bg-indigo-100',
        defaultWidth: 950,
        defaultHeight: 650,
        templateScope: ['os-desktop'],
      },
      {
        id: 'eventPages',
        label: 'Event Pages',
        icon: LayoutTemplate,
        iconColor: 'text-cyan-600',
        iconBg: 'bg-cyan-100',
        defaultWidth: 1100,
        defaultHeight: 720,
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
        templateScope: ['leafthrough'],
        // Owner perlu menyiapkan demo LeafThrough sebelum template aktif
        // diganti; klien tetap hanya melihatnya saat template leafthrough.
        ownerVisible: true,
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
        ownerVisible: true,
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
      },
      {
        id: 'activityLog',
        label: 'Log Aktivitas',
        icon: ScrollText,
        iconColor: 'text-slate-600',
        iconBg: 'bg-slate-100',
        defaultWidth: 900,
        defaultHeight: 650,
      },
      {
        id: 'backup',
        label: 'Backup Database',
        icon: DatabaseBackup,
        iconColor: 'text-emerald-600',
        iconBg: 'bg-emerald-100',
        defaultWidth: 900,
        defaultHeight: 600,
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
        label: 'Tampilan',
        icon: ImageIcon,
        iconColor: 'text-cyan-600',
        iconBg: 'bg-cyan-100',
        defaultWidth: 900,
        defaultHeight: 650,
        // Split: wallpaper = macOS, objek 3D tengah (spatialGalleryConfig) = spatial
        templateScope: ['os-desktop', 'spatial-gallery'],
      },
      {
        id: 'dock',
        label: 'Sistem Dock',
        icon: Layout,
        iconColor: 'text-indigo-600',
        iconBg: 'bg-indigo-100',
        defaultWidth: 850,
        defaultHeight: 600,
        templateScope: ['os-desktop'],
      },
      {
        id: 'widgets',
        label: 'Widget & Catatan',
        icon: Type,
        iconColor: 'text-yellow-600',
        iconBg: 'bg-yellow-100',
        defaultWidth: 900,
        defaultHeight: 650,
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
        templateScope: ['os-desktop', 'spatial-gallery', 'leafthrough'],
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
        label: 'WhatsApp & Notif',
        icon: MessageSquare,
        iconColor: 'text-green-600',
        iconBg: 'bg-green-100',
        defaultWidth: 1000,
        defaultHeight: 700,
        templateScope: ['os-desktop', 'spatial-gallery', 'leafthrough'],
      },
      {
        id: 'feedback',
        label: 'Feedback',
        icon: MessageSquareText,
        iconColor: 'text-emerald-600',
        iconBg: 'bg-emerald-100',
        defaultWidth: 900,
        defaultHeight: 650,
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
        templateScope: ['os-desktop', 'spatial-gallery', 'leafthrough'],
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
  projects: '/admin/projects',
  profile: '/admin/content/profile',
  experience: '/admin/content/experience',
  skills: '/admin/content/skills',
  archive: '/admin/content/archive',
  labels: '/admin/content/labels',
  explorer: '/admin/projects/explorer',
  eventPages: '/admin/projects/event-pages',
  appearance: '/admin/system/appearance',
  dock: '/admin/system/dock',
  widgets: '/admin/system/widgets',
  loader: '/admin/system/loader',
  analytics: '/admin/system/analytics',
  activityLog: '/admin/system/activity-log',
  backup: '/admin/system/backup',
  heroVideos: '/admin/hero-videos',
  harga: '/admin/harga',
  payment: '/admin/system/payment',
  orders: '/admin/system/orders',
  coupons: '/admin/system/coupons',
  petaBisnis: '/admin/system/peta-bisnis',
  notifications: '/admin/communications/notifications',
  feedback: '/admin/communications/feedback',
  contacts: '/admin/communications/contacts',
  petaFitur: '/admin/system/peta-fitur',
  magazine: '/admin/system/magazine',
  canvas: '/admin/system/canvas',
};
