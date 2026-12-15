import React from 'react';
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { LanguageProvider } from '@/contexts/LanguageContext';
import { AboutTab } from '../AboutTab';
import { CVTab } from '../CVTab';
import type { AboutData } from '@/types/about';
import type { ExperienceData } from '@/types/experience';

describe('AboutTab & CVTab (T-062)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('CVTab menampilkan empty state saat workExperience array kosong [] (bukan kosong diam)', () => {
    const emptyExperience: ExperienceData = {
      statistics: { years: '0', projects: '0', designTools: '0', clientSatisfaction: '0%' },
      workExperience: [],
      events: [],
      lastUpdated: '',
    };

    render(
      <LanguageProvider>
        <CVTab experienceData={emptyExperience} />
      </LanguageProvider>
    );

    expect(screen.getByText('Belum ada data pengalaman kerja.')).toBeInTheDocument();
  });

  it('CVTab merender daftar pengalaman saat workExperience terisi', () => {
    const exp: ExperienceData = {
      statistics: { years: '1', projects: '1', designTools: '1', clientSatisfaction: '100%' },
      workExperience: [
        {
          id: 'e1',
          position: 'Product Designer',
          company: 'Studio Kita',
          year: '2025',
          duration: '1 tahun',
          description: ['Merancang sistem desain.'],
          imageUrl: '',
        },
      ],
      events: [],
      lastUpdated: '',
    };

    render(
      <LanguageProvider>
        <CVTab experienceData={exp} />
      </LanguageProvider>
    );

    expect(screen.getByText('Product Designer')).toBeInTheDocument();
    expect(screen.getByText('Studio Kita')).toBeInTheDocument();
  });

  it('AboutTab tidak menampilkan "Memuat..." ketika bio kosong dan menampilkan empty state jujur', () => {
    const emptyAbout = {
      hero: { title: 'Desainer Produk', backgroundTrail: [] },
      professional: { motto: { badge: '', quote: '' }, bio: { content: '' } },
      lastUpdated: '',
    } as unknown as AboutData;

    render(
      <LanguageProvider>
        <AboutTab aboutData={emptyAbout} />
      </LanguageProvider>
    );

    expect(screen.getByText('Desainer Produk')).toBeInTheDocument();
    expect(screen.queryByText(/Memuat/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Loading/i)).not.toBeInTheDocument();
    expect(screen.getByText('Belum ada bio yang ditambahkan.')).toBeInTheDocument();
  });
});
