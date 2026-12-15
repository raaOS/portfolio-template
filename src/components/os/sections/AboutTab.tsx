'use client';

import React from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import { localizeText } from '@/lib/i18n/contentLocalization';
import type { AboutData } from '@/types/about';

interface AboutTabProps {
  aboutData: AboutData | null | undefined;
}

export const AboutTab = ({ aboutData }: AboutTabProps) => {
  const { locale } = useLanguage();
  const title = aboutData?.hero?.title
    ? localizeText(aboutData.hero.title, locale)
    : locale === 'en'
      ? 'About Me'
      : 'Tentang Saya';
  const bioContent = aboutData?.professional?.bio?.content?.trim();

  return (
    <div className="animate-in fade-in slide-in-from-bottom-2 min-w-0 space-y-6 duration-300">
      <div>
        <h1 className="about-heading mb-2 break-words text-2xl font-bold text-black">
          {title}
        </h1>
        {bioContent ? (
          <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-gray-600">
            {localizeText(bioContent, locale)}
          </p>
        ) : (
          <p className="text-sm italic text-gray-500">
            {locale === 'en' ? 'No biography added yet.' : 'Belum ada bio yang ditambahkan.'}
          </p>
        )}
      </div>

      {/* Hard Skills moved to Skillset tab */}
    </div>
  );
};
