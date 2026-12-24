/**
 * About Service — CRUD data halaman About (profil, filosofi desain, desktop prefs).
 *
 * Menggunakan ContentService sebagai backend D1 dengan fallback JSON statis.
 * Cache React `cache()` untuk deduplikasi dalam satu server render cycle.
 *
 * @module aboutService
 */
import { cache } from 'react';
import { ContentService } from './contentService';
import {
  AboutData,
  UpdateAboutData,
  DesignPhilosophy,
  DesktopPreferences,
  WallpaperConfig,
  WindowPreferences,
} from '@/types/about';
import aboutDataFallback from '@/data/about.json';
import { deleteStorageAssets } from '@/lib/services/storageCleanup';

const service = new ContentService<AboutData>(
  'about.json',
  aboutDataFallback as unknown as AboutData,
  undefined,
  false,
  ['dockConfig', 'desktopPreferences.iconPositions']
);

function mergeDesktopPreferences(
  current?: DesktopPreferences,
  updates?: Partial<DesktopPreferences>
): DesktopPreferences | undefined {
  if (!current && !updates) {
    return undefined;
  }

  return {
    ...(current || {}),
    ...(updates || {}),
    // Map posisi ikon adalah snapshot penuh dari client: kirim map baru
    // harus menggantikan map lama (termasuk penghapusan key), bukan digabung.
    iconPositions:
      updates?.iconPositions !== undefined
        ? updates.iconPositions
        : current?.iconPositions || {},
  } as DesktopPreferences;
}

function mergeWindowPreferences(
  current?: WindowPreferences,
  updates?: WindowPreferences
): WindowPreferences | undefined {
  if (!current && !updates) {
    return undefined;
  }

  const merged: WindowPreferences = {
    ...(current || {}),
  };

  Object.entries(updates || {}).forEach(([id, preference]) => {
    merged[id] = {
      ...(current?.[id] || {}),
      ...preference,
    };
  });

  return merged;
}

function addAssetWithVideoSidecars(assets: Set<string>, url: string) {
  assets.add(url);

  const clean = url.split('#')[0].split('?')[0];
  if (/-preview\.(mp4|webm|mov|m4v)$/i.test(clean)) return;

  const videoMatch = clean.match(/^(.*)\.(mp4|webm|mov|m4v)$/i);
  if (!videoMatch) return;

  const base = videoMatch[1];
  assets.add(`${base}-preview.mp4`);
  assets.add(`${base}.jpg`);
  assets.add(`${base}.webp`);
}

/**
 * Extract all media URLs from AboutData for storage cleanup.
 */
function extractAboutAssets(data: AboutData): string[] {
  const assets = new Set<string>();

  const heroAvatarUrl =
    data.hero && 'avatarUrl' in data.hero && typeof data.hero.avatarUrl === 'string'
      ? data.hero.avatarUrl
      : null;
  if (heroAvatarUrl) assets.add(heroAvatarUrl);

  if (data.wallpaperConfig?.collection) {
    data.wallpaperConfig.collection.forEach((w) => {
      if (w.url) addAssetWithVideoSidecars(assets, w.url);
      if (w.posterUrl) assets.add(w.posterUrl);
    });
  }

  if (data.spatialGalleryConfig?.centerModelUrl) {
    assets.add(data.spatialGalleryConfig.centerModelUrl);
  }

  if (data.photoGallery?.photos) {
    data.photoGallery.photos.forEach((photo) => {
      if (photo.url) assets.add(photo.url);
    });
  }

  if (data.dockConfig) {
    Object.values(data.dockConfig).forEach((item) => {
      if (item?.iconUrl) assets.add(item.iconUrl);
    });
  }

  return [...assets];
}

/**
 * Cached version untuk Server Components.
 * Menghindari redundant fetch ke CLOUDFLARE_D1 dalam satu request.
 */
export const getCachedAboutData = cache(async (siteId = 'default-site') => {
  return aboutService.getAboutData(false, false, siteId);
});

export const aboutService = {
  /**
   * Retrieves the current "About" page data.
   * Uses ContentService for persistence and fallback logic.
   *
   * @returns A promise that resolves to the AboutData.
   */
  async getAboutData(noCache: boolean | string = false, throwOnError = false, siteId = 'default-site') {
    const actualNoCache = typeof noCache === 'boolean' ? noCache : false;
    const actualSiteId = typeof noCache === 'string' ? noCache : siteId;
    return await service.getData(actualNoCache, throwOnError, actualSiteId);
  },

  /**
   * Updates the "About" page data with partial updates.
   * Performs an explicit deep merge for nested configuration objects.
   *
   * @param updates - The partial data to update.
   * @returns A promise that resolves to the updated merged data.
   */
  async updateAboutData(updates: UpdateAboutData, siteId = 'default-site') {
    try {
      const current = await this.getAboutData(true, true, siteId);

      // Explicit merging since updates contains Partials
      const mergedData: AboutData = {
        ...current, // Preserve all base fields (notifications, etc)
        hero: { ...current.hero, ...(updates.hero || {}) },
        professional: { ...current.professional, ...(updates.professional || {}) },
        softSkills: { ...current.softSkills, ...(updates.softSkills || {}) },
        designPhilosophy: {
          ...(current.designPhilosophy || {}),
          ...(updates.designPhilosophy || {}),
        } as DesignPhilosophy,
        photoGallery:
          updates.photoGallery !== undefined ? updates.photoGallery : current.photoGallery,

        // OS Configuration
        desktopPreferences: mergeDesktopPreferences(
          current.desktopPreferences,
          updates.desktopPreferences
        ),
        wallpaperConfig: {
          ...current.wallpaperConfig,
          ...(updates.wallpaperConfig || {}),
        } as WallpaperConfig,
        dockConfig:
          updates.dockConfig !== undefined ? updates.dockConfig : current.dockConfig,

        windowPreferences: mergeWindowPreferences(
          current.windowPreferences,
          updates.windowPreferences
        ),
        labels: { ...(current.labels || {}), ...(updates.labels || {}) } as AboutData['labels'],
        spatialGalleryConfig:
          updates.spatialGalleryConfig !== undefined
            ? updates.spatialGalleryConfig
            : current.spatialGalleryConfig,
        infiniteCanvasConfig:
          updates.infiniteCanvasConfig !== undefined
            ? { ...(current.infiniteCanvasConfig || {}), ...updates.infiniteCanvasConfig }
            : current.infiniteCanvasConfig,
        loaderConfig:
          updates.loaderConfig !== undefined
            ? updates.loaderConfig
            : current.loaderConfig,

        lastUpdated: new Date().toISOString(),
      };

      const oldAssets = extractAboutAssets(current);
      const newAssets = extractAboutAssets(mergedData);
      const orphanedAssets = oldAssets.filter((url) => !newAssets.includes(url));

      const success = await service.saveData(mergedData, 'Update about page content', siteId);
      if (!success) {
        throw new Error('ContentService failed to save data');
      }

      // Cleanup storage asynchronously (fire and forget to not block UI response)
      if (orphanedAssets.length > 0) {
        deleteStorageAssets(orphanedAssets, 'AboutService', siteId).catch((e) =>
          console.warn('[AboutService] Failed to clean up orphaned assets:', e)
        );
      }

      return mergedData;
    } catch (error) {
      console.error('[AboutService] Update failed:', error);
      throw error;
    }
  },
};
