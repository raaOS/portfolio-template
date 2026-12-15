import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '@/contexts/LanguageContext';
import SpatialGalleryRenderer from '../SpatialGalleryRenderer';

const sceneState = vi.hoisted(() => ({
  shouldThrow: false,
  lastProps: null as null | {
    tubeScrollTarget: { current: number };
    tubeSpinVelocity: { current: number };
    baseSpeedRef: { current: number };
    prefersReducedMotion?: boolean;
  },
}));

vi.mock('../SpatialScene', () => {
  function MockSpatialScene(props: {
    tubeScrollTarget: { current: number };
    tubeSpinVelocity: { current: number };
    baseSpeedRef: { current: number };
    prefersReducedMotion?: boolean;
    onReady: () => void;
  }) {
    sceneState.lastProps = props;
    if (sceneState.shouldThrow) {
      throw new Error('WebGL context lost');
    }
    React.useEffect(() => {
      props.onReady();
    }, [props]);
    return <div data-testid="mock-spatial-scene" />;
  }
  return { default: MockSpatialScene };
});

vi.mock('@/components/shared/HelloIntro', () => ({
  HelloIntro: ({ ready }: { ready?: boolean }) => (
    <div data-testid="hello-intro" data-ready={String(Boolean(ready))} />
  ),
}));

vi.mock('../SpatialInfoOverlay', () => ({
  default: () => <div data-testid="spatial-info-overlay" />,
}));

vi.mock('../SpatialProjectModal', () => ({
  SpatialProjectModal: ({
    project,
    onClose,
  }: {
    project: { id: string; title: string };
    onClose: () => void;
  }) => (
    <div role="dialog" data-testid="spatial-project-modal" aria-label={`Detail project ${project.title}`}>
      <span>{project.title}</span>
      <button type="button" onClick={onClose}>
        Tutup
      </button>
    </div>
  ),
}));

describe('SpatialGalleryRenderer', () => {
  beforeEach(() => {
    sceneState.shouldThrow = false;
    sceneState.lastProps = null;
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('T-056: tanpa requestIdleCallback, kanvas dimuat lewat rAF cepat tanpa menunggu 20 detik', async () => {
    const originalIdle = window.requestIdleCallback;
    // Simulasikan Safari/iOS tanpa requestIdleCallback
    (window as unknown as { requestIdleCallback?: unknown }).requestIdleCallback = undefined;

    const rafSpy = vi.fn((cb: FrameRequestCallback) => {
      return window.setTimeout(() => cb(16), 0);
    });
    const cancelRafSpy = vi.fn((id: number) => {
      window.clearTimeout(id);
    });
    vi.stubGlobal('requestAnimationFrame', rafSpy);
    vi.stubGlobal('cancelAnimationFrame', cancelRafSpy);

    const { container } = render(
      <LanguageProvider>
        <SpatialGalleryRenderer />
      </LanguageProvider>
    );

    expect(container.querySelector('#main-content')).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByTestId('mock-spatial-scene')).toBeInTheDocument();
    });
    expect(rafSpy).toHaveBeenCalled();

    (window as unknown as { requestIdleCallback?: unknown }).requestIdleCallback = originalIdle;
  });

  it('T-056: drag pointer/touch vertikal memutar tabung dan pointerCancel menghentikan drag', async () => {
    const { container } = render(
      <LanguageProvider>
        <SpatialGalleryRenderer />
      </LanguageProvider>
    );

    const main = container.querySelector('#main-content') as HTMLElement;
    fireEvent.pointerDown(main, { pointerId: 1, pointerType: 'touch', clientY: 200 });

    await waitFor(() => {
      expect(sceneState.lastProps).not.toBeNull();
    });

    fireEvent.pointerMove(main, { pointerId: 1, pointerType: 'touch', clientX: 50, clientY: 140 });
    expect(sceneState.lastProps!.tubeScrollTarget.current).toBeGreaterThan(0);
    expect(sceneState.lastProps!.tubeSpinVelocity.current).toBeGreaterThan(0);

    const prevTarget = sceneState.lastProps!.tubeScrollTarget.current;
    fireEvent.pointerCancel(main, { pointerId: 1, pointerType: 'touch' });
    fireEvent.pointerMove(main, { pointerId: 1, pointerType: 'touch', clientX: 50, clientY: 80 });
    expect(sceneState.lastProps!.tubeScrollTarget.current).toBe(prevTarget);
  });

  it('T-057: ErrorBoundary menangkap crash WebGL dan prefers-reduced-motion menghentikan auto-spin', async () => {
    vi.stubGlobal(
      'matchMedia',
      vi.fn().mockImplementation((query: string) => ({
        matches: query.includes('prefers-reduced-motion'),
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }))
    );

    const { container, rerender } = render(
      <LanguageProvider>
        <SpatialGalleryRenderer />
      </LanguageProvider>
    );

    const main = container.querySelector('#main-content') as HTMLElement;
    fireEvent.pointerDown(main, { pointerId: 2, pointerType: 'mouse', button: 0, clientY: 100 });

    await waitFor(() => {
      expect(sceneState.lastProps).not.toBeNull();
    });
    expect(sceneState.lastProps!.baseSpeedRef.current).toBe(0);
    expect(sceneState.lastProps!.prefersReducedMotion).toBe(true);

    // Simulasikan throw di SpatialScene
    sceneState.shouldThrow = true;
    rerender(
      <LanguageProvider>
        <SpatialGalleryRenderer suppressIntro />
      </LanguageProvider>
    );

    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeInTheDocument();
    });
    expect(container.querySelector('[data-preview-loading]')).not.toBeInTheDocument();
  });

  it('T-058: menyediakan nav daftar proyek sr-only focus-within:not-sr-only yang membuka modal proyek saat dipilih via keyboard', () => {
    const data = {
      site: {
        id: 'site-1',
        slug: 'site-1',
        title: 'Studio Uji',
        activeTemplateKey: 'spatial-gallery',
      },
      about: {
        hero: { title: 'Studio Uji', backgroundTrail: [] },
        professional: {
          motto: { badge: '', quote: '' },
          bio: { content: '' },
        },
        softSkills: {},
        lastUpdated: '2026-01-01T00:00:00.000Z',
      },
      projects: [
        { id: 'p-1', title: 'Proyek Alpha', slug: 'proyek-alpha', cover: '/a.jpg', gallery: [] },
        { id: 'p-2', title: 'Proyek Beta', slug: 'proyek-beta', cover: '/b.jpg', gallery: [] },
      ],
      experiences: [],
      events: [],
      hardSkills: [],
      contact: {
        email: '',
        whatsapp: '',
        location: '',
        availability: '',
        info: { email: '', whatsapp: '', location: '', availability: '' },
        socials: {},
        social: { instagram: '', linkedin: '', behance: '' },
        lastUpdated: '2026-01-01T00:00:00.000Z',
      },
      testimonials: [],
      lastUpdated: '2026-01-01T00:00:00.000Z',
    };

    render(
      <LanguageProvider>
        <SpatialGalleryRenderer data={data as never} />
      </LanguageProvider>
    );

    const nav = screen.getByRole('navigation', { name: 'Daftar proyek' });
    expect(nav.className).toContain('sr-only');
    expect(nav.className).toContain('focus-within:not-sr-only');

    const btnBeta = screen.getByRole('button', { name: 'Proyek Beta' });
    fireEvent.click(btnBeta);

    const modal = screen.getByTestId('spatial-project-modal');
    expect(modal).toBeInTheDocument();
    expect(modal).toHaveAttribute('aria-label', 'Detail project Proyek Beta');
  });
});
