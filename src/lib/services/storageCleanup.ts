/**
 * Storage Cleanup — Utilitas untuk menghapus aset media dari Cloudflare R2.
 *
 * Digunakan oleh service domain (project, hard skill, wallpaper) saat
 * user menghapus atau mengganti file yang tersimpan di R2.
 *
 * @module storageCleanup
 */
import { SITE_ID } from '@/crud/shared/config';
import { extractStoragePath } from '@/lib/urlResolver';
import { deleteFromR2, isR2StorageConfigured } from '@/lib/r2Storage';

function isDeletableSiteStoragePath(
  storagePath: string | null,
  siteId: string = SITE_ID
): storagePath is string {
  if (!storagePath) return false;
  if (storagePath.includes('..') || storagePath.includes('/backups/') || storagePath.startsWith('backups/')) {
    return false;
  }
  const targetSiteId = siteId.trim() || SITE_ID;
  return storagePath.startsWith('assets/') || storagePath.startsWith(`sites/${targetSiteId}/`);
}

/**
 * Safely delete a Storage asset by its public URL.
 * Extracts the storage path from the URL and verifies existence before deletion.
 *
 * @param url - The public URL of the Storage asset
 * @param label - Optional label for logging (e.g. 'HardSkillService')
 * @param siteId - Target site ID whose storage prefix is allowed for deletion
 */
export async function deleteStorageAsset(
  url: string,
  label = 'StorageCleanup',
  siteId: string = SITE_ID
): Promise<void> {
  if (!url) return;

  try {
    const storagePath = extractStoragePath(url);
    if (isDeletableSiteStoragePath(storagePath, siteId)) {
      await deleteFromR2IfConfigured(storagePath);
    }
  } catch (e) {
    console.warn(`[${label}] Failed to cleanup storage asset: ${url}`, e);
  }
}

async function deleteFromR2IfConfigured(storagePath: string) {
  if (!isR2StorageConfigured()) return;
  await deleteFromR2(storagePath);
}

/**
 * Batch delete multiple storage assets by their public URLs.
 * Uses Promise.allSettled so individual failures don't block others.
 *
 * @param urls - Array of public URLs to delete
 * @param label - Optional label for logging
 * @param siteId - Target site ID whose storage prefix is allowed for deletion
 */
export async function deleteStorageAssets(
  urls: string[],
  label = 'StorageCleanup',
  siteId: string = SITE_ID
): Promise<void> {
  if (urls.length === 0) return;

  await Promise.allSettled(urls.map((url) => deleteStorageAsset(url, label, siteId)));
}
