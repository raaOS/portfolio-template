import { describe, expect, it } from 'vitest';
import { MAGAZINE_MAX_PAGES, MAGAZINE_MIN_PAGES } from '@/types/magazine';
import {
  addBlockToPage,
  alignBlocksOnPage,
  applyThemePresetToDoc,
  createStackFromBlocks,
  deleteBlockFromPage,
  deletePage,
  distributeBlocksOnPage,
  duplicateBlockOnPage,
  duplicatePage,
  insertSinglePage,
  insertSpreadPages,
  moveBlocksOnPage,
  reorderBlockLayer,
  reorderPage,
  tidyOddPages,
  ungroupStackOnPage,
  updateBlockOnPage,
  updateStackOnPage,
} from '../editorOps';
import { createScaffoldDoc } from '../scaffold';

describe('magazine/editorOps', () => {
  it('menambah spread (2 hal) dan sisip 1 halaman dengan menjaga cover/back terkunci', () => {
    const doc = createScaffoldDoc({ siteName: 'Studio' });

    const withSpread = insertSpreadPages(doc, 0);
    expect(withSpread.pages).toHaveLength(6);
    expect(withSpread.pages[0].role).toBe('cover');
    expect(withSpread.pages[withSpread.pages.length - 1].role).toBe('back');

    const withSingle = insertSinglePage(withSpread, 1);
    expect(withSingle.pages).toHaveLength(7);
    expect(withSingle.pages[0].role).toBe('cover');
    expect(withSingle.pages[withSingle.pages.length - 1].role).toBe('back');
  });

  it('menghormati batas maks 24 halaman dan min 2 halaman', () => {
    let doc = createScaffoldDoc({ siteName: 'Max' });
    for (let i = 0; i < 12; i += 1) {
      doc = insertSpreadPages(doc, 1);
    }
    expect(doc.pages).toHaveLength(MAGAZINE_MAX_PAGES);
    expect(insertSinglePage(doc, 1).pages).toHaveLength(MAGAZINE_MAX_PAGES);

    let minDoc = createScaffoldDoc({ siteName: 'Min' });
    minDoc = deletePage(minDoc, 1);
    minDoc = deletePage(minDoc, 1);
    expect(minDoc.pages).toHaveLength(MAGAZINE_MIN_PAGES);
    expect(deletePage(minDoc, 0).pages).toHaveLength(MAGAZINE_MIN_PAGES);
    expect(deletePage(minDoc, 1).pages).toHaveLength(MAGAZINE_MIN_PAGES);
  });

  it('duplikat dan urutkan hanya halaman isi (cover/back terkunci)', () => {
    const doc = createScaffoldDoc({ siteName: 'Order' });
    expect(duplicatePage(doc, 0)).toBe(doc);
    expect(duplicatePage(doc, 3)).toBe(doc);

    const dup = duplicatePage(doc, 1);
    expect(dup.pages).toHaveLength(5);
    expect(dup.pages[2].id).not.toBe(dup.pages[1].id);

    const reordered = reorderPage(dup, 1, 3);
    expect(reordered.pages[3].id).toBe(dup.pages[1].id);
    expect(reorderPage(dup, 0, 2)).toBe(dup);
    expect(reorderPage(dup, 4, 2)).toBe(dup);
  });

  it('tidyOddPages merapikan halaman ganjil menjadi genap', () => {
    const doc = createScaffoldDoc({ siteName: 'Tidy' });
    const odd = insertSinglePage(doc, 1);
    expect(odd.pages).toHaveLength(5);

    const tidied = tidyOddPages(odd);
    expect(tidied.pages).toHaveLength(6);
    expect(tidied.pages[tidied.pages.length - 1].role).toBe('back');
    expect(tidyOddPages(tidied)).toBe(tidied);
  });

  it('menambah, duplikat, hapus, dan mengurutkan layer blok dengan z normal', () => {
    const doc = createScaffoldDoc({ siteName: 'Layers' });
    const pageId = doc.pages[1].id;

    const r1 = addBlockToPage(doc, pageId, 'heading');
    const r2 = addBlockToPage(r1.doc, pageId, 'image');
    const r3 = addBlockToPage(r2.doc, pageId, 'project');
    expect(r3.doc.pages[1].blocks).toHaveLength(3);
    expect(r2.doc.pages[1].blocks[1].style.fit).toBe('contain');

    const frontDoc = reorderBlockLayer(r3.doc, pageId, r1.blockId!, 'front');
    const b1 = frontDoc.pages[1].blocks.find((b) => b.id === r1.blockId);
    const b3 = frontDoc.pages[1].blocks.find((b) => b.id === r3.blockId);
    expect(b1!.z).toBeGreaterThan(b3!.z);

    const dupBlock = duplicateBlockOnPage(frontDoc, pageId, r1.blockId!);
    expect(dupBlock.doc.pages[1].blocks).toHaveLength(4);

    const deleted = deleteBlockFromPage(dupBlock.doc, pageId, dupBlock.blockId!);
    expect(deleted.pages[1].blocks).toHaveLength(3);
  });

  it('Stack (Auto-Layout): mengelompokkan blok, menggeser saudara saat teks memanjang, update gap, dan ungroup', () => {
    let doc = createScaffoldDoc({ siteName: 'StackTest' });
    const pageId = doc.pages[1].id;
    doc.pages[1].blocks = [];

    const b1 = addBlockToPage(doc, pageId, 'heading');
    const b2 = addBlockToPage(b1.doc, pageId, 'text');
    doc = b2.doc;

    const stacked = createStackFromBlocks(doc, pageId, [b1.blockId!, b2.blockId!], 'vertical', 20);
    expect(stacked.stackId).toBeTruthy();
    doc = stacked.doc;

    const firstBefore = doc.pages[1].blocks.find((b) => b.id === b1.blockId)!;
    const secondBefore = doc.pages[1].blocks.find((b) => b.id === b2.blockId)!;
    expect(secondBefore.y).toBe(firstBefore.y + firstBefore.h + 20);

    // Tambah banyak baris teks pada blok pertama -> blok kedua otomatis turun tanpa tumpang tindih
    doc = updateBlockOnPage(doc, pageId, b1.blockId!, (prev) => ({
      ...prev,
      content: { text: 'Baris 1\nBaris 2\nBaris 3\nBaris 4\nBaris 5' },
    }));
    const firstAfter = doc.pages[1].blocks.find((b) => b.id === b1.blockId)!;
    const secondAfter = doc.pages[1].blocks.find((b) => b.id === b2.blockId)!;
    expect(firstAfter.h).toBeGreaterThan(firstBefore.h);
    expect(secondAfter.y).toBe(firstAfter.y + firstAfter.h + 20);

    // Ubah gap menjadi 40px
    doc = updateStackOnPage(doc, pageId, stacked.stackId!, { gap: 40 });
    const secondGap40 = doc.pages[1].blocks.find((b) => b.id === b2.blockId)!;
    expect(secondGap40.y).toBe(firstAfter.y + firstAfter.h + 40);

    // Ungroup melepas stackId tapi menjaga posisi terakhir
    doc = ungroupStackOnPage(doc, pageId, stacked.stackId!);
    expect(doc.pages[1].stacks).toBeUndefined();
    const ungroupedSecond = doc.pages[1].blocks.find((b) => b.id === b2.blockId)!;
    expect(ungroupedSecond.stackId).toBeUndefined();
    expect(ungroupedSecond.y).toBe(secondGap40.y);
  });

  it('Multi-select Align, Distribute, Multi-Move, dan Preset Tema Global 1 Klik', () => {
    const doc = createScaffoldDoc({ siteName: 'MultiTest' });
    const pageId = doc.pages[1].id;
    doc.pages[1].blocks = [
      { id: 'a', type: 'shape', x: 50, y: 100, w: 60, h: 60, z: 10, style: {}, content: {} },
      { id: 'b', type: 'shape', x: 200, y: 240, w: 60, h: 60, z: 20, style: {}, content: {} },
      { id: 'c', type: 'shape', x: 410, y: 380, w: 60, h: 60, z: 30, style: {}, content: {} },
    ];

    const alignedLeft = alignBlocksOnPage(doc, pageId, ['a', 'b', 'c'], 'left');
    expect(alignedLeft.pages[1].blocks.map((b) => b.x)).toEqual([50, 50, 50]);

    const distributedX = distributeBlocksOnPage(doc, pageId, ['a', 'b', 'c'], 'horizontal');
    const xs = distributedX.pages[1].blocks.map((b) => b.x);
    expect(xs[1] - (xs[0] + 60)).toBe(xs[2] - (xs[1] + 60));

    const moved = moveBlocksOnPage(alignedLeft, pageId, ['a', 'b'], 25, -10);
    expect(moved.pages[1].blocks[0]).toMatchObject({ x: 75, y: 90 });
    expect(moved.pages[1].blocks[1]).toMatchObject({ x: 75, y: 230 });

    const themed = applyThemePresetToDoc(doc, 'minimal-brutalism');
    expect(themed.theme.presetId).toBe('minimal-brutalism');
    expect(themed.theme.ink).toBe('#0D0D10');
    expect(themed.theme.paper).toBe('#FFFFFF');
    expect(themed.theme.accent).toBe('#1E45FB');
    expect(themed.pages[0].blocks[0].style.color).toBe('#0D0D10');
  });
});
