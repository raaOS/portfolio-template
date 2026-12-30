'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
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
import type { HeroTunnelSettings } from '@/lib/services/heroStyleService';
import {
  createTunnelHeroScene,
  type TunnelHeroHandle,
} from './tunnelHeroScene';
import {
  spiralLiveDemoBox,
  spiralLiveHeader,
  spiralLiveReservesSidePanel,
} from './spiralLiveDemoSize';
import {
  isDeferredReadyTemplate,
  startPreviewReadyPoll,
} from './previewReady';

/**
 * TunnelHero — gaya hero "Warp Speed Picture Tunnel" (variasi 4 Depth Scroll).
 * Gambar = 5 aset demo template yang sama dengan Tumpukan Demo dan Spiral
 * Museum Ramp (poster Video Hero, atau screenshot template). Klik gambar
 * membuka Live Web. Reduced-motion, hemat data, layar sempit, atau WebGL
 * gagal → grid kartu yang sama.
 */

const DESIGN_W = 1440;
const DESIGN_H = 900;

function wantsFallback(): boolean {
  if (typeof window === 'undefined') return true;
  if (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    return true;
  }
  const conn = (navigator as Navigator & { connection?: { saveData?: boolean } })
    .connection;
  if (conn?.saveData === true) return true;
  return window.innerWidth <= 640 || window.innerHeight <= 500;
}

