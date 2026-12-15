import React from 'react';
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '@/contexts/LanguageContext';
import { ToastProvider } from '@/contexts/ToastContext';
import CvPageClient from '../_components/CvPageClient';
import type { AboutData } from '@/types/about';

vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock('@/components/layout/SystemNavFrame', () => ({
  default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

describe('CvPageClient (T-064, T-112)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('mengambil nama, headline, dan bio dari aboutData tanpa hardcode Portfolio Owner / Creative Professional', () => {
    const aboutData = {
      hero: { title: 'Raka Pratama', backgroundTrail: [] },
      professional: {
        motto: { badge: 'Frontend Architect', quote: '' },
        bio: { content: 'Membangun antarmuka cepat dan aksesibel.' },
      },
      lastUpdated: '',
    } as unknown as AboutData;

    const { container } = render(
      <ToastProvider>
        <LanguageProvider>
          <CvPageClient aboutData={aboutData} experienceData={null} hardSkillsData={null} />
        </LanguageProvider>
      </ToastProvider>
    );

    expect(container.querySelector('#main-content')).toBeInTheDocument();
    expect(screen.getAllByText('Raka Pratama').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Frontend Architect').length).toBeGreaterThan(0);
    expect(screen.getByText('Membangun antarmuka cepat dan aksesibel.')).toBeInTheDocument();
    expect(screen.queryByText('Portfolio Owner')).not.toBeInTheDocument();
    expect(screen.queryByText('Creative Professional')).not.toBeInTheDocument();
  });

  it('menampilkan empty state jujur saat aboutData kosong (tanpa bio karangan)', () => {
    render(
      <ToastProvider>
        <LanguageProvider>
          <CvPageClient aboutData={null} experienceData={null} hardSkillsData={null} />
        </LanguageProvider>
      </ToastProvider>
    );

    expect(screen.queryByText('Portfolio Owner')).not.toBeInTheDocument();
    expect(screen.queryByText(/Desainer Grafis senior/i)).not.toBeInTheDocument();
    expect(screen.getByText('Ringkasan profesional belum ditambahkan.')).toBeInTheDocument();
  });
});
