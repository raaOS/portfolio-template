'use client';


/**
 * MagazineShowcase — panggung hero koridor lembaran majalah (WebGL).
 *
 * Sumber: komponen "Magazine Flip" dari Originkit (www.originkit.dev),
 * lisensi MIT, kode disalin dari prompt AI-nya atas permintaan owner
 * (2026-10-19) — TANPA CLI/registry/key: seluruh kode sudah disertakan
 * dalam prompt, jadi tidak ada dependensi runtime baru (three sudah ada
 * di project). Pengganti `LiveStage` (3 iframe live ±4,7 MB).
 *
 * Penyesuaian atas kode asli (tracker #170/#171):
 * 1. CELL_MAX 512 → 1024 — ketajaman atlas saat lembaran di-zoom.
 * 2. `images` wajib (tanpa default foto Unsplash) + `previewUrl` per
 *    lembaran (alamat demo live).
 * 3. Mesin gerak: drift konstan DIGANTI luncur → snap → jeda (v1.3.48);
 *    setiap kali koridor tenang, lembaran terdekat ditarik terangkat
 *    menghadap kamera, lalu sebuah iframe DEMO LIVE sungguhan
 *    ditumpangkan presisi di atasnya (bisa scroll/klik di dalamnya).
 *    LIVE_HOLD_SEC otomatis lanjut ke lembaran berikut; pemilik
 *    berinteraksi dengan demo (klik/scroll di iframe) → siklus berhenti
 *    sampai ditutup lewat tombol ✕ (v1.4.5 — backdrop & Esc tidak lagi
 *    menutup). Tanpa popup — lembarannya sendiri yang menjadi live
 *    (keputusan owner v1.3.48, menggantikan TemplateDetailModal).
 * 4. `prefers-reduced-motion` / gagal WebGL → grid kartu statis; klik
 *    kartu membuka demo di TAB BARU.
 * 5. Latar transparan — koridor mengambang di atas split off-white/biru.
 * 6. Nav keyboard sr-only (3 tombol) — aksesibilitas tanpa mouse.
 * 7. (v1.3.49, dirapikan v1.3.55) **Video preview di lembaran bergerak**:
 *    SEMUA lembaran yang punya rekaman (ber-ulang di koridor sekalipun)
 *    dilapisi video (muted, loop) yang mengikuti persis
 *    gerak & lengkungan lembaran — kesan "hidup" saat koridor meluncur,
 *    tanpa iframe berat. Sumber video: `previewVideo` per slot dari D1
 *    (panel admin "Video Hero" — owner upload rekaman sendiri, route
 *    API owner-only) SAJA (v1.3.53: fallback video default bawaan
 *    `/landing/*.mp4` dihapus atas permintaan owner — slot tanpa rekaman
 *    = gambar screenshot statis). Sembunyi otomatis saat lembaran
 *    terangkat/live tayang, tab tersembunyi, atau video gagal dimuat
 *    (kembali ke gambar).
 * 8. (v1.3.76) **Ukuran & kerapatan**: lembaran 720×450 → 960×600
 *    (rasio 16:10 dipertahankan — syarat overlay live 1440×900), spacing
 *    5 → 2 (jarak 0.5× → 0.26× lebar lembaran, −31%) dan drift 1.2 → 0.62
 *    supaya ritme luncur tetap ±3,5 dtk/lembaran. Sel atlas 1024 → 1536
 *    dan resolusi pass pick 1600 → 2048. Nol perubahan logika: hit-test
 *    tetap memakai vertex shader + uniforms yang sama dengan scene.
 *
 * Interaksi bawaan terjaga: drag/scroll menjelajah koridor (guliran
 * halaman TIDAK tertelan — touchAction pan-y; drag berakhir = snap ke
 * posisi lembaran terdekat), Esc hanya membatalkan lembaran yang BELUM
 * menjadi live (demo live ditutup lewat ✕), gambar gagal muat digambar
 * ulang sebagai kartu bernomor. Saat tab tersembunyi browser
 * menghentikan rAF → seluruh siklus ikut jeda.
 */

