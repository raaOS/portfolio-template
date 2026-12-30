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
  previewVideoOf,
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
  type SpiralCardInstance,
  type SpiralCardRect,
  type SpiralCorridorHandle,
  type SpiralCorridorSettings,
} from './spiralCorridorScene';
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
 * SpiralHero (v1.6.25) — gaya hero "Spiral Museum Ramp" (variasi 8 Depth
 * Scroll `#room=1`) untuk homepage storefront owner:
 *
 * - Lorong galeri putih melengkung (dinding kiri/kanan, lantai, langit-langit)
 *   dengan barisan gambar besar 5 template di kedua dinding + kamera pointer
 *   (three.js, diimpor DINAMIS hanya saat gaya ini dipilih).
 * - Tiap kartu adalah `<button>` asli yang area kliknya diproyeksikan
 *   mengikuti bidang gambar melengkung (bisa diklik mouse, Enter/Space, dan
 *   tampil di pembaca layar).
 * - Klik kartu: hanya gambar dinding yang terlepas, miring, maju, membesar.
 *   Setelah gambar diam, jendela Live Web langsung tampil. Gambar tetap di
 *   kotak demo sampai pratinjau benar-benar siap (dokumen ter-paint, dan
 *   untuk Spatial Gallery / LeafThrough penanda muat hilang), lalu crossfade.
 *   Satu iframe, baru dimuat setelah angkat selesai. Tutup = Live Web hilang,
 *   gambar mengecil, miring, menempel.
 * - `prefers-reduced-motion`, hemat data, layar sempit, atau WebGL gagal →
 *   grid kartu statis; klik kartu tetap membuka demo live yang sama.
 */

const useIsomorphicLayoutEffect =
  typeof window === 'undefined' ? useEffect : useLayoutEffect;

const DESIGN_W = 1440;
const DESIGN_H = 900;
const LIVE_REVEAL_MS = 280;
/** Cukup untuk semua instance kartu yang terlihat di kedua dinding. */
const CARD_HIT_POOL = 32;

