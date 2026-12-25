'use client';

import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import Link from 'next/link';
import { ExternalLink, Info, X } from 'lucide-react';
import { LiveTemplateInfoPanel } from './LiveTemplateInfoPanel';
import { TemplateFallbackGrid } from './TemplateFallbackGrid';
import {
  altOf,
  openDemo,
  previewUrlOf,
  srcOf,
  templateIdOf,
  type MagazineImage,
} from './magazine/magazineConfig';
import {
  PREVIEW_DEVICES,
  PreviewDeviceSwitcher,
  type PreviewDeviceKey,
} from '@/components/templates/PreviewDeviceFrame';
import {
  createSpiralCorridorScene,
  type SpiralCorridorHandle,
  type SpiralPeelTarget,
} from './spiralCorridorScene';

/** Cukup untuk semua instance kartu yang terlihat di kedua dinding. */
const CARD_HIT_POOL = 32;

/**
 * SpiralHero (v1.6.25) — gaya hero "Spiral Museum Ramp" (variasi 8 Depth
 * Scroll `#room=1`) untuk homepage storefront owner:
 *
 * - Lorong galeri putih melengkung (dinding kiri/kanan, lantai, langit-langit)
 *   dengan barisan gambar besar 5 template di kedua dinding + kamera pointer
 *   (three.js, diimpor DINAMIS hanya saat gaya ini dipilih).
 * - Tiap kartu adalah `<button>` asli yang area kliknya diproyeksikan
 *   mengikuti bidang gambar melengkung (bisa diklik mouse, Enter/Space, dan
 *   tampil di pembaca layar).
 * - Kartu dinding 16:9. Setiap instance di dinding kiri DAN kanan punya
 *   tombol sendiri (bukan hanya instance terbesar per template).
 * - Klik kartu: animasi kupas dari dinding ke tengah (konsep angkat
 *   lembaran MagazineShowcase), baru overlay live. Tutup: overlay hilang,
 *   kartu kembali pelan ke dinding.
 * - Overlay live tetap SATU iframe (tidak pernah 5 sekaligus)
 *   dengan panel info, pemilih perangkat, tombol Pesan (bila orderable),
 *   dan Tab Baru.
 * - `prefers-reduced-motion`, hemat data, layar sempit, atau WebGL gagal →
 *   grid kartu statis; klik kartu tetap membuka demo live yang sama.
 */

const useIsomorphicLayoutEffect =
  typeof window === 'undefined' ? useEffect : useLayoutEffect;

const DESIGN_W = 1440;
const DESIGN_H = 900;

