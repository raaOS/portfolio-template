import type { AboutPhotoGallery, PhotoGalleryItem } from '@/types/about';

export const DEFAULT_PHOTO_GALLERY_ITEMS: PhotoGalleryItem[] = [
  {
    id: 'galeri-foto-20261220-01',
    url: '/images/about-gallery/galeri-foto-20261220-01.jpg',
    caption: 'Sudut pandang brutalist menjelang sore',
    location: 'Jakarta · 2026',
    order: 1,
    isActive: true,
    createdAt: '2026-12-20T00:00:00.000Z',
  },
  {
    id: 'galeri-foto-20261220-02',
    url: '/images/about-gallery/galeri-foto-20261220-02.jpg',
    caption: 'Eksplorasi tipografi & warna di lantai studio',
    location: 'Studio · 2026',
    order: 2,
    isActive: true,
    createdAt: '2026-12-20T00:00:00.000Z',
  },
  {
    id: 'galeri-foto-20261220-03',
    url: '/images/about-gallery/galeri-foto-20261220-03.jpg',
    caption: 'Refleksi cermin jalanan dengan kamera analog',
    location: 'Bandung · 2026',
    order: 3,
    isActive: true,
    createdAt: '2026-12-20T00:00:00.000Z',
  },
  {
    id: 'galeri-foto-20261220-04',
    url: '/images/about-gallery/galeri-foto-20261220-04.jpg',
    caption: 'Kopi dingin, poster gulung, dan sudut refleksi meja kaca',
    location: 'Kemang · 2026',
    order: 4,
    isActive: true,
    createdAt: '2026-12-20T00:00:00.000Z',
  },
];

export const DEFAULT_PHOTO_GALLERY: AboutPhotoGallery = {
  enabled: true,
  heading: 'Galeri Foto',
  subheading: 'Potret pribadi, candid, dan momen di balik layar.',
  photos: DEFAULT_PHOTO_GALLERY_ITEMS,
};

/**
 * Format nama file rapi untuk unggahan Galeri Foto agar mudah dikenali
 * di bucket R2 maupun database D1: `galeri-foto-YYYYMMDD-HHmmss`.
 */
export function buildPhotoGalleryFilename(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const y = date.getFullYear();
  const m = pad(date.getMonth() + 1);
  const d = pad(date.getDate());
  const hh = pad(date.getHours());
  const mm = pad(date.getMinutes());
  const ss = pad(date.getSeconds());
  return `galeri-foto-${y}${m}${d}-${hh}${mm}${ss}`;
}

export function resolveAboutPhotoGallery(gallery?: AboutPhotoGallery | null): AboutPhotoGallery {
  if (!gallery) return DEFAULT_PHOTO_GALLERY;
  return {
    enabled: gallery.enabled !== false,
    heading: gallery.heading || DEFAULT_PHOTO_GALLERY.heading,
    subheading: gallery.subheading || DEFAULT_PHOTO_GALLERY.subheading,
    photos: Array.isArray(gallery.photos) ? gallery.photos : DEFAULT_PHOTO_GALLERY_ITEMS,
  };
}
