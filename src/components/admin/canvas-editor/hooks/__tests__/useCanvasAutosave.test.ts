import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { InfiniteCanvasDoc, InfiniteCanvasState } from '@/lib/infinite-canvas/types';

vi.mock('@/lib/security/client-csrf', () => ({
  getWritableCsrfToken: (token?: string | null) => token || 'cookie-csrf-fallback',
}));

import { useCanvasAutosave } from '../useCanvasAutosave';

const DOC: InfiniteCanvasDoc = {
  cards: [{ projectId: 'p1', x: 10, y: 20, rotate: 0 }],
  initialZoom: 0.85,
  gridStyle: 'dots',
};

describe('useCanvasAutosave', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('markSynced membersihkan errorMessage lama dan menandai revisi tersinkron', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ error: 'Gagal' }), { status: 500 }))
    );

    const onServerSync = vi.fn();
    const { result, rerender } = renderHook(
      ({ dirtyRevision }) =>
        useCanvasAutosave({
          doc: DOC,
          version: 1,
          dirtyRevision,
          enabled: true,
          csrfToken: '',
          onServerSync,
        }),
      { initialProps: { dirtyRevision: 0 } }
    );

    rerender({ dirtyRevision: 1 });
    await act(async () => {
      const flush = await result.current.flushSave();
      expect(flush.ok).toBe(false);
    });
    expect(result.current.status).toBe('error');
    expect(result.current.errorMessage).toBe('Gagal');

    act(() => {
      result.current.markSynced(1);
    });
    expect(result.current.status).toBe('saved');
    expect(result.current.errorMessage).toBeNull();
  });

  it('flushSave memakai doc terbaru dan mengirim CSRF token fallback dari cookie', async () => {
    const fetchMock = vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) => {
      const parsed = JSON.parse(String(init?.body)) as { doc: InfiniteCanvasDoc; baseVersion: number };
      const state: InfiniteCanvasState = {
        draft: parsed.doc,
        published: null,
        version: parsed.baseVersion + 1,
        migrated: false,
      };
      return new Response(JSON.stringify({ state }), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);

    const updatedDoc: InfiniteCanvasDoc = { ...DOC, initialZoom: 0.65 };
    const { result, rerender } = renderHook(
      ({ doc, dirtyRevision }) =>
        useCanvasAutosave({
          doc,
          version: 2,
          dirtyRevision,
          enabled: true,
          csrfToken: '',
          onServerSync: vi.fn(),
        }),
      { initialProps: { doc: DOC, dirtyRevision: 0 } }
    );

    rerender({ doc: updatedDoc, dirtyRevision: 1 });
    await act(async () => {
      const res = await result.current.flushSave();
      expect(res).toEqual({ ok: true, version: 3 });
    });

    const [, init] = fetchMock.mock.calls[0];
    expect((init?.headers as Record<string, string>)['X-CSRF-Token']).toBe('cookie-csrf-fallback');
    expect(JSON.parse(String(init?.body)).doc.initialZoom).toBe(0.65);
  });
});
