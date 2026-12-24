import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useProjectForm } from './useProjectForm';
import type { Project } from '@/types/projects';

function createProject(overrides: Partial<Project> = {}): Project {
  return {
    id: 'project-1',
    title: 'Existing Project',
    slug: 'existing-project',
    client: 'Client',
    year: 2026,
    tags: ['branding'],
    cover: '/r2/assets/projects/cover.jpg',
    autoplay: true,
    muted: true,
    loop: true,
    playsInline: true,
    coverWidth: 1200,
    coverHeight: 800,
    description: 'Existing project description',
    order: 1,
    status: 'published',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-02T00:00:00.000Z',
    ...overrides,
  };
}

describe('useProjectForm', () => {
  it('hydrates flat gallery items when editing an existing project', () => {
    const project = createProject({
      galleryItems: [
        { kind: 'image', src: '/r2/assets/projects/item-a.jpg', isActive: false },
        { kind: 'video', src: '/r2/assets/projects/item-b.mp4' },
      ],
    });

    const { result } = renderHook(() => useProjectForm(project));

    expect(result.current.formData.galleryItems).toEqual([
      { kind: 'image', src: '/r2/assets/projects/item-a.jpg', isActive: false },
      { kind: 'video', src: '/r2/assets/projects/item-b.mp4', isActive: true },
    ]);

    let submitData: ReturnType<typeof result.current.getSubmitData> = null;
    act(() => {
      submitData = result.current.getSubmitData();
    });
    if (!submitData) throw new Error('Expected submit data');
    const data = submitData as NonNullable<ReturnType<typeof result.current.getSubmitData>>;

    expect(data.gallery).toEqual([
      '/r2/assets/projects/item-a.jpg',
      '/r2/assets/projects/item-b.mp4',
    ]);
    expect(data.galleryItems).toEqual(result.current.formData.galleryItems);
  });

  it('converts legacy gallery URLs into editable gallery items', () => {
    const project = createProject({
      gallery: ['/r2/assets/projects/legacy-a.jpg', '/r2/assets/projects/legacy-b.mp4'],
    });

    const { result } = renderHook(() => useProjectForm(project));

    expect(result.current.formData.galleryItems).toEqual([
      { kind: 'image', src: '/r2/assets/projects/legacy-a.jpg', isActive: true },
      { kind: 'video', src: '/r2/assets/projects/legacy-b.mp4', isActive: true },
    ]);

    let submitData: ReturnType<typeof result.current.getSubmitData> = null;
    act(() => {
      submitData = result.current.getSubmitData();
    });
    if (!submitData) throw new Error('Expected submit data');
    const data = submitData as NonNullable<ReturnType<typeof result.current.getSubmitData>>;

    expect(data.gallery).toEqual([
      '/r2/assets/projects/legacy-a.jpg',
      '/r2/assets/projects/legacy-b.mp4',
    ]);
  });

  it('defaults new showcase to empty software, zero initial comments, and tracks dirty state', () => {
    const { result } = renderHook(() => useProjectForm());

    expect(result.current.formData.software).toEqual([]);
    expect(result.current.formData.initialCommentCount).toBe(0);
    expect(result.current.formData.status).toBe('published');
    expect(result.current.isDirty).toBe(false);

    act(() => {
      result.current.updateField('title', 'Showcase Baru');
    });
    expect(result.current.isDirty).toBe(true);

    act(() => {
      result.current.updateField('title', '');
    });
    expect(result.current.isDirty).toBe(false);
  });

  it('validates required fields in Bahasa Indonesia and supports draft submit override', () => {
    const { result } = renderHook(() => useProjectForm());

    let submitData: ReturnType<typeof result.current.getSubmitData> = null;
    act(() => {
      submitData = result.current.getSubmitData('draft');
    });
    expect(submitData).toBeNull();
    expect(result.current.errors.title).toBe('Judul showcase wajib diisi');
    expect(result.current.errors.client).toBe('Nama klien wajib diisi');

    act(() => {
      result.current.updateField('title', 'Brand Refresh');
      result.current.updateField('client', 'Studio Kita');
      result.current.updateField('description', 'Pembaruan identitas visual dan panduan desain.');
      result.current.updateField('cover', '/r2/assets/projects/brand.jpg');
    });

    act(() => {
      submitData = result.current.getSubmitData('draft');
    });
    if (!submitData) throw new Error('Expected valid submit payload');
    const payload = submitData as NonNullable<ReturnType<typeof result.current.getSubmitData>>;
    expect(payload.status).toBe('draft');
    expect(payload.initialCommentCount).toBe(0);
  });
});
