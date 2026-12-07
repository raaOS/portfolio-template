import { describe, expect, it } from 'vitest';
import { createScaffoldDoc } from '../scaffold';
import {
  buildHotspotSpecs,
  buildPageTranscript,
  buildSectionAnchors,
  hitTestHotspot,
  projectHotspotsToSpread,
} from '../transcript';
import { MAGAZINE_PAGE_HEIGHT, MAGAZINE_PAGE_WIDTH, type MagazinePage } from '@/types/magazine';

describe('magazine/transcript & hotspots', () => {
  it('mengurutkan transkrip berdasarkan y lalu x dan mengikat project/kontak', () => {
    const page: MagazinePage = {
      id: 'p-1',
      role: 'inner',
      section: 'work',
      blocks: [
        {
          id: 'b-low',
          type: 'text',
          x: 68,
          y: 400,
          w: 300,
          h: 40,
          z: 1,
          style: {},
          content: { text: 'Paragraf bawah' },
        },
        {
          id: 'b-top-right',
          type: 'text',
          x: 400,
          y: 60,
          w: 200,
          h: 40,
          z: 2,
          style: {},
          content: { text: 'Kanan atas' },
        },
        {
          id: 'b-top-left',
          type: 'heading',
          x: 68,
          y: 60,
          w: 240,
          h: 40,
          z: 3,
          style: {},
          content: { text: 'Judul kiri' },
        },
        {
          id: 'b-proj',
          type: 'project',
          x: 68,
          y: 200,
          w: 240,
          h: 160,
          z: 4,
          style: {},
          content: { projectId: 'p1' },
        },
        {
          id: 'b-contact',
          type: 'contact',
          x: 68,
          y: 500,
          w: 300,
          h: 80,
          z: 5,
          style: {},
          content: {},
        },
      ],
    };

    const transcript = buildPageTranscript(
      page,
      2,
      { p1: { id: 'p1', title: 'Karsa', client: 'Studio', year: 2026 } },
      { email: 'hi@studio.id' }
    );

    expect(transcript.entries.map((e) => e.blockId)).toEqual([
      'b-top-left',
      'b-top-right',
      'b-proj',
      'b-low',
      'b-contact',
    ]);
    expect(transcript.plainText).toContain('Karsa (Studio · 2026)');
    expect(transcript.plainText).toContain('hi@studio.id');
  });

  it('buildSectionAnchors memakai halaman pertama untuk tiap section', () => {
    const doc = createScaffoldDoc({ siteName: 'Studio' });
    doc.pages.splice(2, 0, {
      id: 'extra-work',
      role: 'inner',
      section: 'work',
      blocks: [],
    });

    const anchors = buildSectionAnchors(doc);
    expect(anchors.work).toBe(1);
    expect(anchors.about).toBe(3);
    expect(anchors.contact).toBe(4);
    expect(anchors.experience).toBeUndefined();
  });

  it('memproyeksikan hotspot spread kiri/kanan dan hitTestHotspot akurat', () => {
    const doc = createScaffoldDoc({ siteName: 'Hotspot' });
    doc.pages[1].blocks.push({
      id: 'proj-left',
      type: 'project',
      x: 100,
      y: 200,
      w: 200,
      h: 300,
      z: 10,
      style: {},
      content: { projectId: 'p1' },
    });
    doc.pages[2].blocks.push({
      id: 'url-right',
      type: 'text',
      x: 50,
      y: 100,
      w: 150,
      h: 40,
      z: 10,
      style: {},
      content: { text: 'Kunjungi' },
      action: { kind: 'url', value: 'https://example.com' },
    });

    const specs = buildHotspotSpecs(doc, {
      p1: { id: 'p1', title: 'Karya Satu' },
    });

    const projected = projectHotspotsToSpread({
      visiblePages: [1, 2],
      specsByPage: specs,
      hitRect: { left: 100, top: 50, width: MAGAZINE_PAGE_WIDTH * 2, height: MAGAZINE_PAGE_HEIGHT },
      wrapRect: { left: 100, top: 50 },
    });

    expect(projected).toHaveLength(2);
    expect(projected[0]).toMatchObject({ left: 100, top: 200, width: 200, height: 300 });
    expect(projected[1]).toMatchObject({
      left: MAGAZINE_PAGE_WIDTH + 50,
      top: 100,
      width: 150,
      height: 40,
    });

    expect(hitTestHotspot(projected, 150, 250)?.blockId).toBe('proj-left');
    expect(hitTestHotspot(projected, MAGAZINE_PAGE_WIDTH + 80, 120)?.blockId).toBe('url-right');
    expect(hitTestHotspot(projected, 10, 10)).toBeNull();
  });
});
