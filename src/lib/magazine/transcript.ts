import {
  MAGAZINE_PAGE_HEIGHT,
  MAGAZINE_PAGE_WIDTH,
  type MagazineBlock,
  type MagazineBlockAction,
  type MagazineBlockHover,
  type MagazineContactBinding,
  type MagazineDoc,
  type MagazinePage,
  type MagazineProjectBinding,
  type MagazineSection,
} from '@/types/magazine';

/** Hash ringan deterministik (FNV-1a) untuk memicu re-rasterisasi 3D saat isi/tema/master berubah. */
export function computeMagazineRevisionKey(doc: MagazineDoc): string {
  const payload = JSON.stringify({
    theme: doc.theme,
    master: doc.master ?? null,
    pages: doc.pages,
  });
  let hash = 0x811c9dc5;
  for (let i = 0; i < payload.length; i += 1) {
    hash ^= payload.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return `${doc.pages.length}:${(hash >>> 0).toString(36)}`;
}

export interface TranscriptEntry {
  blockId: string;
  kind: 'heading' | 'text' | 'quote' | 'image' | 'project' | 'contact';
  text: string;
  imageUrl?: string;
  alt?: string;
  action?: MagazineBlockAction;
}

export interface PageTranscript {
  pageId: string;
  pageNumber: number;
  role: MagazinePage['role'];
  section?: MagazineSection;
  label: string;
  entries: TranscriptEntry[];
  /** Teks ringkas untuk atribut `alt` & `text` pada engine LeafThrough. */
  plainText: string;
  alt: string;
}

export interface MagazineHotspotSpec {
  key: string;
  pageIndex: number;
  blockId: string;
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  subtitle?: string;
  action?: MagazineBlockAction;
  hover?: MagazineBlockHover;
}

export interface RenderedHotspot extends MagazineHotspotSpec {
  left: number;
  top: number;
  width: number;
  height: number;
}

function sortReadingOrder(blocks: MagazineBlock[]): MagazineBlock[] {
  return [...blocks].sort((a, b) => a.y - b.y || a.x - b.x || a.z - b.z);
}

/**
 * Bangun transkrip satu halaman dari blok (urut y lalu x).
 * Dipakai untuk aksesibilitas engine LeafThrough serta Mode Baca Teks.
 */
export function buildPageTranscript(
  page: MagazinePage,
  pageNumber: number,
  projectMap: Record<string, MagazineProjectBinding>,
  contact?: MagazineContactBinding
): PageTranscript {
  const ordered = sortReadingOrder(page.blocks);
  const entries: TranscriptEntry[] = [];

  for (const block of ordered) {
    if (block.type === 'heading' || block.type === 'text' || block.type === 'quote') {
      const text = block.content.text?.trim();
      if (text) {
        entries.push({
          blockId: block.id,
          kind: block.type,
          text,
          action: block.action,
        });
      }
      continue;
    }

    if (block.type === 'image' && block.content.mediaUrl) {
      const alt = block.content.alt?.trim() || block.content.text?.trim() || 'Gambar halaman';
      entries.push({
        blockId: block.id,
        kind: 'image',
        text: alt,
        imageUrl: block.content.mediaUrl,
        alt,
        action: block.action,
      });
      continue;
    }

    if (block.type === 'project' && block.content.projectId) {
      const project = projectMap[block.content.projectId];
      if (project) {
        const meta = [project.client, project.year].filter(Boolean).join(' · ');
        const summary = meta ? `${project.title} (${meta})` : project.title;
        entries.push({
          blockId: block.id,
          kind: 'project',
          text: summary,
          imageUrl: project.coverUrl,
          alt: project.title,
          action: block.action ?? { kind: 'project', value: project.id },
        });
      }
      continue;
    }

    if (block.type === 'contact') {
      const lines = [
        contact?.email,
        contact?.phone,
        contact?.whatsapp,
        contact?.address,
      ].filter((line): line is string => Boolean(line && line.trim()));
      if (lines.length > 0) {
        entries.push({
          blockId: block.id,
          kind: 'contact',
          text: lines.join(' · '),
        });
      }
    }
  }

  const label =
    page.role === 'cover'
      ? `Halaman ${pageNumber} — Cover`
      : page.role === 'back'
        ? `Halaman ${pageNumber} — Back Cover`
        : page.section
          ? `Halaman ${pageNumber} — ${page.section}`
          : `Halaman ${pageNumber}`;

  const plainText = entries.map((e) => e.text).join('\n');
  const firstHeading = entries.find((e) => e.kind === 'heading' || e.kind === 'project');
  const alt = firstHeading ? `${label}: ${firstHeading.text}` : label;

  return {
    pageId: page.id,
    pageNumber,
    role: page.role,
    section: page.section,
    label,
    entries,
    plainText,
    alt,
  };
}

export function buildDocumentTranscripts(
  doc: MagazineDoc,
  projectMap: Record<string, MagazineProjectBinding>,
  contact?: MagazineContactBinding
): PageTranscript[] {
  return doc.pages.map((page, index) =>
    buildPageTranscript(page, index + 1, projectMap, contact)
  );
}

/** Peta section → indeks halaman pertama yang memiliki section tersebut. */
export function buildSectionAnchors(
  doc: MagazineDoc
): Partial<Record<MagazineSection, number>> {
  const anchors: Partial<Record<MagazineSection, number>> = {};
  doc.pages.forEach((page, index) => {
    if (page.section && anchors[page.section] === undefined) {
      anchors[page.section] = index;
    }
  });
  return anchors;
}

/**
 * Kumpulkan daftar hotspot yang valid per halaman.
 * Blok `project` otomatis membuka drawer karya terkait bila belum punya aksi lain.
 */
export function buildHotspotSpecs(
  doc: MagazineDoc,
  projectMap: Record<string, MagazineProjectBinding>
): Map<number, MagazineHotspotSpec[]> {
  const byPage = new Map<number, MagazineHotspotSpec[]>();

  doc.pages.forEach((page, pageIndex) => {
    const list: MagazineHotspotSpec[] = [];

    for (const block of page.blocks) {
      let action = block.action;
      const hover = block.hover && block.hover !== 'none' ? block.hover : undefined;
      let label = '';
      let subtitle: string | undefined;

      if (block.type === 'project') {
        const project = block.content.projectId
          ? projectMap[block.content.projectId]
          : undefined;
        if (!project) continue;
        action = action ?? { kind: 'project', value: project.id };
        label = project.title;
        subtitle = [project.client, project.year].filter(Boolean).join(' · ') || project.description;
      } else if (action) {
        if (action.kind === 'project') {
          const targetId = action.value || block.content.projectId;
          const project = targetId ? projectMap[targetId] : undefined;
          if (!project) continue;
          action = { kind: 'project', value: project.id };
          label = project.title;
          subtitle = 'Buka cerita karya';
        } else if (action.kind === 'url' && action.value) {
          if (!/^https?:\/\//i.test(action.value)) continue;
          label = block.content.text?.trim() || action.value;
          subtitle = 'Buka tautan';
        } else if (action.kind === 'email' && action.value) {
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(action.value)) continue;
          label = block.content.text?.trim() || action.value;
          subtitle = 'Kirim email';
        } else if (action.kind === 'page' && typeof action.value === 'number') {
          if (action.value < 1 || action.value > doc.pages.length) continue;
          label = block.content.text?.trim() || `Halaman ${action.value}`;
          subtitle = `Lompat ke halaman ${action.value}`;
        } else if (action.kind === 'copy-email' && action.value) {
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(action.value)) continue;
          label = block.content.text?.trim() || action.value;
          subtitle = 'Salin alamat email';
        } else {
          action = undefined;
        }
      }

      if (!action && !hover) {
        continue;
      }

      list.push({
        key: `${pageIndex}:${block.id}`,
        pageIndex,
        blockId: block.id,
        x: block.x,
        y: block.y,
        w: block.w,
        h: block.h,
        label,
        subtitle,
        action,
        hover,
      });
    }

    if (list.length > 0) {
      byPage.set(pageIndex, list);
    }
  });

  return byPage;
}

