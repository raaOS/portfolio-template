import type { AboutData } from '@/types/about';
import type { ContactData } from '@/types/contact';
import type {
  MagazineContactBinding,
  MagazineProjectBinding,
} from '@/types/magazine';
import type { Project } from '@/types/projects';
import { resolveStorageUrl } from '@/lib/urlResolver';

/**
 * Bangun peta binding proyek dari data CRUD `projects` untuk renderer majalah
 * (editor & publik). Tidak menyalin data ke JSON tata letak.
 */
export function buildMagazineProjectMap(
  projects: Project[]
): Record<string, MagazineProjectBinding> {
  const map: Record<string, MagazineProjectBinding> = {};
  for (const project of projects) {
    map[project.id] = {
      id: project.id,
      title: project.title,
      client: project.client,
      year: project.year,
      coverUrl: project.cover ? resolveStorageUrl(project.cover) : undefined,
      description: project.description,
      visibleTemplates: project.visibleTemplates,
    };
  }
  return map;
}

/**
 * Gabungkan `about.professional.contacts` + `contact.info` menjadi binding
 * kontak tunggal untuk blok `contact`.
 */
export function buildMagazineContactBinding(
  about?: AboutData | null,
  contact?: ContactData | null
): MagazineContactBinding {
  const pro = about?.professional?.contacts;
  const info = contact?.info;
  return {
    email: pro?.email?.trim() || info?.email?.trim() || undefined,
    phone: info?.phone?.trim() || undefined,
    whatsapp: pro?.whatsapp?.trim() || info?.socialMedia?.whatsapp?.trim() || undefined,
    address: info?.address?.trim() || undefined,
  };
}
