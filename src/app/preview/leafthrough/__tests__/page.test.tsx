import React from 'react';
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  canRenderPreviewTemplate: vi.fn(),
  getPublishedMagazineSafe: vi.fn(),
  loadHomepageData: vi.fn(),
  notFound: vi.fn(() => {
    throw new Error('NEXT_NOT_FOUND');
  }),
}));

vi.mock('next/navigation', () => ({
  notFound: mocks.notFound,
}));

vi.mock('@/lib/templates/previewAccess', () => ({
  canRenderPreviewTemplate: mocks.canRenderPreviewTemplate,
}));

vi.mock('@/lib/services/magazineLayoutService', () => ({
  getPublishedMagazineSafe: mocks.getPublishedMagazineSafe,
}));

vi.mock('@/lib/loaders', () => ({
  loadHomepageData: mocks.loadHomepageData,
}));

vi.mock('@/crud/shared/config', () => ({
  SITE_ID: 'site-test',
}));

vi.mock('@/components/templates/leafthrough/LeafThroughSite', () => ({
  default: (props: {
    doc: { pages: Array<{ id: string }> };
    siteName: string;
    projects: Array<{ id: string }>;
  }) => (
    <div
      data-testid="leafthrough-site"
      data-site-name={props.siteName}
      data-pages={props.doc.pages.length}
      data-projects={props.projects.length}
    />
  ),
}));

import LeafThroughPreviewPage from '../page';

describe('/preview/leafthrough fallback (T-111)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.canRenderPreviewTemplate.mockResolvedValue(true);
    mocks.loadHomepageData.mockResolvedValue({
      aboutData: { hero: { title: 'Studio Karsa' } },
      projects: [{ id: 'p-1' }, { id: 'p-2' }],
      contactData: { email: 'hi@karsa.id' },
    });
  });

  it('memakai LeafThroughSite + createScaffoldDoc saat belum ada majalah published', async () => {
    mocks.getPublishedMagazineSafe.mockResolvedValue(null);

    const element = await LeafThroughPreviewPage();
    render(element as React.ReactElement);

    const site = screen.getByTestId('leafthrough-site');
    expect(site).toHaveAttribute('data-site-name', 'Studio Karsa');
    expect(site).toHaveAttribute('data-pages', '4');
    expect(site).toHaveAttribute('data-projects', '2');
  });
});
