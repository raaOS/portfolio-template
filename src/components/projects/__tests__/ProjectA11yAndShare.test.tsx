import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '@/contexts/LanguageContext';
import ProjectCardPinterest from '../ProjectCardPinterest';
import { ProjectInteractionBar } from '../project-detail/components/ProjectInteractionBar';
import ProjectDetailTwoColumn from '../ProjectDetailTwoColumn';
import type { Project } from '@/types/projects';

vi.mock('next/navigation', () => ({
  usePathname: () => '/',
  useRouter: () => ({ push: vi.fn(), back: vi.fn() }),
}));

vi.mock('next-view-transitions', () => ({
  Link: ({ children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a {...props}>{children}</a>
  ),
}));

vi.mock('@/components/shared/Media', () => ({
  default: ({ alt }: { alt?: string }) => <img src="/cover.jpg" alt={alt || ''} />,
}));

vi.mock('@/components/ui/ShareSheet', () => ({
  default: ({ isOpen, url, title }: { isOpen: boolean; url: string; title: string }) =>
    isOpen ? (
      <div data-testid="share-sheet" data-url={url} data-title={title} />
    ) : null,
}));

vi.mock('../project-detail/hooks', () => ({
  useProjectDetail: () => ({
    comments: [],
    setComments: vi.fn(),
    isProjectLiked: false,
    metrics: { likes: 0, shares: 0 },
    isLikePending: false,
    translations: null,
    translateLoading: false,
    activeGalleryGroup: null,
    setActiveGalleryGroup: vi.fn(),
    activeNarrativeTab: 'context',
    setActiveNarrativeTab: vi.fn(),
    handleProjectLike: vi.fn(),
    handleProjectShare: vi.fn(),
    translateAll: vi.fn(),
  }),
}));

vi.mock('../project-detail/components/ProjectComments', () => ({
  ProjectComments: () => <div data-testid="project-comments" />,
  default: () => <div data-testid="project-comments" />,
}));

const MOCK_PROJECT = {
  id: 'p1',
  title: 'Karya Interaktif',
  slug: 'karya-interaktif',
  tags: ['UI'],
  cover: '/cover.jpg',
  likes: 3,
  shares: 1,
  allowComments: true,
  status: 'published',
  order: 1,
  createdAt: '',
  updatedAt: '',
} as unknown as Project;

describe('Project Components A11y & Share URL (T-065)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      }
    );
  });

  it('ProjectCardPinterest dengan onClick dapat difokus dan diaktifkan via Enter & Space', () => {
    const onClick = vi.fn();
    render(
      <LanguageProvider>
        <ProjectCardPinterest project={MOCK_PROJECT} onClick={onClick} />
      </LanguageProvider>
    );

    const card = screen.getByRole('button', { name: 'Karya Interaktif' });
    expect(card).toHaveAttribute('tabindex', '0');

    fireEvent.keyDown(card, { key: 'Enter' });
    fireEvent.keyDown(card, { key: ' ' });
    expect(onClick).toHaveBeenCalledTimes(2);
  });

  it('ProjectInteractionBar membagikan URL detail proyek (/projects/<slug>) dan tombol translate punya aria-label', () => {
    render(
      <LanguageProvider>
        <ProjectInteractionBar
          isProjectLiked={false}
          metrics={{ likes: 3, shares: 1 }}
          comments={[]}
          translations={null}
          translateLoading={false}
          likePending={false}
          onLike={vi.fn()}
          onShare={vi.fn()}
          onTranslate={vi.fn()}
          onScrollToComments={vi.fn()}
          title="Karya Interaktif"
          projectSlug="karya-interaktif"
        />
      </LanguageProvider>
    );

    expect(screen.getByRole('button', { name: 'Translate with AI' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Share project' }));
    const sheet = screen.getByTestId('share-sheet');
    expect(sheet.getAttribute('data-url')).toContain('/projects/karya-interaktif');
    expect(sheet.getAttribute('data-title')).toBe('Karya Interaktif');
  });

  it('ProjectDetailTwoColumn tombol tutup ulasan memiliki aria-label', async () => {
    render(
      <LanguageProvider>
        <ProjectDetailTwoColumn
          project={MOCK_PROJECT}
          cover={{ kind: 'image', src: '/cover.jpg', alt: 'Cover' }}
          gallery={[]}
          ratio={16 / 9}
          otherProjects={[]}
          isWindowMode={true}
        />
      </LanguageProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: 'View comments' }));
    const closeReviewsBtn = screen.getByRole('button', { name: 'Tutup ulasan' });
    expect(closeReviewsBtn).toBeInTheDocument();
    fireEvent.click(closeReviewsBtn);
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'Tutup ulasan' })).not.toBeInTheDocument();
    });
  });
});
