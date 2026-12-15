'use client';

import React from 'react';
import HomeOSWrapper from '@/components/home/HomeOSWrapper';
import type { ExperienceData } from '@/types/experience';
import type { TemplateRendererProps } from '@/types/template';

export default function OSDesktopRenderer({
  data,
  suppressIntro,
}: TemplateRendererProps & { suppressIntro?: boolean }) {
  const { site, about, projects, experiences, events, hardSkills, testimonials, contact, lastUpdated } = data;

  const experienceData = {
    workExperience: experiences || [],
    events: events || [],
    lastUpdated: lastUpdated || new Date().toISOString(),
  } as unknown as ExperienceData;

  const hardSkillsData = {
    skills: hardSkills || [],
    lastUpdated: lastUpdated || new Date().toISOString(),
  };

  const testimonialsData = {
    testimonials: testimonials || [],
    lastUpdated: lastUpdated || new Date().toISOString(),
  };

  return (
    <main
      id="main-content"
      role="main"
      aria-label="macOS Desktop Simulator"
      className="relative h-screen w-full overflow-hidden bg-[#050505]"
    >
      <HomeOSWrapper
        suppressIntro={suppressIntro}
        siteId={site.id}
        aboutData={about}
        experienceData={experienceData}
        hardSkillsData={hardSkillsData}
        projects={projects || []}
        testimonialsData={testimonialsData}
        contactData={contact}
      />
    </main>
  );
}
