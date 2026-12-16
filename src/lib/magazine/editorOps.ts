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
  type MagazineStack,
  type MagazineStackAlign,
  type MagazineStackDirection,
  type MagazineTheme,
} from '@/types/magazine';

export interface MagazineThemePreset {
  id: string;
  name: string;
  tagline: string;
  theme: MagazineTheme;
}

export const MAGAZINE_THEME_PRESETS: readonly MagazineThemePreset[] = [
  {
    id: 'minimal-brutalism',
    name: 'Minimal Brutalism',
    tagline: 'Putih bersih, tinta pekat, aksen kobalt',
    theme: {
      presetId: 'minimal-brutalism',
      ink: '#0D0D10',
      paper: '#FFFFFF',
      accent: '#1E45FB',
      headingFont: '"Helvetica Neue", Arial, sans-serif',
      bodyFont: 'system-ui, -apple-system, sans-serif',
    },
  },
  {
    id: 'editorial-paper',
    name: 'Kertas Editorial',
    tagline: 'Kertas hangat klasik bergaya majalah cetak',
    theme: {
      presetId: 'editorial-paper',
      ink: '#1c1a17',
      paper: '#f4f0e6',
      accent: '#8a5a2b',
      headingFont: 'Georgia, "Times New Roman", serif',
      bodyFont: '"Helvetica Neue", Arial, sans-serif',
    },
  },
  {
    id: 'studio-dark',
    name: 'Gelap Studio',
    tagline: 'Kanvas hitam arang dengan aksen acid lime',
    theme: {
      presetId: 'studio-dark',
      ink: '#F5F5F3',
      paper: '#121215',
      accent: '#CDF22B',
      headingFont: '"Helvetica Neue", Arial, sans-serif',
      bodyFont: 'system-ui, -apple-system, sans-serif',
    },
  },
  {
    id: 'monochrome',
    name: 'Monokrom Tegas',
    tagline: 'Abu terang netral dan kontras hitam murni',
    theme: {
      presetId: 'monochrome',
      ink: '#111111',
      paper: '#F4F4F5',
      accent: '#111111',
      headingFont: 'Georgia, "Times New Roman", serif',
      bodyFont: 'system-ui, -apple-system, sans-serif',
    },
  },
  {
    id: 'warm-classic',
    name: 'Hangat Klasik',
    tagline: 'Serif penuh dengan aksen terakota',
    theme: {
      presetId: 'warm-classic',
      ink: '#2C221E',
      paper: '#FBF5EB',
      accent: '#B4432C',
      headingFont: 'Georgia, "Times New Roman", serif',
      bodyFont: 'Georgia, "Times New Roman", serif',
    },
  },
] as const;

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
  existingBlocks: MagazineBlock[],
  theme?: MagazineTheme
): MagazineBlock {
  const id = makeUid('blk');
  const z = highestZ(existingBlocks) + 10;
  const offset = (existingBlocks.length % 5) * 16;
  const ink = theme?.ink || '#1c1a17';
  const headingFont = theme?.headingFont || 'Georgia, "Times New Roman", serif';
  const bodyFont = theme?.bodyFont || '"Helvetica Neue", Arial, sans-serif';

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
          fontFamily: headingFont,
          fontSize: 44,
          fontWeight: 700,
          lineHeight: 1.05,
          color: ink,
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
          fontFamily: bodyFont,
          fontSize: 16,
          lineHeight: 1.6,
          color: ink,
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
          fontFamily: headingFont,
          fontSize: 24,
          lineHeight: 1.4,
          color: ink,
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
          fontFamily: bodyFont,
          color: ink,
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
          fontFamily: bodyFont,
          fontSize: 16,
          lineHeight: 1.7,
          color: ink,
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
        style: { background: ink },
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
        style: { background: theme?.accent || '#a9b79a', radius: 12 },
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

  const stackIdMap = new Map<string, string>();
  const clonedStacks = source.stacks?.map((stack) => {
    const newStackId = makeUid('stk');
    stackIdMap.set(stack.id, newStackId);
    return { ...structuredClone(stack), id: newStackId };
  });

  const clone: MagazinePage = {
    ...structuredClone(source),
    id: makeUid('page'),
    role: 'inner',
    ...(clonedStacks && clonedStacks.length > 0 ? { stacks: clonedStacks } : {}),
    blocks: source.blocks.map((block) => ({
      ...structuredClone(block),
      id: makeUid('blk'),
      ...(block.stackId && stackIdMap.has(block.stackId)
        ? { stackId: stackIdMap.get(block.stackId) }
        : {}),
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

  const block = createDefaultBlock(type, targetPage.blocks, doc.theme);
  return {
    doc: updatePage(doc, pageId, (page) => ({
      ...page,
      blocks: [...page.blocks, block],
    })),
    blockId: block.id,
  };
}

/** Estimasi tinggi minimum blok teks saat berada di dalam Stack agar tidak bertumpuk. */
function autoFitStackBlockHeight(block: MagazineBlock): MagazineBlock {
  if (block.type !== 'text' && block.type !== 'heading' && block.type !== 'quote') {
    return block;
  }
  const text = block.content.text ?? '';
  const defaultSize = block.type === 'heading' ? 44 : block.type === 'quote' ? 24 : 16;
  const fontSize = block.style.fontSize ?? defaultSize;
  const defaultLh = block.type === 'heading' ? 1.1 : block.type === 'quote' ? 1.4 : 1.6;
  const lineHeight = block.style.lineHeight ?? defaultLh;
  const usableW = Math.max(40, block.type === 'quote' ? block.w - 22 : block.w);
  const charsPerLine = Math.max(6, Math.floor(usableW / Math.max(4, fontSize * 0.54)));

  const paragraphs = text.split('\n');
  let lineCount = 0;
  for (const para of paragraphs) {
    lineCount += Math.max(1, Math.ceil(para.length / charsPerLine));
  }
  const neededH = Math.ceil(lineCount * fontSize * lineHeight + 6);
  if (neededH <= block.h) return block;
  return clampBlockBounds({ ...block, h: neededH });
}

/** Susun ulang posisi blok untuk seluruh Stack aktif di satu halaman. */
export function reflowPageStacks(page: MagazinePage): MagazinePage {
  if (!page.stacks || page.stacks.length === 0) return page;

  const activeStacks: MagazineStack[] = [];
  const nextBlocksMap = new Map<string, MagazineBlock>();
  page.blocks.forEach((b) => nextBlocksMap.set(b.id, b));

  for (const stack of page.stacks) {
    const members = page.blocks
      .filter((b) => b.stackId === stack.id)
      .map((b) => nextBlocksMap.get(b.id) ?? b);

    if (members.length < 2) {
      for (const m of members) {
        const { stackId: _removed, ...clean } = m;
        nextBlocksMap.set(m.id, clean);
      }
      continue;
    }

    activeStacks.push(stack);
    const sorted = [...members].sort((a, b) =>
      stack.direction === 'vertical' ? a.y - b.y || a.x - b.x : a.x - b.x || a.y - b.y
    );

    const anchorX = sorted[0].x;
    const anchorY = sorted[0].y;
    const align: MagazineStackAlign = stack.align ?? 'start';

    if (stack.direction === 'vertical') {
      const fitted = sorted.map(autoFitStackBlockHeight);
      const maxW = Math.max(...fitted.map((b) => b.w));
      let cursorY = anchorY;
      for (const member of fitted) {
        const alignedX =
          align === 'center'
            ? anchorX + Math.round((maxW - member.w) / 2)
            : align === 'end'
              ? anchorX + (maxW - member.w)
              : anchorX;
        const placed = clampBlockBounds({
          ...member,
          x: alignedX,
          y: cursorY,
        });
        nextBlocksMap.set(placed.id, placed);
        cursorY = placed.y + placed.h + stack.gap;
      }
    } else {
      const maxH = Math.max(...sorted.map((b) => b.h));
      let cursorX = anchorX;
      for (const member of sorted) {
        const alignedY =
          align === 'center'
            ? anchorY + Math.round((maxH - member.h) / 2)
            : align === 'end'
              ? anchorY + (maxH - member.h)
              : anchorY;
        const placed = clampBlockBounds({
          ...member,
          x: cursorX,
          y: alignedY,
        });
        nextBlocksMap.set(placed.id, placed);
        cursorX = placed.x + placed.w + stack.gap;
      }
    }
  }

  const { stacks: _prevStacks, ...pageBase } = page;
  const updatedBlocks = page.blocks.map((b) => nextBlocksMap.get(b.id) ?? b);
  return activeStacks.length > 0
    ? { ...pageBase, blocks: updatedBlocks, stacks: activeStacks }
    : { ...pageBase, blocks: updatedBlocks };
}

export function updateBlockOnPage(
  doc: MagazineDoc,
  pageId: string,
  blockId: string,
  updater: (block: MagazineBlock) => MagazineBlock,
  options?: { skipStackReflow?: boolean }
): MagazineDoc {
  return updatePage(doc, pageId, (page) => {
    let touchedStack = false;
    const nextBlocks = page.blocks.map((block) => {
      if (block.id !== blockId) return block;
      const updated = updater(block);
      if (block.stackId || updated.stackId) touchedStack = true;
      return updated;
    });
    const nextPage = { ...page, blocks: nextBlocks };
    return touchedStack && !options?.skipStackReflow ? reflowPageStacks(nextPage) : nextPage;
  });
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
  return deleteBlocksFromPage(doc, pageId, [blockId]);
}

export function deleteBlocksFromPage(
  doc: MagazineDoc,
  pageId: string,
  blockIds: string[]
): MagazineDoc {
  if (blockIds.length === 0) return doc;
  const idSet = new Set(blockIds);
  return updatePage(doc, pageId, (page) =>
    reflowPageStacks({
      ...page,
      blocks: page.blocks.filter((block) => !idSet.has(block.id)),
    })
  );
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

  const { stackId: _detachedStackId, ...sourceWithoutStack } = structuredClone(source);
  const copy: MagazineBlock = clampBlockBounds({
    ...sourceWithoutStack,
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

/** Buat grup Stack (Auto-Layout) dari 2+ blok di halaman yang sama. */
export function createStackFromBlocks(
  doc: MagazineDoc,
  pageId: string,
  blockIds: string[],
  direction: MagazineStackDirection = 'vertical',
  gap = 16
): { doc: MagazineDoc; stackId: string | null } {
  const uniqueIds = Array.from(new Set(blockIds));
  if (uniqueIds.length < 2) return { doc, stackId: null };

  const targetPage = doc.pages.find((p) => p.id === pageId);
  if (!targetPage) return { doc, stackId: null };

  const matched = targetPage.blocks.filter((b) => uniqueIds.includes(b.id));
  if (matched.length < 2) return { doc, stackId: null };

  const stackId = makeUid('stk');
  const nextStack: MagazineStack = {
    id: stackId,
    direction,
    gap: Math.round(clamp(gap, 0, 120)),
    align: 'start',
  };
  const idSet = new Set(matched.map((b) => b.id));

  const nextDoc = updatePage(doc, pageId, (page) =>
    reflowPageStacks({
      ...page,
      stacks: [...(page.stacks ?? []), nextStack],
      blocks: page.blocks.map((b) => (idSet.has(b.id) ? { ...b, stackId } : b)),
    })
  );

  return { doc: nextDoc, stackId };
}

/** Perbarui pengaturan arah, jarak (gap), atau perataan sebuah Stack. */
export function updateStackOnPage(
  doc: MagazineDoc,
  pageId: string,
  stackId: string,
  patch: Partial<Omit<MagazineStack, 'id'>>
): MagazineDoc {
  return updatePage(doc, pageId, (page) => {
    if (!page.stacks?.some((s) => s.id === stackId)) return page;
    const nextStacks = page.stacks.map((s) =>
      s.id === stackId
        ? {
            ...s,
            ...patch,
            gap:
              typeof patch.gap === 'number'
                ? Math.round(clamp(patch.gap, 0, 120))
                : s.gap,
          }
        : s
    );
    return reflowPageStacks({ ...page, stacks: nextStacks });
  });
}

/** Lepas grup Stack tanpa mengubah posisi terakhir blok-blok di dalamnya. */
export function ungroupStackOnPage(
  doc: MagazineDoc,
  pageId: string,
  stackId: string
): MagazineDoc {
  return updatePage(doc, pageId, (page) => {
    const remainingStacks = (page.stacks ?? []).filter((s) => s.id !== stackId);
    const { stacks: _old, ...pageBase } = page;
    const cleanedBlocks = page.blocks.map((block) => {
      if (block.stackId !== stackId) return block;
      const { stackId: _removed, ...rest } = block;
      return rest;
    });
    return remainingStacks.length > 0
      ? { ...pageBase, blocks: cleanedBlocks, stacks: remainingStacks }
      : { ...pageBase, blocks: cleanedBlocks };
  });
}

export type BlockAlignMode = 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom';

/** Ratakan 2+ blok berdasarkan bounding box gabungan blok yang dipilih. */
export function alignBlocksOnPage(
  doc: MagazineDoc,
  pageId: string,
  blockIds: string[],
  mode: BlockAlignMode
): MagazineDoc {
  const idSet = new Set(blockIds);
  if (idSet.size < 2) return doc;

  return updatePage(doc, pageId, (page) => {
    const selected = page.blocks.filter((b) => idSet.has(b.id));
    if (selected.length < 2) return page;

    const minX = Math.min(...selected.map((b) => b.x));
    const maxX = Math.max(...selected.map((b) => b.x + b.w));
    const minY = Math.min(...selected.map((b) => b.y));
    const maxY = Math.max(...selected.map((b) => b.y + b.h));
    const centerX = (minX + maxX) / 2;
    const middleY = (minY + maxY) / 2;

    return {
      ...page,
      blocks: page.blocks.map((block) => {
        if (!idSet.has(block.id)) return block;
        let nextX = block.x;
        let nextY = block.y;
        if (mode === 'left') nextX = minX;
        else if (mode === 'center') nextX = Math.round(centerX - block.w / 2);
        else if (mode === 'right') nextX = maxX - block.w;
        else if (mode === 'top') nextY = minY;
        else if (mode === 'middle') nextY = Math.round(middleY - block.h / 2);
        else if (mode === 'bottom') nextY = maxY - block.h;
        return clampBlockBounds({ ...block, x: nextX, y: nextY });
      }),
    };
  });
}

/** Sebar jarak celah antar-blok secara merata pada sumbu horizontal atau vertikal. */
export function distributeBlocksOnPage(
  doc: MagazineDoc,
  pageId: string,
  blockIds: string[],
  axis: 'horizontal' | 'vertical'
): MagazineDoc {
  const idSet = new Set(blockIds);
  if (idSet.size < 3) return doc;

  return updatePage(doc, pageId, (page) => {
    const selected = page.blocks.filter((b) => idSet.has(b.id));
    if (selected.length < 3) return page;

    const sorted = [...selected].sort((a, b) =>
      axis === 'horizontal' ? a.x - b.x : a.y - b.y
    );

    const posMap = new Map<string, { x: number; y: number }>();

    if (axis === 'horizontal') {
      const start = sorted[0].x;
      const end = sorted[sorted.length - 1].x + sorted[sorted.length - 1].w;
      const totalWidth = sorted.reduce((acc, b) => acc + b.w, 0);
      const gap = (end - start - totalWidth) / (sorted.length - 1);
      let cursor = start;
      for (const b of sorted) {
        posMap.set(b.id, { x: Math.round(cursor), y: b.y });
        cursor += b.w + gap;
      }
    } else {
      const start = sorted[0].y;
      const end = sorted[sorted.length - 1].y + sorted[sorted.length - 1].h;
      const totalHeight = sorted.reduce((acc, b) => acc + b.h, 0);
      const gap = (end - start - totalHeight) / (sorted.length - 1);
      let cursor = start;
      for (const b of sorted) {
        posMap.set(b.id, { x: b.x, y: Math.round(cursor) });
        cursor += b.h + gap;
      }
    }

    return {
      ...page,
      blocks: page.blocks.map((block) => {
        const nextPos = posMap.get(block.id);
        if (!nextPos) return block;
        return clampBlockBounds({ ...block, ...nextPos });
      }),
    };
  });
}

/** Geser banyak blok sekaligus dengan delta (dx, dy) dan clamp grup agar proporsi relatif terjaga. */
export function moveBlocksOnPage(
  doc: MagazineDoc,
  pageId: string,
  blockIds: string[],
  dx: number,
  dy: number
): MagazineDoc {
  const idSet = new Set(blockIds);
  if (idSet.size === 0 || (dx === 0 && dy === 0)) return doc;

  return updatePage(doc, pageId, (page) => {
    const selected = page.blocks.filter((b) => idSet.has(b.id));
    if (selected.length === 0) return page;

    const minX = Math.min(...selected.map((b) => b.x));
    const maxX = Math.max(...selected.map((b) => b.x + b.w));
    const minY = Math.min(...selected.map((b) => b.y));
    const maxY = Math.max(...selected.map((b) => b.y + b.h));

    const safeDx = clamp(dx, -minX, MAGAZINE_PAGE_WIDTH - maxX);
    const safeDy = clamp(dy, -minY, MAGAZINE_PAGE_HEIGHT - maxY);

    return {
      ...page,
      blocks: page.blocks.map((block) =>
        idSet.has(block.id)
          ? clampBlockBounds({
              ...block,
              x: Math.round(block.x + safeDx),
              y: Math.round(block.y + safeDy),
            })
          : block
      ),
    };
  });
}

/** Terapkan preset tema global sekali klik ke seluruh dokumen (warna kertas, tinta, aksen, & font). */
export function applyThemePresetToDoc(doc: MagazineDoc, presetId: string): MagazineDoc {
  const preset = MAGAZINE_THEME_PRESETS.find((item) => item.id === presetId);
  if (!preset) return doc;

  const prevPaper = doc.theme.paper.toLowerCase();
  const prevAccent = doc.theme.accent.toLowerCase();
  const nextTheme: MagazineTheme = { ...preset.theme };

  const pages = doc.pages.map((page) => {
    let nextBackground = page.background;
    if (
      page.background?.kind === 'solid' &&
      (!page.background.value || page.background.value.toLowerCase() === prevPaper)
    ) {
      nextBackground = { kind: 'solid', value: nextTheme.paper };
    }

    const nextBlocks = page.blocks.map((block) => {
      if (block.type === 'heading' || block.type === 'quote') {
        return {
          ...block,
          style: {
            ...block.style,
            color: nextTheme.ink,
            fontFamily: nextTheme.headingFont || block.style.fontFamily,
          },
        };
      }
      if (block.type === 'text' || block.type === 'project' || block.type === 'contact') {
        return {
          ...block,
          style: {
            ...block.style,
            color: nextTheme.ink,
            fontFamily: nextTheme.bodyFont || block.style.fontFamily,
          },
        };
      }
      if (block.type === 'divider') {
        return {
          ...block,
          style: {
            ...block.style,
            background: nextTheme.ink,
          },
        };
      }
      if (
        block.type === 'shape' &&
        block.style.background &&
        block.style.background.toLowerCase() === prevAccent
      ) {
        return {
          ...block,
          style: {
            ...block.style,
            background: nextTheme.accent,
          },
        };
      }
      return block;
    });

    return {
      ...page,
      background: nextBackground,
      blocks: nextBlocks,
    };
  });

  return {
    ...doc,
    theme: nextTheme,
    pages,
  };
}
