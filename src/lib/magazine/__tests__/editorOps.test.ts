import { describe, expect, it } from 'vitest';
import { MAGAZINE_MAX_PAGES, MAGAZINE_MIN_PAGES } from '@/types/magazine';
import {
  addBlockToPage,
  deleteBlockFromPage,
  deletePage,
  duplicateBlockOnPage,
  duplicatePage,
  insertSinglePage,
  insertSpreadPages,
  reorderBlockLayer,
  reorderPage,
  tidyOddPages,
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
});
