'use client'

// ─── SpatialScene: seluruh tubuh 3D (three.js + fiber + drei + GLTF/HDR) ───
// Dipecah 2026-09-26 (disetujui owner): renderer induk meng-import file ini
// VIA next/dynamic (ssr:false) hanya saat canvasReady (idle/interaksi), jadi
// chunk three.js ±1MB TIDAK ada di bundle hidrasi awal. Sebelumnya gate
// canvasReady percuma: import statis membuat chunk tetap di-download+eval
// di fase kritis (bootup-time terukur 7,2s, TBT 4,6-5,1s, P41 produksi).

import { Suspense, useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { Environment, Loader, useGLTF, useProgress, useTexture } from '@react-three/drei'
import {
  Box3,
  DoubleSide,
  Mesh,
  MeshPhysicalMaterial,
  Object3D,
  ShaderMaterial,
  Vector2,
  Vector3,
} from 'three'
import type { Project } from '@/types/projects'
import type { SpatialGalleryConfig } from '@/types/about'
import { resolveStorageUrl } from '@/lib/urlResolver'
import { getVideoPosterSource, isVideoSource } from '@/lib/mediaPreview'
import { ErrorBoundary } from '@/components/shared/ErrorBoundary'

const DEFAULT_MODEL_URL = '/models/helmet.glb'

type XY = { x: number; y: number }

// Preload hanya terjadi saat chunk ini dimuat = saat canvasReady (idle/
// interaksi), bukan di jam kritis hidrasi.
useGLTF.preload(DEFAULT_MODEL_URL)

// ─── SceneReadySignal: menandai saat scene pertama ter-render ───────────────
// Di dalam <Suspense>, children baru ter-mount setelah texture/GLTF/HDR
// resolve. Jadi efek ini = indikator paling jujur "konten 3D siap tampil",
// dipakai untuk fade-out poster SSR di atas.
function SceneReadySignal({ onReady }: { onReady: () => void }) {
  useEffect(() => {
    onReady()
  }, [onReady])
  return null
}

// ─── AlwaysInvalidate: keeps rAF loop running ──────────────────────────────
function AlwaysInvalidate() {
  const invalidate = useThree((state) => state.invalidate)
  useEffect(() => {
    let raf = 0
    const tick = () => {
      invalidate()
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [invalidate])
  return null
}

// ─── GridPlane: background grid with center glow ───────────────────────────
const tmpCenter = new Vector2()
const GRID_Z = -5.2
const GRID_VISIBLE_H = 2 * (6.5 - GRID_Z) * Math.tan((50 * Math.PI) / 360)

function GridPlane({
  targetCenterUv,
  prefersReducedMotion = false,
}: {
  targetCenterUv: React.MutableRefObject<XY>
  prefersReducedMotion?: boolean
}) {
  const meshRef = useRef<Mesh>(null)
  const size = useThree((state) => state.size)
  const aspect = Math.max(0.25, size.width / Math.max(1, size.height))
  const planeH = GRID_VISIBLE_H * 1.15
  const planeW = planeH * aspect

  const uniforms = useMemo(
    () => ({
      uGridScale: { value: 20.0 },
      uAspect: { value: 1.0 },
      uLineWidth: { value: 0.5 },
      uEdgeWidth: { value: 0.14 },
      uEdgeAmp: { value: 1.35 },
      uCenterRadius: { value: 0.22 },
      uCenterAmp: { value: 0.9 },
      uCenter: { value: new Vector2(0.5, 0.5) },
      uTime: { value: 0.0 },
      uScrollSpeed: { value: 0.01 },
      uResolution: { value: new Vector2(1, 1) },
    }),
    [],
  )

  useFrame((state) => {
    const mesh = meshRef.current
    if (!mesh) return
    const material = mesh.material as ShaderMaterial
    material.uniforms.uTime.value = state.clock.getElapsedTime()
    material.uniforms.uScrollSpeed.value = prefersReducedMotion ? 0 : 0.01
    material.uniforms.uAspect.value = aspect
    tmpCenter.set(targetCenterUv.current.x, targetCenterUv.current.y)
    ;(material.uniforms.uCenter.value as Vector2).lerp(tmpCenter, 0.08)
  })

  return (
    <mesh ref={meshRef} position={[0, 0, GRID_Z]} scale={[planeW, planeH, 1]}>
      <planeGeometry args={[1, 1, 256, 256]} />
      <shaderMaterial
        attach="material"
        args={[
          {
            uniforms,
            vertexShader: `
              varying vec2 vUv;
              uniform float uEdgeWidth;
              uniform float uEdgeAmp;
              uniform float uCenterRadius;
              uniform float uCenterAmp;
              uniform vec2 uCenter;
              void main() {
                vUv = uv;
                vec3 p = position;
                float dEdge = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
                float edgeMask = 1.0 - smoothstep(0.0, uEdgeWidth, dEdge);
                float dCenter = distance(vUv, uCenter);
                float centerMask = 1.0 - smoothstep(0.0, uCenterRadius, dCenter);
                float zOffset = edgeMask * uEdgeAmp + centerMask * uCenterAmp;
                p.z += zOffset;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
              }
            `,
            fragmentShader: `
              varying vec2 vUv;
              uniform float uGridScale;
              uniform float uAspect;
              uniform float uLineWidth;
              uniform float uTime;
              uniform float uScrollSpeed;
              float gridLine(float coord, float width) {
                float fw = fwidth(coord);
                float p = abs(fract(coord - 0.5) - 0.5);
                return 1.0 - smoothstep(width * fw, (width + 1.0) * fw, p);
              }
              void main() {
                vec2 aspectUv = vec2((vUv.x - 0.5) * uAspect + 0.5, vUv.y);
                vec2 uv = (aspectUv + vec2(uTime * uScrollSpeed, 0.0)) * uGridScale;
                float gx = gridLine(uv.x, uLineWidth);
                float gy = gridLine(uv.y, uLineWidth);
                float g = max(gx, gy);
                vec3 base = vec3(0.0);
                vec3 line = vec3(0.1);
                vec3 col = mix(base, line, g);
                gl_FragColor = vec4(col, 1.0);
              }
            `,
            side: DoubleSide,
          },
        ]}
      />
    </mesh>
  )
}

// ─── CenterModel: configurable 3D center object with Box3 auto-normalizer ──
function CenterModel({
  tubeAngleRef,
  config,
}: {
  tubeAngleRef: React.MutableRefObject<number>
  config?: SpatialGalleryConfig
}) {
  const modelUrl = config?.centerModelUrl || DEFAULT_MODEL_URL
  const materialStyle = config?.materialStyle ?? 'glass'
  const userScale = config?.modelScale ?? 1.0

  const gltf = useGLTF(modelUrl)
  const scene = useMemo(() => gltf.scene.clone(true), [gltf.scene])
  const modelRef = useRef<Object3D>(null)
  const baseRotation = useMemo(() => ({ x: Math.PI / 8, y: Math.PI / 2 }), [])

  const glassMaterial = useMemo(
    () =>
      new MeshPhysicalMaterial({
        transmission: 1,
        thickness: 10,
        roughness: 0,
        metalness: 0.1,
        ior: 1.9,
        dispersion: 1,
        clearcoat: 0.1,
        clearcoatRoughness: 1.1,
        iridescenceThicknessRange: [100, 400],
        color: '#ffffff',
        transparent: true,
        depthWrite: true,
      }),
    [],
  )

  // Box3 auto-normalize: scale any model to fit ~1.8 units, then center it
  useEffect(() => {
    const box = new Box3().setFromObject(scene)
    const center = box.getCenter(new Vector3())
    const size = box.getSize(new Vector3())
    const maxDim = Math.max(size.x, size.y, size.z) || 1
    const baseTarget = 1.8 * userScale
    const scaleFactor = baseTarget / maxDim
    scene.scale.setScalar(scaleFactor)
    scene.position.sub(center.multiplyScalar(scaleFactor))

    // Apply material
    scene.traverse((object) => {
      if (object instanceof Mesh) {
        if (materialStyle === 'glass') {
          object.material = glassMaterial
          object.material.needsUpdate = true
        }
        // 'original' → keep GLTF materials as-is
      }
    })

    return () => {
      glassMaterial.dispose()
    }
  }, [scene, glassMaterial, materialStyle, userScale])

  useFrame(() => {
    const obj = modelRef.current
    if (!obj) return
    obj.rotation.x = baseRotation.x
    obj.rotation.y = baseRotation.y - tubeAngleRef.current
  })

  return (
    <primitive ref={modelRef} object={scene} rotation={[baseRotation.x, baseRotation.y, 0]} />
  )
}

// ─── ImageTube: core scroll-driven tube ─────────────────────────────────────
function ImageTube({
  scrollTargetRef,
  spinVelocityRef,
  naturalDirRef,
  tubeAngleRef,
  rotationSpeedScaleTargetRef,
  rotationSpeedScaleLerpRef,
  baseSpeedRef,
  rows,
  cols,
  onHoverStart,
  onHoverMove,
  onHoverEnd,
  onImageClick,
  projects,
}: {
  scrollTargetRef: React.MutableRefObject<number>
  spinVelocityRef: React.MutableRefObject<number>
  naturalDirRef: React.MutableRefObject<number>
  tubeAngleRef: React.MutableRefObject<number>
  rotationSpeedScaleTargetRef: React.MutableRefObject<number>
  rotationSpeedScaleLerpRef: React.MutableRefObject<number>
  baseSpeedRef: React.MutableRefObject<number>
  rows: number
  cols: number
  onHoverStart: (projectName: string, event: ThreeEvent<PointerEvent>) => void
  onHoverMove: (event: ThreeEvent<PointerEvent>) => void
  onHoverEnd: () => void
  onImageClick: (projectIndex: number) => void
  projects: Project[]
}) {
  const groupRef = useRef<Object3D>(null)
  const rowGroupRefs = useRef<Array<Object3D | null>>([])
  const scrollCurrent = useRef(0)
  const angle = useRef(0)
  const rotationSpeedScale = useRef(1)

  // Ekstrak semua gambar dari data project database.
  // projectIndexes[i] = index project pemilik imageUrls[i] — dipakai klik tile
  // → membuka panel detail project yang benar (v1.3.32).
  const { imageUrls, projectNames, projectIndexes } = useMemo(() => {
    const urls: string[] = []
    const names: string[] = []
    const indexes: number[] = []

    for (let projectIndex = 0; projectIndex < projects.length; projectIndex++) {
      const project = projects[projectIndex]
      // Ambil cover image (atau poster .jpg bila cover adalah video)
      if (project.cover && project.cover !== 'https://via.placeholder.com/800x600') {
        const resolved = resolveStorageUrl(project.cover)
        if (isVideoSource(resolved)) {
          // Cari poster image pendamping (.jpg)
          const poster = getVideoPosterSource(resolved) || resolved.replace(/\.(mp4|webm|mov|avi|mkv)([?#].*)?$/i, '.jpg$2')
          if (poster) {
            urls.push(poster)
            names.push(project.title)
            indexes.push(projectIndex)
          }
        } else {
          urls.push(resolved)
          names.push(project.title)
          indexes.push(projectIndex)
        }
      }
      // Ambil gallery images (skip video — gunakan item.poster bila ada)
      if (project.galleryItems && project.galleryItems.length > 0) {
        for (const item of project.galleryItems) {
          if (item.src) {
            const resolved = resolveStorageUrl(item.src)
            if (isVideoSource(resolved)) {
              if (item.poster) {
                urls.push(resolveStorageUrl(item.poster))
                names.push(project.title)
                indexes.push(projectIndex)
              }
              continue
            }
            urls.push(resolved)
            names.push(project.title)
            indexes.push(projectIndex)
          }
        }
      }
      // Ambil dari gallery array (legacy — skip video)
      if (project.gallery && project.gallery.length > 0) {
        for (const url of project.gallery) {
          if (url) {
            const resolved = resolveStorageUrl(url)
            if (isVideoSource(resolved)) continue
            urls.push(resolved)
            names.push(project.title)
            indexes.push(projectIndex)
          }
        }
      }
    }

    // Jika tidak ada gambar dari database, fallback ke local assets
    if (urls.length === 0) {
      const fallbackImages = [
        '/tube/im1.jpg',
        '/tube/im2.jpg',
        '/tube/im3.jpg',
        '/tube/im4.jpg',
        '/tube/im5.jpg',
        '/tube/im6.jpg',
        '/tube/im7.jpg',
        '/tube/im8.jpg',
        '/tube/im9.jpg',
      ]
      return {
        imageUrls: fallbackImages,
        projectNames: fallbackImages.map((_, i) => `Project ${i + 1}`),
        projectIndexes: [] as number[],
      }
    }

    return { imageUrls: urls, projectNames: names, projectIndexes: indexes }
  }, [projects])

  const textures = useTexture(imageUrls)

  const radius = 4
  const tileW = 0.72
  const tileH = 1
  const ySpacing = 2.7
  const loopHeight = rows * ySpacing
  const repeatCount = 3
  const totalRows = rows * repeatCount

  const rowSpeed = useMemo(() => {
    const speeds: number[] = []
    for (let r = 0; r < rows; r++) {
      const t = rows <= 1 ? 0 : r / (rows - 1)
      speeds.push(0.65 + t * 0.9)
    }
    return speeds
  }, [rows])

  const rowPositions = useMemo(() => {
    const out: Array<{ rowIndex: number; y: number; baseRow: number; rowOffset: number }> = []
    for (let rowIndex = 0; rowIndex < totalRows; rowIndex++) {
      const y = (rowIndex - (totalRows - 1) / 2) * ySpacing
      const baseRow = rowIndex % rows
      const rowOffset = baseRow % 2 === 0 ? 0 : 0.5
      out.push({ rowIndex, y, baseRow, rowOffset })
    }
    return out
  }, [rows, totalRows, ySpacing])

  useFrame((_state, dt) => {
    scrollCurrent.current += (scrollTargetRef.current - scrollCurrent.current) * 0.12

    if (scrollCurrent.current > loopHeight / 2) {
      scrollCurrent.current -= loopHeight
      scrollTargetRef.current -= loopHeight
    } else if (scrollCurrent.current < -loopHeight / 2) {
      scrollCurrent.current += loopHeight
      scrollTargetRef.current += loopHeight
    }

    const damping = 0.92
    spinVelocityRef.current *= Math.pow(damping, dt * 60)
    spinVelocityRef.current = Math.max(-2.0, Math.min(2.0, spinVelocityRef.current))

    rotationSpeedScale.current +=
      (rotationSpeedScaleTargetRef.current - rotationSpeedScale.current) *
      rotationSpeedScaleLerpRef.current

    const scaledDt = dt * rotationSpeedScale.current
    const baseSpeed = naturalDirRef.current * baseSpeedRef.current
    angle.current += (baseSpeed + spinVelocityRef.current) * scaledDt
    tubeAngleRef.current = angle.current

    const group = groupRef.current
    if (!group) return
    group.position.y = -scrollCurrent.current

    for (let rowIndex = 0; rowIndex < totalRows; rowIndex++) {
      const rowObj = rowGroupRefs.current[rowIndex]
      if (!rowObj) continue
      const baseRow = rowIndex % rows
      rowObj.rotation.y = angle.current * rowSpeed[baseRow]
    }
  })

  return (
    <group ref={groupRef}>
      {rowPositions.map(({ rowIndex, y, baseRow, rowOffset }) => (
        <group
          key={rowIndex}
          position={[0, y, 0]}
          ref={(obj) => {
            rowGroupRefs.current[rowIndex] = obj
          }}
        >
          {Array.from({ length: cols }).map((_, col) => {
            const theta = ((col + rowOffset) / cols) * Math.PI * 2
            const x = Math.cos(theta) * radius
            const z = Math.sin(theta) * radius
            const ry = -(theta - Math.PI / 2)
            const texIndex = (baseRow * cols + col) % Math.max(textures.length, 1)
            const projectName = projectNames[texIndex] ?? ''
            const tex = textures[texIndex]

            return (
              <mesh
                key={col}
                position={[x, 0, z]}
                rotation={[0, ry, 0]}
                onPointerOver={(e) => {
                  e.stopPropagation()
                  onHoverStart(projectName, e)
                }}
                onPointerMove={(e) => {
                  e.stopPropagation()
                  onHoverMove(e)
                }}
                onPointerOut={(e) => {
                  e.stopPropagation()
                  onHoverEnd()
                }}
                onClick={(e) => {
                  // Klik tile → buka panel detail project pemilik tile (v1.3.32)
                  e.stopPropagation()
                  const projectIndex = projectIndexes[texIndex]
                  if (projectIndex !== undefined) onImageClick(projectIndex)
                }}
              >
                <planeGeometry args={[tileW, tileH]} />
                {tex ? (
                  <meshBasicMaterial map={tex} toneMapped={false} side={DoubleSide} />
                ) : (
                  <meshBasicMaterial color="#333344" side={DoubleSide} />
                )}
              </mesh>
            )
          })}
        </group>
      ))}
    </group>
  )
}

// ─── Main exported scene ────────────────────────────────────────────────────

// ─── SpatialCanvas: subtree <Canvas> yang dulu di renderer induk ───────────
export function SpatialCanvas(props: {
  targetCenterUv: React.MutableRefObject<XY>
  tubeScrollTarget: React.MutableRefObject<number>
  tubeSpinVelocity: React.MutableRefObject<number>
  tubeNaturalDir: React.MutableRefObject<number>
  tubeAngle: React.MutableRefObject<number>
  rotationSpeedScaleTargetRef: React.MutableRefObject<number>
  rotationSpeedScaleLerpRef: React.MutableRefObject<number>
  baseSpeedRef: React.MutableRefObject<number>
  tubeRows: number
  tubeCols: number
  projects: Project[]
  spatialGalleryConfig?: SpatialGalleryConfig
  prefersReducedMotion?: boolean
  onImageHoverStart: (name: string, event: ThreeEvent<PointerEvent>) => void
  onImageHoverMove: (event: ThreeEvent<PointerEvent>) => void
  onImageHoverEnd: () => void
  onImageClick: (projectIndex: number) => void
  onReady: () => void
}) {
  const {
    targetCenterUv,
    tubeScrollTarget,
    tubeSpinVelocity,
    tubeNaturalDir,
    tubeAngle,
    rotationSpeedScaleTargetRef,
    rotationSpeedScaleLerpRef,
    baseSpeedRef,
    tubeRows,
    tubeCols,
    projects,
    spatialGalleryConfig,
    prefersReducedMotion = false,
    onImageHoverStart,
    onImageHoverMove,
    onImageHoverEnd,
    onImageClick,
    onReady,
  } = props

  return (
    <>
      {/* DPR cap: phones report dpr 3 (9x pixels per frame). Clamping the
          framebuffer to 1.5 cuts fragment work ~4x while the tube stays crisp. */}
      <Canvas
        dpr={[1, 1.5]}
        camera={{ position: [0, 0, 6.5], fov: 50 }}
        onCreated={({ camera }) => {
          camera.lookAt(0, 0, 0)
        }}
      >
        <Suspense fallback={null}>
          <SceneReadySignal onReady={onReady} />
          <AlwaysInvalidate />
          <color attach="background" args={['#000000']} />
          <ambientLight intensity={0.7} />
          <directionalLight position={[5, 8, 5]} intensity={1.5} />
          <pointLight position={[0, 0, 4]} intensity={0.8} />
          <Environment files="/assets/3d/adamsbridge.hdr" />
          <GridPlane targetCenterUv={targetCenterUv} prefersReducedMotion={prefersReducedMotion} />
          <ImageTube
            scrollTargetRef={tubeScrollTarget}
            spinVelocityRef={tubeSpinVelocity}
            naturalDirRef={tubeNaturalDir}
            tubeAngleRef={tubeAngle}
            rotationSpeedScaleTargetRef={rotationSpeedScaleTargetRef}
            rotationSpeedScaleLerpRef={rotationSpeedScaleLerpRef}
            baseSpeedRef={baseSpeedRef}
            rows={tubeRows}
            cols={tubeCols}
            onHoverStart={onImageHoverStart}
            onHoverMove={onImageHoverMove}
            onHoverEnd={onImageHoverEnd}
            onImageClick={onImageClick}
            projects={projects}
          />
          <ErrorBoundary fallback={null}>
            <CenterModel tubeAngleRef={tubeAngle} config={spatialGalleryConfig} />
          </ErrorBoundary>
        </Suspense>
      </Canvas>

      <Loader />
      {/* v1.3.100 — penanda status muat untuk landing: poster demo live
          ditahan selama elemen ini ada, supaya pengunjung tidak melihat
          layar "Loading %" milik demo setelah iframe onLoad. */}
      <LoadingMarker />
    </>
  )
}

function LoadingMarker() {
  const { active } = useProgress()
  return active ? <div data-preview-loading hidden /> : null
}

export default SpatialCanvas
