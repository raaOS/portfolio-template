import { describe, expect, it } from 'vitest';
import type { NoteData } from '@/components/os/ui/elements/StickyNoteItem';
import {
  MAX_NOTE_W,
  MAX_WINDOW_W,
  MIN_NOTE_H,
  MIN_NOTE_W,
  MIN_WINDOW_H,
  MIN_WINDOW_W,
  STUDIO_BOTTOM_SAFE,
  STUDIO_REF_H,
  STUDIO_REF_W,
  STUDIO_SIDE_SAFE,
  STUDIO_TOP_SAFE,
  applyNoteFrameToNote,
  clampIconPosition,
  clampNoteFrame,
  clampWindowFrame,
  findOpenIconSlot,
  resolveAboutWindowFrame,
  resolveIconItem,
  resolveNoteFrame,
  serializeIconPosition,
  serializeWindowFrame,
  stripHtmlPreview,
} from '../desktopStudioMath';

describe('desktopStudioMath', () => {
  it('clampIconPosition menjaga ikon selalu di dalam area aman MenuBar & Dock', () => {
    const topLeft = clampIconPosition(-999, -500, 80, 80);
    expect(topLeft.x).toBe(STUDIO_SIDE_SAFE);
    expect(topLeft.y).toBe(STUDIO_TOP_SAFE);

    const bottomRight = clampIconPosition(9999, 9999, 80, 80);
    expect(bottomRight.x).toBe(STUDIO_REF_W - 80 - STUDIO_SIDE_SAFE);
    expect(bottomRight.y).toBe(STUDIO_REF_H - STUDIO_BOTTOM_SAFE - 80);
  });

  it('clampWindowFrame & clampNoteFrame menolak ukuran di bawah minimum atau melebihi panggung', () => {
    const tinyWin = clampWindowFrame({
      x: -50,
      y: -10,
      width: 50,
      height: 50,
      zIndex: -5,
      isOpenByDefault: false,
    });
    expect(tinyWin.width).toBe(MIN_WINDOW_W);
    expect(tinyWin.height).toBe(MIN_WINDOW_H);
    expect(tinyWin.x).toBe(STUDIO_SIDE_SAFE);
    expect(tinyWin.y).toBe(STUDIO_TOP_SAFE);
    expect(tinyWin.zIndex).toBe(1);
    expect(tinyWin.isOpenByDefault).toBe(false);

    const hugeWin = clampWindowFrame({
      x: 5000,
      y: 5000,
      width: 4000,
      height: 3000,
      zIndex: 9999,
      isOpenByDefault: true,
    });
    expect(hugeWin.width).toBe(MAX_WINDOW_W);
    expect(hugeWin.zIndex).toBe(790);

    const tinyNote = clampNoteFrame({
      id: 'n1',
      x: -100,
      y: -100,
      width: 20,
      height: 20,
      zIndex: 0,
    });
    expect(tinyNote.width).toBe(MIN_NOTE_W);
    expect(tinyNote.height).toBe(MIN_NOTE_H);

    const hugeNote = clampNoteFrame({
      id: 'n2',
      x: 5000,
      y: 5000,
      width: 2000,
      height: 2000,
      zIndex: 100,
    });
    expect(hugeNote.width).toBe(MAX_NOTE_W);
  });

  it('serializeIconPosition mempertahankan metadata Infinite Canvas (rotate & attachment) dan round-trip persis', () => {
    const serialized = serializeIconPosition(
      { id: 'p1', x: 360, y: 180, size: 'large', zIndex: 42 },
      { x: 0, y: 0, rotate: -6, attachment: 'tape' }
    );
    expect(serialized.rotate).toBe(-6);
    expect(serialized.attachment).toBe('tape');
    expect(serialized.xPct).toBe(25);
    expect(serialized.yPct).toBe(20);
    expect(serialized.refScreenWidth).toBe(STUDIO_REF_W);
    expect(serialized.refScreenHeight).toBe(STUDIO_REF_H);

    const restored = resolveIconItem('p1', serialized, 0);
    expect(restored).toEqual({ id: 'p1', x: 360, y: 180, size: 'large', zIndex: 42 });
  });

  it('serializeWindowFrame & resolveAboutWindowFrame mempertahankan isOpenByDefault dan skala persentase', () => {
    const serialized = serializeWindowFrame({
      x: 144,
      y: 90,
      width: 720,
      height: 540,
      zIndex: 25,
      isOpenByDefault: false,
    });
    expect(serialized.xPct).toBe(10);
    expect(serialized.yPct).toBe(10);
    expect(serialized.widthPct).toBe(50);
    expect(serialized.heightPct).toBe(60);
    expect(serialized.isOpenByDefault).toBe(false);

    const restored = resolveAboutWindowFrame(serialized);
    expect(restored).toEqual({
      x: 144,
      y: 90,
      width: 720,
      height: 540,
      zIndex: 25,
      isOpenByDefault: false,
    });
  });

  it('applyNoteFrameToNote & resolveNoteFrame mempertahankan teks/warna asli sambil menyimpan persentase', () => {
    const note: NoteData = {
      id: 'note-1',
      text: '<b>Halo</b>',
      date: '2026-12-20T00:00:00Z',
      color: '#bbf7d0',
      isStarred: true,
      isDeleted: false,
    };
    const updated = applyNoteFrameToNote(note, {
      id: 'note-1',
      x: 720,
      y: 180,
      width: 360,
      height: 270,
      zIndex: 120,
    });
    expect(updated.color).toBe('#bbf7d0');
    expect(updated.xPct).toBe(50);
    expect(updated.yPct).toBe(20);
    expect(updated.widthPct).toBe(25);
    expect(updated.heightPct).toBe(30);

    const restored = resolveNoteFrame(updated, 0);
    expect(restored).toEqual({
      id: 'note-1',
      x: 720,
      y: 180,
      width: 360,
      height: 270,
      zIndex: 120,
    });
  });

  it('findOpenIconSlot menghindari slot yang sudah ditempati ikon lain', () => {
    const first = findOpenIconSlot([]);
    const second = findOpenIconSlot([{ id: 'a', x: first.x, y: first.y, size: 'medium', zIndex: 1 }]);
    expect(Math.hypot(second.x - first.x, second.y - first.y)).toBeGreaterThanOrEqual(76);
  });

  it('stripHtmlPreview menghilangkan tag HTML/script tanpa menyisakan markup mentah', () => {
    expect(
      stripHtmlPreview('<div>Halo&nbsp;<b>Dunia</b><br><script>alert(1)</script>Baris 2</div>')
    ).toBe('Halo Dunia\nalert(1)Baris 2');
  });
});
