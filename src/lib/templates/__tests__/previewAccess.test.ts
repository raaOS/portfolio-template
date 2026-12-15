import { beforeEach, describe, expect, it, vi } from 'vitest';

const { isStorefrontMock, isOwnerModeMock, queryD1Mock, hasAccessMock } = vi.hoisted(() => ({
  isStorefrontMock: vi.fn(),
  isOwnerModeMock: vi.fn(),
  queryD1Mock: vi.fn(),
  hasAccessMock: vi.fn(),
}));

vi.mock('@/lib/storefront', () => ({
  isStorefrontDeployment: isStorefrontMock,
}));

vi.mock('@/lib/ownerMode', () => ({
  isOwnerMode: isOwnerModeMock,
}));

vi.mock('@/crud/shared/db/connection', () => ({
  queryD1: queryD1Mock,
}));

vi.mock('@/lib/services/templateEntitlementsService', () => ({
  templateEntitlementsService: { hasAccess: hasAccessMock },
}));

import {
  canEditTemplate,
  canRenderPreviewTemplate,
  requireTemplateEditorAccess,
} from '../previewAccess';

describe('canRenderPreviewTemplate', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    isOwnerModeMock.mockReturnValue(false);
  });

  it('selalu mengizinkan di deployment storefront tanpa query D1', async () => {
    isStorefrontMock.mockReturnValue(true);
    await expect(canRenderPreviewTemplate('default-site', 'leafthrough')).resolves.toBe(true);
    expect(queryD1Mock).not.toHaveBeenCalled();
    expect(hasAccessMock).not.toHaveBeenCalled();
  });

  it('mengizinkan di situs klien bila cocok dengan sites.active_template_key', async () => {
    isStorefrontMock.mockReturnValue(false);
    queryD1Mock.mockResolvedValue([{ active_template_key: 'os-desktop' }]);

    await expect(canRenderPreviewTemplate('site-a', 'os-desktop')).resolves.toBe(true);
    expect(hasAccessMock).not.toHaveBeenCalled();
  });

  it('mengizinkan di situs klien bila terdaftar di site_template_entitlements', async () => {
    isStorefrontMock.mockReturnValue(false);
    queryD1Mock.mockResolvedValue([{ active_template_key: 'os-desktop' }]);
    hasAccessMock.mockResolvedValue(true);

    await expect(canRenderPreviewTemplate('site-a', 'infinite-canvas')).resolves.toBe(true);
    expect(hasAccessMock).toHaveBeenCalledWith('site-a', 'infinite-canvas');
  });

  it('menolak di situs klien bila bukan template aktif dan tidak punya entitlement', async () => {
    isStorefrontMock.mockReturnValue(false);
    queryD1Mock.mockResolvedValue([{ active_template_key: 'os-desktop' }]);
    hasAccessMock.mockResolvedValue(false);

    await expect(canRenderPreviewTemplate('site-a', 'spatial-gallery')).resolves.toBe(false);
  });
});

describe('canEditTemplate & requireTemplateEditorAccess', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    isOwnerModeMock.mockReturnValue(false);
    isStorefrontMock.mockReturnValue(false);
  });

  it('mengizinkan di owner mode tanpa query D1', async () => {
    isOwnerModeMock.mockReturnValue(true);

    await expect(canEditTemplate('default-site', 'infinite-canvas')).resolves.toBe(true);
    await expect(requireTemplateEditorAccess('default-site', 'leafthrough')).resolves.toBeNull();
    expect(queryD1Mock).not.toHaveBeenCalled();
  });

  it('mengembalikan 403 di situs klien bila tidak memiliki akses template', async () => {
    queryD1Mock.mockResolvedValue([{ active_template_key: 'os-desktop' }]);
    hasAccessMock.mockResolvedValue(false);

    const denied = await requireTemplateEditorAccess('site-a', 'infinite-canvas');
    expect(denied?.status).toBe(403);
  });

  it('mengizinkan di situs klien bila template aktif atau punya entitlement', async () => {
    queryD1Mock.mockResolvedValue([{ active_template_key: 'os-desktop' }]);
    hasAccessMock.mockResolvedValue(true);

    await expect(requireTemplateEditorAccess('site-a', 'leafthrough')).resolves.toBeNull();
  });
});
