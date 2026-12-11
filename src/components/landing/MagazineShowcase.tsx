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
 *    sampai ditutup (✕/Esc/ketuk luar). Tanpa popup — lembarannya
 *    sendiri yang menjadi live (keputusan owner v1.3.48, menggantikan
 *    TemplateDetailModal).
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
 * posisi lembaran terdekat), Esc menutup lembaran terangkat, gambar
 * gagal muat digambar ulang sebagai kartu bernomor. Saat tab
 * tersembunyi browser menghentikan rAF → seluruh siklus ikut jeda.
 */

import * as React from 'react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ExternalLink } from 'lucide-react';
import {
  altOf,
  LIVE_CLOSE_GUARD_MS,
  LIVE_VISIBLE_GUARD_MS,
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
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(min(240px, 42vw), 1fr))',
        gap: 16,
        alignContent: 'center',
        padding: '0 clamp(16px, 6vw, 80px)',
      }}
    >
      {images.map((img, i) => (
        <button
          key={img.src}
          type="button"
          onClick={() => openDemo(img)}
          aria-label={`Buka demo ${altOf(img) || i + 1}`}
          style={{
            position: 'relative',
            aspectRatio: '6 / 5',
            borderRadius: 16,
            overflow: 'hidden',
            border: '1px solid var(--wr-border, rgba(0,0,0,0.12))',
            background: '#fff',
            cursor: 'pointer',
            padding: 0,
          }}
        >
          <img
            src={img.src}
            alt={altOf(img)}
            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
          />
        </button>
      ))}
    </div>
  );
}

const SR_ONLY: React.CSSProperties = {
  position: 'absolute',
  width: 1,
  height: 1,
  padding: 0,
  margin: -1,
  overflow: 'hidden',
  clip: 'rect(0, 0, 0, 0)',
  whiteSpace: 'nowrap',
  border: 0,
};

