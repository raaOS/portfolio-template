import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, cleanup, fireEvent } from '@testing-library/react';
import { CanvasAboutModal } from '@/components/templates/infinite-canvas/components/CanvasAboutModal';
import ProfessionalSectionForm from '@/app/workspace/content/components/ProfessionalSectionForm';
import { updateAboutSchema } from '@/lib/validations/adminCrud';
import type { AboutData } from '@/types/about';

const baseAbout: AboutData = {
  hero: {
    title: 'Portfolio',
    backgroundTrail: ['/r2/assets/old-poster.png'],
    availability: { status: 'available', text: 'Available for new jobs' },
  },
  professional: {
    motto: { badge: 'Work Motto', quote: 'Design is the hook.' },
    bio: { content: 'Bio text' },
    contacts: { email: 'a@b.com', whatsapp: '', linkedin: '' },
  },
  softSkills: { texts: [], descriptions: [] },
  designPhilosophy: { heading: 'Design Thinking', subheading: '', workflowSteps: [] },
  lastUpdated: '2026-12-16T00:00:00.000Z',
};

describe('Infinite Canvas — Foto Profil (PNG/JPEG/GIF/Video), Nama & Peran', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('CanvasAboutModal merender <video> saat avatarUrl berformat MP4/WebM', () => {
    const about: AboutData = {
      ...baseAbout,
      hero: {
        ...baseAbout.hero,
        name: 'Ramos Studio',
        role: 'Visual Designer',
        avatarUrl: '/r2/assets/media/profile-loop.mp4',
      },
    };
    const { container } = render(
      <CanvasAboutModal open onClose={vi.fn()} about={about} locale="en" />
    );

    const video = container.querySelector('video');
    expect(video).not.toBeNull();
    expect(video?.getAttribute('src')).toBe('/r2/assets/media/profile-loop.mp4');
    expect(container.textContent).toContain('Ramos Studio');
    expect(container.textContent).toContain('Visual Designer');
  });

  it('CanvasAboutModal merender <img> untuk GIF/PNG/JPEG dan tampilkan inisial saat avatarUrl dikosongkan', () => {
    const aboutGif: AboutData = {
      ...baseAbout,
      hero: { ...baseAbout.hero, name: 'Ramos', avatarUrl: '/r2/assets/media/me.gif' },
    };
    const { container, rerender } = render(
      <CanvasAboutModal open onClose={vi.fn()} about={aboutGif} locale="en" />
    );
    expect(container.querySelector('img')?.getAttribute('src')).toBe('/r2/assets/media/me.gif');
    expect(container.querySelector('video')).toBeNull();

    // Saat user menghapus foto (avatarUrl: ''), jangan fallback ke backgroundTrail lama
    const aboutCleared: AboutData = {
      ...baseAbout,
      hero: { ...baseAbout.hero, name: 'Ramos', avatarUrl: '' },
    };
    rerender(<CanvasAboutModal open onClose={vi.fn()} about={aboutCleared} locale="en" />);
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('video')).toBeNull();
  });

  it('ProfessionalSectionForm hanya menampilkan Identitas & Foto Profil saat canvasMode=true', () => {
    const onUpdate = vi.fn();
    const { container, unmount } = render(
      <ProfessionalSectionForm
        data={baseAbout.professional}
        heroData={baseAbout.hero}
        onUpdate={onUpdate}
      />
    );
    expect(container.querySelector('#canvas-profile-avatar-input')).toBeNull();
    unmount();

    const { container: canvasContainer } = render(
      <ProfessionalSectionForm
        data={baseAbout.professional}
        heroData={{ ...baseAbout.hero, name: 'Ramos', role: 'Art Director', avatarUrl: '/r2/me.png' }}
        onUpdate={onUpdate}
        canvasMode
      />
    );
    const input = canvasContainer.querySelector('#canvas-profile-avatar-input');
    expect(input).not.toBeNull();
    expect(input?.getAttribute('accept')).toContain('image/png');
    expect(input?.getAttribute('accept')).toContain('image/jpeg');
    expect(input?.getAttribute('accept')).toContain('image/gif');
    expect(input?.getAttribute('accept')).toContain('video/mp4');
    expect(input?.getAttribute('accept')).toContain('video/webm');

    fireEvent.submit(canvasContainer.querySelector('form')!);
    expect(onUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        hero: expect.objectContaining({
          name: 'Ramos',
          role: 'Art Director',
          avatarUrl: '/r2/me.png',
        }),
      })
    );
  });

  it('updateAboutSchema memvalidasi hero.name, hero.role, dan menolak URL avatar berbahaya', () => {
    expect(
      updateAboutSchema.safeParse({
        hero: { name: 'Ramos', role: 'Designer', avatarUrl: '/r2/assets/media/a.mp4' },
      }).success
    ).toBe(true);
    expect(
      updateAboutSchema.safeParse({
        hero: { avatarUrl: '' },
      }).success
    ).toBe(true);
    expect(
      updateAboutSchema.safeParse({
        hero: { avatarUrl: 'javascript:alert(1)' },
      }).success
    ).toBe(false);
  });
});
