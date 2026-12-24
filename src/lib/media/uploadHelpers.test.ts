import { describe, expect, it } from 'vitest';
import {
  extractTemplateKeyFromFolder,
  isSafeUploadFolder,
  parseTemplateFolder,
  resolveUploadTargetDir,
  scopeUploadDirectory,
} from './uploadHelpers';

describe('uploadHelpers — folder scoping & safety', () => {
  it('menolak traversal, backslash, double slash, null byte, dan folder backups', () => {
    expect(isSafeUploadFolder('wallpapers')).toBe(true);
    expect(isSafeUploadFolder('assets/templates/leafthrough/media')).toBe(true);
    expect(isSafeUploadFolder('assets/explorer/folder-123_abc')).toBe(true);

    expect(isSafeUploadFolder('../etc')).toBe(false);
    expect(isSafeUploadFolder('assets/templates/../../secret')).toBe(false);
    expect(isSafeUploadFolder('assets\\wallpapers')).toBe(false);
    expect(isSafeUploadFolder('/assets/wallpapers')).toBe(false);
    expect(isSafeUploadFolder('assets/wallpapers/')).toBe(false);
    expect(isSafeUploadFolder('assets//wallpapers')).toBe(false);
    expect(isSafeUploadFolder('assets/backups/db')).toBe(false);
    expect(isSafeUploadFolder('backups')).toBe(false);
    expect(isSafeUploadFolder('assets/test\0dir')).toBe(false);
    expect(isSafeUploadFolder('assets/%2e%2e/secret')).toBe(false);
  });

  it('memvalidasi folder template dan mengekstrak kepemilikan template secara tepat', () => {
    expect(parseTemplateFolder('assets/templates/leafthrough/media')).toEqual({
      isTemplateFolder: true,
      templateKey: 'leafthrough',
    });
    expect(parseTemplateFolder('templates/infinite-canvas/photos')).toEqual({
      isTemplateFolder: true,
      templateKey: 'infinite-canvas',
    });
    expect(parseTemplateFolder('assets/templates/hack-template/media')).toEqual({
      isTemplateFolder: true,
      templateKey: null,
    });
    expect(parseTemplateFolder('templates')).toEqual({
      isTemplateFolder: true,
      templateKey: null,
    });
    expect(parseTemplateFolder('assets/media')).toEqual({
      isTemplateFolder: false,
      templateKey: null,
    });

    expect(extractTemplateKeyFromFolder('wallpapers')).toBe('os-desktop');
    expect(extractTemplateKeyFromFolder('assets/wallpapers')).toBe('os-desktop');
    expect(extractTemplateKeyFromFolder('assets/wallpapers/custom')).toBe('os-desktop');
    expect(extractTemplateKeyFromFolder('templates/os-desktop/wallpapers')).toBe('os-desktop');
    expect(extractTemplateKeyFromFolder('models')).toBe('spatial-gallery');
    expect(extractTemplateKeyFromFolder('assets/models/custom')).toBe('spatial-gallery');
    expect(extractTemplateKeyFromFolder('assets/templates/leafthrough/media')).toBe('leafthrough');
    expect(extractTemplateKeyFromFolder('assets/profile')).toBeNull();
  });

  it('memetakan folder ke struktur R2 rapi per tenant sambil menjaga kompatibilitas default-site', () => {
    expect(scopeUploadDirectory('default-site', 'assets/wallpapers')).toBe('assets/wallpapers');
    expect(scopeUploadDirectory('default-site', 'assets/templates/leafthrough/media')).toBe(
      'assets/templates/leafthrough/media'
    );

    expect(scopeUploadDirectory('klien-1', resolveUploadTargetDir('wallpapers', false))).toBe(
      'sites/klien-1/templates/os-desktop/wallpapers'
    );
    expect(scopeUploadDirectory('klien-1', resolveUploadTargetDir('models', false))).toBe(
      'sites/klien-1/templates/spatial-gallery/models'
    );
    expect(
      scopeUploadDirectory('klien-1', resolveUploadTargetDir('assets/templates/leafthrough/media', false))
    ).toBe('sites/klien-1/templates/leafthrough/media');
    expect(
      scopeUploadDirectory(
        'klien-1',
        resolveUploadTargetDir('templates/infinite-canvas/media', false)
      )
    ).toBe('sites/klien-1/templates/infinite-canvas/media');
    expect(scopeUploadDirectory('klien-1', resolveUploadTargetDir('assets/profile', false))).toBe(
      'sites/klien-1/profile'
    );
    expect(scopeUploadDirectory('klien-1', resolveUploadTargetDir('temp', false))).toBe(
      'sites/klien-1/temp'
    );
    expect(scopeUploadDirectory('klien-1', 'unknown-dir')).toBe('sites/klien-1/media');
  });
});
