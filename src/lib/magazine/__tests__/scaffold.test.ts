import { describe, expect, it } from 'vitest';
import { MAGAZINE_MAX_TEXT_LENGTH } from '@/types/magazine';
import { checkPublishable, parseMagazineDoc } from '../schema';
import { createScaffoldDoc, MAGAZINE_SCAFFOLD_PAGE_COUNT } from '../scaffold';

describe('magazine/scaffold', () => {
  it('membuat 4 halaman dengan role dan section sesuai spesifikasi', () => {
    const doc = createScaffoldDoc({ siteName: 'Studio Rupa', year: 2026 });

    expect(doc.pages).toHaveLength(MAGAZINE_SCAFFOLD_PAGE_COUNT);
    expect(doc.pages.map((p) => p.role)).toEqual(['cover', 'inner', 'inner', 'back']);
    expect(doc.pages[1].section).toBe('work');
    expect(doc.pages[2].section).toBe('about');
    expect(doc.pages[3].section).toBe('contact');

    expect(doc.pages[1].blocks).toEqual([]);
    expect(doc.pages[2].blocks).toEqual([]);
  });

  it('menyisipkan nama situs di cover dan blok kontak di back cover', () => {
    const doc = createScaffoldDoc({ siteName: 'Karsa Desain', year: 2026 });
    const titleBlock = doc.pages[0].blocks.find((b) => b.id === 'block-cover-title');
    const contactBlock = doc.pages[3].blocks.find((b) => b.type === 'contact');

    expect(titleBlock?.content.text).toBe('Karsa Desain');
    expect(contactBlock).toBeDefined();
    expect(contactBlock?.content).toEqual({});
  });

  it('memakai fallback "Portfolio" saat siteName kosong dan memotong teks terlalu panjang', () => {
    const fallbackDoc = createScaffoldDoc({ siteName: '   ', year: 2026 });
    const titleFallback = fallbackDoc.pages[0].blocks.find((b) => b.id === 'block-cover-title');
    expect(titleFallback?.content.text).toBe('Portfolio');

    const longName = 'X'.repeat(MAGAZINE_MAX_TEXT_LENGTH + 50);
    const longDoc = createScaffoldDoc({ siteName: longName, year: 2026 });
    const titleLong = longDoc.pages[0].blocks.find((b) => b.id === 'block-cover-title');
    expect(titleLong?.content.text).toHaveLength(MAGAZINE_MAX_TEXT_LENGTH);
  });

  it('scaffold selalu lolos validasi schema dan checkPublishable', () => {
    const doc = createScaffoldDoc({ siteName: 'Studio Uji', year: 2026 });
    expect(() => parseMagazineDoc(doc)).not.toThrow();
    expect(checkPublishable(doc).ok).toBe(true);
  });
});
