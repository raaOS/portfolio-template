/**
 * Syarat siap pratinjau Live Web. Dipakai MagazineShowcase dan SpiralHero
 * supaya iframe tidak dianggap siap hanya karena `onLoad`.
 */

export const NON_SPATIAL_READY_POLL_MS = 100;
export const NON_SPATIAL_READY_TIMEOUT_MS = 4000;
export const DEFERRED_READY_POLL_MS = 100;
export const DEFERRED_READY_TIMEOUT_MS = 12000;

/** Template yang menampilkan penanda `data-preview-loading` selama inisialisasi 3D/raster. */
export const DEFERRED_READY_TEMPLATES = new Set(['spatial-gallery', 'leafthrough']);

export function isDeferredReadyTemplate(templateId: string): boolean {
  return DEFERRED_READY_TEMPLATES.has(templateId);
}

/** Cek apakah dokumen target iframe sudah ter-paint lengkap dengan stylesheet-nya
    (bukan about:blank, URL lama, atau HTML tanpa CSS). */
export function isIframeDocumentPainted(
  frame: HTMLIFrameElement,
  expectedUrl: string
): boolean {
  try {
    const doc = frame.contentDocument;
    if (!doc || !doc.body || doc.body.childElementCount === 0) return false;
    if (doc.readyState !== 'interactive' && doc.readyState !== 'complete') return false;
    const targetPath = new URL(expectedUrl, window.location.origin).pathname;
    const currentPath = frame.contentWindow?.location?.pathname ?? '';
    if (currentPath !== targetPath) return false;
    const links = doc.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]');
    for (let i = 0; i < links.length; i++) {
      if (!links[i].sheet) return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function startPreviewReadyPoll(options: {
  getFrame: () => HTMLIFrameElement | null;
  expectedUrl: string;
  templateId: string;
  onReady: () => void;
}): () => void {
  const { getFrame, expectedUrl, templateId, onReady } = options;
  const isDeferred = isDeferredReadyTemplate(templateId);
  const pollMs = isDeferred ? DEFERRED_READY_POLL_MS : NON_SPATIAL_READY_POLL_MS;
  const timeoutMs = isDeferred
    ? DEFERRED_READY_TIMEOUT_MS
    : NON_SPATIAL_READY_TIMEOUT_MS;

  const startedAt = performance.now();
  let paintedAt: number | null = null;
  let sawLoader = false;
  let timerId: number | null = null;
  let cancelled = false;

  const checkReady = () => {
    timerId = null;
    if (cancelled) return;
    const frame = getFrame();
    if (!isDeferred) {
      if (frame && isIframeDocumentPainted(frame, expectedUrl)) {
        onReady();
        return;
      }
    } else if (
      frame &&
      (paintedAt !== null || isIframeDocumentPainted(frame, expectedUrl))
    ) {
      if (paintedAt === null) paintedAt = performance.now();
      let marker: Element | null = null;
      let docReadyState = '';
      let pathMatches = false;
      try {
        const doc = frame.contentDocument;
        const targetPath = new URL(expectedUrl, window.location.origin).pathname;
        const currentPath = frame.contentWindow?.location?.pathname ?? '';
        pathMatches = currentPath === targetPath;
        marker = doc?.querySelector('[data-preview-loading]') ?? null;
        docReadyState = doc?.readyState ?? '';
      } catch {
        onReady();
        return;
      }
      if (pathMatches) {
        if (marker) {
          sawLoader = true;
        } else if (
          sawLoader ||
          (docReadyState === 'complete' && performance.now() - paintedAt >= 250)
        ) {
          onReady();
          return;
        }
      }
    }
    if (performance.now() - startedAt >= timeoutMs) {
      onReady();
      return;
    }
    timerId = window.setTimeout(checkReady, pollMs);
  };

  timerId = window.setTimeout(checkReady, pollMs);
  return () => {
    cancelled = true;
    if (timerId !== null) window.clearTimeout(timerId);
  };
}
