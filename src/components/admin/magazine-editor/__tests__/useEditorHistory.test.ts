import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { createScaffoldDoc } from '@/lib/magazine/scaffold';
import { MAX_EDITOR_HISTORY, useEditorHistory } from '../hooks/useEditorHistory';

describe('useEditorHistory', () => {
  it('mendukung undo/redo minimal 50 langkah', () => {
    const initial = createScaffoldDoc({ siteName: 'V0' });
    const { result } = renderHook(() => useEditorHistory(initial));

    for (let i = 1; i <= 55; i += 1) {
      const next = structuredClone(result.current.doc);
      next.pages[0].blocks[1].content.text = `V${i}`;
      act(() => {
        result.current.push(next);
      });
    }

    expect(result.current.undoCount).toBe(MAX_EDITOR_HISTORY);
    expect(result.current.doc.pages[0].blocks[1].content.text).toBe('V55');

    let undone = false;
    act(() => {
      undone = result.current.undo();
    });
    expect(undone).toBe(true);
    expect(result.current.doc.pages[0].blocks[1].content.text).toBe('V54');

    let redone = false;
    act(() => {
      redone = result.current.redo();
    });
    expect(redone).toBe(true);
    expect(result.current.doc.pages[0].blocks[1].content.text).toBe('V55');
  });

  it('commitTransaction mencatat satu entri undo setelah preview drag berkali-kali', () => {
    const initial = createScaffoldDoc({ siteName: 'Drag' });
    const { result } = renderHook(() => useEditorHistory(initial));

    const preview1 = structuredClone(initial);
    preview1.pages[0].blocks[0].x = 80;
    const preview2 = structuredClone(initial);
    preview2.pages[0].blocks[0].x = 140;

    act(() => {
      result.current.replacePresent(preview1);
      result.current.replacePresent(preview2);
      result.current.commitTransaction(initial, preview2);
    });

    expect(result.current.undoCount).toBe(1);
    expect(result.current.doc.pages[0].blocks[0].x).toBe(140);

    act(() => {
      result.current.undo();
    });
    expect(result.current.doc.pages[0].blocks[0].x).toBe(68);
  });
});
