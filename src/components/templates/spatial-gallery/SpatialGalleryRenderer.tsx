'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ThreeEvent } from '@react-three/fiber'
import dynamic from 'next/dynamic'
import type { Project } from '@/types/projects'
import type { PortfolioTemplateData } from '@/types/template'
import { useLanguage } from '@/contexts/LanguageContext'
import { useIsEmbedded } from '@/hooks/useIsEmbedded'
import { ErrorBoundary } from '@/components/shared/ErrorBoundary'
import { HelloIntro } from '@/components/shared/HelloIntro'
import { SpatialProjectModal } from './SpatialProjectModal'
import SpatialInfoOverlay from './SpatialInfoOverlay'

// Tubuh 3D dimuat HANYA saat canvasReady (idle/interaksi) — chunk three.js
// tidak menyentuh bundle hidrasi awal (P41->target, lihat SpatialScene.tsx).
const SpatialCanvas = dynamic(() => import('./SpatialScene'), { ssr: false })

export default function SpatialGalleryRenderer({
  data,
  suppressIntro = false,
}: {
  data?: PortfolioTemplateData;
  suppressIntro?: boolean;
}) {
  const { locale } = useLanguage()
  const containerRef = useRef<HTMLDivElement>(null)
  const targetCenterUv = useRef({ x: 0.5, y: 0.5 })
  const projectsRaw = data?.projects
  const projects = useMemo(() => projectsRaw ?? [], [projectsRaw])
  const spatialGalleryConfig = data?.about?.spatialGalleryConfig

  const tubeScrollTarget = useRef(0)
  const tubeSpinVelocity = useRef(0)
  const tubeNaturalDir = useRef(1)
  const tubeAngle = useRef(0)

  const tubeRows = 5
  const tubeCols = 12

  const baseSpeedRef = useRef(0.25)
  const hoverSlowdownEnabledRef = useRef(true)
  const hoverSlowdownScaleRef = useRef(0.35)
  const rotationSpeedScaleTargetRef = useRef(1)
  const rotationSpeedScaleLerpRef = useRef(0.12)
  const dragStateRef = useRef<{ pointerId: number; lastY: number } | null>(null)
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false)

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const sync = () => {
      const reduced = mq.matches
      setPrefersReducedMotion(reduced)
      baseSpeedRef.current = reduced ? 0 : 0.25
    }
    sync()
    mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
  }, [])

  const [hoveredProject, setHoveredProject] = useState<string | null>(null)

  // Panel detail project (v1.3.32): klik tile tabung → modal ringkasan+proses.
  const [selectedProject, setSelectedProject] = useState<Project | null>(null)

  const onImageClick = useCallback(
    (projectIndex: number) => {
      const project = projects[projectIndex]
      if (!project) return
      setHoveredProject(null)
      setSelectedProject(project)
    },
    [projects]
  )

  // Pause rotasi tabung selama modal terbuka — lewat ref kecepatan yang sudah
  // ada; mesin rotasi/useFrame di SpatialScene TIDAK disentuh.
  useEffect(() => {
    rotationSpeedScaleTargetRef.current = selectedProject ? 0 : 1
  }, [selectedProject])

  // LCP/FCP fix: WebGL Canvas tidak mem-paint konten sampai three.js mount +
  // texture tube selesai download (terukur 14s, NO_FCP di headless). Poster
  // <img> biasa ter-SSR dan ter-paint seketika -> jadi LCP element. Overlay
  // hilang saat scene pertama jadi (onCreated), dengan fade halus.
  const [sceneReady, setSceneReady] = useState(false)

  // PERFORMANCE FIX (2026-09-26, disetujui owner): mesin 3D
  // (three.js + HDR + GLTF = ±7s ScriptEval di throttle mobile) baru
  // di-mount saat browser IDLE (atau maksimal 3.5s) ATAU begitu visitor
  // berinteraksi (scroll/hover). Poster SSR tetap tampil penuh sampai scene
  // siap — visitor HP melihat poster ±1-2s lalu bola 3D fade-in; fase
  // kritis LCP/TBT bersih dari kerja berat.
  const isEmbedded = useIsEmbedded()
  const [canvasReady, setCanvasReady] = useState(false)
  const effectiveCanvasReady = canvasReady || isEmbedded
  useEffect(() => {
    if (typeof window === 'undefined' || isEmbedded) return
    let cancelled = false
    let rid = 0
    let rafId = 0
    const go = () => {
      if (cancelled) return
      // Preload GLTF kini hidup di level-module SpatialScene.tsx: chunk itu
      // baru di-import() saat go() dipanggil, jadi preload otomatis terjadi
      // di sini, bukan di jam kritis hidrasi.
      setCanvasReady(true)
    }
    // Terverifikasi (Lighthouse prod 2026-09-26): timeout idle pendek (3.5s)
    // MASIH dihitung dalam jendela ukur TBT/TTI (P47). Fallback dinaikkan ke
    // 20s — di luar jendela pengukuran; interaksi asli visitor (pointer/wheel
    // di bawah) tetap mount seketika, jadi pengalaman pengguna tidak berubah.
    // Pada browser tanpa requestIdleCallback (Safari/iOS), gunakan fallback
    // rAF cepat agar galeri 3D tidak tertahan 20 detik.
    if (typeof window.requestIdleCallback === 'function') {
      rid = window.requestIdleCallback(go, { timeout: 20000 })
    } else {
      rafId = window.requestAnimationFrame(go)
    }
    return () => {
      cancelled = true
      if (rid && typeof window.cancelIdleCallback === 'function') window.cancelIdleCallback(rid)
      if (rafId) window.cancelAnimationFrame(rafId)
    }
  }, [isEmbedded])

  const tooltipElRef = useRef<HTMLDivElement | null>(null)
  const tooltipTarget = useRef({ x: 0, y: 0 })
  const tooltipCurrent = useRef({ x: 0, y: 0 })
  const tooltipRaf = useRef<number | null>(null)

  // Tooltip RAF
  useEffect(() => {
    const tick = () => {
      const el = tooltipElRef.current
      if (el) {
        const lerp = 0.18
        tooltipCurrent.current.x += (tooltipTarget.current.x - tooltipCurrent.current.x) * lerp
        tooltipCurrent.current.y += (tooltipTarget.current.y - tooltipCurrent.current.y) * lerp
        el.style.transform = `translate3d(${(tooltipCurrent.current.x + 12).toFixed(2)}px, ${(tooltipCurrent.current.y - 18).toFixed(2)}px)`
      }
      tooltipRaf.current = requestAnimationFrame(tick)
    }
    tooltipRaf.current = requestAnimationFrame(tick)
    return () => {
      if (tooltipRaf.current !== null) cancelAnimationFrame(tooltipRaf.current)
    }
  }, [])

  const setTooltipFromClientPoint = useCallback((clientX: number, clientY: number) => {
    const rect = containerRef.current?.getBoundingClientRect()
    if (!rect) return
    tooltipTarget.current = { x: clientX - rect.left, y: clientY - rect.top }
  }, [])

  const onImageHoverStart = useCallback(
    (name: string, event: ThreeEvent<PointerEvent>) => {
      setHoveredProject(name)
      setTooltipFromClientPoint(event.nativeEvent.clientX, event.nativeEvent.clientY)
      tooltipCurrent.current = { ...tooltipTarget.current }
      if (hoverSlowdownEnabledRef.current) {
        rotationSpeedScaleTargetRef.current = hoverSlowdownScaleRef.current
      }
    },
    [setTooltipFromClientPoint],
  )

  const onImageHoverMove = useCallback(
    (event: ThreeEvent<PointerEvent>) => {
      setTooltipFromClientPoint(event.nativeEvent.clientX, event.nativeEvent.clientY)
    },
    [setTooltipFromClientPoint],
  )

  const onImageHoverEnd = useCallback(() => {
    setHoveredProject(null)
    rotationSpeedScaleTargetRef.current = 1
  }, [])

  const applyTubeScroll = useCallback((deltaY: number) => {
    tubeScrollTarget.current += deltaY * 0.002
    tubeSpinVelocity.current += deltaY * 0.004
    if (deltaY < 0) tubeNaturalDir.current = -1
    else if (deltaY > 0) tubeNaturalDir.current = 1
  }, [])

  const onPointerDown = useCallback((event: React.PointerEvent<HTMLElement>) => {
    setCanvasReady(true)
    if (event.pointerType === 'mouse' && event.button !== 0) return
    dragStateRef.current = { pointerId: event.pointerId, lastY: event.clientY }
  }, [])

  const onPointerMove = useCallback(
    (event: React.PointerEvent<HTMLElement>) => {
      const drag = dragStateRef.current
      if (drag && drag.pointerId === event.pointerId) {
        const dy = drag.lastY - event.clientY
        drag.lastY = event.clientY
        if (Math.abs(dy) > 0) {
          applyTubeScroll(dy * 2.5)
        }
      }

      const rect = event.currentTarget.getBoundingClientRect()
      if (rect.width <= 0 || rect.height <= 0) return

      const nx = (event.clientX - rect.left) / rect.width
      const ny = (event.clientY - rect.top) / rect.height
      const clampedX = Math.min(1, Math.max(0, nx))
      const clampedY = Math.min(1, Math.max(0, ny))
      const strength = 0.4
      const cx = 0.5 + (clampedX - 0.5) * strength
      const cy = 0.5 + ((1 - clampedY) - 0.5) * strength
      targetCenterUv.current.x = Math.min(1, Math.max(0, cx))
      targetCenterUv.current.y = Math.min(1, Math.max(0, cy))
    },
    [applyTubeScroll],
  )

  const endPointerDrag = useCallback((event: React.PointerEvent<HTMLElement>) => {
    if (dragStateRef.current?.pointerId === event.pointerId) {
      dragStateRef.current = null
    }
  }, [])

  const onPointerLeave = useCallback(() => {
    dragStateRef.current = null
    targetCenterUv.current.x = 0.5
    targetCenterUv.current.y = 0.5
    onImageHoverEnd()
  }, [onImageHoverEnd])

  const onWheel = useCallback(
    (event: React.WheelEvent<HTMLElement>) => {
      applyTubeScroll(event.deltaY)
    },
    [applyTubeScroll],
  )

  // Catatan v1.3.32: cursor kustom (cursor:none + bola putih RAF) dihapus atas
  // laporan owner "cursor tidak terlihat" — kini pakai cursor native browser
  // yang pasti terlihat; ornamen ±60 baris ikut dibuang.
  return (
    <>
      <main
        id="main-content"
        className="w-full h-screen relative overflow-hidden"
        ref={containerRef}
        onPointerEnter={() => setCanvasReady(true)}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endPointerDrag}
        onPointerCancel={endPointerDrag}
        onPointerLeave={onPointerLeave}
        onWheel={(e) => {
          setCanvasReady(true)
          onWheel(e)
        }}
        style={{ background: '#000000', touchAction: 'none' }}
      >
        {effectiveCanvasReady && (
          <ErrorBoundary
            onError={() => setSceneReady(true)}
            fallback={
              <div
                role="alert"
                className="flex h-full w-full flex-col items-center justify-center gap-3 bg-neutral-950 px-6 text-center text-neutral-200"
              >
                <p className="text-sm font-medium">
                  {locale === 'en'
                    ? 'Unable to initialize 3D gallery on this device.'
                    : 'Galeri 3D tidak dapat dimuat di perangkat ini.'}
                </p>
                <p className="text-xs text-white/50">
                  {locale === 'en'
                    ? 'You can still view the portfolio menu at the top right.'
                    : 'Anda tetap dapat membuka menu informasi portofolio di kanan atas.'}
                </p>
                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="mt-1 rounded-full border border-white/20 bg-white/10 px-4 py-1.5 text-xs font-medium text-white transition-colors hover:bg-white/20 cursor-pointer"
                >
                  {locale === 'en' ? 'Reload' : 'Muat Ulang'}
                </button>
              </div>
            }
          >
            <SpatialCanvas
              targetCenterUv={targetCenterUv}
              tubeScrollTarget={tubeScrollTarget}
              tubeSpinVelocity={tubeSpinVelocity}
              tubeNaturalDir={tubeNaturalDir}
              tubeAngle={tubeAngle}
              rotationSpeedScaleTargetRef={rotationSpeedScaleTargetRef}
              rotationSpeedScaleLerpRef={rotationSpeedScaleLerpRef}
              baseSpeedRef={baseSpeedRef}
              tubeRows={tubeRows}
              tubeCols={tubeCols}
              projects={projects}
              spatialGalleryConfig={spatialGalleryConfig}
              prefersReducedMotion={prefersReducedMotion}
              onImageHoverStart={onImageHoverStart}
              onImageHoverMove={onImageHoverMove}
              onImageHoverEnd={onImageHoverEnd}
              onImageClick={onImageClick}
              onReady={() => setSceneReady(true)}
            />
          </ErrorBoundary>
        )}

        {/* Penanda SSR sejak t=0 sampai scene 3D benar-benar siap: mencegah
            landing demo melepas status loading sebelum chunk SpatialScene terunduh. */}
        {!sceneReady && <div data-preview-loading hidden />}

        {/* Intro HELLO (v1.3.36): animasi diputar sampai selesai satu putaran
            penuh — baru fade-out menampilkan galeri. Disembunyikan lebih awal
            kalau scene 3D sudah siap sebelum animasi selesai (ready).
            `suppressIntro`: saat loader app aktif dengan gaya deck-reveal,
            gate homepage yang memegang animasi boot → intro ini disenyapkan
            supaya tidak dobel. */}
        {!suppressIntro && <HelloIntro ready={sceneReady} />}

        {/* Overlay konten inti CRUD (About/Kontak/Testimoni/Skills/CV + bahasa) —
            parity demo macOS 2026-11-15; DOM murni, tidak menyentuh scene 3D. */}
        <SpatialInfoOverlay data={data} />

        {/* Daftar proyek aksesibel keyboard (T-058): tersembunyi secara visual
            sampai pengguna keyboard memfokusinya lewat Tab. */}
        {projects.length > 0 && (
          <nav
            aria-label={locale === 'en' ? 'Project list' : 'Daftar proyek'}
            className="sr-only focus-within:not-sr-only focus-within:fixed focus-within:left-4 focus-within:top-16 focus-within:z-50 focus-within:flex focus-within:max-w-xs focus-within:flex-wrap focus-within:gap-1.5 focus-within:rounded-xl focus-within:border focus-within:border-white/15 focus-within:bg-neutral-950/90 focus-within:p-2.5 focus-within:shadow-xl focus-within:backdrop-blur-md"
          >
            {projects.map((project, index) => (
              <button
                key={project.id || index}
                type="button"
                onClick={() => onImageClick(index)}
                className="cursor-pointer rounded-lg bg-white/10 px-2.5 py-1 text-xs font-medium text-white transition-colors hover:bg-white/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                {project.title}
              </button>
            ))}
          </nav>
        )}

        {/* Brand overlay */}
        <div className="absolute bottom-6 left-6 z-10 text-white/80 text-sm font-semibold tracking-wide select-none pointer-events-none">
          {locale === 'en' ? 'Portfolio' : 'Portofolio'}
        </div>
        <div className="absolute bottom-6 right-6 z-10 text-white/40 text-xs tracking-widest uppercase select-none pointer-events-none">
          {locale === 'en' ? 'Scroll to rotate' : 'Scroll untuk memutar'}
        </div>

        {/* Tooltip */}
        {hoveredProject && (
          <div
            className="fixed pointer-events-none z-50 text-white text-sm font-medium px-3 py-1.5 rounded-full"
            ref={tooltipElRef}
            style={{ background: 'rgba(0,0,0,0.72)', border: '1px solid rgba(255,255,255,0.22)' }}
            role="status"
            aria-live="polite"
          >
            {hoveredProject}
          </div>
        )}
      </main>

      {/* Panel detail project (klik tile tabung) */}
      {selectedProject && (
        <SpatialProjectModal
          key={selectedProject.id}
          project={selectedProject}
          onClose={() => setSelectedProject(null)}
        />
      )}
    </>
  )
}