export default function SpiralHero({
  images = [],
  paused = false,
  settings,
  preview = false,
}: {
  images: MagazineImage[];
  /** true saat panel section / overlay lain menutupi hero → hentikan loop WebGL. */
  paused?: boolean;
  settings?: Partial<SpiralCorridorSettings>;
  /** Pratinjau CRUD: lorong hidup, klik kartu tidak membuka demo. */
  preview?: boolean;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasHostRef = useRef<HTMLDivElement>(null);
  const liveDialogRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const cardButtonsRef = useRef<Array<HTMLButtonElement | null>>([]);
  const imagesRef = useRef(images);
  const liveOpenRef = useRef(false);
  const liveSettledRef = useRef(false);
  const demoReadyRef = useRef(false);
  const pausedRef = useRef(paused);
  const previewRef = useRef(preview);
  const settingsRef = useRef(settings);
  const sceneRef = useRef<SpiralCorridorHandle | null>(null);

  useEffect(() => {
    pausedRef.current = paused;
    previewRef.current = preview;
  }, [paused, preview]);

  useEffect(() => {
    settingsRef.current = settings;
    sceneRef.current?.updateSettings(settings ?? {});
  }, [settings]);

  const [mode, setMode] = useState<'pending' | 'fallback' | 'webgl'>('pending');
  const [liveSession, setLiveSession] = useState<{
    index: number;
    originRect: SpiralCardRect | null;
  } | null>(null);
  const [liveMotion, setLiveMotion] = useState<'entering' | 'open' | 'closing'>('open');
  const [canvasSettled, setCanvasSettled] = useState(false);
  const [demoReady, setDemoReady] = useState(false);
  const [previewArmed, setPreviewArmed] = useState(false);
  const [previewDevice, setPreviewDevice] = useState<PreviewDeviceKey>('desktop');
  const [desktopInfoOpen, setDesktopInfoOpen] = useState(false);
  const [mobileInfoOpen, setMobileInfoOpen] = useState(false);
  const [compactStage, setCompactStage] = useState(false);
  const [viewportSize, setViewportSize] = useState({ w: 1280, h: 800 });
  const lastPointerSelectAtRef = useRef(0);
  const lastTriggerIndexRef = useRef<number | null>(null);
  const openLiveRef = useRef<
    (
      index: number,
      originRect?: SpiralCardRect | null,
      instance?: SpiralCardInstance | null
    ) => void
  >(() => {});
  const finishCloseRef = useRef<() => void>(() => {});
  const liftHeldRef = useRef(false);
  const [pictureHeld, setPictureHeld] = useState(false);
  const revealTimerRef = useRef<number | null>(null);
  const beginLiveRevealRef = useRef<() => void>(() => {});

  const clearRevealTimer = useCallback(() => {
    if (revealTimerRef.current !== null) {
      window.clearTimeout(revealTimerRef.current);
      revealTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    imagesRef.current = images;
  }, [images]);

  useEffect(() => {
    return () => clearRevealTimer();
  }, [clearRevealTimer]);

  const prefersReducedMotion = useCallback(() => {
    return (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  }, []);

  const beginLiveReveal = useCallback(() => {
    clearRevealTimer();
    setLiveMotion('open');
    if (prefersReducedMotion()) {
      liveSettledRef.current = true;
      setCanvasSettled(true);
      return;
    }
    liveSettledRef.current = false;
    setCanvasSettled(false);
    revealTimerRef.current = window.setTimeout(() => {
      liveSettledRef.current = true;
      setCanvasSettled(true);
      revealTimerRef.current = null;
    }, LIVE_REVEAL_MS);
  }, [clearRevealTimer, prefersReducedMotion]);

  useEffect(() => {
    beginLiveRevealRef.current = beginLiveReveal;
  }, [beginLiveReveal]);

  const finishClose = useCallback(() => {
    clearRevealTimer();
    liveOpenRef.current = false;
    liveSettledRef.current = false;
    liftHeldRef.current = false;
    setPictureHeld(false);
    sceneRef.current?.resetLift();
    sceneRef.current?.setHiddenImage(null);
    setLiveSession(null);
    setLiveMotion('open');
    setCanvasSettled(false);
    setDemoReady(false);
    demoReadyRef.current = false;
    setPreviewArmed(false);
    setPreviewDevice('desktop');
    setDesktopInfoOpen(false);
    setMobileInfoOpen(false);
    const triggerIdx = lastTriggerIndexRef.current;
    lastTriggerIndexRef.current = null;
    if (triggerIdx !== null) {
      const btn = cardButtonsRef.current.find(
        (candidate) =>
          candidate &&
          candidate.dataset.imageIndex === String(triggerIdx) &&
          getComputedStyle(candidate).visibility !== 'hidden'
      );
      if (btn) btn.focus({ preventScroll: true });
    }
  }, [clearRevealTimer]);

  const openLive = useCallback(
    (
      index: number,
      originRect: SpiralCardRect | null = null,
      instance: SpiralCardInstance | null = null
    ) => {
      if (preview) return;
      const img = imagesRef.current[index];
      if (!img || !previewUrlOf(img)) return;
      lastTriggerIndexRef.current = index;
      liveOpenRef.current = true;
      liveSettledRef.current = false;
      liftHeldRef.current = false;
      setPictureHeld(false);
      clearRevealTimer();
      setCanvasSettled(false);
      setDemoReady(false);
      demoReadyRef.current = false;
      setPreviewArmed(false);
      setPreviewDevice('desktop');
      setDesktopInfoOpen(false);
      setMobileInfoOpen(false);
      setLiveSession({ index, originRect });

      const scene = sceneRef.current;
      const host = canvasHostRef.current ?? rootRef.current;
      const viewportW = host?.clientWidth || window.innerWidth;
      const viewportH = host?.clientHeight || window.innerHeight;
      const compact = viewportW <= 640 || viewportH <= 500;
      const demoBox = spiralLiveDemoBox({
        viewportW,
        viewportH,
        compact,
        reserveSidePanel: false,
      });
      const canLift =
        Boolean(scene) &&
        Boolean(originRect) &&
        !prefersReducedMotion() &&
        scene?.beginLift(
          index,
          demoBox.demoW,
          demoBox.demoH,
          demoBox.demoCx,
          demoBox.demoCy,
          instance ?? undefined
        ) === true;

      if (!canLift) {
        scene?.setHiddenImage(index);
        setPreviewArmed(true);
        beginLiveReveal();
        return;
      }

      scene?.setHiddenImage(index);
      setLiveMotion('entering');
    },
    [beginLiveReveal, clearRevealTimer, prefersReducedMotion, preview]
  );

  useEffect(() => {
    openLiveRef.current = openLive;
  }, [openLive]);

  useEffect(() => {
    finishCloseRef.current = finishClose;
  }, [finishClose]);

  const closeLive = useCallback(() => {
    if (!liveSession || liveMotion === 'closing') return;
    if (prefersReducedMotion() || !liveSession.originRect || !sceneRef.current) {
      finishClose();
      return;
    }
    clearRevealTimer();
    liveSettledRef.current = false;
    setCanvasSettled(false);
    sceneRef.current.setHiddenImage(null);
    setLiveMotion('closing');
    sceneRef.current.beginReturn();
  }, [clearRevealTimer, finishClose, liveMotion, liveSession, prefersReducedMotion]);

  const liveIndex = liveSession?.index ?? null;

  useIsomorphicLayoutEffect(() => {
    if (liveIndex !== null) {
      document.body.classList.add('mag-live-active');
    } else {
      document.body.classList.remove('mag-live-active');
    }
    if (liveIndex !== null && canvasSettled) {
      document.body.classList.add('spiral-live-settled');
      liveSettledRef.current = true;
      sceneRef.current?.setLiftHeldVisible(false);
    } else {
      document.body.classList.remove('spiral-live-settled');
      if (liveMotion !== 'open') {
        liveSettledRef.current = false;
      }
      sceneRef.current?.setLiftHeldVisible(true);
    }
    return () => {
      document.body.classList.remove('mag-live-active');
      document.body.classList.remove('spiral-live-settled');
    };
  }, [canvasSettled, liveIndex, liveMotion]);

  useEffect(() => {
    liveOpenRef.current = liveIndex !== null;
    demoReadyRef.current = demoReady;
    if (liveIndex !== null && liveMotion === 'open') {
      liveDialogRef.current?.focus({ preventScroll: true });
    }
  }, [liveIndex, liveMotion, demoReady]);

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
      // eslint-disable-next-line react-hooks/set-state-in-effect -- fallback hanya setelah cek reduced-motion di klien
      setMode('fallback');
      return;
    }
    const conn = (
      navigator as Navigator & { connection?: { saveData?: boolean } }
    ).connection;
    if (conn?.saveData === true) {
      setMode('fallback');
      return;
    }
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
            video: previewVideoOf(img) || undefined,
          })),
          buttons: cardButtonsRef.current,
          isPaused: () => liveSettledRef.current || pausedRef.current,
          isLiveOpen: () => liveOpenRef.current,
          isPreview: () => previewRef.current,
          onSelectPicture: (imageIndex, originRect) => {
            lastPointerSelectAtRef.current = performance.now();
            openLiveRef.current(imageIndex, originRect);
          },
          onLiftComplete: () => {
            liftHeldRef.current = true;
            setPictureHeld(true);
            setPreviewArmed(true);
            setLiveMotion('open');
            if (demoReadyRef.current) {
              beginLiveRevealRef.current();
            }
          },
          onReturnComplete: () => {
            finishCloseRef.current();
          },
          settings: settingsRef.current,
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
        handle.updateSettings(settingsRef.current ?? {});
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

  const markDemoReady = useCallback(() => {
    if (demoReadyRef.current) return;
    demoReadyRef.current = true;
    setDemoReady(true);
    if (liftHeldRef.current) {
      beginLiveReveal();
    }
  }, [beginLiveReveal]);

  // Syarat siap sama dengan MagazineShowcase: dokumen ter-paint, dan untuk
  // Spatial Gallery / LeafThrough menunggu [data-preview-loading] hilang.
  // `onLoad` saja terlalu dini — penanda bisa muncul setelah load, lalu kotak
  // demo hitam jika gambar mendarat sudah disembunyikan.
  useEffect(() => {
    if (!livePreviewUrl || !previewArmed || demoReady) return;
    return startPreviewReadyPoll({
      getFrame: () => iframeRef.current,
      expectedUrl: livePreviewUrl,
      templateId: liveTemplateId,
      onReady: markDemoReady,
    });
  }, [demoReady, livePreviewUrl, liveTemplateId, markDemoReady, previewArmed]);

  // --- Overlay demo live (satu iframe, dimuat hanya saat kartu diklik) ---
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
    const showSidePanel =
      canSplitDesktop && desktopInfoOpen && liveMotion === 'open';
    const showMobileSheet =
      hasDetails && !canSplitDesktop && mobileInfoOpen && liveMotion === 'open';
    const sidePanelW = viewportSize.w >= 1200 ? 320 : 288;
    const BORDER_TOTAL = 3;
    const { demoW, demoH, frameLeft, frameTop, frameW, frameH } =
      spiralLiveDemoBox({
        viewportW: viewportSize.w,
        viewportH: viewportSize.h,
        compact,
        reserveSidePanel: false,
      });
    const showLiveBadge = !compact && frameW >= 780;
    const ctrlHeight = compact ? 32 : 28;
    const isDesktopDevice = previewDevice === 'desktop';
    const deviceSpec = PREVIEW_DEVICES[previewDevice];
    const showLiveUi = liveMotion === 'open';
    const holdLandedPicture = pictureHeld && !canvasSettled;
    const demoSurface = holdLandedPicture ? 'transparent' : '#0d0d12';
    const scale = isDesktopDevice
      ? demoW / DESIGN_W
      : Math.min(
          (demoW - 24) / deviceSpec.width,
          (demoH - 24) / deviceSpec.height,
          1
        );
    const motionStyle: React.CSSProperties = {
      opacity: showLiveUi ? 1 : 0,
      visibility: 'visible',
      pointerEvents: showLiveUi ? 'auto' : 'none',
    };

    liveOverlay = (
      <>
        <div
          aria-hidden="true"
          className="spiral-live-backdrop"
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 1100,
            background: 'rgba(0,0,0,0.45)',
            opacity: showLiveUi ? 1 : 0,
            visibility: 'visible',
            pointerEvents: showLiveUi ? 'auto' : 'none',
            cursor: 'default',
          }}
        />
        <div
          key="spiral-live-frame"
          ref={liveDialogRef}
          className={`spiral-live-frame${liveMotion === 'closing' ? ' is-closing' : ''}`}
          role="dialog"
          aria-modal="true"
          aria-label={`Demo live ${altOf(liveImg) || 'template'}`}
          tabIndex={-1}
          aria-hidden={liveMotion === 'open' ? undefined : true}
          style={
            compact
              ? {
                  position: 'absolute',
                  inset: 0,
                  zIndex: 1101,
                  background: demoSurface,
                  boxShadow: 'none',
                  outline: 'none',
                  ...motionStyle,
                }
              : {
                  position: 'absolute',
                  left: frameLeft,
                  top: frameTop,
                  width: frameW,
                  height: frameH,
                  zIndex: 1101,
                  borderRadius: 10,
                  overflow: 'hidden',
                  border: '1.5px solid rgba(255,255,255,0.2)',
                  background: demoSurface,
                  boxShadow: 'none',
                  outline: 'none',
                  ...motionStyle,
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
              opacity: 1,
              pointerEvents: 'auto',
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
                    background: demoSurface,
                  }
                : {
                    position: 'absolute',
                    top: LIVE_HEADER,
                    left: 0,
                    right: 0,
                    bottom: 0,
                    overflow: 'hidden',
                    background: demoSurface,
                    display: !isDesktopDevice ? 'flex' : 'block',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }
            }
          >
            {!demoReady && showLiveUi && !pictureHeld && (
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
                      background: demoSurface,
                      flexShrink: 0,
                    }
                  : { display: 'contents' }
              }
            >
              <iframe
                ref={iframeRef}
                src={previewArmed ? livePreviewUrl : undefined}
                title={`Demo live: ${altOf(liveImg) || 'template'}`}
                data-spiral-template={liveTemplateId}
                onLoad={() => {
                  if (!previewArmed) return;
                  /* Template non-deferred siap segera setelah onLoad; template
                     deferred (spatial-gallery & leafthrough) dipantau oleh
                     polling [data-preview-loading]. */
                  if (!isDeferredReadyTemplate(liveTemplateId)) {
                    markDemoReady();
                  }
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

          {canSplitDesktop && liveMotion === 'open' && (
            <div
              className={`spiral-live-info-side${showSidePanel ? ' is-open' : ''}`}
              aria-hidden={showSidePanel ? undefined : true}
              inert={showSidePanel ? undefined : true}
              style={{
                top: LIVE_HEADER,
                width: sidePanelW,
              }}
            >
              <LiveTemplateInfoPanel img={liveImg} mode="side" />
            </div>
          )}

          {hasDetails && !canSplitDesktop && liveMotion === 'open' && (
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
    <div ref={rootRef} className="spiral-hero-stage">
      <div ref={canvasHostRef} className="spiral-hero-canvas" aria-hidden="true" />

      {mode === 'fallback' ? (
        <TemplateFallbackGrid
          images={images}
          onSelect={preview ? undefined : (_img, index) => openLive(index)}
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
                  if (liveOpenRef.current) return;
                  if (
                    event.detail !== 0 &&
                    performance.now() - lastPointerSelectAtRef.current < 300
                  ) {
                    return;
                  }
                  const btn = event.currentTarget;
                  const index = Number(btn.dataset.imageIndex);
                  const sideIdx = Number(btn.dataset.sideIdx);
                  const poolIndex = Number(btn.dataset.poolIndex);
                  if (!Number.isInteger(index) || index < 0) return;
                  const img = images[index];
                  if (!img) return;
                  const label = altOf(img) || `Template ${index + 1}`;
                  btn.setAttribute('aria-label', `Buka demo ${label}`);
                  const hostRect = rootRef.current?.getBoundingClientRect();
                  const btnRect = btn.getBoundingClientRect();
                  const originRect: SpiralCardRect | null =
                    hostRect && btnRect.width > 0 && btnRect.height > 0
                      ? {
                          left: btnRect.left - hostRect.left,
                          top: btnRect.top - hostRect.top,
                          width: btnRect.width,
                          height: btnRect.height,
                        }
                      : null;
                  const instance: SpiralCardInstance | null =
                    Number.isInteger(sideIdx) && Number.isInteger(poolIndex)
                      ? { imageIndex: index, sideIdx, poolIndex }
                      : null;
                  openLive(index, originRect, instance);
                }}
                disabled={preview}
                style={{ visibility: 'hidden' }}
              >
                <span className="spiral-card-shape" aria-hidden="true" />
                <span className="spiral-card-label" aria-hidden="true" />
              </button>
            ))}
          </div>
          {mode === 'webgl' ? (
            <p className="spiral-hero-hint" aria-hidden="true">
              {preview
                ? 'Geser kursor atau gulir untuk mencoba lorong'
                : 'Gulir / geser untuk menyusuri lorong · ketuk kartu untuk live preview'}
            </p>
          ) : null}
        </>
      )}

      {liveOverlay}
    </div>
  );
}
