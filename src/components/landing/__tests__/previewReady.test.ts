import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  isDeferredReadyTemplate,
  isIframeDocumentPainted,
  startPreviewReadyPoll,
} from '../previewReady';

function fakeFrame(options: {
  pathname: string;
  readyState?: DocumentReadyState;
  marker?: boolean;
  emptyBody?: boolean;
}): HTMLIFrameElement {
  const doc = document.implementation.createHTMLDocument('preview');
  if (!options.emptyBody) {
    const main = doc.createElement('main');
    doc.body.appendChild(main);
  }
  if (options.marker) {
    const loader = doc.createElement('div');
    loader.setAttribute('data-preview-loading', '');
    doc.body.appendChild(loader);
  }
  Object.defineProperty(doc, 'readyState', {
    value: options.readyState ?? 'interactive',
    configurable: true,
  });
  return {
    contentDocument: doc,
    contentWindow: { location: { pathname: options.pathname } },
  } as unknown as HTMLIFrameElement;
}

describe('previewReady', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('mengenali template deferred Spatial Gallery dan LeafThrough', () => {
    expect(isDeferredReadyTemplate('spatial-gallery')).toBe(true);
    expect(isDeferredReadyTemplate('leafthrough')).toBe(true);
    expect(isDeferredReadyTemplate('os-desktop')).toBe(false);
  });

  it('dokumen interactive dengan body terhitung ter-paint', () => {
    const frame = fakeFrame({ pathname: '/preview/os-desktop' });
    expect(isIframeDocumentPainted(frame, '/preview/os-desktop')).toBe(true);
  });

  it('dokumen kosong atau path salah belum ter-paint', () => {
    expect(
      isIframeDocumentPainted(
        fakeFrame({ pathname: '/preview/os-desktop', emptyBody: true }),
        '/preview/os-desktop'
      )
    ).toBe(false);
    expect(
      isIframeDocumentPainted(
        fakeFrame({ pathname: '/preview/other' }),
        '/preview/os-desktop'
      )
    ).toBe(false);
  });

  it('template deferred tidak siap selama [data-preview-loading] masih ada', () => {
    vi.useFakeTimers();
    const frame = fakeFrame({
      pathname: '/preview/leafthrough',
      marker: true,
    });
    const onReady = vi.fn();
    const stop = startPreviewReadyPoll({
      getFrame: () => frame,
      expectedUrl: '/preview/leafthrough',
      templateId: 'leafthrough',
      onReady,
    });

    vi.advanceTimersByTime(500);
    expect(onReady).not.toHaveBeenCalled();

    frame.contentDocument
      ?.querySelector('[data-preview-loading]')
      ?.remove();
    vi.advanceTimersByTime(150);
    expect(onReady).toHaveBeenCalledTimes(1);
    stop();
  });

  it('template non-deferred siap begitu dokumen ter-paint', () => {
    vi.useFakeTimers();
    const frame = fakeFrame({ pathname: '/preview/infinite-canvas' });
    const onReady = vi.fn();
    const stop = startPreviewReadyPoll({
      getFrame: () => frame,
      expectedUrl: '/preview/infinite-canvas',
      templateId: 'infinite-canvas',
      onReady,
    });

    vi.advanceTimersByTime(120);
    expect(onReady).toHaveBeenCalledTimes(1);
    stop();
  });
});
