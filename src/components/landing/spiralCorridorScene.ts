import type * as ThreeNS from 'three';
import { prefersStaticHero } from './magazine/magazineConfig';

/**
 * Scene lorong Spiral Museum Ramp (variasi 8 Depth Scroll `#room=1`).
 *
 * Port langsung dari `public/depth-scroll/js/spiral.js` + `js/scene.js`
 * (dinding/lantai/langit-langit melengkung + barisan gambar besar di kedua
 * dinding) ke WebGLRenderer CPU-geometry, tanpa WebGPU/TSL. Rumus posisi
 * (onPath, climb, ring, rise, curve), warna `GALLERY`, ukuran/fade gambar,
 * dan kamera off-axis (`aim`) mengikuti sumber demo.
 */

export interface SpiralCorridorImage {
  src: string;
  /** Nama template untuk label/aria tombol kartu dinding. */
  alt?: string;
  /** Rekaman Video Hero. Kosong = kartu tetap poster. */
  video?: string;
}

export interface SpiralCorridorSettings {
  lockPointer: boolean;
  steer: number;
  lift: number;
  poseX: number;
  poseY: number;
  height: number;
  gap: number;
  depth: number;
}

export const DEFAULT_SPIRAL_CORRIDOR_SETTINGS: SpiralCorridorSettings = {
  lockPointer: false,
  steer: 0.5,
  lift: 180,
  poseX: 0,
  poseY: 0,
  height: 75,
  gap: 20,
  depth: 16,
};

export interface SpiralCardRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface SpiralCardInstance {
  imageIndex: number;
  sideIdx: number;
  poolIndex: number;
}

export interface SpiralCorridorOptions {
  THREE: typeof ThreeNS;
  /** Elemen panggung (ukuran = viewport hero) dan rumah canvas. */
  host: HTMLElement;
  /** Elemen yang mendengarkan pointer (root hero). */
  pointerEl: HTMLElement;
  images: SpiralCorridorImage[];
  /** Tombol kartu per template; diisi ulang React lewat callback ref. */
  buttons: Array<HTMLButtonElement | null>;
  /** true saat demo live terbuka / animasi tak perlu digambar. */
  isPaused?: () => boolean;
  /** Pratinjau CRUD: matikan klik buka demo & cursor pointer. */
  isPreview?: () => boolean;
  /** Dipanggil saat gambar mana pun di dinding diklik/diketuk. */
  onSelectPicture?: (imageIndex: number, rect: SpiralCardRect) => void;
  /** true saat Live Web terbuka; koridor tidak menerima klik/gulir. */
  isLiveOpen?: () => boolean;
  /** Angkat mesh tuntas; Live Web baru boleh tampil. */
  onLiftComplete?: () => void;
  /** Mesh sudah kembali ke dinding setelah Live Web ditutup. */
  onReturnComplete?: () => void;
  onContextLost?: () => void;
  settings?: Partial<SpiralCorridorSettings>;
}

export interface SpiralCorridorHandle {
  dispose(): void;
  updateSettings(next: Partial<SpiralCorridorSettings>): void;
  /** Angkat mesh yang diklik (atau salinan terbesar untuk indeks itu). */
  beginLift(
    imageIndex: number,
    targetW?: number,
    targetH?: number,
    targetCx?: number,
    targetCy?: number,
    instance?: SpiralCardInstance
  ): boolean;
  /** Turunkan mesh kembali ke dinding. */
  beginReturn(): void;
  /** Langsung kembalikan mesh ke dinding tanpa animasi. */
  resetLift(): void;
  /** Sembunyikan semua salinan gambar template yang sedang dibuka di Live Web. */
  setHiddenImage(imageIndex: number | null): void;
  /** Sembunyikan mesh yang sudah mendarat setelah Live Web menutupinya. */
  setLiftHeldVisible(visible: boolean): void;
}

const DEG = Math.PI / 180;
// Ruang putih di atas & bawah gambar, relatif terhadap tinggi gambar.
const MARGIN = 0.35;
// Dinding ruangan 2px di belakang bidang gambar (px).
const BEHIND = 2;

// Sama dengan `GALLERY` di public/depth-scroll/js/scene.js.
const GALLERY = {
  wall: { tone: [0.93, 0.925, 0.91], edge: 0.82 },
  floor: { tone: [0.8, 0.79, 0.77], edge: 0.8 },
  ceiling: { tone: [0.95, 0.945, 0.935], edge: 0.86 },
} as const;

type SurfaceKind = keyof typeof GALLERY;

// Default variasi 8 (index8.js) dengan `room` aktif. Nilai tetap yang tidak
// masuk CRUD owner.
const S = {
  perspective: 720,
  originX: 50,
  originY: 63,
  width: 100,
  angle: 90,
  climb: 0,
  ratio: 16 / 9,
} as const;

/**
 * Lebar panggung pratinjau Video Hero saat panel selebar maksimum.
 * Jarak kamera 720 px hanya pas di lebar ini. Panggung lebih lebar
 * memakai jarak yang ikut membesar, supaya sudut pandang — dan jarak
 * dinding kiri ke kanan — sama dengan pratinjau.
 */
export const SPIRAL_REFERENCE_STAGE_W = 690;

export function spiralStagePerspective(vw: number): number {
  return S.perspective * (Math.max(1, vw) / SPIRAL_REFERENCE_STAGE_W);
}

const clampSetting = (
  min: number,
  max: number,
  value: unknown,
  fallback: number
) => {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
};

export function normalizeSpiralCorridorSettings(
  value?: Partial<SpiralCorridorSettings> | null
): SpiralCorridorSettings {
  const src = value ?? {};
  return {
    lockPointer: src.lockPointer === true,
    steer: clampSetting(0, 0.6, src.steer, DEFAULT_SPIRAL_CORRIDOR_SETTINGS.steer),
    lift: clampSetting(0, 300, src.lift, DEFAULT_SPIRAL_CORRIDOR_SETTINGS.lift),
    poseX: clampSetting(-1, 1, src.poseX, DEFAULT_SPIRAL_CORRIDOR_SETTINGS.poseX),
    poseY: clampSetting(-1, 1, src.poseY, DEFAULT_SPIRAL_CORRIDOR_SETTINGS.poseY),
    height: clampSetting(20, 90, src.height, DEFAULT_SPIRAL_CORRIDOR_SETTINGS.height),
    gap: clampSetting(0, 100, src.gap, DEFAULT_SPIRAL_CORRIDOR_SETTINGS.gap),
    depth: clampSetting(2, 16, src.depth, DEFAULT_SPIRAL_CORRIDOR_SETTINGS.depth),
  };
}

const INTRO_FROM = -5;
const INTRO_SECONDS = 2.4;
// Cukup lama supaya copot miring, maju, dan membesar terbaca.
const LIFT_SECONDS = 0.86;
const LIFT_FILL = 0.72;
const power2InOut = (t: number) =>
  t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

