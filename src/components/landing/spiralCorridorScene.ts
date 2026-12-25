import type * as ThreeNS from 'three';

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
  alt?: string;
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
  onContextLost?: () => void;
}

export interface SpiralPeelTarget {
  imageIndex: number;
  sideIdx: number;
  poolIndex: number;
}

export interface SpiralCorridorHandle {
  dispose(): void;
  /** Angkat kartu dari dinding ke tengah; `onDone` dipanggil setelah animasi. */
  peelOpen(target: SpiralPeelTarget, onDone?: () => void): void;
  /** Kembalikan kartu ke dinding; `onDone` dipanggil setelah animasi. */
  peelClose(onDone?: () => void): void;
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

// Default variasi 8 (index8.js) dengan `room` aktif.
const S = {
  perspective: 720,
  originX: 50,
  originY: 63,
  width: 100,
  angle: 90,
  steer: 0.5,
  climb: 0,
  lift: 180,
  /** Demo dinding wajib 16:9 (permintaan owner). */
  ratio: 16 / 9,
  /** Tinggi kartu relatif viewport; 16:9 butuh tinggi lebih kecil dari 3:4 lama agar muat di dinding. */
  height: 42,
  gap: 18,
  depth: 16,
} as const;

const PEEL_OPEN_SEC = 0.85;
const PEEL_CLOSE_SEC = 1.25;

const INTRO_FROM = -5;
const INTRO_SECONDS = 2.4;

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
}

const power2InOut = (t: number) => {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
};