export default function TunnelHero({
  images = [],
  paused = false,
  preview = false,
  settings,
}: {
  images: MagazineImage[];
  paused?: boolean;
  /** Pratinjau CRUD: lorong hidup, klik tidak membuka demo. */
  preview?: boolean;
  settings?: HeroTunnelSettings;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasHostRef = useRef<HTMLDivElement>(null);
  const hintRef = useRef<HTMLParagraphElement>(null);
  const liveDialogRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const cardButtonsRef = useRef<Array<HTMLButtonElement | null>>([]);
  const imagesRef = useRef(images);
  const pausedRef = useRef(paused);
  const previewRef = useRef(preview);
  const settingsRef = useRef(settings);
  const liveOpenRef = useRef(false);
  const demoReadyRef = useRef(false);
  const sceneRef = useRef<TunnelHeroHandle | null>(null);

  const [mode, setMode] = useState<'pending' | 'fallback' | 'webgl'>('pending');
  const [liveIndex, setLiveIndex] = useState<number | null>(null);
  const [demoReady, setDemoReady] = useState(false);
  const [previewDevice, setPreviewDevice] = useState<PreviewDeviceKey>('desktop');
  const [desktopInfoOpen, setDesktopInfoOpen] = useState(false);
  const [mobileInfoOpen, setMobileInfoOpen] = useState(false);
  const [compactStage, setCompactStage] = useState(false);
  const [viewportSize, setViewportSize] = useState({ w: 1280, h: 800 });

  const srcKey = images.map((img) => srcOf(img)).join('\n');

  useEffect(() => {
    imagesRef.current = images;
    pausedRef.current = paused;
    previewRef.current = preview;
    settingsRef.current = settings;
  });

  useEffect(() => {
    if (!settings) return;
    sceneRef.current?.updateSettings(settings);
  }, [settings]);

  const closeLive = useCallback(() => {
    liveOpenRef.current = false;
    demoReadyRef.current = false;
    setLiveIndex(null);
    setDemoReady(false);
    setDesktopInfoOpen(false);
    setMobileInfoOpen(false);
  }, []);

  const openLive = useCallback(
    (index: number) => {
      if (previewRef.current) return;
      const img = imagesRef.current[index];
      if (!img || !previewUrlOf(img)) return;
      liveOpenRef.current = true;
      demoReadyRef.current = false;
      setDemoReady(false);
      setPreviewDevice('desktop');
      setDesktopInfoOpen(false);
      setMobileInfoOpen(false);
      setLiveIndex(index);
    },
    []
  );

  useEffect(() => {
    liveOpenRef.current = liveIndex !== null;
    if (liveIndex === null) return;
    document.body.classList.add('mag-live-active');
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeLive();
      }
    };
    window.addEventListener('keydown', onKey);
    const focusTimer = window.setTimeout(() => {
      liveDialogRef.current?.focus({ preventScroll: true });
    }, 0);
    return () => {
      document.body.classList.remove('mag-live-active');
      window.removeEventListener('keydown', onKey);
      window.clearTimeout(focusTimer);
    };
  }, [closeLive, liveIndex]);

  useEffect(() => {
    const sync = () => {
      setCompactStage(window.innerWidth <= 640 || window.innerHeight <= 500);
      setViewportSize({ w: window.innerWidth, h: window.innerHeight });
    };
    sync();
    window.addEventListener('resize', sync);
    return () => window.removeEventListener('resize', sync);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (wantsFallback() || imagesRef.current.length === 0) {
      setMode('fallback');
      return;
    }
    const host = canvasHostRef.current;
    const root = rootRef.current;
    if (!host || !root) return;

    let disposed = false;
    let lost = false;
    let teardown: (() => void) | null = null;

    void (async () => {
      try {
        const THREE = await import('three');
        if (disposed || !host.isConnected) return;
        const handle = createTunnelHeroScene({
          THREE,
          host,
          pointerEl: root,
          images: imagesRef.current.map((img) => ({ src: srcOf(img) })),
          buttons: cardButtonsRef.current,
          hintEl: hintRef.current,
          isPaused: () => pausedRef.current || liveOpenRef.current,
          isPreview: () => previewRef.current,
          isLiveOpen: () => liveOpenRef.current,
          onSelect: (imageIndex) => openLive(imageIndex),
          settings: settingsRef.current,
          onContextLost: () => {
            lost = true;
            sceneRef.current?.dispose();
            sceneRef.current = null;
            teardown = null;
            if (!disposed) setMode('fallback');
          },
        });
        if (disposed || lost) {
          handle.dispose();
          return;
        }
        sceneRef.current = handle;
        teardown = () => {
          sceneRef.current = null;
          handle.dispose();
        };
        setMode('webgl');
      } catch (err) {
        console.warn('[TunnelHero] WebGL tidak tersedia, pakai grid:', err);
        if (!disposed) setMode('fallback');
      }
    })();

    return () => {
      disposed = true;
      teardown?.();
    };
  }, [openLive, srcKey]);

  const liveImg =
    liveIndex !== null
      ? images[liveIndex % Math.max(1, images.length)]
      : undefined;
  const livePreviewUrl = liveImg ? previewUrlOf(liveImg) : '';
  const liveTemplateId = liveImg ? templateIdOf(liveImg) : '';

  const markDemoReady = useCallback(() => {
    if (demoReadyRef.current) return;
    demoReadyRef.current = true;
    setDemoReady(true);
  }, []);

  useEffect(() => {
    if (!livePreviewUrl || demoReady) return;
    return startPreviewReadyPoll({
      getFrame: () => iframeRef.current,
      expectedUrl: livePreviewUrl,
      templateId: liveTemplateId,
      onReady: markDemoReady,
    });
  }, [demoReady, livePreviewUrl, liveTemplateId, markDemoReady]);

  let liveOverlay: React.ReactNode = null;
  if (liveImg && livePreviewUrl) {
    const compact = compactStage;
    const LIVE_HEADER = spiralLiveHeader(compact);
    const hasDetails = Boolean(
      liveImg.description || (liveImg.features && liveImg.features.length > 0)
    );
    const canSplitDesktop = spiralLiveReservesSidePanel({
      compact,
      hasDetails,
      viewportW: viewportSize.w,
    });
    const showSidePanel = canSplitDesktop && desktopInfoOpen;
    const showMobileSheet = hasDetails && !canSplitDesktop && mobileInfoOpen;
    const sidePanelW = viewportSize.w >= 1200 ? 320 : 288;
    const { demoW, demoH, frameLeft, frameTop, frameW, frameH } = spiralLiveDemoBox({
      viewportW: viewportSize.w,
      viewportH: viewportSize.h,
      compact,
      reserveSidePanel: false,
    });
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
        <button
          type="button"
          aria-label="Tutup demo live"
          className="spiral-live-backdrop"
          onClick={closeLive}
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 2,
            border: 0,
            padding: 0,
            background: 'rgba(0,0,0,0.45)',
            cursor: 'default',
          }}
        />
        <div
          ref={liveDialogRef}
          className="spiral-live-frame"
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
                id="tunnel-live-device"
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
                    if (canSplitDesktop) setDesktopInfoOpen((open) => !open);
                    else setMobileInfoOpen((open) => !open);
                  }}
                  aria-expanded={canSplitDesktop ? desktopInfoOpen : mobileInfoOpen}
                  style={{
                    border: 'none',
                    background: (canSplitDesktop ? desktopInfoOpen : mobileInfoOpen)
                      ? 'rgba(205,242,43,0.22)'
                      : 'rgba(255,255,255,0.12)',
                    color: (canSplitDesktop ? desktopInfoOpen : mobileInfoOpen)
                      ? '#CDF22B'
                      : '#fff',
                    borderRadius: 6,
                    padding: '0 9px',
                    height: ctrlHeight,
                    minHeight: 0,
                    minWidth: 0,
                    fontSize: 11,
                    fontWeight: 600,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    cursor: 'pointer',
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
                    display: 'inline-flex',
                    alignItems: 'center',
                    background: '#CDF22B',
                  }}
                >
                  Pesan
                </Link>
              )}
              <button
                type="button"
                className="mag-live-ctrl"
                onClick={() => openDemo(liveImg)}
                aria-label="Buka demo di tab baru"
                style={{
                  border: 'none',
                  background: 'rgba(255,255,255,0.12)',
                  color: '#fff',
                  borderRadius: 6,
                  width: ctrlHeight,
                  height: ctrlHeight,
                  minHeight: 0,
                  minWidth: 0,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                }}
              >
                <ExternalLink size={compact ? 14 : 12} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="mag-live-ctrl"
                onClick={closeLive}
                aria-label="Tutup demo live"
                style={{
                  width: ctrlHeight,
                  height: ctrlHeight,
                  minHeight: 0,
                  minWidth: 0,
                  borderRadius: 6,
                  border: 'none',
                  background: 'rgba(255,255,255,0.12)',
                  color: '#fff',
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
                    right: 0,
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
              </div>
            )}
            <div
              style={
                !compact && !isDesktopDevice
                  ? {
                      width: Math.round(deviceSpec.width * scale) + 3,
                      height: Math.round(deviceSpec.height * scale) + 3,
                      borderRadius: Math.max(8, Math.round(deviceSpec.radius * scale)),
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
                onLoad={() => {
                  if (!isDeferredReadyTemplate(liveTemplateId)) markDemoReady();
                }}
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
                }}
              />
            </div>
          </div>
          {canSplitDesktop && (
            <div
              className={`spiral-live-info-side${showSidePanel ? ' is-open' : ''}`}
              aria-hidden={showSidePanel ? undefined : true}
              inert={showSidePanel ? undefined : true}
              style={{ top: LIVE_HEADER, width: sidePanelW }}
            >
              <LiveTemplateInfoPanel img={liveImg} mode="side" />
            </div>
          )}
          {hasDetails && !canSplitDesktop && (
            <div
              className={`spiral-live-info-sheet${showMobileSheet ? ' is-open' : ''}`}
              aria-hidden={showMobileSheet ? undefined : true}
              inert={showMobileSheet ? undefined : true}
              style={{
                top: compact
                  ? `calc(${LIVE_HEADER}px + env(safe-area-inset-top, 0px))`
                  : LIVE_HEADER,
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
    <div ref={rootRef} className="tunnel-hero-stage" translate="no">
      <div ref={canvasHostRef} className="tunnel-hero-canvas" aria-hidden="true" />
      {mode === 'fallback' ? (
        <TemplateFallbackGrid
          images={images}
          onSelect={preview ? undefined : (_img, index) => openLive(index)}
        />
      ) : (
        <>
          <div className="tunnel-card-layer" inert={liveIndex !== null ? true : undefined}>
            {images.map((img, i) => {
              const label = altOf(img) || `Template ${i + 1}`;
              return (
                <button
                  key={img.previewUrl || `${img.src}-${i}`}
                  ref={(el) => {
                    cardButtonsRef.current[i] = el;
                  }}
                  type="button"
                  className="tunnel-card-btn"
                  data-parked="true"
                  aria-label={`Buka demo ${label}`}
                  onClick={() => openLive(i)}
                >
                  <span className="tunnel-card-hit" data-tunnel-hit="" />
                  <span className="tunnel-card-label">{label}</span>
                </button>
              );
            })}
            <p ref={hintRef} className="tunnel-hero-hint">
              Tahan untuk terbang cepat
            </p>
          </div>
        </>
      )}
      {liveOverlay}
    </div>
  );
}