export default function SpiralHero({
  images = [],
  paused = false,
}: {
  images: MagazineImage[];
  /** true saat panel section / overlay lain menutupi hero → hentikan loop WebGL. */
  paused?: boolean;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasHostRef = useRef<HTMLDivElement>(null);
  const liveDialogRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const cardButtonsRef = useRef<Array<HTMLButtonElement | null>>([]);
  const imagesRef = useRef(images);
  const liveOpenRef = useRef(false);
  const pausedRef = useRef(paused);
  const sceneRef = useRef<SpiralCorridorHandle | null>(null);
  const peelingRef = useRef(false);
  const pendingLiveIndexRef = useRef<number | null>(null);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  const [mode, setMode] = useState<'fallback' | 'webgl'>('fallback');
  const [liveIndex, setLiveIndex] = useState<number | null>(null);
  const [peeling, setPeeling] = useState(false);
  const [demoReady, setDemoReady] = useState(false);
  const [previewDevice, setPreviewDevice] = useState<PreviewDeviceKey>('desktop');
  const [desktopInfoOpen, setDesktopInfoOpen] = useState(true);
  const [mobileInfoOpen, setMobileInfoOpen] = useState(false);
  const [compactStage, setCompactStage] = useState(false);
  const [viewportSize, setViewportSize] = useState({ w: 1280, h: 800 });

  useEffect(() => {
    imagesRef.current = images;
  }, [images]);

  const openLive = useCallback((index: number) => {
    const img = imagesRef.current[index];
    if (!img || !previewUrlOf(img)) return;
    setDemoReady(false);
    setPreviewDevice('desktop');
    setDesktopInfoOpen(true);
    setMobileInfoOpen(false);
    setLiveIndex(index);
  }, []);

  const beginOpen = useCallback(
    (index: number, target?: SpiralPeelTarget) => {
      const img = imagesRef.current[index];
      if (!img || !previewUrlOf(img)) return;
      if (liveOpenRef.current || peelingRef.current) return;
      const scene = sceneRef.current;
      if (!scene || !target) {
        openLive(index);
        return;
      }
      peelingRef.current = true;
      pendingLiveIndexRef.current = index;
      setPeeling(true);
      scene.peelOpen(target, () => {
        const pending = pendingLiveIndexRef.current;
        pendingLiveIndexRef.current = null;
        if (pending !== null) openLive(pending);
        else {
          peelingRef.current = false;
          setPeeling(false);
        }
      });
    },
    [openLive]
  );

  const closeLive = useCallback(() => {
    setLiveIndex(null);
    liveOpenRef.current = false;
    setDemoReady(false);
    setPreviewDevice('desktop');
    setMobileInfoOpen(false);
    const scene = sceneRef.current;
    if (!scene) return;
    peelingRef.current = true;
    setPeeling(true);
    scene.peelClose(() => {
      peelingRef.current = false;
      setPeeling(false);
    });
  }, []);

  useIsomorphicLayoutEffect(() => {
    if (liveIndex !== null) {
      document.body.classList.add('mag-live-active');
    } else {
      document.body.classList.remove('mag-live-active');
    }
    return () => {
      document.body.classList.remove('mag-live-active');
    };
  }, [liveIndex]);

  useEffect(() => {
    liveOpenRef.current = liveIndex !== null;
    if (liveIndex !== null) {
      liveDialogRef.current?.focus({ preventScroll: true });
    }
  }, [liveIndex]);

  useEffect(() => {
    const sync = () => {
      setCompactStage(window.innerWidth <= 640 || window.innerHeight <= 500);
      setViewportSize({ w: window.innerWidth, h: window.innerHeight });
    };
    sync();
    window.addEventListener('resize', sync);
    return () => window.removeEventListener('resize', sync);
  }, []);

  // Scene lorong Spiral Museum Ramp — dinamis, sekali pasang, hormati reduced-motion.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const conn = (
      navigator as Navigator & { connection?: { saveData?: boolean } }
    ).connection;
    if (conn?.saveData === true) return;
    const host = canvasHostRef.current;
    const root = rootRef.current;
    if (!host || !root) return;

    let disposed = false;
    let teardown: (() => void) | null = null;

    void (async () => {
      try {
        const THREE = await import('three');
        if (disposed || !host.isConnected) return;
        const handle = createSpiralCorridorScene({
          THREE,
          host,
          pointerEl: root,
          images: imagesRef.current.map((img) => ({
            src: srcOf(img),
            alt: altOf(img),
          })),
          buttons: cardButtonsRef.current,
          isPaused: () => liveOpenRef.current || pausedRef.current,
          onContextLost: () => {
            teardown?.();
            if (!disposed) setMode('fallback');
          },
        });
        sceneRef.current = handle;
        teardown = () => {
          handle.dispose();
          if (sceneRef.current === handle) sceneRef.current = null;
        };
        if (disposed) {
          teardown();
          return;
        }
        setMode('webgl');
      } catch (err) {
        console.warn('[SpiralHero] WebGL tidak tersedia, pakai grid:', err);
        if (!disposed) setMode('fallback');
      }
    })();

    return () => {
      disposed = true;
      teardown?.();
    };
  }, []);

  const liveImg =
    liveIndex !== null ? images[liveIndex % Math.max(1, images.length)] : undefined;
  const livePreviewUrl = liveImg ? previewUrlOf(liveImg) : '';
  const liveTemplateId = liveImg ? templateIdOf(liveImg) : '';

  // --- Overlay demo live (satu iframe, dimuat hanya saat kartu diklik) ---
  let liveOverlay: React.ReactNode = null;
  if (liveImg && livePreviewUrl) {
    const compact = compactStage;
    const LIVE_HEADER = compact ? 48 : 40;
    const hasDetails = Boolean(
      liveImg.description || (liveImg.features && liveImg.features.length > 0)
    );
    const canSplitDesktop =
      !compact && hasDetails && viewportSize.w >= 960;
    const showSidePanel = canSplitDesktop && desktopInfoOpen;
    const showMobileSheet = hasDetails && !canSplitDesktop && mobileInfoOpen;
    const sidePanelW = viewportSize.w >= 1200 ? 320 : 288;
    const activeSideW = showSidePanel ? sidePanelW : 0;
    const padX = viewportSize.w >= 960 ? 20 : 14;
    const padY = viewportSize.w >= 960 ? 18 : 14;
    const BORDER_TOTAL = 3;
    const maxDemoW = Math.max(
      320,
      viewportSize.w - padX * 2 - activeSideW - BORDER_TOTAL
    );
    const maxDemoH = Math.max(
      240,
      viewportSize.h - padY * 2 - LIVE_HEADER - BORDER_TOTAL
    );
    const demoW = Math.min(maxDemoW, Math.round(maxDemoH * (16 / 10)));
    const demoH = Math.round(demoW / (16 / 10));
    const frameW = demoW + activeSideW + BORDER_TOTAL;
    const frameH = demoH + LIVE_HEADER + BORDER_TOTAL;
    const frameLeft = Math.max(padX, Math.round((viewportSize.w - frameW) / 2));
    const frameTop = Math.max(padY, Math.round((viewportSize.h - frameH) / 2));
    const showLiveBadge = !compact && frameW >= 780;
    const ctrlHeight = compact ? 32 : 28;
    const isDesktopDevice = previewDevice === 'desktop';
    const deviceSpec = PREVIEW_DEVICES[previewDevice];
    const scale = isDesktopDevice
      ? demoW / DESIGN_W
      : Math.min(
          (demoW - 24) / deviceSpec.width,
          (demoH - 24) / deviceSpec.height,
          1
        );

    liveOverlay = (
      <>
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 2,
            background: 'rgba(0,0,0,0.45)',
            cursor: 'default',
          }}
        />
        <div
          key="spiral-live-frame"
          ref={liveDialogRef}
          role="dialog"
          aria-modal="true"
          aria-label={`Demo live ${altOf(liveImg) || 'template'}`}
          tabIndex={-1}
          style={
            compact
              ? {
                  position: 'absolute',
                  inset: 0,
                  zIndex: 3,
                  background: '#0d0d12',
                  boxShadow: 'none',
                  outline: 'none',
                }
              : {
                  position: 'absolute',
                  left: frameLeft,
                  top: frameTop,
                  width: frameW,
                  height: frameH,
                  zIndex: 3,
                  borderRadius: 10,
                  overflow: 'hidden',
                  border: '1.5px solid rgba(255,255,255,0.2)',
                  background: '#0d0d12',
                  boxShadow: 'none',
                  outline: 'none',
                }
          }
        >
          <div
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              height: compact
                ? `calc(${LIVE_HEADER}px + env(safe-area-inset-top, 0px))`
                : LIVE_HEADER,
              boxSizing: 'border-box',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              overflow: 'hidden',
              padding: compact
                ? 'env(safe-area-inset-top, 0px) 12px 0'
                : '0 12px',
              background: 'rgba(15, 15, 22, 0.96)',
              backdropFilter: 'blur(12px)',
              borderBottom: '1px solid rgba(255,255,255,0.15)',
              zIndex: 10,
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                minWidth: 0,
                flex: '1 1 auto',
              }}
            >
              <span
                aria-hidden="true"
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: '50%',
                  backgroundColor: '#10B981',
                  flexShrink: 0,
                }}
              />
              <span
                style={{
                  color: '#fff',
                  fontSize: compact ? 14 : 13,
                  fontWeight: 600,
                  letterSpacing: '0.01em',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {altOf(liveImg) || 'Live Demo'}
              </span>
              {showLiveBadge && (
                <span
                  style={{
                    fontSize: 10,
                    color: 'rgba(255,255,255,0.7)',
                    background: 'rgba(255,255,255,0.1)',
                    padding: '2px 6px',
                    borderRadius: 4,
                    textTransform: 'uppercase',
                    letterSpacing: '0.05em',
                    flexShrink: 0,
                  }}
                >
                  Live Web
                </span>
              )}
            </div>

            {!compact && (
              <PreviewDeviceSwitcher
                value={previewDevice}
                onChange={setPreviewDevice}
                id="spiral-live-device"
                showDimensions={frameW >= 920}
                compact={frameW < 720}
              />
            )}

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: compact ? 6 : 8,
                flexShrink: 0,
              }}
            >
              {hasDetails && (
                <button
                  type="button"
                  className="mag-live-ctrl"
                  onClick={() => {
                    if (canSplitDesktop) {
                      setDesktopInfoOpen((open) => !open);
                    } else {
                      setMobileInfoOpen((open) => !open);
                    }
                  }}
                  aria-expanded={
                    canSplitDesktop ? desktopInfoOpen : mobileInfoOpen
                  }
                  title={
                    (canSplitDesktop ? desktopInfoOpen : mobileInfoOpen)
                      ? 'Sembunyikan info template'
                      : 'Lihat info template'
                  }
                  style={{
                    border: 'none',
                    background:
                      (canSplitDesktop ? desktopInfoOpen : mobileInfoOpen)
                        ? 'rgba(205,242,43,0.22)'
                        : 'rgba(255,255,255,0.12)',
                    color:
                      (canSplitDesktop ? desktopInfoOpen : mobileInfoOpen)
                        ? '#CDF22B'
                        : '#fff',
                    borderRadius: 6,
                    padding: '0 9px',
                    height: ctrlHeight,
                    minHeight: 0,
                    minWidth: 0,
                    fontSize: 11,
                    fontWeight: 600,
                    lineHeight: 1.2,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 4,
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                  }}
                >
                  <Info size={compact ? 14 : 12} aria-hidden="true" />
                  <span>Info</span>
                </button>
              )}

              {liveImg.orderable !== false && (
                <Link
                  href={`/checkout?template=${liveTemplateId}`}
                  className="mag-live-ctrl"
                  title={`Pesan template ${altOf(liveImg) || ''}`.trim()}
                  aria-label={`Pesan template ${altOf(liveImg) || 'ini'}`}
                  style={{
                    color: '#0D0D10',
                    textDecoration: 'none',
                    borderRadius: 6,
                    padding: '0 10px',
                    height: ctrlHeight,
                    minHeight: 0,
                    minWidth: 0,
                    fontSize: 11,
                    fontWeight: 700,
                    lineHeight: 1.2,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 4,
                    background: '#CDF22B',
                    whiteSpace: 'nowrap',
                  }}
                >
                  Pesan
                </Link>
              )}

              <button
                type="button"
                className="mag-live-ctrl"
                onClick={() => openDemo(liveImg)}
                title="Buka di tab baru"
                aria-label="Buka demo di tab baru"
                style={{
                  border: 'none',
                  background: 'rgba(255,255,255,0.12)',
                  color: '#fff',
                  borderRadius: 6,
                  padding: frameW >= 780 && !compact ? '0 9px' : 0,
                  width: frameW >= 780 && !compact ? undefined : ctrlHeight,
                  height: ctrlHeight,
                  minHeight: 0,
                  minWidth: 0,
                  fontSize: 11,
                  lineHeight: 1.2,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 4,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                }}
              >
                {frameW >= 780 && !compact && <span>Tab Baru</span>}
                <ExternalLink size={compact ? 14 : 12} aria-hidden="true" />
              </button>

              <button
                type="button"
                className="mag-live-ctrl"
                onClick={closeLive}
                aria-label="Tutup demo live"
                title="Tutup demo live"
                style={{
                  width: ctrlHeight,
                  height: ctrlHeight,
                  minHeight: 0,
                  minWidth: 0,
                  borderRadius: 6,
                  border: 'none',
                  background: 'rgba(255,255,255,0.12)',
                  color: '#fff',
                  fontSize: 13,
                  cursor: 'pointer',
                  display: 'grid',
                  placeItems: 'center',
                }}
              >
                <X size={compact ? 16 : 14} aria-hidden="true" />
              </button>
            </div>
          </div>

          <div
            style={
              compact
                ? {
                    position: 'absolute',
                    top: `calc(${LIVE_HEADER}px + env(safe-area-inset-top, 0px))`,
                    left: 0,
                    right: 0,
                    bottom: 0,
                    overflow: 'hidden',
                    background: '#0d0d12',
                  }
                : {
                    position: 'absolute',
                    top: LIVE_HEADER,
                    left: 0,
                    right: showSidePanel ? sidePanelW : 0,
                    bottom: 0,
                    overflow: 'hidden',
                    background: '#0d0d12',
                    display: !isDesktopDevice ? 'flex' : 'block',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }
            }
          >
            {!demoReady && (
              <div role="status" className="mag-live-loading">
                <span className="mag-live-spinner" aria-hidden="true" />
                <span>Memuat demo live…</span>
                <span className="mag-live-loading-sub">
                  {altOf(liveImg) || 'Template'} · buka pertama bisa beberapa detik
                </span>
              </div>
            )}
            <div
              style={
                !compact && !isDesktopDevice
                  ? {
                      width:
                        Math.round(deviceSpec.width * scale) + BORDER_TOTAL,
                      height:
                        Math.round(deviceSpec.height * scale) + BORDER_TOTAL,
                      borderRadius: Math.max(
                        8,
                        Math.round(deviceSpec.radius * scale)
                      ),
                      border: '1.5px solid rgba(255, 255, 255, 0.24)',
                      overflow: 'hidden',
                      background: '#0d0d12',
                      flexShrink: 0,
                    }
                  : { display: 'contents' }
              }
            >
              <iframe
                ref={iframeRef}
                src={livePreviewUrl}
                title={`Demo live: ${altOf(liveImg) || 'template'}`}
                data-spiral-template={liveTemplateId}
                onLoad={() => setDemoReady(true)}
                style={{
                  width: compact
                    ? '100%'
                    : `${isDesktopDevice ? DESIGN_W : deviceSpec.width}px`,
                  height: compact
                    ? '100%'
                    : `${isDesktopDevice ? DESIGN_H : deviceSpec.height}px`,
                  transform: compact ? 'none' : `scale(${scale})`,
                  transformOrigin: 'top left',
                  border: 0,
                  display: 'block',
                  background: '#0d0d12',
                  opacity: demoReady ? 1 : 0,
                  transition: 'opacity 0.25s ease',
                }}
              />
            </div>
          </div>

          {showSidePanel && (
            <div
              style={{
                position: 'absolute',
                top: LIVE_HEADER,
                right: 0,
                bottom: 0,
                width: sidePanelW,
                zIndex: 8,
              }}
            >
              <LiveTemplateInfoPanel img={liveImg} mode="side" />
            </div>
          )}

          {showMobileSheet && (
            <div
              style={{
                position: 'absolute',
                top: LIVE_HEADER,
                left: 0,
                right: 0,
                bottom: 0,
                zIndex: 20,
              }}
            >
              <LiveTemplateInfoPanel
                img={liveImg}
                mode="sheet"
                onClose={() => setMobileInfoOpen(false)}
              />
            </div>
          )}
        </div>
      </>
    );
  }

  return (
    <div
      ref={rootRef}
      className={`spiral-hero-stage${peeling && liveIndex === null ? ' is-peeling' : ''}`}
    >
      <div ref={canvasHostRef} className="spiral-hero-canvas" aria-hidden="true" />

      {mode === 'fallback' ? (
        <TemplateFallbackGrid
          images={images}
          onSelect={(_img, index) => openLive(index)}
        />
      ) : (
        <>
          <div className="spiral-card-layer">
            {Array.from({ length: CARD_HIT_POOL }, (_, slot) => (
              <button
                key={`spiral-hit-${slot}`}
                ref={(el) => {
                  cardButtonsRef.current[slot] = el;
                }}
                type="button"
                className="spiral-card-btn"
                aria-label="Buka demo template"
                title="Live preview"
                onClick={(event) => {
                  const btn = event.currentTarget;
                  const index = Number(btn.dataset.imageIndex);
                  const sideIdx = Number(btn.dataset.sideIdx);
                  const poolIndex = Number(btn.dataset.poolIndex);
                  if (!Number.isInteger(index) || index < 0) return;
                  const img = images[index];
                  const label = altOf(img) || `Template ${index + 1}`;
                  btn.setAttribute('aria-label', `Buka demo ${label}`);
                  beginOpen(index, { imageIndex: index, sideIdx, poolIndex });
                }}
                style={{ visibility: 'hidden' }}
              >
                <span className="spiral-card-shape" aria-hidden="true" />
                <span className="spiral-card-label" aria-hidden="true" />
              </button>
            ))}
          </div>
          <p className="spiral-hero-hint" aria-hidden="true">
            Gulir / geser untuk menyusuri lorong · ketuk kartu untuk live preview
          </p>
        </>
      )}

      {liveOverlay}
    </div>
  );
}