import * as React from 'react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ExternalLink, Info } from 'lucide-react';
import { LiveTemplateInfoPanel } from './LiveTemplateInfoPanel';
import {
  altOf,
  makeConfig,
  offsetOf,
  openDemo,
  previewUrlOf,
  previewVideoOf,
  srcOf,
  templateIdOf,
  type MagazineImage,
  type MagazineShowcaseProps,
} from './magazine/magazineConfig';
import { MagazineScene } from './magazine/MagazineScene';
import {
  PREVIEW_DEVICES,
  PreviewDeviceSwitcher,
  type PreviewDeviceKey,
} from '@/components/templates/PreviewDeviceFrame';

/* Class `mag-live-active` harus terpasang SEBELUM paint (navbar & kanvas
   disembunyikan CSS). Dengan useEffect, tepat 1 frame overlay live tampil
   bersama navbar (terukur via probe rAF di produksi v1.3.98). Pola alias
   isomorphic sama dengan useWindowInitialization.ts — SSR tetap memakai
   useEffect agar tidak memicu peringatan React. */
const useIsomorphicLayoutEffect =
  typeof window === 'undefined' ? useEffect : useLayoutEffect;

/** Hentikan polling kesiapan demo (jika ada) — dipakai saat fokus pindah/tutup. */
function clearDemoReadyPoll(ref: React.MutableRefObject<number | null>) {
  if (ref.current !== null) {
    window.clearTimeout(ref.current);
    ref.current = null;
  }
}

const NON_SPATIAL_READY_POLL_MS = 100;
const NON_SPATIAL_READY_TIMEOUT_MS = 4000;
const DEFERRED_READY_POLL_MS = 100;
const DEFERRED_READY_TIMEOUT_MS = 12000;
const KEEP_ALIVE_TTL_MS = 60000;
/** Template WebGL 3D tidak diparkir agar tidak memicu 2 konteks WebGL aktif bersamaan. */
const KEEP_ALIVE_EXCLUDED_TEMPLATES = new Set(['spatial-gallery', 'leafthrough']);
/** Template yang menampilkan penanda `data-preview-loading` selama inisialisasi 3D/raster. */
const DEFERRED_READY_TEMPLATES = new Set(['spatial-gallery', 'leafthrough']);

/** Cek apakah dokumen target iframe sudah ter-paint lengkap dengan stylesheet-nya
    (bukan about:blank, URL lama, atau HTML tanpa CSS). */
