/**
 * Decide whether a client may stream the video wallpaper.
 *
 * The wallpaper MP4 is decoded continuously behind every animation, so on
 * phones and constrained hardware it competes with the dock/window physics
 * for decoder and GPU time. Those clients get the side-car poster instead;
 * desktop-class clients keep the video.
 *
 * Pure and environment-injected so it can be unit-tested without a DOM.
 */
export type WallpaperPlaybackEnv = {
  /** `(max-width: 1023px)` — phones and portrait tablets. */
  smallViewport: boolean;
  saveData?: boolean;
  effectiveType?: string;
  hardwareConcurrency?: number;
  /** Non-standard (Chrome/Android); undefined on Safari/Firefox. */
  deviceMemory?: number;
};

export function shouldPlayVideoWallpaper(env: WallpaperPlaybackEnv): boolean {
  if (env.saveData) return false;
  if (env.effectiveType === '2g' || env.effectiveType === 'slow-2g') return false;
  if (typeof env.hardwareConcurrency === 'number' && env.hardwareConcurrency <= 2) return false;
  if (typeof env.deviceMemory === 'number' && env.deviceMemory <= 4) return false;
  if (env.smallViewport) return false;
  return true;
}

/** Read the current environment. Falls back to "allow" on the server. */
export function readWallpaperPlaybackEnv(): WallpaperPlaybackEnv {
  if (typeof navigator === 'undefined' || typeof window === 'undefined') {
    return { smallViewport: false };
  }

  const nav = navigator as Navigator & {
    connection?: { saveData?: boolean; effectiveType?: string };
    deviceMemory?: number;
  };

  return {
    smallViewport: window.matchMedia('(max-width: 1023px)').matches,
    saveData: nav.connection?.saveData,
    effectiveType: nav.connection?.effectiveType,
    hardwareConcurrency: nav.hardwareConcurrency,
    deviceMemory: nav.deviceMemory,
  };
}
