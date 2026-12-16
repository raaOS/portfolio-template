/**
 * Mapper Service: Konversi Raw D1 Data & HomepageData ke PortfolioTemplateData
 * @module
 */

import type { HomepageData } from '@/lib/loaders';
import type {
  PortfolioTemplateData,
  SiteProfileHeader,
} from '@/types/template';

/**
 * Baris tabel `sites` yang dipakai mapper (kontrak minimal — bukan lagi
 * adapter multi-tenant; rute `/[siteSlug]` sudah dihapus).
 */
export interface SiteInfo {
  id: string;
  slug: string;
  name: string;
  status: string;
  active_template_key?: string;
}

export interface SiteRecordWithTemplate extends SiteInfo {
  title?: string;
  active_template_key?: string;
}

export interface DataMapperOptions {
  site: SiteRecordWithTemplate;
  homepageData: HomepageData;
}

/**
 * Memetakan data dari D1 / HomepageLoader menjadi objek PortfolioTemplateData
 * yang siap dikonsumsi oleh seluruh template renderer.
 */
export function mapD1ToTemplateData(options: DataMapperOptions): PortfolioTemplateData {
  const { site, homepageData } = options;

  const siteHeader: SiteProfileHeader = {
    id: site.id,
    slug: site.slug,
    title: site.title || site.name || site.slug,
    description: homepageData.aboutData.hero.title || '',
    avatarUrl:
      homepageData.aboutData.hero.avatarUrl !== undefined
        ? homepageData.aboutData.hero.avatarUrl.trim() || undefined
        : homepageData.aboutData.hero.backgroundTrail?.[0]
          ? typeof homepageData.aboutData.hero.backgroundTrail[0] === 'string'
            ? homepageData.aboutData.hero.backgroundTrail[0]
            : homepageData.aboutData.hero.backgroundTrail[0].src
          : undefined,
    activeTemplateKey: site.active_template_key || 'os-desktop',
  };

  return {
    site: siteHeader,
    about: homepageData.aboutData,
    projects: homepageData.projects || [],
    experiences: homepageData.experienceData.workExperience || [],
    events: homepageData.experienceData.events || [],
    hardSkills: homepageData.hardSkillsData.skills || [],
    contact: homepageData.contactData,
    testimonials: homepageData.testimonialsData.testimonials || [],
    lastUpdated: new Date().toISOString(),
  };
}
