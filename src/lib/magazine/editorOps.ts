import {
  MAGAZINE_MARGIN,
  MAGAZINE_MAX_BLOCKS_PER_PAGE,
  MAGAZINE_MAX_PAGES,
  MAGAZINE_MIN_BLOCK_SIZE,
  MAGAZINE_MIN_PAGES,
  MAGAZINE_PAGE_HEIGHT,
  MAGAZINE_PAGE_WIDTH,
  type MagazineBlock,
  type MagazineBlockType,
  type MagazineDoc,
  type MagazinePage,
} from '@/types/magazine';

function makeUid(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function highestZ(blocks: MagazineBlock[]): number {
  return blocks.reduce((max, block) => Math.max(max, block.z), 0);
}

/** Buat blok baru dengan ukuran, gaya, dan posisi default yang rapi. */
export function createDefaultBlock(
  type: MagazineBlockType,
  existingBlocks: MagazineBlock[]
): MagazineBlock {
  const id = makeUid('blk');
  const z = highestZ(existingBlocks) + 10;
  const offset = (existingBlocks.length % 5) * 16;

  switch (type) {
    case 'heading':
      return {
        id,
        type,
        x: MAGAZINE_MARGIN,
        y: 120 + offset,
        w: 520,
        h: 96,
        z,
        style: {
          fontFamily: 'Georgia, "Times New Roman", serif',
          fontSize: 44,
          fontWeight: 700,
          lineHeight: 1.05,
          color: '#1c1a17',
        },
        content: { text: 'Judul Bagian' },
      };
    case 'text':
      return {
        id,
        type,
        x: MAGAZINE_MARGIN,
        y: 236 + offset,
        w: 440,
        h: 120,
        z,
        style: {
          fontFamily: '"Helvetica Neue", Arial, sans-serif',
          fontSize: 16,
          lineHeight: 1.6,
          color: '#2b2722',
        },
        content: { text: 'Tulis paragraf atau catatan editorial di sini.' },
      };
    case 'quote':
      return {
        id,
        type,
        x: MAGAZINE_MARGIN,
        y: 280 + offset,
        w: 480,
        h: 110,
        z,
        style: {
          fontFamily: 'Georgia, "Times New Roman", serif',
          fontSize: 24,
          lineHeight: 1.4,
          color: '#1c1a17',
        },
        content: { text: 'Kutipan singkat yang memberi jeda visual pada halaman.' },
      };
    case 'image':
      return {
        id,
        type,
        x: MAGAZINE_MARGIN + offset,
        y: 180 + offset,
        w: 320,
        h: 240,
        z,
        style: { fit: 'contain', radius: 4 },
        content: {},
      };
    case 'project':
      return {
        id,
        type,
        x: MAGAZINE_MARGIN + offset,
        y: 180 + offset,
        w: 288,
        h: 340,
        z,
        style: {
          fontFamily: '"Helvetica Neue", Arial, sans-serif',
          color: '#1c1a17',
        },
        content: {},
      };
    case 'contact':
      return {
        id,
        type,
        x: MAGAZINE_MARGIN,
        y: 300 + offset,
        w: 420,
        h: 180,
        z,
        style: {
          fontFamily: '"Helvetica Neue", Arial, sans-serif',
          fontSize: 16,
          lineHeight: 1.7,
          color: '#1c1a17',
        },
        content: {},
      };
    case 'divider':
      return {
        id,
        type,
        x: MAGAZINE_MARGIN,
        y: 420 + offset,
        w: 160,
        h: 4,
        z,
        style: { background: '#1c1a17' },
        content: {},
      };
    case 'shape':
      return {
        id,
        type,
        x: MAGAZINE_MARGIN + offset,
        y: 260 + offset,
        w: 180,
        h: 180,
        z,
        style: { background: '#a9b79a', radius: 12 },
        content: {},
      };
  }
}

function makeBlankInnerPage(): MagazinePage {
  return {
    id: makeUid('page'),
    role: 'inner',
    background: { kind: 'paper' },
    blocks: [],
  };
}

/** Hitung posisi sisip aman agar cover (index 0) & back cover (terakhir) tetap terkunci. */
function clampInsertIndex(pages: MagazinePage[], afterPageIndex: number): number {
  const minPos = 1;
  const maxPos = Math.max(1, pages.length - 1);
  return clamp(afterPageIndex + 1, minPos, maxPos);
}

/** Tambah 2 halaman kosong setelah spread aktif (maks 24 halaman). */
export function insertSpreadPages(doc: MagazineDoc, afterPageIndex: number): MagazineDoc {
  if (doc.pages.length + 2 > MAGAZINE_MAX_PAGES) return doc;
  const insertAt = clampInsertIndex(doc.pages, afterPageIndex);
  const nextPages = [...doc.pages];
  nextPages.splice(insertAt, 0, makeBlankInnerPage(), makeBlankInnerPage());
  return { ...doc, pages: nextPages };
}

/** Sisip 1 halaman kosong (maks 24 halaman). Draft boleh ganjil. */
export function insertSinglePage(doc: MagazineDoc, afterPageIndex: number): MagazineDoc {
  if (doc.pages.length + 1 > MAGAZINE_MAX_PAGES) return doc;
  const insertAt = clampInsertIndex(doc.pages, afterPageIndex);
  const nextPages = [...doc.pages];
  nextPages.splice(insertAt, 0, makeBlankInnerPage());
  return { ...doc, pages: nextPages };
}

/** Duplikat halaman isi (cover/back cover tidak diduplikat). */
export function duplicatePage(doc: MagazineDoc, pageIndex: number): MagazineDoc {
  if (doc.pages.length + 1 > MAGAZINE_MAX_PAGES) return doc;
  const source = doc.pages[pageIndex];
  if (!source || source.role !== 'inner') return doc;

  const clone: MagazinePage = {
    ...structuredClone(source),
    id: makeUid('page'),
    role: 'inner',
    blocks: source.blocks.map((block) => ({
      ...structuredClone(block),
      id: makeUid('blk'),
    })),
  };
  const nextPages = [...doc.pages];
  nextPages.splice(pageIndex + 1, 0, clone);
  return { ...doc, pages: nextPages };
}

/** Hapus 1 halaman isi (cover/back cover terkunci; min 2 halaman). */
export function deletePage(doc: MagazineDoc, pageIndex: number): MagazineDoc {
  if (doc.pages.length <= MAGAZINE_MIN_PAGES) return doc;
  const target = doc.pages[pageIndex];
  if (!target || target.role !== 'inner') return doc;

  return {
    ...doc,
    pages: doc.pages.filter((_, index) => index !== pageIndex),
  };
}

/** Pindahkan halaman isi di antara index `1 .. length - 2`. */
export function reorderPage(
  doc: MagazineDoc,
  fromIndex: number,
  toIndex: number
): MagazineDoc {
  const maxInner = doc.pages.length - 2;
  if (fromIndex < 1 || fromIndex > maxInner) return doc;
  if (toIndex < 1 || toIndex > maxInner || fromIndex === toIndex) return doc;

  const nextPages = [...doc.pages];
  const [moved] = nextPages.splice(fromIndex, 1);
  nextPages.splice(toIndex, 0, moved);
  return { ...doc, pages: nextPages };
}

/**
 * Tombol Rapikan: jika jumlah halaman ganjil, hapus halaman kosong terakhir
 * (bila ada halaman isi kosong) atau tambah 1 halaman kosong sebelum back cover.
 */
export function tidyOddPages(doc: MagazineDoc): MagazineDoc {
  if (doc.pages.length % 2 === 0) return doc;

  // Prioritaskan tambah 1 halaman kosong agar karya user tidak hilang;
  // hanya hapus halaman kosong bila sudah mentok batas (tidak mungkin ganjil di 24).
  if (doc.pages.length + 1 <= MAGAZINE_MAX_PAGES) {
    const insertAt = Math.max(1, doc.pages.length - 1);
    const nextPages = [...doc.pages];
    nextPages.splice(insertAt, 0, makeBlankInnerPage());
    return { ...doc, pages: nextPages };
  }

  for (let i = doc.pages.length - 2; i >= 1; i -= 1) {
    if (doc.pages[i].role === 'inner' && doc.pages[i].blocks.length === 0) {
      return deletePage(doc, i);
    }
  }
  return doc;
}

export function updatePage(
  doc: MagazineDoc,
  pageId: string,
  updater: (page: MagazinePage) => MagazinePage
): MagazineDoc {
  return {
    ...doc,
    pages: doc.pages.map((page) => (page.id === pageId ? updater(page) : page)),
  };
}

export function addBlockToPage(
  doc: MagazineDoc,
  pageId: string,
  type: MagazineBlockType
): { doc: MagazineDoc; blockId: string | null } {
  const targetPage = doc.pages.find((page) => page.id === pageId);
  if (!targetPage || targetPage.blocks.length >= MAGAZINE_MAX_BLOCKS_PER_PAGE) {
    return { doc, blockId: null };
  }

  const block = createDefaultBlock(type, targetPage.blocks);
  return {
    doc: updatePage(doc, pageId, (page) => ({
      ...page,
      blocks: [...page.blocks, block],
    })),
    blockId: block.id,
  };
}

export function updateBlockOnPage(
  doc: MagazineDoc,
  pageId: string,
  blockId: string,
  updater: (block: MagazineBlock) => MagazineBlock
): MagazineDoc {
  return updatePage(doc, pageId, (page) => ({
    ...page,
    blocks: page.blocks.map((block) => (block.id === blockId ? updater(block) : block)),
  }));
}

export function clampBlockBounds(block: MagazineBlock): MagazineBlock {
  const maxX = MAGAZINE_PAGE_WIDTH - MAGAZINE_MIN_BLOCK_SIZE;
  const maxY = MAGAZINE_PAGE_HEIGHT - MAGAZINE_MIN_BLOCK_SIZE;
  const x = Math.round(clamp(block.x, 0, maxX));
  const y = Math.round(clamp(block.y, 0, maxY));
  const w = Math.round(clamp(block.w, MAGAZINE_MIN_BLOCK_SIZE, MAGAZINE_PAGE_WIDTH - x));
  const h = Math.round(clamp(block.h, MAGAZINE_MIN_BLOCK_SIZE, MAGAZINE_PAGE_HEIGHT - y));
  return { ...block, x, y, w, h };
}

export function deleteBlockFromPage(
  doc: MagazineDoc,
  pageId: string,
  blockId: string
): MagazineDoc {
  return updatePage(doc, pageId, (page) => ({
    ...page,
    blocks: page.blocks.filter((block) => block.id !== blockId),
  }));
}

export function duplicateBlockOnPage(
  doc: MagazineDoc,
  pageId: string,
  blockId: string
): { doc: MagazineDoc; blockId: string | null } {
  const page = doc.pages.find((p) => p.id === pageId);
  if (!page || page.blocks.length >= MAGAZINE_MAX_BLOCKS_PER_PAGE) {
    return { doc, blockId: null };
  }
  const source = page.blocks.find((b) => b.id === blockId);
  if (!source) return { doc, blockId: null };

  const copy: MagazineBlock = clampBlockBounds({
    ...structuredClone(source),
    id: makeUid('blk'),
    x: source.x + 16,
    y: source.y + 16,
    z: highestZ(page.blocks) + 10,
  });

  return {
    doc: updatePage(doc, pageId, (p) => ({
      ...p,
      blocks: [...p.blocks, copy],
    })),
    blockId: copy.id,
  };
}

export type LayerDirection = 'up' | 'down' | 'front' | 'back';

/**
 * Ubah urutan layer blok dan normalisasi `z` (10, 20, 30...) agar LayerList
 * dan urutan render di canvas selalu identik.
 */
export function reorderBlockLayer(
  doc: MagazineDoc,
  pageId: string,
  blockId: string,
  direction: LayerDirection
): MagazineDoc {
  return updatePage(doc, pageId, (page) => {
    const ordered = page.blocks
      .map((block, index) => ({ block, index }))
      .sort((a, b) => a.block.z - b.block.z || a.index - b.index)
      .map((entry) => entry.block);

    const currentIdx = ordered.findIndex((b) => b.id === blockId);
    if (currentIdx === -1) return page;

    let targetIdx = currentIdx;
    if (direction === 'up') targetIdx = Math.min(ordered.length - 1, currentIdx + 1);
    else if (direction === 'down') targetIdx = Math.max(0, currentIdx - 1);
    else if (direction === 'front') targetIdx = ordered.length - 1;
    else if (direction === 'back') targetIdx = 0;

    if (targetIdx === currentIdx) return page;

    const [item] = ordered.splice(currentIdx, 1);
    ordered.splice(targetIdx, 0, item);

    const zMap = new Map<string, number>();
    ordered.forEach((b, idx) => zMap.set(b.id, (idx + 1) * 10));

    return {
      ...page,
      blocks: page.blocks.map((b) => ({ ...b, z: zMap.get(b.id) ?? b.z })),
    };
  });
}