function isIframeDocumentPainted(frame: HTMLIFrameElement, expectedUrl: string): boolean {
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

function canKeepAliveIframe(frame: HTMLIFrameElement | null, templateId: string): boolean {
  if (!frame || !templateId || KEEP_ALIVE_EXCLUDED_TEMPLATES.has(templateId)) return false;
  try {
    const doc = frame.contentDocument;
    if (!doc) return false;
    // Jika pengguna sempat memutar YouTube di dalam demo (mis. OS Desktop),
    // unmount total agar tidak ada audio bocor di latar belakang.
    if (
      doc.querySelector(
        'iframe[src*="youtube.com"], iframe[src*="youtu.be"], #hidden-youtube-player'
      )
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function pauseIframeMedia(frame: HTMLIFrameElement | null) {
  if (!frame) return;
  try {
    const doc = frame.contentDocument;
    if (!doc) return;
    doc.querySelectorAll<HTMLMediaElement>('video, audio').forEach((media) => {
      if (!media.paused) {
        if (media.tagName === 'VIDEO') {
          media.dataset.magWasPlaying = '1';
        }
        media.pause();
      }
    });
  } catch {
    // Abaikan jika dokumen iframe tidak dapat diakses.
  }
}

function resumeIframeMedia(frame: HTMLIFrameElement | null) {
  if (!frame) return;
  try {
    const doc = frame.contentDocument;
    if (!doc) return;
    doc.querySelectorAll<HTMLVideoElement>('video[data-mag-was-playing="1"]').forEach((video) => {
      delete video.dataset.magWasPlaying;
      video.play().catch(() => {});
    });
  } catch {
    // Abaikan jika dokumen iframe tidak dapat diakses.
  }
}

export type { MagazineImage, MagazineShowcaseProps } from './magazine/magazineConfig';
export {
  sameOriginMediaUrl,
  previewVideoOf,
  templateIdOf,
  videoSlotIndices,
} from './magazine/magazineConfig';

/** Penyesuaian #4: kartu statis — dipakai saat reduced-motion/gagal WebGL;
    klik kartu membuka demo live di tab baru (tanpa popup). */
function FallbackGrid({ images }: { images: MagazineImage[] }) {
  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        overflowY: 'auto',
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(min(240px, 42vw), 1fr))',
        gap: 16,
        alignContent: 'safe center',
        padding: '16px clamp(16px, 6vw, 80px)',
      }}
    >
      {images.map((img, i) => {
        const label = altOf(img) || `Template ${i + 1}`;
        return (
          <button
            key={img.previewUrl || `${img.src}-${i}`}
            type="button"
            onClick={() => openDemo(img)}
            aria-label={`Buka demo ${label}`}
            style={{
              position: 'relative',
              aspectRatio: '16 / 10',
              borderRadius: 12,
              overflow: 'hidden',
              border: '1.5px solid #0d0d10',
              background: '#fff',
              cursor: 'pointer',
              padding: 0,
            }}
          >
            <img
              src={srcOf(img)}
              alt={altOf(img)}
              style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
            />
            <span
              style={{
                position: 'absolute',
                left: 10,
                bottom: 10,
                padding: '4px 9px',
                borderRadius: 6,
                background: 'rgba(13, 13, 16, 0.88)',
                color: '#ffffff',
                fontSize: 11.5,
                fontWeight: 600,
                lineHeight: 1.2,
                pointerEvents: 'none',
              }}
            >
              {label}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export default function MagazineShowcase({
  images,
  background = 'transparent',
  style,
}: MagazineShowcaseProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const liveDialogRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<MagazineScene | null>(null);
  const mountedImageKeyRef = useRef<string | null>(null);
  const [fallback, setFallback] = useState(false);
  const [live, setLive] = useState<{
    index: number;
    rect: { left: number; top: number; width: number; height: number };
  } | null>(null);
  const [demoReady, setDemoReady] = useState(false);
  const [preloadingIndex, setPreloadingIndex] = useState<number | null>(null);
  /* v1.4.4 — umpan balik segera: lembaran butuh 0,43 dtk untuk naik, dan
     dulu tidak ada indikator apa pun selama itu → pengunjung mengetuk lagi.
     `arming` menampilkan pil "Menyiapkan demo live…" sejak tap pertama. */
  const [arming, setArming] = useState(false);
  const [previewDevice, setPreviewDevice] = useState<PreviewDeviceKey>('desktop');
  const [desktopInfoOpen, setDesktopInfoOpen] = useState(true);
  const [mobileInfoOpen, setMobileInfoOpen] = useState(false);

  /* v1.3.100 — HP / layar pendek: demo live tampil LAYAR PENUH dengan layout
     responsif milik halaman demo. Sebelumnya iframe 1440x900 diperkecil ke
     lembaran (312x195 di 390x844) sehingga teks demo tak terbaca dan header
     kontrol meluber. Ambang: lebar <=640 px atau tinggi <=500 px (HP miring). */
  const [compactStage, setCompactStage] = useState(false);
  const [viewportSize, setViewportSize] = useState({ w: 1280, h: 800 });
  useEffect(() => {
    const sync = () => {
      setCompactStage(window.innerWidth <= 640 || window.innerHeight <= 500);
      setViewportSize({ w: window.innerWidth, h: window.innerHeight });
    };
    sync();
    window.addEventListener('resize', sync);
    return () => window.removeEventListener('resize', sync);
  }, []);

  const preloadedUrlRef = useRef('');
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const parkTimerRef = useRef<number | null>(null);
  const liveRef = useRef(live);

  // Ref agar callback terbaru terpakai tanpa mereset scene (disinkronkan
  // di effect — pola wajib React Compiler; lihat Dock.tsx isClientHydrated).
  const imagesRef = useRef(images);
  useEffect(() => {
    imagesRef.current = images;
    liveRef.current = live;
  });

  const imageKey = images
    .map((img) => `${srcOf(img)}@${offsetOf(img)}@${previewVideoOf(img)}`)
    .join('|');

  const clearParkedIframe = React.useCallback(() => {
    clearDemoReadyPoll(parkTimerRef);
    preloadedUrlRef.current = '';
    setDemoReady(false);
    setPreloadingIndex(null);
  }, []);

  const startPreloadForIndex = React.useCallback((index: number) => {
    const list = imagesRef.current;
    const img = index >= 0 ? list[index % Math.max(1, list.length)] : undefined;
    const url = img ? previewUrlOf(img) : '';
    if (!url) return;
    clearDemoReadyPoll(parkTimerRef);
    // Jika URL template yang sama sudah/sedang dimuat di iframe tunggal,
    // pertahankan status siapnya — jangan reset ke loading lagi.
    if (preloadedUrlRef.current === url) {
      setPreloadingIndex(index);
      return;
    }
    preloadedUrlRef.current = url;
    setDemoReady(false);
    setPreloadingIndex(index);
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    /* eslint-disable react-hooks/set-state-in-effect */
    // Probe kemampuan hanya bisa saat mount (komponen juga di-SSR, jadi
    // matchMedia/WebGL tidak ada saat render awal) — pola sama dengan
    // Dock.tsx `isClientHydrated`.
    //
    // Penyesuaian #4: kurangi-gerak → grid statis.
    if (
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      setFallback(true);
      return;
    }

    let scene: MagazineScene;
    try {
      scene = new MagazineScene(container, makeConfig(imagesRef.current));
    } catch {
      // WebGL tidak tersedia → grid statis.
      setFallback(true);
      return;
    }
    /* eslint-enable react-hooks/set-state-in-effect */
    scene.onFocusStart = (index) => {
      // v1.4.4 — hanya tampilkan "Menyiapkan demo live…" bila lembaran ini
      // memang punya alamat demo; tap di ruang kosong tidak memanggil ini.
      const list = imagesRef.current;
      const img = list[index % Math.max(1, list.length)];
      const url = img ? previewUrlOf(img) : '';
      if (!url) return;
      startPreloadForIndex(index);
      setArming(true);
    };
    scene.onLive = (index, rect) => {
      // Jangan sentuh `liveReady` / `demoReady` di sini: iframe preload & live satu elemen.
      clearDemoReadyPoll(parkTimerRef);
      const list = imagesRef.current;
      const img = list[index % Math.max(1, list.length)];
      const url = img ? previewUrlOf(img) : '';
      if (url) {
        preloadedUrlRef.current = url;
        setPreloadingIndex(index);
      }
      resumeIframeMedia(iframeRef.current);
      setArming(false);
      const nextLive = { index, rect };
      liveRef.current = nextLive;
      setLive(nextLive);
    };
    scene.onLiveEnd = () => {
      clearDemoReadyPoll(parkTimerRef);
      preloadedUrlRef.current = '';
      liveRef.current = null;
      setArming(false);
      setDemoReady(false);
      setLive(null);
      setPreloadingIndex(null);
      setPreviewDevice('desktop');
    };
    scene.onContextLost = () => {
      // Jika konteks WebGL induk hilang (mis. tekanan memori GPU mobile) dan
      // live sedang tidak terbuka, jatuhkan ke grid kartu agar tidak blank.
      if (!liveRef.current) {
        setFallback(true);
      }
    };
    sceneRef.current = scene;
    mountedImageKeyRef.current = imagesRef.current
      .map((img) => `${srcOf(img)}@${offsetOf(img)}@${previewVideoOf(img)}`)
      .join('|');
    scene.setSize(container.clientWidth, container.clientHeight);
    scene.start();
    // v1.5.7 — TIDAK ada lagi iframe "hangat" otomatis maupun prefetch
    // /preview/*: demo baru dimuat saat lembaran diketuk (onFocusStart),
    // agar selalu tepat 1 request per klik (bukan double fetch prefetch + iframe).

    const ro = new ResizeObserver(() => {
      scene.setSize(container.clientWidth, container.clientHeight);
    });
    ro.observe(container);

    // Pause rAF + Video Hero saat Hero di-scroll keluar layar agar Sections 01–04
    // berjalan mulus tanpa beban GPU background.
    let io: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== 'undefined') {
      io = new IntersectionObserver(
        (entries) => {
          const visible = entries.some((entry) => entry.isIntersecting);
          scene.setInView?.(visible);
        },
        { threshold: 0.01 }
      );
      io.observe(stageRef.current ?? container);
    }

    const onVisibilityChange = () => {
      if (document.hidden && !liveRef.current && preloadedUrlRef.current) {
        clearParkedIframe();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      clearDemoReadyPoll(parkTimerRef);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      io?.disconnect();
      ro.disconnect();
      scene.dispose();
      sceneRef.current = null;
      mountedImageKeyRef.current = null;
    };
  }, [clearParkedIframe, startPreloadForIndex]);

  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    if (mountedImageKeyRef.current === imageKey) return;
    mountedImageKeyRef.current = imageKey;
    scene.updateConfig(makeConfig(imagesRef.current));
  }, [imageKey]);

  // Elevasi panggung ke atas navbar saat live demo aktif. useLayoutEffect:
  // class harus terpasang di commit yang sama dengan overlay live, supaya
  // tidak ada satu frame pun di mana navbar masih terlihat di atas overlay.
  useIsomorphicLayoutEffect(() => {
    if (live) {
      document.body.classList.add('mag-live-active');
    } else {
      document.body.classList.remove('mag-live-active');
    }
    return () => {
      document.body.classList.remove('mag-live-active');
    };
  }, [live]);

  // Pindahkan fokus ke dialog Live Web saat dibuka agar navigasi keyboard tidak
  // tertinggal di halaman belakang.
  useEffect(() => {
    if (live) {
      liveDialogRef.current?.focus({ preventScroll: true });
    }
  }, [live]);

  const activeIndex = live?.index ?? preloadingIndex ?? -1;
  const activeImg =
    activeIndex >= 0 ? images[activeIndex % Math.max(1, images.length)] : undefined;
  const activePreviewUrl = activeImg ? previewUrlOf(activeImg) : '';
  const activeTemplateId = activeImg ? templateIdOf(activeImg) : '';

  // Lepas spinner lebih awal begitu dokumen iframe sudah interactive & stylesheet
  // termuat (tanpa menunggu aset non-lazy di window.onload). Untuk template
  // deferred (spatial-gallery & leafthrough), pantau `[data-preview-loading]`
  // langsung sejak mount agar tidak perlu menunggu onLoad terlebih dahulu.
  useEffect(() => {
    if (!activePreviewUrl || demoReady) return;

    const isDeferred = DEFERRED_READY_TEMPLATES.has(activeTemplateId);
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
      const frame = iframeRef.current;
      if (!isDeferred) {
        if (frame && isIframeDocumentPainted(frame, activePreviewUrl)) {
          setDemoReady(true);
          return;
        }
      } else if (
        frame &&
        (paintedAt !== null || isIframeDocumentPainted(frame, activePreviewUrl))
      ) {
        if (paintedAt === null) paintedAt = performance.now();
        let marker: Element | null = null;
        let docReadyState = '';
        let pathMatches = false;
        try {
          const doc = frame.contentDocument;
          const targetPath = new URL(activePreviewUrl, window.location.origin).pathname;
          const currentPath = frame.contentWindow?.location?.pathname ?? '';
          pathMatches = currentPath === targetPath;
          marker = doc?.querySelector('[data-preview-loading]') ?? null;
          docReadyState = doc?.readyState ?? '';
        } catch {
          setDemoReady(true);
          return;
        }
        if (pathMatches) {
          if (marker) {
            sawLoader = true;
          } else if (
            sawLoader ||
            (docReadyState === 'complete' && performance.now() - paintedAt >= 250)
          ) {
            setDemoReady(true);
            return;
          }
        }
      }
      if (performance.now() - startedAt >= timeoutMs) {
        setDemoReady(true);
        return;
      }
      timerId = window.setTimeout(checkReady, pollMs);
    };

    timerId = window.setTimeout(checkReady, pollMs);
    return () => {
      cancelled = true;
      if (timerId !== null) window.clearTimeout(timerId);
    };
  }, [activePreviewUrl, activeTemplateId, demoReady]);

  // Penyesuaian #6: jalur keyboard — tanpa mouse, template tetap terbuka.
  const firstAlt = images[0] ? altOf(images[0]) : '';

  /** v1.4.5 — satu-satunya jalan menutup demo live adalah tombol ✕.
      Backdrop & Esc sengaja dicabut: keduanya berulang kali menutup demo
      tanpa sengaja (klik di luar frame / Esc untuk UI browser). */
  const closeLive = () => {
    const wasLive = live !== null;
    const canPark =
      wasLive && demoReady && canKeepAliveIframe(iframeRef.current, activeTemplateId);
    setArming(false);
    sceneRef.current?.releaseFocus({ silent: true });
    clearDemoReadyPoll(parkTimerRef);
    liveRef.current = null;
    setLive(null);
    setPreviewDevice('desktop');
    setMobileInfoOpen(false);

    if (canPark) {
      // Keep-alive 1 iframe non-WebGL terakhir selama 60 detik agar buka ulang
      // template yang sama berlangsung instan; jeda semua media & bersihkan
      // otomatis bila TTL habis atau tab disembunyikan.
      pauseIframeMedia(iframeRef.current);
      parkTimerRef.current = window.setTimeout(() => {
        parkTimerRef.current = null;
        if (!liveRef.current) {
          clearParkedIframe();
        }
      }, KEEP_ALIVE_TTL_MS);
      return;
    }

    preloadedUrlRef.current = '';
    setDemoReady(false);
    setPreloadingIndex(null);
  };

  if (fallback) {
    return (
      <>
        <FallbackGrid images={images} />
        <nav aria-label="Pilih template" className="sr-only">
          {images.map((img, i) => (
            <button key={img.previewUrl || `${img.src}-${i}`} type="button" onClick={() => openDemo(img)}>
              {altOf(img) || `Template ${i + 1}`}
            </button>
          ))}
        </nav>
      </>
    );
  }

  const DESIGN_WIDTH = 1440;
  const DESIGN_HEIGHT = 900;

  return (
    <>
      <div
        ref={stageRef}
        style={{
          position: 'relative',
          width: '100%',
          height: '100%',
          minWidth: 200,
          minHeight: 200,
          overflow: 'hidden',
          background,
          ...style,
        }}
      >
        {/* Host kanvas WebGL terpisah dari dialog Live Web agar elemen interaktif
            modal tidak terkurung di dalam role="img" (childrenArePresentational). */}
        <div
          ref={containerRef}
          role="img"
          aria-label={
            firstAlt
              ? `Koridor majalah berisi demo ${firstAlt} dan karya lain — gulir untuk menjelajah, ketuk untuk membuka demo`
              : 'Koridor majalah berisi demo template — gulir untuk menjelajah, ketuk untuk membuka demo'
          }
          style={{
            position: 'absolute',
            inset: 0,
            cursor: 'grab',
            touchAction: 'pan-y',
          }}
        />
        {!live && (
          <span
            // v1.4.4 — saat "Menyiapkan demo live…" status ini informatif,
            // jadi jangan disembunyikan dari pembaca layar.
            aria-hidden={arming ? undefined : true}
            style={{
              position: 'absolute',
              left: '50%',
              bottom: 'clamp(14px, 4vh, 34px)',
              transform: 'translateX(-50%)',
              zIndex: 2,
              pointerEvents: 'none',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              padding: '6px 14px',
              borderRadius: 999,
              background: 'rgba(10,10,14,0.42)',
              color: 'rgba(255,255,255,0.92)',
              fontSize: 12,
              letterSpacing: '0.02em',
              whiteSpace: 'nowrap',
              backdropFilter: 'blur(6px)',
            }}
          >
            {arming ? (
              /* v1.4.4 — umpan balik instan sejak tap (rise 0,43 dtk). */
              <span role="status">Menyiapkan demo live…</span>
            ) : (
              <>
                <span style={{ opacity: 0.7 }}>geser</span>
                <span>·</span>
                <span>ketuk lembaran untuk mencoba web live</span>
              </>
            )}
          </span>
        )}

        {/* Satu iframe dipakai untuk preload & live (v1.3.96). Elemen yang sama
            dipertahankan saat lembaran terangkat supaya demo TIDAK memuat ulang;
            dulu preload dibuang dan iframe live memuat dari nol sehingga poster
            "Memuat demo live…" tampil ~1 dtk lebih lama. */}
        {(live || preloadingIndex !== null) && (() => {
          const index = live?.index ?? preloadingIndex ?? -1;
          const img =
            index >= 0 ? images[index % Math.max(1, images.length)] : undefined;
          if (!img) return null;
          // Tanpa previewUrl tidak ada demo yang bisa ditayangkan — jangan
          // memasang iframe ber-src kosong (itu memuat halaman ini sendiri).
          const previewUrl = previewUrlOf(img);
          if (!previewUrl) return null;

          const compact = Boolean(live) && compactStage;
          /* Header ringkas 48 px di HP, 40 px di desktop/tablet. */
          const LIVE_HEADER = compact ? 48 : 40;
          const hasDetails = Boolean(img.description || (img.features && img.features.length > 0));
          const canSplitDesktop = !compact && Boolean(live) && hasDetails && viewportSize.w >= 960;
          const showSidePanel = canSplitDesktop && desktopInfoOpen;
          const showMobileSheet = Boolean(live) && hasDetails && !canSplitDesktop && mobileInfoOpen;

          const sidePanelW = viewportSize.w >= 1200 ? 336 : 300;
          const activeSideW = showSidePanel ? sidePanelW : 0;
          const padX = viewportSize.w >= 960 ? 20 : 14;
          const padY = viewportSize.w >= 960 ? 18 : 14;
          // Kompensasi 1.5px × 2 border (box-sizing: border-box) agar 0 px iframe terpotong.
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

          // Responsif header bar pada desktop & tablet (641–959px): judul selalu terbaca
          // dan tombol ✕ tidak pernah meluber keluar bingkai atau layar.
          const showLiveBadge = !compact && frameW >= 780;
          const showDeviceDims = !compact && frameW >= 920;
          const compactDeviceIcons = !compact && frameW < 720;
          const showTabBaruLabel = !compact && frameW >= 780;
          const ctrlHeight = compact ? 32 : 28;

          const isDesktopDevice = previewDevice === 'desktop';
          const deviceSpec = PREVIEW_DEVICES[previewDevice];
          const availW = !live ? DESIGN_WIDTH : demoW;
          const availH = !live ? DESIGN_HEIGHT : demoH;
          const scale = !live
            ? 0.0007
            : isDesktopDevice
            ? availW / DESIGN_WIDTH
            : Math.min(
                (availW - 24) / deviceSpec.width,
                (availH - 24) / deviceSpec.height,
                1
              );
          const preloadW =
            compactStage && typeof window !== 'undefined'
              ? window.innerWidth
              : DESIGN_WIDTH;
          const preloadH =
            compactStage && typeof window !== 'undefined'
              ? Math.max(320, window.innerHeight - LIVE_HEADER)
              : DESIGN_HEIGHT;

          return (
            <>
              {/* v1.4.5 — scrim visual saja: TIDAK menutup demo (hanya ✕).
                  `display:none` saat preload supaya posisi anak tetap stabil
                  (iframe tidak di-remount). Saat live, elemen ini juga menahan
                  klik agar tidak menembus ke kanvas di belakang. */}
              <div
                key="mag-backdrop"
                aria-hidden="true"
                style={{
                  display: live ? 'block' : 'none',
                  position: 'absolute',
                  inset: 0,
                  zIndex: 2,
                  background: 'rgba(0,0,0,0.45)',
                  cursor: 'default',
                }}
              />

              {/* Kontainer frame live terpusat presisi 16:10 (atau 1x1
                  tersembunyi saat preload — elemen & iframe tetap sama). */}
              <div
                key="mag-frame"
                ref={liveDialogRef}
                role={live ? 'dialog' : undefined}
                aria-modal={live ? true : undefined}
                aria-label={live ? `Demo live ${altOf(img) || 'template'}` : undefined}
                tabIndex={live ? -1 : undefined}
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
                    : live
                    ? {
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
                    : {
                        position: 'absolute',
                        width: 1,
                        height: 1,
                        overflow: 'hidden',
                        opacity: 0,
                        pointerEvents: 'none',
                        border: 0,
                      }
                }
              >
                {/* Top Header Bar: selalu menempel rapi di bagian atas frame
                    (seragam di desktop, tablet, maupun HP tanpa melompat saat toggle Info). */}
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
                        boxShadow: 'none',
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
                      {altOf(img) || 'Live Demo'}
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

                  {!compact && live && (
                    <PreviewDeviceSwitcher
                      value={previewDevice}
                      onChange={setPreviewDevice}
                      id="mag-live-device"
                      showDimensions={showDeviceDims}
                      compact={compactDeviceIcons}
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
                        aria-expanded={canSplitDesktop ? desktopInfoOpen : mobileInfoOpen}
                        title={
                          (canSplitDesktop ? desktopInfoOpen : mobileInfoOpen)
                            ? 'Sembunyikan info template'
                            : 'Lihat info template'
                        }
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

                    {/* v1.3.82 — pintu masuk jualan langsung dari demo yang
                        sedang dilihat: /checkout?template=<id> memilih
                        template itu di form checkout. `orderable: false`
                        menyembunyikan tombol untuk demo non-produk. */}
                    {img.orderable !== false && (
                      <Link
                        href={`/checkout?template=${templateIdOf(img)}`}
                        className="mag-live-ctrl"
                        title={`Pesan template ${altOf(img) || ''}`.trim()}
                        aria-label={`Pesan template ${altOf(img) || 'ini'}`}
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
                      onClick={() => openDemo(img)}
                      title="Buka di tab baru"
                      aria-label="Buka demo di tab baru"
                      style={{
                        border: 'none',
                        background: 'rgba(255,255,255,0.12)',
                        color: '#fff',
                        borderRadius: 6,
                        padding: showTabBaruLabel ? '0 9px' : 0,
                        width: showTabBaruLabel ? undefined : ctrlHeight,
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
                      {showTabBaruLabel && <span>Tab Baru</span>}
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
                      ✕
                    </button>
                  </div>
                </div>

                {/* Scaled Iframe Viewport (desktop 1440x900; tablet/HP centered; HP layar penuh) */}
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
                          borderRadius: 0,
                          background: '#0d0d12',
                          display: live && !isDesktopDevice ? 'flex' : 'block',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }
                  }
                >
                  {/* Spinner diletakkan di dalam viewport demo agar selalu presisi
                      di tengah area demo gelap (tidak bergeser menabrak panel putih). */}
                  {!demoReady && (
                    <div role="status" className="mag-live-loading">
                      <span className="mag-live-spinner" aria-hidden="true" />
                      <span>Memuat demo live…</span>
                      <span className="mag-live-loading-sub">
                        {altOf(img) || 'Template'} · buka pertama bisa beberapa detik
                      </span>
                    </div>
                  )}

                  <div
                    style={
                      !compact && live && !isDesktopDevice
                        ? {
                            width: Math.round(deviceSpec.width * scale) + BORDER_TOTAL,
                            height: Math.round(deviceSpec.height * scale) + BORDER_TOTAL,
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
                      src={previewUrl}
                      title={`Demo live: ${altOf(img) || 'template'}`}
                      tabIndex={live ? undefined : -1}
                      aria-hidden={live ? undefined : true}
                      onLoad={() => {
                        /* Template non-deferred siap segera setelah onLoad; template
                           deferred (spatial-gallery & leafthrough) dipantau langsung
                           oleh effect polling [data-preview-loading]. */
                        if (!DEFERRED_READY_TEMPLATES.has(templateIdOf(img))) {
                          setDemoReady(true);
                        }
                      }}
                      style={{
                        width: compact
                          ? '100%'
                          : `${live ? deviceSpec.width : preloadW}px`,
                        height: compact
                          ? '100%'
                          : `${live ? deviceSpec.height : preloadH}px`,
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

                {/* Panel deskripsi template di samping kanan Live Web (Desktop >=960px) */}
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
                    <LiveTemplateInfoPanel img={img} mode="side" />
                  </div>
                )}

                {/* Sheet deskripsi template di HP / layar sempit (buka lewat tombol Info) */}
                {showMobileSheet && (
                  <div
                    style={{
                      position: 'absolute',
                      top: compact
                        ? `calc(${LIVE_HEADER}px + env(safe-area-inset-top, 0px))`
                        : LIVE_HEADER,
                      left: 0,
                      right: 0,
                      bottom: 0,
                      zIndex: 20,
                    }}
                  >
                    <LiveTemplateInfoPanel
                      img={img}
                      mode="sheet"
                      onClose={() => setMobileInfoOpen(false)}
                    />
                  </div>
                )}
              </div>
            </>
          );
        })()}
      </div>
      <nav aria-label="Pilih template" className="sr-only">
        {images.map((img, i) => (
          <button key={img.previewUrl || `${img.src}-${i}`} type="button" onClick={() => openDemo(img)}>
            {altOf(img) || `Template ${i + 1}`}
          </button>
        ))}
      </nav>
    </>
  );
}

