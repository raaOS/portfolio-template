'use client';

import React from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import { localizeWorkExperience } from '@/lib/i18n/contentLocalization';
import type { ExperienceData } from '@/types/experience';

interface CVTabProps {
  experienceData: ExperienceData | null | undefined;
}

export const CVTab = ({ experienceData }: CVTabProps) => {
  const { locale } = useLanguage();
  const workExperience = (experienceData?.workExperience ?? []).filter(
    (job) => job.isActive !== false
  );

  return (
    <div className="animate-in fade-in slide-in-from-bottom-2 min-w-0 space-y-6 duration-500">
      <h1 className="about-heading break-words text-xl font-bold tracking-tight text-gray-900">
        Curriculum Vitae
      </h1>
      <div className="cv-grid">
        {workExperience.length > 0 ? (
          workExperience.map((rawJob, idx) => {
            const job = localizeWorkExperience(rawJob, locale);
            return (
              <article
                key={rawJob.id || idx}
                className="cv-card group flex min-w-0 flex-col rounded-2xl border border-gray-100 bg-gray-50/30 p-5 transition-all duration-300 hover:border-black/10 hover:bg-white"
              >
                <div className="flex items-start gap-3">
                  {rawJob.imageUrl?.trim() && (
                    <img
                      src={rawJob.imageUrl}
                      alt={job.company}
                      className="mt-0.5 h-10 w-10 shrink-0 rounded-lg border border-gray-200/80 bg-white object-cover"
                    />
                  )}
                  <div className="flex min-w-0 flex-1 flex-col">
                    <h3 className="break-words text-base font-semibold tracking-tight text-gray-900">
                      {job.position}
                    </h3>
                    <div className="mt-0.5 break-words text-[15px] text-gray-800">{job.company}</div>
                    <div className="mt-0.5 break-words text-sm text-gray-500">
                      {job.year} {job.duration && <><span className="mx-1">-</span> {job.duration}</>}
                    </div>
                  </div>
                </div>
                <div className="mt-4 pt-2">
                  <ul className="space-y-2.5">
                    {job.description.map((desc, dIdx) => (
                      <li
                        key={dIdx}
                        className="break-words text-left text-[14px] leading-relaxed text-gray-600/90"
                      >
                        {desc}
                      </li>
                    ))}
                  </ul>
                </div>
              </article>
            );
          })
        ) : (
          <p className="italic text-gray-500">
            {locale === 'en' ? 'No experience data found.' : 'Belum ada data pengalaman kerja.'}
          </p>
        )}
      </div>
    </div>
  );
};