export function createSpiralCorridorScene(
  options: SpiralCorridorOptions
): SpiralCorridorHandle {
  const { THREE, host, pointerEl, images, buttons } = options;

  // Renderer dulu: bila WebGL gagal, error dilempar sebelum resource lain dibuat.
  const renderer = new THREE.WebGLRenderer({
    // HP: matikan MSAA + batasi DPR agar GPU/WebView tidak kewalahan.
    antialias: typeof window === 'undefined' || window.innerWidth > 820,
    alpha: false,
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
    far: S.depth,
    wall: 1,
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
  const wantedSize = Math.ceil((S.depth + 2 + 3.5) / unit) * unit;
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
      });
    }
    return items;
  });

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
    const height = (S.height / 100) * vh;
    const width = height * S.ratio;
    const step = width * (1 + S.gap / 100);
    const reach = (width / 2) * Math.sin(S.angle * DEG);
    const near = (S.perspective + reach) / step;
    const far = Math.max(
      1,
      Math.min(S.depth, size > 0 ? size - near - 2 : S.depth)
    );
    const wall = ((S.width / 100) * vw) / 2;
    layout = { vw, vh, height, width, step, near, far, wall };
    needsRender = true;
  };

  const updateRoom = (curve: number, rise: number) => {
    const { height, step, far, wall } = layout;
    const lead = S.perspective;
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
    const { height, width, step, wall, far } = layout;
    const lead = S.perspective;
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
    const shown = 1 - smooth(far * 0.35, far, u);
    item.material.color.setRGB(shown, shown, shown);
    item.mesh.visible = true;
    item.u = u;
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
    const minGap = 1 / (1 + S.gap / 100);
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
  const sampleIndices = [
    ...PIC_SAMPLE_COLS,
    ...[...PIC_SAMPLE_COLS].reverse().map((c) => PIC_COLS + c),
  ];
  type HitRect = {
    area: number;
    left: number;
    top: number;
    width: number;
    height: number;
    clip: string;
    imageIndex: number;
    sideIdx: number;
    poolIndex: number;
  };
  const projectItem = (item: PictureItem, vw: number, vh: number): HitRect | null => {
    const screen: number[] = [];
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const vi of sampleIndices) {
      const p = vi * 3;
      tmpVec.set(item.positions[p], item.positions[p + 1], item.positions[p + 2]);
      tmpVec.applyMatrix4(camera.matrixWorldInverse);
      if (tmpVec.z >= -camera.near) return null;
      tmpVec.applyMatrix4(camera.projectionMatrix);
      if (!Number.isFinite(tmpVec.x) || !Number.isFinite(tmpVec.y)) return null;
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
    // Kartu jauh yang terlalu kecil tidak dapat tombol: hindari tumpukan
    // target 44px di titik lenyap dan tab-stop yang tidak terpakai.
    if (rw < 36 || rh < 28) return null;
    const points: string[] = [];
    for (let k = 0; k < screen.length; k += 2) {
      const px = ((screen[k] - left) / rw) * 100;
      const py = ((screen[k + 1] - top) / rh) * 100;
      points.push(`${px.toFixed(2)}% ${py.toFixed(2)}%`);
    }
    return {
      area: rw * rh,
      left,
      top,
      width: rw,
      height: rh,
      clip: `polygon(${points.join(', ')})`,
      imageIndex: item.imageIndex,
      sideIdx: item.sideIdx,
      poolIndex: item.poolIndex,
    };
  };
  const hideButtons = () => {
    for (const btn of buttons) {
      if (!btn) continue;
      btn.style.visibility = 'hidden';
    }
  };
  const updateButtons = (vw: number, vh: number) => {
    const hits: HitRect[] = [];
    for (const items of pool) {
      for (const item of items) {
        if (!item.mesh.visible) continue;
        const rect = projectItem(item, vw, vh);
        if (rect) hits.push(rect);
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
  const pointerValue = { x: -1, y: 0 };
  const pointerTarget = { x: 0, y: 0 };
  const pointerVel = { x: 0, y: 0 };
  let pointerMoving = false;
  const startedAt = performance.now();
  let introStart: number | null = startedAt;
  let sweepStart: number | null = startedAt;
  let progress = INTRO_FROM;
  // Gulir/touch menggerakkan lorong (pengganti `travel` infinite demo asli).
  let travel = 0;
  let travelTarget = 0;
  let travelVel = 0;

  type PeelState = {
    item: PictureItem;
    from: Float32Array;
    to: Float32Array;
    t: number;
    target: 0 | 1;
    duration: number;
    onDone: (() => void) | null;
  };
  let peel: PeelState | null = null;
  const peelDir = new THREE.Vector3();
  const peelCenter = new THREE.Vector3();
  const peelRight = new THREE.Vector3();
  const peelUp = new THREE.Vector3();
  const fillCenterPose = (out: Float32Array) => {
    const vw = layout.vw;
    const vh = layout.vh;
    const targetH = Math.min(vh * 0.62, (vw * 0.72) / S.ratio);
    const targetW = targetH * S.ratio;
    const dist = S.perspective * 0.62;
    camera.updateMatrixWorld();
    // Pusat layar, bukan origin kamera: proyeksi off-axis + yaw pointer
    // membuat pose camera-local mendarat di tepi, terutama dinding kanan.
    peelDir.set(0, 0, 0.5).unproject(camera).sub(camera.position).normalize();
    peelCenter.copy(camera.position).addScaledVector(peelDir, dist);
    peelRight.set(1, 0, 0).applyQuaternion(camera.quaternion);
    peelUp.set(0, 1, 0).applyQuaternion(camera.quaternion);
    for (let c = 0; c < PIC_COLS; c++) {
      const lx = (c / PIC_ALONG_SEG - 0.5) * targetW;
      const bottom = c * 3;
      const top = (PIC_COLS + c) * 3;
      const by = -0.5 * targetH;
      const ty = 0.5 * targetH;
      out[bottom] = peelCenter.x + peelRight.x * lx + peelUp.x * by;
      out[bottom + 1] = peelCenter.y + peelRight.y * lx + peelUp.y * by;
      out[bottom + 2] = peelCenter.z + peelRight.z * lx + peelUp.z * by;
      out[top] = peelCenter.x + peelRight.x * lx + peelUp.x * ty;
      out[top + 1] = peelCenter.y + peelRight.y * lx + peelUp.y * ty;
      out[top + 2] = peelCenter.z + peelRight.z * lx + peelUp.z * ty;
    }
  };
  const applyPeelPose = () => {
    if (!peel) return;
    const e = power2InOut(peel.t);
    const lift = Math.sin(e * Math.PI) * layout.height * 0.08;
    const positions = peel.item.positions;
    for (let i = 0; i < positions.length; i += 3) {
      positions[i] = peel.from[i] + (peel.to[i] - peel.from[i]) * e;
      positions[i + 1] = peel.from[i + 1] + (peel.to[i + 1] - peel.from[i + 1]) * e + lift;
      positions[i + 2] = peel.from[i + 2] + (peel.to[i + 2] - peel.from[i + 2]) * e;
    }
    peel.item.posAttr.needsUpdate = true;
    peel.item.mesh.visible = true;
    peel.item.material.color.setRGB(1, 1, 1);
    peel.item.mesh.renderOrder = 2;
  };
  const findPeelItem = (target: SpiralPeelTarget): PictureItem | null => {
    const items = pool[target.sideIdx];
    const direct = items?.[target.poolIndex];
    if (direct && direct.imageIndex === target.imageIndex) return direct;
    let best: PictureItem | null = null;
    for (const side of pool) {
      for (const item of side) {
        if (!item.mesh.visible || item.imageIndex !== target.imageIndex) continue;
        if (!best || item.u < best.u) best = item;
      }
    }
    return best;
  };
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
    if (options.isPaused?.() === true || peel) return;
    const unit =
      event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? layout.vh : 1;
    event.preventDefault();
    nudgeTravel(event.deltaY * unit);
  };
  let touchId = -1;
  let lastTouchY = 0;
  const onTouchStart = (event: TouchEvent) => {
    if (options.isPaused?.() === true || peel || touchId !== -1) return;
    const t = event.changedTouches[0];
    if (!t) return;
    touchId = t.identifier;
    lastTouchY = t.clientY;
  };
  const onTouchMove = (event: TouchEvent) => {
    if (touchId === -1 || options.isPaused?.() === true || peel) return;
    let found: Touch | null = null;
    for (let i = 0; i < event.changedTouches.length; i++) {
      const t = event.changedTouches[i];
      if (t.identifier === touchId) {
        found = t;
        break;
      }
    }
    if (!found) return;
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
        break;
      }
    }
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (options.isPaused?.() === true || peel) return;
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
    if (event.pointerType === 'touch' || peel) return;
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
    sweepStart = null;
    pointerTarget.x = 0;
    pointerTarget.y = 0;
    pointerMoving = true;
    needsRender = true;
  };
  pointerEl.addEventListener('pointermove', onPointerMove);
  pointerEl.addEventListener('pointerleave', onPointerLeave);
  pointerEl.addEventListener('pointercancel', onPointerLeave);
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
    const bend = clamp(-0.6, 0.6, -pointerValue.x * S.steer);
    const rawCurve = (bend * 2 * Math.PI) / ((near + far) * step);
    const curve = Math.abs(rawCurve) < 1e-9 ? 1e-9 : rawCurve;
    const climb = S.climb - pointerValue.y * S.lift;
    const rise = ((climb / 100) * height) / (far * step);
    updateRoom(curve, rise);
    placePictures(curve, rise, progress + travel);
    const turn = (curve * (S.perspective + far * step * 0.35)) / 2;
    aimCamera(
      vw,
      vh,
      S.perspective,
      S.originX,
      S.originY,
      S.perspective + (far + 1) * step + 1000,
      turn
    );
    if (peel) {
      if (peel.target === 1) fillCenterPose(peel.to);
      else peel.to.set(peel.item.positions);
      applyPeelPose();
    }
    renderer.render(scene, camera);
    if (peel) hideButtons();
    else updateButtons(vw, vh);
  };

  let raf = 0;
  let lastTime = 0;
  const tick = (now: number) => {
    raf = requestAnimationFrame(tick);
    if (
      disposed ||
      !inView ||
      document.hidden ||
      options.isPaused?.() === true
    ) {
      lastTime = 0;
      needsRender = true;
      return;
    }
    const dt = lastTime === 0 ? 0 : Math.min((now - lastTime) / 1000, 0.1);
    lastTime = now;
    let active = needsRender;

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

    if (peel) {
      pointerTarget.x = 0;
      pointerTarget.y = 0;
      stepPointer(dt);
      active = true;
      if (!(peel.target === 1 && peel.t >= 0.999)) {
        peel.t = clamp(0, 1, peel.t + dt / Math.max(0.05, peel.duration));
        if (peel.t >= 0.999) {
          peel.t = 1;
          const done = peel.onDone;
          peel.onDone = null;
          if (peel.target === 0) {
            peel.item.mesh.renderOrder = 0;
            peel = null;
          }
          renderFrame();
          needsRender = false;
          done?.();
          return;
        }
      }
    } else if (stepTravel(dt)) {
      active = true;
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
    peelOpen(target, onDone) {
      const item = findPeelItem(target);
      if (!item) {
        onDone?.();
        return;
      }
      const from = new Float32Array(item.positions);
      const to = new Float32Array(item.positions.length);
      peel = {
        item,
        from,
        to,
        t: 0,
        target: 1,
        duration: PEEL_OPEN_SEC,
        onDone: onDone ?? null,
      };
      needsRender = true;
    },
    peelClose(onDone) {
      if (!peel) {
        onDone?.();
        return;
      }
      peel.from = new Float32Array(peel.item.positions);
      peel.to = new Float32Array(peel.from.length);
      peel.target = 0;
      peel.duration = PEEL_CLOSE_SEC;
      peel.onDone = onDone ?? null;
      peel.t = 0;
      needsRender = true;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(raf);
      ro?.disconnect();
      io?.disconnect();
      window.removeEventListener('resize', onWindowResize);
      pointerEl.removeEventListener('pointermove', onPointerMove);
      pointerEl.removeEventListener('pointerleave', onPointerLeave);
      pointerEl.removeEventListener('pointercancel', onPointerLeave);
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