export default function MagazineShowcase({
  images,
  background = 'transparent',
  style,
}: MagazineShowcaseProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<MagazineScene | null>(null);
  const [fallback, setFallback] = useState(false);
  const [live, setLive] = useState<{
    index: number;
    rect: { left: number; top: number; width: number; height: number };
  } | null>(null);
  /* demo benar-benar siap dilihat (bukan sekadar iframe onLoad).
     spatial-gallery memuat aset 3D SETELAH onLoad dan menampilkan layar
     "Loading %"; penanda data-preview-loading dipantau sebelum demo tampil. */
  const [demoReady, setDemoReady] = useState(false);
  const demoReadyTimer = useRef<number | null>(null);
  const [preloadingIndex, setPreloadingIndex] = useState<number | null>(null);
  /* v1.4.4 — umpan balik segera: lembaran butuh 0,43 dtk untuk naik, dan
     dulu tidak ada indikator apa pun selama itu → pengunjung mengetuk lagi.
     `arming` menampilkan pil "Menyiapkan demo live…" sejak tap pertama. */
  const [arming, setArming] = useState(false);
  /** Kapan demo benar-benar siap (ms) — dasar guard backdrop/Esc (v1.4.4). */
  const demoReadyAt = useRef(0);
  const demoReadyRef = useRef(false);

  /* v1.3.100 — HP / layar pendek: demo live tampil LAYAR PENUH dengan layout
     responsif milik halaman demo. Sebelumnya iframe 1440x900 diperkecil ke
     lembaran (312x195 di 390x844) sehingga teks demo tak terbaca dan header
     kontrol meluber. Ambang: lebar <=640 px atau tinggi <=500 px (HP miring). */
  const [compactStage, setCompactStage] = useState(false);
  useEffect(() => {
    const sync = () =>
      setCompactStage(window.innerWidth <= 640 || window.innerHeight <= 500);
    sync();
    window.addEventListener('resize', sync);
    return () => window.removeEventListener('resize', sync);
  }, []);

  /** Kapan overlay live terakhir kali dipasang (ms) — guard tutup tak sengaja. */
  const liveOpenedAt = useRef(0);
  const preloadedUrlRef = useRef('');
  const liveStateRef = useRef(false);
  const preloadingStateRef = useRef(false);

  // Ref agar callback terbaru terpakai tanpa mereset scene (disinkronkan
  // di effect — pola wajib React Compiler; lihat Dock.tsx isClientHydrated).
  const imagesRef = useRef(images);
  useEffect(() => {
    imagesRef.current = images;
    liveStateRef.current = live !== null;
    preloadingStateRef.current = preloadingIndex !== null;
    demoReadyRef.current = demoReady;
    demoReadyAt.current = demoReady ? demoReadyAt.current || performance.now() : 0;
  });

  const imageKey = images
    .map((img) => `${srcOf(img)}@${offsetOf(img)}@${previewVideoOf(img)}`)
    .join('|');

  const startPreloadForIndex = React.useCallback((index: number) => {
    const list = imagesRef.current;
    const img = index >= 0 ? list[index % Math.max(1, list.length)] : undefined;
    const url = img ? previewUrlOf(img) : '';
    if (!url) return;
    // Jika URL template yang sama sudah/sedang dimuat di iframe tunggal,
    // pertahankan status siapnya — jangan reset ke loading lagi.
    if (preloadedUrlRef.current === url) {
      setPreloadingIndex(index);
      return;
    }
    clearDemoReadyPoll(demoReadyTimer);
    preloadedUrlRef.current = url;
    setDemoReady(false);
    setPreloadingIndex(index);
  }, []);

  /**
   * v1.4.4 — boleh menutup demo lewat backdrop/Esc?
   * Syarat: demo sudah benar-benar tampil (demoReady) DAN sudah terlihat
   * minimal `LIVE_VISIBLE_GUARD_MS` sejak overlay/demo muncul, di samping
   * guard `LIVE_CLOSE_GUARD_MS` setelah overlay terbuka. Mencegah ketukan
   * panik / Esc untuk UI browser mengembalikan pengunjung ke tumpukan.
   */
  const canDismissLive = React.useCallback(() => {
    if (!demoReadyRef.current) return false;
    const now = performance.now();
    const visibleSince = Math.max(liveOpenedAt.current, demoReadyAt.current);
    return (
      now - liveOpenedAt.current >= LIVE_CLOSE_GUARD_MS &&
      now - visibleSince >= LIVE_VISIBLE_GUARD_MS
    );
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
      liveOpenedAt.current = performance.now();
      setArming(false);
      setLive({ index, rect });
    };
    scene.onLiveEnd = () => {
      liveOpenedAt.current = 0;
      clearDemoReadyPoll(demoReadyTimer);
      preloadedUrlRef.current = '';
      setArming(false);
      setDemoReady(false);
      setLive(null);
      setPreloadingIndex(null);
    };
    // v1.4.4 — Esc ikut aturan guard yang sama dengan backdrop.
    scene.canReleaseForEscape = () => !liveStateRef.current || canDismissLive();
    sceneRef.current = scene;
    scene.setSize(container.clientWidth, container.clientHeight);
    scene.start();

    // Hangatkan 1 iframe demo terdepan setelah halaman utama tenang
    // agar klik pertama langsung menampilkan demo tanpa menunggu muat ulang.
    const warmTimer = window.setTimeout(() => {
      if (!liveStateRef.current && !preloadingStateRef.current) {
        startPreloadForIndex(scene.getFrontIndex());
      }
    }, 1000);

    const ro = new ResizeObserver(() => {
      scene.setSize(container.clientWidth, container.clientHeight);
    });
    ro.observe(container);
    return () => {
      window.clearTimeout(warmTimer);
      clearDemoReadyPoll(demoReadyTimer);
      ro.disconnect();
      scene.dispose();
      sceneRef.current = null;
    };
  }, [startPreloadForIndex, canDismissLive]);

  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    scene.updateConfig(makeConfig(imagesRef.current));
  }, [imageKey]);

  // Prefetch dokumen HTML /preview/* secara ringan saat idle agar perpindahan
  // antar template tetap instan jika pengguna memilih kartu selain kartu terdepan.
  useEffect(() => {
    if (fallback) return;
    const links: HTMLLinkElement[] = [];
    const timer = window.setTimeout(() => {
      const seen = new Set<string>();
      for (const img of imagesRef.current) {
        const url = previewUrlOf(img);
        if (!url || seen.has(url)) continue;
        seen.add(url);
        const link = document.createElement('link');
        link.rel = 'prefetch';
        link.as = 'document';
        link.href = url;
        document.head.appendChild(link);
        links.push(link);
      }
    }, 800);
    return () => {
      window.clearTimeout(timer);
      for (const link of links) link.remove();
    };
  }, [fallback, imageKey]);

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

  // Penyesuaian #6: jalur keyboard — tanpa mouse, template tetap terbuka.
  const firstAlt = images[0] ? altOf(images[0]) : '';

  /** v1.3.81 — overlay live dipasang tepat di bawah jari/kursor yang baru
      mengetuk, jadi klik pada backdrop diberi jeda singkat agar gestur yang
      sama tidak langsung menutupnya. Tombol ✕ selalu menutup seketika.
      v1.4.4 — jeda diperketat: backdrop baru menutup setelah demo benar-benar
      terlihat (lihat `canDismissLive`). */
  const closeLive = (fromBackdrop = false) => {
    if (fromBackdrop && !canDismissLive()) return;
    setArming(false);
    sceneRef.current?.releaseFocus();
    clearDemoReadyPoll(demoReadyTimer);
    preloadedUrlRef.current = '';
    setDemoReady(false);
    setLive(null);
    setPreloadingIndex(null);
  };

  if (fallback) {
    return (
      <>
        <FallbackGrid images={images} />
        <nav aria-label="Pilih template" style={SR_ONLY}>
          {images.map((img, i) => (
            <button key={img.src} type="button" onClick={() => openDemo(img)}>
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
        ref={containerRef}
        role="img"
        aria-label={
          firstAlt
            ? `Koridor majalah berisi demo ${firstAlt} dan karya lain — gulir untuk menjelajah, ketuk untuk membuka demo`
            : 'Koridor majalah berisi demo template — gulir untuk menjelajah, ketuk untuk membuka demo'
        }
        style={{
          position: 'relative',
          width: '100%',
          height: '100%',
          minWidth: 200,
          minHeight: 200,
          overflow: 'hidden',
          background,
          cursor: 'grab',
          touchAction: 'pan-y',
          ...style,
        }}
      >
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
            "Memuat demo live…" tampil ~1 dtk lebih lama — jendela itu membuat
            pengguna mengklik lagi dan backdrop menutup demo. */}
        {(live || preloadingIndex !== null) && (() => {
          const index = live?.index ?? preloadingIndex ?? -1;
          const img =
            index >= 0 ? images[index % Math.max(1, images.length)] : undefined;
          if (!img) return null;
          // Tanpa previewUrl tidak ada demo yang bisa ditayangkan — jangan
          // memasang iframe ber-src kosong (itu memuat halaman ini sendiri).
          const previewUrl = previewUrlOf(img);
          if (!previewUrl) return null;

          const scale = live ? live.rect.width / DESIGN_WIDTH : 0.0007;
          const isTightTop = live ? live.rect.top < 46 : false;
          const compact = Boolean(live) && compactStage;
          /* Header ringkas 48 px di HP, 38 px di layar pendek. */
          const LIVE_HEADER = compact ? 48 : 38;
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
              {/* Backdrop klik-di-luar. `display:none` saat preload supaya
                  posisi anak tetap stabil (iframe tidak di-remount). Saat live,
                  klik backdrop diabaikan sampai demo benar-benar siap (`demoReady`):
                  saat masih memuat, klik ulang di posisi kartu asal tidak boleh
                  menutup demo yang baru akan muncul. */}
              <div
                key="mag-backdrop"
                onClick={() => {
                  if (demoReady) closeLive(true);
                }}
                style={{
                  display: live ? 'block' : 'none',
                  position: 'absolute',
                  inset: 0,
                  zIndex: 2,
                  background: 'rgba(0,0,0,0.45)',
                  cursor: demoReady ? 'zoom-out' : 'default',
                }}
              />

              {/* Kontainer frame live tepat di atas lembaran 3D (atau 1x1
                  tersembunyi saat preload — elemen & iframe tetap sama). */}
              <div
                key="mag-frame"
                style={
                  compact
                    ? {
                        position: 'absolute',
                        inset: 0,
                        zIndex: 3,
                        background: '#0d0d12',
                        boxShadow: 'none',
                      }
                    : live
                    ? {
                        position: 'absolute',
                        left: live.rect.left,
                        top: live.rect.top,
                        width: live.rect.width,
                        height: live.rect.height,
                        zIndex: 3,
                        borderRadius: 0,
                        background: '#0d0d12',
                        boxShadow: 'none',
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
                {/* Video Hero & posternya hanya hidup di tumpukan WebGL. Di dalam
                    frame live, selama !demoReady cukup tampilkan status bersih di
                    atas latar gelap dan unmount begitu demo siap. */}
                {!demoReady && (
                  <div
                    role="status"
                    style={{
                      position: 'absolute',
                      left: '50%',
                      bottom: 14,
                      transform: 'translateX(-50%)',
                      zIndex: 5,
                      maxWidth: '90%',
                      padding: '6px 12px',
                      borderRadius: 999,
                      background: 'rgba(15,15,22,0.88)',
                      border: '1px solid rgba(255,255,255,0.12)',
                      color: '#fff',
                      fontSize: 12,
                      lineHeight: 1.2,
                      textAlign: 'center',
                      pointerEvents: 'none',
                    }}
                  >
                    Memuat demo live…
                  </div>
                )}
                {/* Top Header Bar: di atas frame (desktop normal), atau menempel
                    di tepi atas frame (HP / layar pendek) agar tak menimpa isi demo. */}
                <div
                  style={{
                    position: 'absolute',
                    ...(compact
                      ? {
                          top: 0,
                          left: 0,
                          right: 0,
                          height: `calc(${LIVE_HEADER}px + env(safe-area-inset-top, 0px))`,
                          boxSizing: 'border-box',
                        }
                      : isTightTop
                      ? {
                          top: 0,
                          left: 0,
                          right: 0,
                          height: LIVE_HEADER,
                          boxSizing: 'border-box',
                        }
                      : { bottom: 'calc(100% + 8px)', left: 0, right: 0, height: 38 }),
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: compact
                      ? 'env(safe-area-inset-top, 0px) 12px 0'
                      : '0 12px',
                    background: 'rgba(15, 15, 22, 0.95)',
                    backdropFilter: 'blur(12px)',
                    border: compact || isTightTop
                      ? 'none'
                      : '1px solid rgba(255,255,255,0.15)',
                    borderBottom: compact || isTightTop
                      ? '1px solid rgba(255,255,255,0.15)'
                      : undefined,
                    borderRadius: 0,
                    zIndex: 10,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      minWidth: 0,
                    }}
                  >
                    <span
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
                    {!compact && (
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

                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: compact ? 6 : 8,
                      flexShrink: 0,
                    }}
                  >
                    {/* v1.3.82 — pintu masuk jualan langsung dari demo yang
                        sedang dilihat: /checkout?template=<id> memilih
                        template itu di form checkout. `orderable: false`
                        menyembunyikan tombol untuk demo non-produk. */}
                    {img.orderable !== false && (
                      <Link
                        href={`/checkout?template=${templateIdOf(img)}`}
                        title={`Pesan template ${altOf(img) || ''}`.trim()}
                        aria-label={`Pesan template ${altOf(img) || 'ini'}`}
                        style={{
                          color: '#fff',
                          textDecoration: 'none',
                          borderRadius: 6,
                          padding: '5px 10px',
                          minHeight: 0,
                          minWidth: 0,
                          fontSize: 11,
                          fontWeight: 600,
                          lineHeight: 1.2,
                          display: 'flex',
                          alignItems: 'center',
                          gap: 4,
                          background: '#0008FF',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        Pesan
                      </Link>
                    )}

                    <button
                      type="button"
                      onClick={() => openDemo(img)}
                      title="Buka di tab baru"
                      aria-label="Buka demo di tab baru"
                      style={{
                        border: 'none',
                        background: 'rgba(255,255,255,0.12)',
                        color: '#fff',
                        borderRadius: 6,
                        padding: compact ? 0 : '5px 8px',
                        width: compact ? 32 : undefined,
                        height: compact ? 32 : undefined,
                        minHeight: 0,
                        minWidth: 0,
                        fontSize: 11,
                        lineHeight: 1.2,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 4,
                        cursor: 'pointer',
                      }}
                    >
                      {!compact && <span>Tab Baru</span>}
                      <ExternalLink size={compact ? 14 : 12} />
                    </button>

                    <button
                      type="button"
                      onClick={() => closeLive(false)}
                      aria-label="Tutup demo live"
                      title="Tutup (Esc)"
                      style={{
                        width: compact ? 32 : 28,
                        height: compact ? 32 : 28,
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

                {/* Scaled Iframe Viewport (desktop 1440x900; HP = 100% layar) */}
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
                          top: isTightTop ? LIVE_HEADER : 0,
                          left: 0,
                          right: 0,
                          bottom: 0,
                          overflow: 'hidden',
                          borderRadius: 0,
                          background: '#0d0d12',
                        }
                  }
                >
                  <iframe
                    src={previewUrl}
                    title={`Demo live: ${altOf(img) || 'template'}`}
                    tabIndex={live ? undefined : -1}
                    aria-hidden={live ? undefined : true}
                    onLoad={(event) => {
                      clearDemoReadyPoll(demoReadyTimer);
                      /* Hanya spatial-gallery yang memuat aset 3D setelah
                         onLoad (layar "Loading %" drei). Template lain sudah
                         menampilkan kontennya tepat saat onLoad. */
                      if (templateIdOf(img) !== 'spatial-gallery') {
                        setDemoReady(true);
                        return;
                      }
                      const frame = event.currentTarget;
                      const startedAt = performance.now();
                      let sawLoader = false;
                      let misses = 0;
                      const tick = () => {
                        demoReadyTimer.current = null;
                        if (!frame.isConnected) return;
                        const marker =
                          frame.contentDocument?.querySelector(
                            '[data-preview-loading]'
                          ) ?? null;
                        const elapsed = performance.now() - startedAt;
                        if (marker) {
                          sawLoader = true;
                          misses = 0;
                        } else if (sawLoader || elapsed >= 800) {
                          misses += 1;
                          if (misses >= 2) {
                            setDemoReady(true);
                            return;
                          }
                        }
                        if (elapsed >= 12000) {
                          setDemoReady(true);
                          return;
                        }
                        demoReadyTimer.current = window.setTimeout(tick, 180);
                      };
                      tick();
                    }}
                    style={{
                      width: compact
                        ? '100%'
                        : `${live ? DESIGN_WIDTH : preloadW}px`,
                      height: compact
                        ? '100%'
                        : `${live ? DESIGN_HEIGHT : preloadH}px`,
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
            </>
          );
        })()}
      </div>
      <nav aria-label="Pilih template" style={SR_ONLY}>
        {images.map((img, i) => (
          <button key={img.src} type="button" onClick={() => openDemo(img)}>
            {altOf(img) || `Template ${i + 1}`}
          </button>
        ))}
      </nav>
    </>
  );
}