/**
 * Proyeksi hotspot dari koordinat halaman 744×1024 ke koordinat kotak
 * `[data-leafthrough-hit-area]` pada layout spread (slot 0 = kiri, slot 1 = kanan).
 */
export function projectHotspotsToSpread(params: {
  visiblePages: number[];
  specsByPage: Map<number, MagazineHotspotSpec[]>;
  hitRect: { left: number; top: number; width: number; height: number };
  wrapRect: { left: number; top: number };
}): RenderedHotspot[] {
  const { visiblePages, specsByPage, hitRect, wrapRect } = params;
  if (hitRect.width <= 0 || hitRect.height <= 0) return [];

  const half = visiblePages.length > 1 ? hitRect.width / 2 : hitRect.width;
  const result: RenderedHotspot[] = [];

  visiblePages.forEach((pageIndex, slot) => {
    const specs = specsByPage.get(pageIndex);
    if (!specs?.length) return;
    const originX = hitRect.left - wrapRect.left + slot * half;
    const originY = hitRect.top - wrapRect.top;

    for (const spec of specs) {
      result.push({
        ...spec,
        left: originX + (spec.x / MAGAZINE_PAGE_WIDTH) * half,
        top: originY + (spec.y / MAGAZINE_PAGE_HEIGHT) * hitRect.height,
        width: (spec.w / MAGAZINE_PAGE_WIDTH) * half,
        height: (spec.h / MAGAZINE_PAGE_HEIGHT) * hitRect.height,
      });
    }
  });

  return result;
}

/** Hit-test titik klik terhadap daftar hotspot terproyeksi (atas ke bawah). */
export function hitTestHotspot(
  hotspots: RenderedHotspot[],
  localX: number,
  localY: number
): RenderedHotspot | null {
  for (let i = hotspots.length - 1; i >= 0; i -= 1) {
    const h = hotspots[i];
    if (
      localX >= h.left &&
      localX <= h.left + h.width &&
      localY >= h.top &&
      localY <= h.top + h.height
    ) {
      return h;
    }
  }
  return null;
}