const ROOM_ALONG_SEG = 256;
const ROOM_ACROSS_SEG = 16;
const PIC_ALONG_SEG = 32;
const PIC_COLS = PIC_ALONG_SEG + 1;
const PIC_ROWS = 2;
const PIC_VERTS = PIC_COLS * PIC_ROWS;
// Sampel kolom untuk poligon klik (sisi bawah lalu sisi atas) agar area
// klik mengikuti gambar melengkung, bukan kotak pembatasnya.
const PIC_SAMPLE_COLS = [0, 8, 16, 24, PIC_ALONG_SEG];

const clamp = (min: number, max: number, x: number) =>
  Math.min(max, Math.max(min, x));
const mod = (n: number, m: number) => ((n % m) + m) % m;
const smooth = (a: number, b: number, x: number) => {
  const t = clamp(0, 1, (x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const gcd = (a: number, b: number): number => {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x;
};

interface Layout {
  vw: number;
  vh: number;
  height: number;
  width: number;
  step: number;
  near: number;
  far: number;
  wall: number;
  perspective: number;
}

interface RoomSurface {
  kind: SurfaceKind;
  side: number;
  positions: Float32Array;
  colors: Float32Array;
  posAttr: ThreeNS.BufferAttribute;
  colAttr: ThreeNS.BufferAttribute;
  geometry: ThreeNS.BufferGeometry;
  cols: number;
  shades: number[];
}

interface PictureItem {
  mesh: ThreeNS.Mesh;
  material: ThreeNS.MeshBasicMaterial;
  positions: Float32Array;
  posAttr: ThreeNS.BufferAttribute;
  geometry: ThreeNS.BufferGeometry;
  imageIndex: number;
  sideIdx: number;
  poolIndex: number;
  u: number;
  shown: number;
}

interface CamPoint {
  x: number;
  y: number;
  z: number;
}

/**
 * Klip poligon 3D di ruang kamera terhadap bidang near (`z <= -near`),
 * sehingga kartu besar di tepi depan koridor tetap punya area klik & rect valid.
 */
export function clipPolygonToNearPlane(
  pts: Array<{ x: number; y: number; z: number }>,
  near: number
): Array<{ x: number; y: number; z: number }> {
  if (pts.length < 3) return [];
  const zLimit = -near - 0.01;
  const out: CamPoint[] = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const aIn = a.z <= zLimit;
    const bIn = b.z <= zLimit;
    if (aIn && bIn) {
      out.push(b);
    } else if (aIn && !bIn) {
      const t = (zLimit - a.z) / (b.z - a.z || -1e-6);
      out.push({
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t,
        z: zLimit,
      });
    } else if (!aIn && bIn) {
      const t = (zLimit - a.z) / (b.z - a.z || 1e-6);
      out.push({
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t,
        z: zLimit,
      });
      out.push(b);
    }
  }
  return out;
}

export function createSpiralCorridorScene(
  options: SpiralCorridorOptions
): SpiralCorridorHandle {
  const { THREE, host, pointerEl, images, buttons } = options;
  let live = normalizeSpiralCorridorSettings(options.settings);

  // Renderer dulu: bila WebGL gagal, error dilempar sebelum resource lain dibuat.
  const renderer = new THREE.WebGLRenderer({
    // HP: matikan MSAA + batasi DPR agar GPU/WebView tidak kewalahan.
    antialias: typeof window === 'undefined' || window.innerWidth > 820,
    alpha: false,
    // Jaga frame terakhir tetap utuh saat loop dijeda di balik backdrop Live Web.
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance',
  });
  const canvas = renderer.domElement;
  canvas.style.position = 'absolute';
  canvas.style.inset = '0';
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  canvas.style.display = 'block';
  canvas.style.pointerEvents = 'none';
  host.appendChild(canvas);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x000000, 1);
  const initialMobileDpr =
    typeof window !== 'undefined' &&
    (window.innerWidth <= 820 || window.innerHeight <= 480);
  renderer.setPixelRatio(
    Math.min(
      typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1,
      initialMobileDpr ? 1.4 : 2
    )
  );

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1, 1, 10000);
  camera.near = 1;

  let disposed = false;
  let needsRender = true;
  let layout: Layout = {
    vw: 1,
    vh: 1,
    height: 1,
    width: 1,
    step: 1,
    near: 1,
    far: live.depth,
    wall: 1,
    perspective: S.perspective,
  };

  const textures: Array<ThreeNS.Texture | null> = new Array(
    images.length
  ).fill(null);
  const loader = new THREE.TextureLoader();
  const anisotropy = Math.min(
    8,
    renderer.capabilities.getMaxAnisotropy()
  );
  for (let i = 0; i < images.length; i++) {
    const url = images[i]?.src;
    if (!url) continue;
    textures[i] = loader.load(
      url,
      (loaded) => {
        if (disposed) {
          loaded.dispose();
          return;
        }
        loaded.colorSpace = THREE.SRGBColorSpace;
        loaded.anisotropy = anisotropy;
        const image = loaded.image as {
          naturalWidth?: number;
          naturalHeight?: number;
          width?: number;
          height?: number;
        };
        const iw = image.naturalWidth || image.width || 1;
        const ih = image.naturalHeight || image.height || 1;
        const fit = S.ratio / (iw / ih);
        const cropX = Math.min(fit, 1);
        const cropY = Math.min(1 / fit, 1);
        loaded.repeat.set(cropX, cropY);
        loaded.offset.set((1 - cropX) / 2, (1 - cropY) / 2);
        loaded.needsUpdate = true;
        needsRender = true;
      },
      undefined,
      () => {
        needsRender = true;
      }
    );
  }

  // ---------- Ruangan: dinding kiri/kanan, lantai, langit-langit ----------
  const roomMaterial = new THREE.MeshBasicMaterial({
    vertexColors: true,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: 2,
    polygonOffsetUnits: 2,
  });
  const roomShades = (kind: SurfaceKind): number[] => {
    const { edge } = GALLERY[kind];
    const shades: number[] = [];
    for (let r = 0; r <= ROOM_ACROSS_SEG; r++) {
      const across = r / ROOM_ACROSS_SEG - 0.5;
      const t = 1 - smooth(0.2, 0.5, Math.abs(across));
      shades.push(edge + (1 - edge) * t);
    }
    return shades;
  };
  const createRoomSurface = (
    kind: SurfaceKind,
    side: number
  ): RoomSurface => {
    const cols = ROOM_ALONG_SEG + 1;
    const rows = ROOM_ACROSS_SEG + 1;
    const positions = new Float32Array(cols * rows * 3);
    const colors = new Float32Array(cols * rows * 3);
    const indices: number[] = [];
    for (let r = 0; r < ROOM_ACROSS_SEG; r++) {
      for (let c = 0; c < ROOM_ALONG_SEG; c++) {
        const a = r * cols + c;
        const b = a + 1;
        const d = (r + 1) * cols + c;
        const e = d + 1;
        indices.push(a, d, b, b, d, e);
      }
    }
    const geometry = new THREE.BufferGeometry();
    const posAttr = new THREE.BufferAttribute(positions, 3);
    posAttr.setUsage(THREE.DynamicDrawUsage);
    const colAttr = new THREE.BufferAttribute(colors, 3);
    colAttr.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('position', posAttr);
    geometry.setAttribute('color', colAttr);
    geometry.setIndex(indices);
    const mesh = new THREE.Mesh(geometry, roomMaterial);
    mesh.frustumCulled = false;
    scene.add(mesh);
    return {
      kind,
      side,
      positions,
      colors,
      posAttr,
      colAttr,
      geometry,
      cols,
      shades: roomShades(kind),
    };
  };
  const roomSurfaces: RoomSurface[] = [
    createRoomSurface('wall', -1),
    createRoomSurface('wall', 1),
    createRoomSurface('floor', -1),
    createRoomSurface('ceiling', 1),
  ];

  // ---------- Gambar di sepanjang dinding ----------
  const count = images.length;
  // Elemen per baris harus kelipatan count/gcd(count, 2) agar gambar konsisten
  // saat indeks berputar, dan cukup banyak untuk near + far + cadangan.
  const unit = count > 0 ? count / gcd(count, 2) : 1;
  const wantedSize = Math.ceil((16 + 2 + 3.5) / unit) * unit;
  const size = count > 0 ? Math.max(unit, wantedSize) : 0;

  const picUv = new Float32Array(PIC_VERTS * 2);
  for (let r = 0; r < PIC_ROWS; r++) {
    for (let c = 0; c < PIC_COLS; c++) {
      const i = (r * PIC_COLS + c) * 2;
      picUv[i] = c / PIC_ALONG_SEG;
      picUv[i + 1] = r;
    }
  }
  const picIndices: number[] = [];
  for (let c = 0; c < PIC_ALONG_SEG; c++) {
    const a = c;
    const b = c + 1;
    const d = PIC_COLS + c;
    const e = PIC_COLS + c + 1;
    picIndices.push(a, d, b, b, d, e);
  }

  const pool: PictureItem[][] = [0, 1].map((sideIdx) => {
    const items: PictureItem[] = [];
    for (let n = 0; n < size; n++) {
      const imageIndex = (2 * n + sideIdx) % count;
      const positions = new Float32Array(PIC_VERTS * 3);
      const geometry = new THREE.BufferGeometry();
      const posAttr = new THREE.BufferAttribute(positions, 3);
      posAttr.setUsage(THREE.DynamicDrawUsage);
      geometry.setAttribute('position', posAttr);
      geometry.setAttribute('uv', new THREE.BufferAttribute(picUv, 2));
      geometry.setIndex(picIndices.slice());
      const material = new THREE.MeshBasicMaterial({
        side: THREE.DoubleSide,
        transparent: true,
      });
      const tex = textures[imageIndex];
      if (tex) material.map = tex;
      const mesh = new THREE.Mesh(geometry, material);
      mesh.frustumCulled = false;
      mesh.visible = false;
      scene.add(mesh);
      items.push({
        mesh,
        material,
        positions,
        posAttr,
        geometry,
        imageIndex,
        sideIdx,
        poolIndex: n,
        u: 0,
        shown: 0,
      });
    }
    return items;
  });

  const meshToItem = new Map<ThreeNS.Object3D, PictureItem>();
  for (const items of pool) {
    for (const item of items) {
      meshToItem.set(item.mesh, item);
    }
  }

  const videoEls: HTMLVideoElement[] = [];
  const videoTextures: ThreeNS.VideoTexture[] = [];
  const cropTexture = (
    tex: ThreeNS.Texture,
    iw: number,
    ih: number
  ) => {
    const fit = S.ratio / (iw / Math.max(1, ih));
    const cropX = Math.min(fit, 1);
    const cropY = Math.min(1 / fit, 1);
    tex.repeat.set(cropX, cropY);
    tex.offset.set((1 - cropX) / 2, (1 - cropY) / 2);
    tex.needsUpdate = true;
  };
  // HP, layar pendek, hemat data, reduced-motion: poster saja.
  // Satu video per template, dipakai bersama oleh semua kartu template itu.
  const reducedMotion =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (
    typeof document !== 'undefined' &&
    !prefersStaticHero() &&
    !reducedMotion
  ) {
    for (let i = 0; i < images.length; i++) {
      const url = images[i]?.video;
      if (!url) continue;
      const el = document.createElement('video');
      el.muted = true;
      el.loop = true;
      el.playsInline = true;
      el.preload = 'auto';
      el.crossOrigin = 'anonymous';
      el.setAttribute('aria-hidden', 'true');
      el.src = url;
      el.style.cssText =
        'position:fixed;left:-9999px;width:1px;height:1px;opacity:0;pointer-events:none';
      document.body.appendChild(el);
      const tex = new THREE.VideoTexture(el);
      tex.colorSpace = THREE.SRGBColorSpace;
      const showVideo = () => {
        if (disposed || el.videoWidth < 2) return;
        cropTexture(tex, el.videoWidth, el.videoHeight);
        for (const items of pool) {
          for (const item of items) {
            if (item.imageIndex !== i) continue;
            item.material.map = tex;
            item.material.needsUpdate = true;
          }
        }
        needsRender = true;
      };
      el.addEventListener('loadeddata', showVideo);
      el.addEventListener('error', () => {
        el.pause();
      });
      el.play().catch(() => {});
      videoEls.push(el);
      videoTextures.push(tex);
    }
  }
  const syncVideos = () => {
    const play =
      !document.hidden &&
      options.isPaused?.() !== true &&
      options.isLiveOpen?.() !== true;
    for (const el of videoEls) {
      if (play) {
        if (el.paused) el.play().catch(() => {});
      } else if (!el.paused) {
        el.pause();
      }
    }
  };

  type LiftPhase = 'idle' | 'lifting' | 'held' | 'returning';
  let liftItem: PictureItem | null = null;
  let liftPhase: LiftPhase = 'idle';
  let liftT = 0;
  let liftTargetW = 0;
  let liftTargetH = 0;
  let liftTargetCx = 0;
  let liftTargetCy = 0;
  const liftFrom = new Float32Array(PIC_VERTS * 3);
  let liftFired = false;
  let lastPickedItem: PictureItem | null = null;
  let hiddenImageIndex: number | null = null;
  let liftHeldVisible = true;
  const liftCamDir = new THREE.Vector3();
  const liftCamRight = new THREE.Vector3();
  const liftCamUp = new THREE.Vector3();
  const liftCenter = new THREE.Vector3();
  const liftScreenNear = new THREE.Vector3();
  const liftScreenFar = new THREE.Vector3();
  const liftScreenDir = new THREE.Vector3();
  const liftBusy = () => liftPhase !== 'idle';
  const liftAnimating = () =>
    liftPhase === 'lifting' || liftPhase === 'returning';
  const inputBlocked = () =>
    options.isPaused?.() === true ||
    options.isLiveOpen?.() === true ||
    liftBusy();

  let initialized = false;
  const resize = () => {
    const vw = Math.max(1, host.clientWidth);
    const vh = Math.max(1, host.clientHeight);
    const mobileDpr =
      typeof window !== 'undefined' &&
      (window.innerWidth <= 820 || window.innerHeight <= 480);
    renderer.setPixelRatio(
      Math.min(
        typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1,
        mobileDpr ? 1.4 : 2
      )
    );
    renderer.setSize(vw, vh, false);
    let height = (live.height / 100) * vh;
    let width = height * S.ratio;
    // Kartu 16:9: tinggi 75% layar membuat lebar melewati panggung.
    const maxW = vw * (vw <= 820 ? 0.88 : 0.46);
    if (width > maxW) {
      width = maxW;
      height = width / S.ratio;
    }
    const step = width * (1 + live.gap / 100);
    const reach = (width / 2) * Math.sin(S.angle * DEG);
    const perspective = spiralStagePerspective(vw);
    const near = (perspective + reach) / step;
    const far = Math.max(
      1,
      Math.min(live.depth, size > 0 ? size - near - 2 : live.depth)
    );
    const wall = ((S.width / 100) * vw) / 2;
    layout = { vw, vh, height, width, step, near, far, wall, perspective };
    needsRender = true;
    if (initialized && options.isPaused?.() === true) {
      renderFrame();
    }
  };

  const updateRoom = (curve: number, rise: number) => {
    const { height, step, far, wall, perspective: lead } = layout;
    const tall = height * (1 + 2 * MARGIN);
    const wallS = wall + BEHIND;
    const spanStart = -0.2 * lead;
    const spanRange = lead + (far + 1) * step - spanStart;
    const fadeStart = far * 0.35;
    for (const surf of roomSurfaces) {
      const { kind, side, positions, colors, cols, shades } = surf;
      const tone = GALLERY[kind].tone;
      const isWall = kind === 'wall';
      const wallOut = wallS * side;
      const yMid = tall * 0.5 * side;
      for (let c = 0; c <= ROOM_ALONG_SEG; c++) {
        const t = c / ROOM_ALONG_SEG;
        const along = spanStart + spanRange * t;
        const angle = along * curve;
        const sinA = Math.sin(angle);
        const cosA = Math.cos(angle);
        const half = Math.sin(angle * 0.5);
        const xBase = (-2 * half * half) / curve;
        const zBase = lead - sinA / curve;
        const climbY = (along - lead) * rise;
        const lit = 1 - smooth(fadeStart, far, (along - lead) / step);
        for (let r = 0; r <= ROOM_ACROSS_SEG; r++) {
          const across = r / ROOM_ACROSS_SEG - 0.5;
          const out = isWall ? wallOut : across * wallS * 2;
          const p = (r * cols + c) * 3;
          positions[p] = xBase + out * cosA;
          positions[p + 1] = climbY + (isWall ? across * tall : yMid);
          positions[p + 2] = zBase - out * sinA;
          const sh = shades[r] * lit;
          colors[p] = tone[0] * sh;
          colors[p + 1] = tone[1] * sh;
          colors[p + 2] = tone[2] * sh;
        }
      }
      surf.posAttr.needsUpdate = true;
      surf.colAttr.needsUpdate = true;
    }
  };

  const placePicture = (
    item: PictureItem,
    u: number,
    turn: number,
    side: number,
    curve: number,
    rise: number
  ) => {
    const { height, width, step, wall, far, perspective: lead } = layout;
    const atS = u * step;
    const ring = side * wall * curve + 1;
    const sinT = Math.sin(turn);
    const cosT = Math.cos(turn);
    const positions = item.positions;
    for (let c = 0; c < PIC_COLS; c++) {
      const lx = c / PIC_ALONG_SEG - 0.5;
      const across = lx * width;
      const along = lead + atS + across * sinT;
      const out = side * wall + across * cosT;
      const angle = (along * curve) / ring;
      const half = Math.sin(angle * 0.5);
      const x = (-2 * half * half) / curve + out * Math.cos(angle);
      const z = lead - Math.sin(angle) / curve - out * Math.sin(angle);
      const climbY = (along / ring - lead) * rise;
      const top = (PIC_COLS + c) * 3;
      const bottom = c * 3;
      positions[bottom] = x;
      positions[bottom + 1] = climbY - 0.5 * height;
      positions[bottom + 2] = z;
      positions[top] = x;
      positions[top + 1] = climbY + 0.5 * height;
      positions[top + 2] = z;
    }
    item.posAttr.needsUpdate = true;
    // Batalkan cache boundingSphere saat vertex bergerak; hanya dihitung ulang jika ada raycast.
    item.geometry.boundingSphere = null;
    item.geometry.boundingBox = null;
    const shown = 1 - smooth(far * 0.35, far, u);
    item.material.color.setRGB(shown, shown, shown);
    item.mesh.visible = true;
    item.u = u;
    item.shown = shown;
  };

  const placePictures = (
    curve: number,
    rise: number,
    progress: number
  ) => {
    if (size <= 0) return;
    for (const items of pool) {
      for (const item of items) item.mesh.visible = false;
    }
    const { near, far } = layout;
    const first = Math.ceil(progress - near);
    const last = Math.floor(progress + far);
    const minGap = 1 / (1 + live.gap / 100);
    for (let sideIdx = 0; sideIdx < 2; sideIdx++) {
      const side = sideIdx === 0 ? -1 : 1;
      const turn = (sideIdx ? -1 : 1) * S.angle * DEG;
      const items = pool[sideIdx];
      if (!items || items.length === 0) continue;
      let ahead = -Infinity;
      for (let n = first; n <= last; n++) {
        const item = items[mod(n, items.length)];
        if (!item) continue;
        const u = Math.max(n - progress, ahead + minGap);
        ahead = u;
        if (u < -near) continue;
        placePicture(item, u, turn, side, curve, rise);
      }
    }
  };

  const aimCamera = (
    vw: number,
    vh: number,
    perspective: number,
    originX: number,
    originY: number,
    farPlane: number,
    turn: number
  ) => {
    const cx = (originX / 100 - 0.5) * vw;
    const cy = -(originY / 100 - 0.5) * vh;
    camera.position.set(cx, cy, perspective);
    camera.rotation.set(0, turn, 0);
    camera.updateMatrixWorld();
    camera.near = 1;
    camera.far = farPlane;
    const scale = camera.near / perspective;
    const left = (-vw / 2 - cx) * scale;
    const right = (vw / 2 - cx) * scale;
    const top = (vh / 2 - cy) * scale;
    const bottom = (-vh / 2 - cy) * scale;
    camera.projectionMatrix.makePerspective(
      left,
      right,
      top,
      bottom,
      camera.near,
      farPlane,
      camera.coordinateSystem,
      false
    );
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  };

  const tmpVec = new THREE.Vector3();
  const raycaster = new THREE.Raycaster();
  const rayNdc = new THREE.Vector2();
  const sampleIndices = [
    ...PIC_SAMPLE_COLS,
    ...[...PIC_SAMPLE_COLS].reverse().map((c) => PIC_COLS + c),
  ];

  const projectItemPolygon = (
    item: PictureItem,
    vw: number,
    vh: number
  ): {
    left: number;
    top: number;
    width: number;
    height: number;
    area: number;
    clip: string;
  } | null => {
    const camPts: CamPoint[] = [];
    for (const vi of sampleIndices) {
      const p = vi * 3;
      tmpVec.set(
        item.positions[p],
        item.positions[p + 1],
        item.positions[p + 2]
      );
      tmpVec.applyMatrix4(camera.matrixWorldInverse);
      camPts.push({ x: tmpVec.x, y: tmpVec.y, z: tmpVec.z });
    }
    const clipped = clipPolygonToNearPlane(camPts, camera.near);
    if (clipped.length < 3) return null;

    const screen: number[] = [];
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const pt of clipped) {
      tmpVec.set(pt.x, pt.y, pt.z).applyMatrix4(camera.projectionMatrix);
      if (!Number.isFinite(tmpVec.x) || !Number.isFinite(tmpVec.y)) {
        return null;
      }
      const sx = (tmpVec.x * 0.5 + 0.5) * vw;
      const sy = (-tmpVec.y * 0.5 + 0.5) * vh;
      screen.push(sx, sy);
      if (sx < minX) minX = sx;
      if (sx > maxX) maxX = sx;
      if (sy < minY) minY = sy;
      if (sy > maxY) maxY = sy;
    }

    const left = Math.max(0, minX);
    const top = Math.max(0, minY);
    const right = Math.min(vw, maxX);
    const bottom = Math.min(vh, maxY);
    const rw = right - left;
    const rh = bottom - top;
    if (rw < 2 || rh < 2) return null;

    const points: string[] = [];
    for (let k = 0; k < screen.length; k += 2) {
      const px = ((screen[k] - left) / rw) * 100;
      const py = ((screen[k + 1] - top) / rh) * 100;
      points.push(`${px.toFixed(2)}% ${py.toFixed(2)}%`);
    }
    return {
      left,
      top,
      width: rw,
      height: rh,
      area: rw * rh,
      clip: `polygon(${points.join(', ')})`,
    };
  };

  const findBestVisible = (imageIndex: number): PictureItem | null => {
    let best: PictureItem | null = null;
    let bestArea = 0;
    const { vw, vh } = layout;
    for (const items of pool) {
      for (const item of items) {
        if (item.imageIndex !== imageIndex) continue;
        if (!item.mesh.visible || item.shown <= 0.04) continue;
        const proj = projectItemPolygon(item, vw, vh);
        const area = proj?.area ?? 0;
        if (!best || area > bestArea) {
          best = item;
          bestArea = area;
        }
      }
    }
    if (best) return best;
    for (const items of pool) {
      for (const item of items) {
        if (item.imageIndex === imageIndex && item.mesh.visible) return item;
      }
    }
    return null;
  };

  const clearLift = () => {
    if (liftItem) {
      liftItem.mesh.renderOrder = 0;
      liftItem.material.opacity = 1;
    }
    liftItem = null;
    liftPhase = 'idle';
    liftT = 0;
    liftFired = false;
    liftHeldVisible = true;
    lastPickedItem = null;
    needsRender = true;
  };

  const startLift = (item: PictureItem) => {
    liftItem = item;
    liftPhase = 'lifting';
    liftT = 0;
    liftFired = false;
    liftFrom.set(item.positions);
    item.material.opacity = 1;
    item.mesh.renderOrder = 12;
    needsRender = true;
  };

  const applyLift = () => {
    if (!liftItem || liftPhase === 'idle') return;
    const item = liftItem;
    item.mesh.visible = liftHeldVisible;
    item.material.color.setRGB(1, 1, 1);
    item.material.opacity = 1;
    item.shown = 1;
    const e = power2InOut(liftT);
    if (e <= 0) return;

    const { vw, vh, height, width, wall } = layout;
    const planeW = width;
    const planeH = height;
    const targetW =
      liftTargetW > 0 ? liftTargetW : LIFT_FILL * Math.max(1, vw);
    const targetH =
      liftTargetH > 0 ? liftTargetH : LIFT_FILL * Math.max(1, vh);
    const distH = (planeH * layout.perspective) / Math.max(1, targetH);
    const distW = (planeW * layout.perspective) / Math.max(1, targetW);
    const dist = Math.max(distH, distW, camera.near + 8);

    liftCamDir.set(0, 0, -1).applyQuaternion(camera.quaternion);
    liftCamRight.set(1, 0, 0).applyQuaternion(camera.quaternion);
    liftCamUp.set(0, 1, 0).applyQuaternion(camera.quaternion);
    // originY 63: sumbu kamera bukan pusat layar. Taruh kartu di sinar pusat area demo Live Web.
    const cx = liftTargetCx > 0 ? liftTargetCx : vw / 2;
    const cy = liftTargetCy > 0 ? liftTargetCy : vh / 2;
    const ndcX = (cx / Math.max(1, vw)) * 2 - 1;
    const ndcY = 1 - (cy / Math.max(1, vh)) * 2;
    liftScreenNear.set(ndcX, ndcY, -1).unproject(camera);
    liftScreenFar.set(ndcX, ndcY, 1).unproject(camera);
    liftScreenDir.copy(liftScreenFar).sub(liftScreenNear).normalize();
    const screenDot = liftScreenDir.dot(liftCamDir);
    const screenTFill = screenDot > 1e-6 ? dist / screenDot : dist;
    liftCenter.copy(camera.position).addScaledVector(liftScreenDir, screenTFill);
    // Layar sempit + lorong menikung: jarak isi 72% menaruh kartu di balik dinding.
    // Majukan di sinar yang sama sampai di depan ruangan, kecilkan bidang 3D,
    // ukuran di layar tetap, pusat tetap di tengah viewport.
    let sizeScale = 1;
    const roomLimit = Math.max(24, wall * 0.52);
    if (Math.abs(liftCenter.x) > roomLimit) {
      const frontForward = Math.max(camera.near + 48, layout.perspective * 0.38);
      sizeScale = Math.min(1, frontForward / dist);
    }
    const drawW = planeW * sizeScale;
    const drawH = planeH * sizeScale;
    liftCenter.copy(camera.position).addScaledVector(
      liftScreenDir,
      screenTFill * sizeScale
    );

    const positions = item.positions;
    for (let c = 0; c < PIC_COLS; c++) {
      const lx = c / PIC_ALONG_SEG - 0.5;
      const across = lx * drawW;
      const bottom = c * 3;
      const top = (PIC_COLS + c) * 3;
      const halfH = drawH * 0.5;
      const bx =
        liftCenter.x + liftCamRight.x * across - liftCamUp.x * halfH;
      const by =
        liftCenter.y + liftCamRight.y * across - liftCamUp.y * halfH;
      const bz =
        liftCenter.z + liftCamRight.z * across - liftCamUp.z * halfH;
      const tx =
        liftCenter.x + liftCamRight.x * across + liftCamUp.x * halfH;
      const ty =
        liftCenter.y + liftCamRight.y * across + liftCamUp.y * halfH;
      const tz =
        liftCenter.z + liftCamRight.z * across + liftCamUp.z * halfH;
      positions[bottom] = liftFrom[bottom] + (bx - liftFrom[bottom]) * e;
      positions[bottom + 1] =
        liftFrom[bottom + 1] + (by - liftFrom[bottom + 1]) * e;
      positions[bottom + 2] =
        liftFrom[bottom + 2] + (bz - liftFrom[bottom + 2]) * e;
      positions[top] = liftFrom[top] + (tx - liftFrom[top]) * e;
      positions[top + 1] = liftFrom[top + 1] + (ty - liftFrom[top + 1]) * e;
      positions[top + 2] = liftFrom[top + 2] + (tz - liftFrom[top + 2]) * e;
    }
    item.posAttr.needsUpdate = true;
    item.geometry.boundingSphere = null;
    item.geometry.boundingBox = null;
  };

  const pickPictureAt = (clientX: number, clientY: number): PictureItem | null => {
    if (size <= 0) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const u = (clientX - rect.left) / rect.width;
    const v = (clientY - rect.top) / rect.height;
    if (u < 0 || v < 0 || u >= 1 || v >= 1) return null;

    rayNdc.set(u * 2 - 1, 1 - v * 2);
    raycaster.setFromCamera(rayNdc, camera);
    const targets: ThreeNS.Object3D[] = [];
    for (const items of pool) {
      for (const item of items) {
        if (item.mesh.visible && item.shown > 0.02) {
          targets.push(item.mesh);
        }
      }
    }
    if (targets.length === 0) return null;
    const hits = raycaster.intersectObjects(targets, false);
    if (hits.length === 0) return null;
    return meshToItem.get(hits[0].object) ?? null;
  };

  const updateButtons = (vw: number, vh: number) => {
    type HitRect = {
      area: number;
      u: number;
      left: number;
      top: number;
      width: number;
      height: number;
      clip: string;
      imageIndex: number;
      sideIdx: number;
      poolIndex: number;
    };
    const hits: HitRect[] = [];
    for (const items of pool) {
      for (const item of items) {
        if (!item.mesh.visible || item.shown <= 0.04) continue;
        const proj = projectItemPolygon(item, vw, vh);
        if (!proj) continue;
        // Kartu jauh yang terlalu kecil tidak dapat tombol: hindari tumpukan
        // target 44px di titik lenyap dan tab-stop yang tidak terpakai.
        if (proj.width < 36 || proj.height < 28) continue;
        hits.push({
          area: proj.area,
          u: item.u,
          left: proj.left,
          top: proj.top,
          width: proj.width,
          height: proj.height,
          clip: proj.clip,
          imageIndex: item.imageIndex,
          sideIdx: item.sideIdx,
          poolIndex: item.poolIndex,
        });
      }
    }
    hits.sort((a, b) => a.area - b.area);
    for (let i = 0; i < buttons.length; i++) {
      const btn = buttons[i];
      if (!btn) continue;
      const rect = hits[i];
      if (!rect) {
        btn.style.visibility = 'hidden';
        btn.removeAttribute('data-image-index');
        btn.removeAttribute('data-side-idx');
        btn.removeAttribute('data-pool-index');
        continue;
      }
      btn.style.visibility = 'visible';
      btn.style.zIndex = String(Math.max(1, 1000 - Math.round(rect.u * 20)));
      btn.style.transform = `translate3d(${rect.left.toFixed(1)}px, ${rect.top.toFixed(1)}px, 0)`;
      btn.style.width = `${rect.width.toFixed(1)}px`;
      btn.style.height = `${rect.height.toFixed(1)}px`;
      btn.dataset.imageIndex = String(rect.imageIndex);
      btn.dataset.sideIdx = String(rect.sideIdx);
      btn.dataset.poolIndex = String(rect.poolIndex);
      const img = images[rect.imageIndex];
      const name = img?.alt?.trim() || `Template ${rect.imageIndex + 1}`;
      btn.setAttribute('aria-label', `Buka demo ${name}`);
      btn.setAttribute('title', `Live preview: ${name}`);
      const labelEl = btn.querySelector<HTMLElement>('.spiral-card-label');
      if (labelEl) labelEl.textContent = name;
      const shape = btn.querySelector<HTMLElement>('.spiral-card-shape');
      if (shape) shape.style.clipPath = rect.clip;
    }
  };

  // ---------- Pointer + animasi pembuka (seperti demo) ----------
  const pointerValue = {
    x: live.lockPointer ? live.poseX : -1,
    y: live.lockPointer ? live.poseY : 0,
  };
  const pointerTarget = { x: 0, y: 0 };
  const pointerVel = { x: 0, y: 0 };
  let pointerMoving = false;
  const startedAt = performance.now();
  let introStart: number | null = startedAt;
  let sweepStart: number | null = live.lockPointer ? null : startedAt;
  let progress = INTRO_FROM;
  // Gulir/touch menggerakkan lorong (pengganti `travel` infinite demo asli).
  let travel = 0;
  let travelTarget = 0;
  let travelVel = 0;
  const nudgeTravel = (deltaPx: number) => {
    if (!isFinite(deltaPx)) return;
    travelTarget += deltaPx / 260;
    needsRender = true;
  };
  const stepTravel = (dt: number): boolean => {
    if (dt <= 0) {
      return Math.abs(travel - travelTarget) > 0.0001 || Math.abs(travelVel) > 0.0001;
    }
    const omega = 7.5;
    const decay = Math.exp(-omega * dt);
    const offset = travel - travelTarget;
    const v = travelVel;
    if (Math.abs(offset) < 0.0001 && Math.abs(v) < 0.0001) {
      travel = travelTarget;
      travelVel = 0;
      return false;
    }
    const pull = v + omega * offset;
    const nextOffset = (offset + pull * dt) * decay;
    const nextV = (v - omega * pull * dt) * decay;
    if (Math.abs(nextOffset) < 0.0001 && Math.abs(nextV) < 0.0001) {
      travel = travelTarget;
      travelVel = 0;
      return false;
    }
    travel = travelTarget + nextOffset;
    travelVel = nextV;
    return true;
  };

  const onWheel = (event: WheelEvent) => {
    if (inputBlocked()) return;
    const unit =
      event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? layout.vh : 1;
    event.preventDefault();
    nudgeTravel(event.deltaY * unit);
  };
  let touchId = -1;
  let touchStartY = 0;
  let lastTouchY = 0;
  let touchScrolling = false;
  const onTouchStart = (event: TouchEvent) => {
    if (inputBlocked() || touchId !== -1) return;
    const t = event.changedTouches[0];
    if (!t) return;
    touchId = t.identifier;
    touchStartY = t.clientY;
    lastTouchY = t.clientY;
    touchScrolling = false;
  };
  const onTouchMove = (event: TouchEvent) => {
    if (touchId === -1 || inputBlocked()) return;
    let found: Touch | null = null;
    for (let i = 0; i < event.changedTouches.length; i++) {
      const t = event.changedTouches[i];
      if (t.identifier === touchId) {
        found = t;
        break;
      }
    }
    if (!found) return;
    if (!touchScrolling) {
      if (Math.abs(found.clientY - touchStartY) <= 8) return;
      touchScrolling = true;
      lastTouchY = found.clientY;
    }
    event.preventDefault();
    const dy = (lastTouchY - found.clientY) / 200;
    lastTouchY = found.clientY;
    if (!isFinite(dy)) return;
    travelTarget += dy;
    needsRender = true;
  };
  const endTouch = (event: TouchEvent) => {
    for (let i = 0; i < event.changedTouches.length; i++) {
      if (event.changedTouches[i].identifier === touchId) {
        touchId = -1;
        touchScrolling = false;
        break;
      }
    }
  };

  let tap = { id: -1, x: 0, y: 0, at: 0 };
  const isInteractiveOverlayTarget = (target: EventTarget | null): boolean => {
    if (!(target instanceof Element)) return false;
    return Boolean(target.closest('[role="dialog"], .spiral-hero-hint'));
  };
  const onPointerDown = (event: PointerEvent) => {
    if (options.isPreview?.() || inputBlocked()) return;
    if (event.pointerType !== 'touch' && event.button !== 0) return;
    if (isInteractiveOverlayTarget(event.target)) return;
    if (tap.id !== -1 && event.pointerId !== tap.id) return;
    tap = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      at: event.timeStamp || performance.now(),
    };
  };
  const onPointerUp = (event: PointerEvent) => {
    if (event.pointerId !== tap.id) return;
    const saved = tap;
    tap = { id: -1, x: 0, y: 0, at: 0 };
    if (options.isPreview?.() || inputBlocked()) return;
    if (isInteractiveOverlayTarget(event.target)) return;
    const moved = Math.hypot(event.clientX - saved.x, event.clientY - saved.y);
    const held = (event.timeStamp || performance.now()) - saved.at;
    if (moved > 10 || held > 900) return;
    const item = pickPictureAt(event.clientX, event.clientY);
    if (!item) return;
    lastPickedItem = item;
    const proj = projectItemPolygon(item, layout.vw, layout.vh);
    const hostRect = pointerEl.getBoundingClientRect();
    const rect: SpiralCardRect = proj
      ? { left: proj.left, top: proj.top, width: proj.width, height: proj.height }
      : {
          left: Math.max(0, event.clientX - hostRect.left - 40),
          top: Math.max(0, event.clientY - hostRect.top - 40),
          width: 80,
          height: 80,
        };
    options.onSelectPicture?.(item.imageIndex, rect);
  };
  const onPointerCancel = (event: PointerEvent) => {
    if (event.pointerId === tap.id) {
      tap = { id: -1, x: 0, y: 0, at: 0 };
    }
    onPointerLeave();
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (inputBlocked()) return;
    const target = event.target as HTMLElement | null;
    const tag = target?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || target?.isContentEditable) return;
    let delta = 0;
    if (event.key === 'ArrowDown' || event.key === 'PageDown') delta = 1;
    else if (event.key === 'ArrowUp' || event.key === 'PageUp') delta = -1;
    else return;
    const active = document.activeElement;
    if (active && active !== document.body && !pointerEl.contains(active)) return;
    event.preventDefault();
    travelTarget += delta;
    needsRender = true;
  };

  const onPointerMove = (event: PointerEvent) => {
    // Jari sentuh menggerakkan lorong (touchmove), bukan menekuk kamera.
    if (event.pointerType === 'touch') return;
    if (!options.isPreview?.() && !inputBlocked()) {
      const hit = pickPictureAt(event.clientX, event.clientY);
      pointerEl.style.cursor = hit ? 'pointer' : '';
    } else {
      pointerEl.style.cursor = '';
    }
    if (live.lockPointer) return;
    const rect = pointerEl.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = clamp(
      -1,
      1,
      ((event.clientX - rect.left) / rect.width) * 2 - 1
    );
    const ny = clamp(
      -1,
      1,
      ((event.clientY - rect.top) / rect.height) * 2 - 1
    );
    sweepStart = null;
    pointerTarget.x = nx;
    pointerTarget.y = ny;
    pointerMoving = true;
    needsRender = true;
  };
  const onPointerLeave = () => {
    pointerEl.style.cursor = '';
    if (live.lockPointer) return;
    sweepStart = null;
    pointerTarget.x = 0;
    pointerTarget.y = 0;
    pointerMoving = true;
    needsRender = true;
  };
  const freezePointer = () => {
    sweepStart = null;
    pointerTarget.x = live.poseX;
    pointerTarget.y = live.poseY;
    pointerValue.x = live.poseX;
    pointerValue.y = live.poseY;
    pointerVel.x = 0;
    pointerVel.y = 0;
    pointerMoving = false;
    needsRender = true;
  };
  pointerEl.addEventListener('pointerdown', onPointerDown);
  pointerEl.addEventListener('pointerup', onPointerUp);
  pointerEl.addEventListener('pointermove', onPointerMove);
  pointerEl.addEventListener('pointerleave', onPointerLeave);
  pointerEl.addEventListener('pointercancel', onPointerCancel);
  pointerEl.addEventListener('wheel', onWheel, { passive: false });
  pointerEl.addEventListener('touchstart', onTouchStart, { passive: true });
  pointerEl.addEventListener('touchmove', onTouchMove, { passive: false });
  pointerEl.addEventListener('touchend', endTouch);
  pointerEl.addEventListener('touchcancel', endTouch);
  window.addEventListener('keydown', onKeyDown);

  const stepPointer = (dt: number): boolean => {
    if (dt <= 0) return pointerMoving;
    // Spring kritis-damped, lag 1 dtk (createSpring di js/spring.js).
    const omega = 5.4;
    const decay = Math.exp(-omega * dt);
    let changed = false;
    for (const key of ['x', 'y'] as const) {
      const target = pointerTarget[key];
      const offset = pointerValue[key] - target;
      const v = pointerVel[key];
      if (offset === 0 && v === 0) continue;
      changed = true;
      const pull = v + omega * offset;
      const nextOffset = (offset + pull * dt) * decay;
      const nextV = (v - omega * pull * dt) * decay;
      if (
        Math.abs(nextOffset) < 0.0001 &&
        Math.abs(nextV) / 60 < 0.0001
      ) {
        pointerValue[key] = target;
        pointerVel[key] = 0;
      } else {
        pointerValue[key] = target + nextOffset;
        pointerVel[key] = nextV;
      }
    }
    return changed;
  };

  // ---------- Resize + render loop ----------
  resize();
  const ro =
    typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(() => resize())
      : null;
  ro?.observe(host);
  const onWindowResize = () => resize();
  window.addEventListener('resize', onWindowResize);

  let inView = true;
  const io =
    typeof IntersectionObserver !== 'undefined'
      ? new IntersectionObserver(
          (entries) => {
            inView = entries.some((entry) => entry.isIntersecting);
          },
          { threshold: 0.01 }
        )
      : null;
  io?.observe(host);

  const renderFrame = () => {
    const { vw, vh, height, step, near, far } = layout;
    const steer = live.steer;
    const lift = live.lift;
    const bend = clamp(-0.6, 0.6, -pointerValue.x * steer);
    const rawCurve = (bend * 2 * Math.PI) / ((near + far) * step);
    const curve = Math.abs(rawCurve) < 1e-9 ? 1e-9 : rawCurve;
    const climb = S.climb - pointerValue.y * lift;
    const rise = ((climb / 100) * height) / (far * step);
    // Saat copot/pulang, lorong diam. Jangan hitung ulang dinding dan semua kartu tiap frame.
    if (liftPhase === 'idle') {
      updateRoom(curve, rise);
      placePictures(curve, rise, progress + travel);
    }
    if (hiddenImageIndex !== null) {
      for (const items of pool) {
        for (const item of items) {
          if (item.imageIndex === hiddenImageIndex && item !== liftItem) {
            item.mesh.visible = false;
          }
        }
      }
    }
    const turn = (curve * (layout.perspective + far * step * 0.35)) / 2;
    aimCamera(
      vw,
      vh,
      layout.perspective,
      S.originX,
      S.originY,
      layout.perspective + (far + 1) * step + 1000,
      turn
    );
    applyLift();
    renderer.render(scene, camera);
    if (options.isLiveOpen?.() !== true) {
      updateButtons(vw, vh);
    }
  };
  initialized = true;

  let raf = 0;
  let lastTime = 0;
  const tick = (now: number) => {
    raf = requestAnimationFrame(tick);
    syncVideos();
    if (
      disposed ||
      !inView ||
      document.hidden ||
      (options.isPaused?.() === true && !liftAnimating())
    ) {
      lastTime = 0;
      needsRender = true;
      return;
    }
    const dt = lastTime === 0 ? 0 : Math.min((now - lastTime) / 1000, 0.1);
    lastTime = now;
    let active = needsRender;

    if (liftPhase === 'idle') {
      if (introStart !== null) {
        const t = Math.min(1, (now - introStart) / 1000 / INTRO_SECONDS);
        const ease = 1 - Math.pow(1 - t, 3);
        progress = INTRO_FROM * (1 - ease);
        if (t >= 1) {
          progress = 0;
          introStart = null;
        }
        active = true;
      }

      if (sweepStart !== null) {
        const t = Math.min(1, (now - sweepStart) / 1000 / INTRO_SECONDS);
        const ease = 1 - Math.pow(1 - t, 3);
        pointerValue.x = -1 * (1 - ease);
        pointerValue.y = 0;
        pointerVel.x = 0;
        pointerVel.y = 0;
        if (t >= 1) {
          pointerValue.x = 0;
          sweepStart = null;
        }
        active = true;
      } else if (pointerMoving) {
        const moving = stepPointer(dt);
        active = active || moving;
        if (!moving) pointerMoving = false;
      }
    }

    if (liftPhase === 'idle') {
      if (stepTravel(dt)) active = true;
    } else if (liftPhase === 'lifting' || liftPhase === 'returning') {
      const dir = liftPhase === 'lifting' ? 1 : -1;
      liftT = clamp(0, 1, liftT + (dir * dt) / LIFT_SECONDS);
      active = true;
      if (liftPhase === 'lifting' && liftT >= 1) {
        liftT = 1;
        liftPhase = 'held';
        if (!liftFired) {
          liftFired = true;
          options.onLiftComplete?.();
        }
      } else if (liftPhase === 'returning' && liftT <= 0) {
        clearLift();
        options.onReturnComplete?.();
      }
    }

    if (!active) return;
    needsRender = false;
    renderFrame();
  };
  raf = requestAnimationFrame(tick);

  const onContextLost = (event: Event) => {
    event.preventDefault();
    options.onContextLost?.();
  };
  canvas.addEventListener('webglcontextlost', onContextLost);

  return {
    updateSettings(next) {
      if (disposed) return;
      live = normalizeSpiralCorridorSettings({ ...live, ...next });
      if (live.lockPointer) freezePointer();
      resize();
    },
    beginLift(imageIndex, targetW, targetH, targetCx, targetCy, instance) {
      if (disposed) return false;
      if (liftPhase !== 'idle') return liftItem?.imageIndex === imageIndex;
      const direct =
        instance && instance.imageIndex === imageIndex
          ? pool[instance.sideIdx]?.[instance.poolIndex]
          : undefined;
      const picked =
        direct && direct.imageIndex === imageIndex && direct.mesh.visible
          ? direct
          : lastPickedItem &&
              lastPickedItem.imageIndex === imageIndex &&
              lastPickedItem.mesh.visible
            ? lastPickedItem
            : findBestVisible(imageIndex);
      lastPickedItem = null;
      if (!picked) return false;
      liftTargetW =
        typeof targetW === 'number' && Number.isFinite(targetW) && targetW > 0
          ? targetW
          : 0;
      liftTargetH =
        typeof targetH === 'number' && Number.isFinite(targetH) && targetH > 0
          ? targetH
          : 0;
      liftTargetCx =
        typeof targetCx === 'number' && Number.isFinite(targetCx) && targetCx > 0
          ? targetCx
          : 0;
      liftTargetCy =
        typeof targetCy === 'number' && Number.isFinite(targetCy) && targetCy > 0
          ? targetCy
          : 0;
      startLift(picked);
      return true;
    },
    beginReturn() {
      if (disposed) return;
      if (liftPhase === 'idle') {
        options.onReturnComplete?.();
        return;
      }
      liftPhase = 'returning';
      needsRender = true;
    },
    resetLift() {
      if (disposed) return;
      clearLift();
    },
    setHiddenImage(imageIndex) {
      if (disposed) return;
      hiddenImageIndex = imageIndex;
      needsRender = true;
      if (initialized && options.isPaused?.() === true && !liftAnimating()) {
        renderFrame();
      }
    },
    setLiftHeldVisible(visible) {
      if (disposed) return;
      liftHeldVisible = visible;
      if (liftItem) liftItem.mesh.visible = visible;
      needsRender = true;
      if (initialized && options.isPaused?.() === true && !liftAnimating()) {
        renderFrame();
      }
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(raf);
      ro?.disconnect();
      io?.disconnect();
      window.removeEventListener('resize', onWindowResize);
      pointerEl.style.cursor = '';
      pointerEl.removeEventListener('pointerdown', onPointerDown);
      pointerEl.removeEventListener('pointerup', onPointerUp);
      pointerEl.removeEventListener('pointermove', onPointerMove);
      pointerEl.removeEventListener('pointerleave', onPointerLeave);
      pointerEl.removeEventListener('pointercancel', onPointerCancel);
      pointerEl.removeEventListener('wheel', onWheel);
      pointerEl.removeEventListener('touchstart', onTouchStart);
      pointerEl.removeEventListener('touchmove', onTouchMove);
      pointerEl.removeEventListener('touchend', endTouch);
      pointerEl.removeEventListener('touchcancel', endTouch);
      window.removeEventListener('keydown', onKeyDown);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      for (const surf of roomSurfaces) surf.geometry.dispose();
      roomMaterial.dispose();
      for (const items of pool) {
        for (const item of items) {
          item.geometry.dispose();
          item.material.dispose();
        }
      }
      for (const tex of textures) tex?.dispose();
      for (const tex of videoTextures) tex.dispose();
      for (const el of videoEls) {
        el.pause();
        el.removeAttribute('src');
        el.load();
        el.remove();
      }
      renderer.dispose();
      try {
        renderer.forceContextLoss();
      } catch {
        // Abaikan bila konteks sudah hilang.
      }
      if (canvas.parentNode === host) host.removeChild(canvas);
    },
  };
}
