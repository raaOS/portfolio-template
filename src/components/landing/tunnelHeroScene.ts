import type * as ThreeNS from 'three';
import {
  normalizeHeroTunnel,
  type HeroTunnelSettings,
} from '@/lib/services/heroStyleService';

/**
 * Lorong Warp Speed Picture Tunnel (variasi 4 Depth Scroll).
 *
 * Posisi gambar mengikuti `public/depth-scroll/js/tunnel.js` + `js/field.js`:
 * cincin berongga, belok ke kursor, terbang ke depan. Tekstur bukan foto
 * Codrops — pemanggil mengisi 5 aset demo template. Blur kedalaman WebGPU
 * tidak diport; gambar di luar fokus memudar. Saat ditahan, layar digaris
 * ke titik lenyap seperti `field.js` (12 bacaan radial).
 */

export interface TunnelHeroImage {
  src: string;
}

export interface TunnelHeroOptions {
  THREE: typeof ThreeNS;
  host: HTMLElement;
  pointerEl: HTMLElement;
  images: TunnelHeroImage[];
  /** Satu tombol per template; posisi kotak klik diisi tiap frame. */
  buttons: Array<HTMLButtonElement | null>;
  hintEl?: HTMLElement | null;
  isPaused?: () => boolean;
  isPreview?: () => boolean;
  isLiveOpen?: () => boolean;
  onSelect?: (imageIndex: number) => void;
  onContextLost?: () => void;
  settings?: Partial<HeroTunnelSettings>;
}

export interface TunnelHeroHandle {
  dispose(): void;
  updateSettings(next: Partial<HeroTunnelSettings>): void;
}

const SECTORS = 12;
const RATIO = 16 / 9;
/** Cukup untuk depth maksimum panel (159), kelipatan 5. */
const POOL = 160;
/** Aliran pelan tanpa scroll, supaya homepage tidak membeku. */
const IDLE = 0.42;
const HOLD_MS = 200;
const MAX_CURL = 1.4;
const BOW_SPEED = 14;
const STIFF = 17;
const CLICK_SLOP = 12;

const orders = new Map<string, number[]>();

function fract(x: number): number {
  return x - Math.floor(x);
}

export function tunnelHash(n: number, seed: number): number {
  return fract(Math.sin(n * 91.3458 + seed * 47.853) * 43758.5453);
}

export function tunnelOrder(run: number, cells: number): number[] {
  const key = `${run}:${cells}`;
  const cached = orders.get(key);
  if (cached) return cached;
  if (orders.size > 500) orders.clear();
  const cellsInOrder = Array.from({ length: cells }, (_, i) => i);
  for (let i = cells - 1; i > 0; i--) {
    const j = Math.floor(tunnelHash(run * cells + i, 5) * (i + 1));
    const swap = cellsInOrder[i];
    cellsInOrder[i] = cellsInOrder[j] ?? i;
    cellsInOrder[j] = swap ?? j;
  }
  orders.set(key, cellsInOrder);
  return cellsInOrder;
}

/** Titik gambar di cincin, −1…1. `hollow` 0…1 = tengah yang dikosongkan. */
export function tunnelSpot(n: number, hollow: number): [number, number] {
  const run = Math.floor(n / SECTORS);
  const sector = tunnelOrder(run, SECTORS)[n - run * SECTORS] ?? 0;
  const angle =
    ((sector + 0.5 + (tunnelHash(n, 3) - 0.5) * 0.8) / SECTORS) * Math.PI * 2;
  const radius = Math.sqrt(
    hollow * hollow + (1 - hollow * hollow) * tunnelHash(n, 4)
  );
  return [Math.cos(angle) * radius, Math.sin(angle) * radius];
}

function mod(n: number, m: number): number {
  return ((n % m) + m) % m;
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function smoothstep(a: number, b: number, x: number): number {
  const t = clamp((x - a) / (b - a || 1), 0, 1);
  return t * t * (3 - 2 * t);
}

function sinc(a: number): number {
  return Math.abs(a) < 1e-4 ? 1 : Math.sin(a) / a;
}

function stepSpring(
  value: number,
  velocity: number,
  goal: number,
  lag: number,
  dt: number
): { value: number; velocity: number } {
  const omega = 5.4 / Math.max(lag, 0.001);
  const decay = Math.exp(-omega * dt);
  const x = value - goal;
  const pull = velocity + omega * x;
  const nextX = (x + pull * dt) * decay;
  const nextV = (velocity - omega * pull * dt) * decay;
  if (Math.abs(nextX) < 0.0001 && Math.abs(nextV) < 0.0001) {
    return { value: goal, velocity: 0 };
  }
  return { value: goal + nextX, velocity: nextV };
}

function wobble(
  body: { at: number; speed: number },
  goal: number,
  stiff: number,
  damping: number,
  elapsed: number
) {
  const steps = Math.max(1, Math.ceil(elapsed * 240));
  const dt = elapsed / steps;
  for (let k = 0; k < steps; k++) {
    body.speed +=
      (stiff * stiff * (goal - body.at) - 2 * damping * stiff * body.speed) * dt;
    body.at += body.speed * dt;
  }
}

/** Kekuatan garis warp, sama dengan `tunnel.js`: 0 diam, paling jauh 3. */
export function tunnelStreakAmount(
  warp: number,
  step: number,
  streakMs: number,
  focusDist: number
): number {
  if (focusDist <= 1 || streakMs <= 0 || warp <= 0) return 0;
  const travel = warp * step * (streakMs / 1000);
  return Math.min(3, (2 * travel) / focusDist);
}

export function createTunnelHeroScene(options: TunnelHeroOptions): TunnelHeroHandle {
  const { THREE, host, pointerEl, images, buttons } = options;
  const count = images.length;
  if (count < 1) {
    throw new Error('Lorong butuh minimal satu gambar');
  }
  let live = normalizeHeroTunnel(options.settings);

  const renderer = new THREE.WebGLRenderer({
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
  const mobile =
    typeof window !== 'undefined' &&
    (window.innerWidth <= 820 || window.innerHeight <= 480);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.25 : 1.5));

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1, 1, 2000);

  const streakTarget = new THREE.WebGLRenderTarget(2, 2, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
  });
  const streakScene = new THREE.Scene();
  const streakCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const streakMaterial = new THREE.ShaderMaterial({
    uniforms: {
      tDiffuse: { value: streakTarget.texture },
      uCentre: { value: new THREE.Vector2(0.5, 0.5) },
      uAmount: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D tDiffuse;
      uniform vec2 uCentre;
      uniform float uAmount;
      varying vec2 vUv;
      void main() {
        if (uAmount < 0.0005) {
          gl_FragColor = texture2D(tDiffuse, vUv);
          return;
        }
        float dither = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
        vec2 away = vUv - uCentre;
        vec3 colour = vec3(0.0);
        float total = 0.0;
        for (int i = 0; i < 12; i++) {
          float t = (float(i) + dither) / 12.0 * 2.0 - 1.0;
          vec2 q = uCentre + away * pow(uAmount + 1.0, t);
          float onScreen = step(0.0, q.x) * step(q.x, 1.0) * step(0.0, q.y) * step(q.y, 1.0);
          float weight = (1.0 - abs(t)) * onScreen;
          colour += texture2D(tDiffuse, q).rgb * weight;
          total += weight;
        }
        gl_FragColor = vec4(colour / max(total, 0.0001), 1.0);
      }
    `,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
  const streakQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), streakMaterial);
  streakScene.add(streakQuad);

  const pool = Math.ceil(POOL / count) * count;

  interface Picture {
    mesh: ThreeNS.Mesh;
    material: ThreeNS.MeshBasicMaterial;
    geometry: ThreeNS.BufferGeometry;
    base: Float32Array;
    baseUv: Float32Array;
    planeRatio: number;
    imageIndex: number;
    bows: { x: { at: number; speed: number }; y: { at: number; speed: number } };
    stiffX: number;
    stiffY: number;
    shown: number;
  }

  const pictures: Picture[] = [];
  const textures: ThreeNS.Texture[] = [];
  const loader = new THREE.TextureLoader();
  const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  const fallbackCanvas = document.createElement('canvas');
  fallbackCanvas.width = 4;
  fallbackCanvas.height = 4;
  const fallbackCtx = fallbackCanvas.getContext('2d');
  if (fallbackCtx) {
    fallbackCtx.fillStyle = '#141418';
    fallbackCtx.fillRect(0, 0, 4, 4);
  }
  const fallbackTex = new THREE.CanvasTexture(fallbackCanvas);
  fallbackTex.colorSpace = THREE.SRGBColorSpace;
  textures.push(fallbackTex);

  const maps: Array<ThreeNS.Texture | null> = images.map(() => null);
  images.forEach((image, index) => {
    if (!image.src) return;
    loader.load(
      image.src,
      (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = anisotropy;
        tex.needsUpdate = true;
        maps[index] = tex;
        textures.push(tex);
        for (const pic of pictures) {
          if (pic.imageIndex === index) {
            pic.material.map = tex;
            pic.material.needsUpdate = true;
          }
        }
      },
      undefined,
      () => {
        /* slot tetap pakai bidang gelap */
      }
    );
  });

  for (let k = 0; k < pool; k++) {
    const geometry = new THREE.PlaneGeometry(1, 1, 10, 10);
    const base = new Float32Array(geometry.attributes.position.array);
    const baseUv = new Float32Array(geometry.attributes.uv.array);
    const material = new THREE.MeshBasicMaterial({
      map: fallbackTex,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
      opacity: 0,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.visible = false;
    mesh.frustumCulled = false;
    scene.add(mesh);
    const imageIndex = k % count;
    const stiff = STIFF * (0.8 + 0.4 * tunnelHash(k, 7));
    pictures.push({
      mesh,
      material,
      geometry,
      base,
      baseUv,
      planeRatio: 16 / 9,
      imageIndex,
      bows: {
        x: { at: 0, speed: 0 },
        y: { at: 0, speed: 0 },
      },
      stiffX: stiff,
      stiffY: stiff * 0.9,
      shown: 0,
    });
    const ready = maps[imageIndex];
    if (ready) material.map = ready;
  }

  const layout = { vw: 2, vh: 2 };
  const resize = () => {
    const w = Math.max(2, host.clientWidth);
    const h = Math.max(2, host.clientHeight);
    layout.vw = w;
    layout.vh = h;
    renderer.setSize(w, h, false);
  };
  resize();
  const observer = new ResizeObserver(() => resize());
  observer.observe(host);

  const pointer = { x: 0, y: 0, vx: 0, vy: 0 };
  const pointerGoal = { x: 0, y: 0 };
  let travel = -2.5;
  let travelVel = 0;
  let travelTarget = -2.5;
  const boost = { speed: 0, vel: 0, goal: 0, lag: live.boostLag };
  let pressed = false;
  let launched = false;
  let launchAt = 0;
  let streakOn = 0;
  let streakCoarse = false;
  let holdTimer: ReturnType<typeof setTimeout> | null = null;
  let launchTimer: ReturnType<typeof setTimeout> | null = null;
  let downX = 0;
  let downY = 0;
  let downAt = 0;
  let dragId = -1;
  let lastDragY = 0;
  let dragging = false;
  let swallowClick = false;
  let progress = travel;
  let lastTime = performance.now();
  let raf = 0;
  let disposed = false;

  const blocked = () =>
    options.isPaused?.() === true || options.isLiveOpen?.() === true;

  const interactiveTarget = (target: EventTarget | null) => {
    if (!(target instanceof Element)) return false;
    return Boolean(target.closest('a, input, textarea, select, iframe'));
  };

  const clearHold = () => {
    if (holdTimer !== null) {
      clearTimeout(holdTimer);
      holdTimer = null;
    }
  };
  const clearLaunch = () => {
    if (launchTimer !== null) {
      clearTimeout(launchTimer);
      launchTimer = null;
    }
  };

  const setHint = (held: boolean) => {
    const hint = options.hintEl;
    if (hint) hint.style.opacity = held ? '0' : '';
  };

  const releaseBoost = () => {
    clearHold();
    clearLaunch();
    if (!pressed) return;
    const winding = !launched;
    pressed = false;
    launched = false;
    setHint(false);
    boost.lag = winding ? live.windupTime / 3 : live.slowLag;
    boost.goal = 0;
  };

  const aim = (far: number) => {
    const { vw, vh } = layout;
    const cx = (live.originX / 100 - 0.5) * vw;
    const cy = -(live.originY / 100 - 0.5) * vh;
    camera.position.set(cx, cy, live.perspective);
    camera.rotation.set(0, 0, 0);
    camera.up.set(0, 1, 0);
    camera.near = 1;
    camera.far = Math.max(live.perspective + far + 100, 10);
    camera.updateMatrixWorld();
    const scale = camera.near / live.perspective;
    camera.projectionMatrix.makePerspective(
      (-vw / 2 - cx) * scale,
      (vw / 2 - cx) * scale,
      (vh / 2 - cy) * scale,
      (-vh / 2 - cy) * scale,
      camera.near,
      camera.far,
      camera.coordinateSystem,
      false
    );
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  };

  const coverPicture = (pic: Picture, ratio: number) => {
    if (Math.abs(pic.planeRatio - ratio) < 0.0001) return;
    pic.planeRatio = ratio;
    const uv = pic.geometry.attributes.uv;
    const arr = uv.array as Float32Array;
    const photo = RATIO;
    let u0 = 0;
    let v0 = 0;
    let u1 = 1;
    let v1 = 1;
    if (ratio > photo) {
      const keep = photo / ratio;
      v0 = (1 - keep) / 2;
      v1 = 1 - v0;
    } else if (ratio < photo) {
      const keep = ratio / photo;
      u0 = (1 - keep) / 2;
      u1 = 1 - u0;
    }
    for (let i = 0; i < pic.baseUv.length; i += 2) {
      arr[i] = u0 + pic.baseUv[i] * (u1 - u0);
      arr[i + 1] = v0 + pic.baseUv[i + 1] * (v1 - v0);
    }
    uv.needsUpdate = true;
  };

  const applyBow = (pic: Picture, width: number, height: number) => {
    const curlX = pic.bows.x.at;
    const curlY = pic.bows.y.at;
    const pos = pic.geometry.attributes.position;
    const arr = pos.array as Float32Array;
    if (Math.abs(curlX) < 0.0008 && Math.abs(curlY) < 0.0008) {
      arr.set(pic.base);
      pos.needsUpdate = true;
      return;
    }
    const sx = sinc(curlX);
    const sy = sinc(curlY);
    const hx = sinc(curlX * 0.5);
    const hy = sinc(curlY * 0.5);
    for (let i = 0; i < pic.base.length; i += 3) {
      const x = pic.base[i] ?? 0;
      const y = pic.base[i + 1] ?? 0;
      const back =
        x * curlX * 0.5 * hx * hx * width + y * curlY * 0.5 * hy * hy * height;
      arr[i] = x * sx;
      arr[i + 1] = y * sy;
      arr[i + 2] = -back;
    }
    pos.needsUpdate = true;
  };

  const renderFrame = (dt: number) => {
    const px = stepSpring(pointer.x, pointer.vx, pointerGoal.x, live.followLag, dt);
    const py = stepSpring(pointer.y, pointer.vy, pointerGoal.y, live.followLag, dt);
    pointer.x = px.value;
    pointer.vx = px.velocity;
    pointer.y = py.value;
    pointer.vy = py.velocity;

    const boosted = stepSpring(boost.speed, boost.vel, boost.goal, boost.lag, dt);
    boost.speed = boosted.value;
    boost.vel = boosted.velocity;

    if (!blocked()) {
      travelTarget += (IDLE + boost.speed) * dt;
    }
    const glide = stepSpring(travel, travelVel, travelTarget, live.smooth, dt);
    travel = glide.value;
    travelVel = glide.velocity;
    const flying = dt > 0 ? (travel - progress) / dt : 0;
    progress = travel;

    const rigid =
      live.bow <= 0 ||
      (typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const goal = rigid
      ? 0
      : (live.bow / 100) * MAX_CURL * Math.tanh(flying / BOW_SPEED);
    const damping = 1 - 0.9 * (live.wobble / 100);
    for (const pic of pictures) {
      wobble(pic.bows.x, goal, pic.stiffX, damping, dt);
      wobble(pic.bows.y, goal, pic.stiffY, damping, dt);
    }

    const { vw, vh } = layout;
    const depth = Math.min(live.depth, pictures.length - 1);
    const step = (live.spacing / 100) * vh;
    const far = Math.max(depth * step, 1);
    const focusDist = (live.focus / 100) * far;
    const sharpFrom = Math.max(focusDist - ((live.range / 100) * far) / 2, 1);
    const sharpTo = Math.min(focusDist + ((live.range / 100) * far) / 2, far);
    const side = (live.size / 100) * Math.min(vw, vh);
    const spanX = (live.spread / 100) * (vw / 2);
    const spanY = (live.spread / 100) * (vh / 2);
    const bendX =
      (pointer.x * (live.curve / 100) * (vw / 2)) / (far * live.perspective);
    const bendY =
      (-pointer.y * (live.curve / 100) * (vh / 2)) / (far * live.perspective);
    if (pressed && launched) {
      const waited = (performance.now() - launchAt) / 1000 - live.streakDelay;
      if (waited > 0) streakOn = Math.min(1, streakOn + dt / 0.5);
    } else if (!pressed && Math.abs(boost.speed) < 1) {
      streakOn = Math.max(0, streakOn - dt / 0.35);
    }
    const streakAmount = tunnelStreakAmount(
      Math.max(0, boost.speed) * streakOn,
      step,
      live.streak,
      focusDist
    );

    aim(far);

    for (const pic of pictures) {
      pic.mesh.visible = false;
      pic.shown = 0;
    }

    const first = Math.floor(progress) + 1;
    const last = Math.floor(progress + depth);
    for (let n = first; n <= last; n++) {
      const distance = (n - progress) * step;
      if (distance <= 0) continue;
      const pic = pictures[mod(n, pictures.length)];
      if (!pic) continue;
      const amount = Math.max(
        smoothstep(sharpTo, far, distance),
        1 - smoothstep(0, sharpFrom, distance)
      );
      const blurK = clamp((amount * live.blur) / 18, 0, 1);
      const shown =
        (1 - smoothstep(far * 0.8, far, distance)) *
        smoothstep(0, sharpFrom * 0.5, distance) *
        (1 - blurK * 0.9);
      if (shown < 0.02) continue;

      const landscape = tunnelHash(n, 1) < live.landscapes / 100;
      const ratio = landscape ? RATIO : 3 / 4;
      const width = side * Math.sqrt(ratio);
      const height = side / Math.sqrt(ratio);
      coverPicture(pic, ratio);

      const turnY = -Math.atan(2 * bendX * distance);
      const turnX = Math.atan(2 * bendY * distance);
      const [sx, sy] = tunnelSpot(n, live.hollow / 100);
      const ox = sx * spanX;
      const oy = -sy * spanY;
      const x = bendX * distance * distance + ox * Math.cos(turnY);
      const y =
        bendY * distance * distance +
        oy * Math.cos(turnX) +
        ox * Math.sin(turnY) * Math.sin(turnX);
      const z =
        live.perspective -
        distance +
        oy * Math.sin(turnX) -
        ox * Math.sin(turnY) * Math.cos(turnX);

      applyBow(pic, width, height);
      const grow = 1 + blurK * 0.55;
      pic.mesh.position.set(x, y, z);
      pic.mesh.rotation.set(turnX, turnY, 0);
      pic.mesh.scale.set(width * grow, height * grow, 1);
      pic.material.opacity = shown;
      pic.mesh.visible = true;
      pic.shown = shown;
    }

    if (streakAmount < 0.0005) {
      streakCoarse = false;
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
    } else {
      const coarse = streakCoarse ? streakAmount > 0.4 : streakAmount > 0.6;
      streakCoarse = coarse;
      const buffer = renderer.getDrawingBufferSize(new THREE.Vector2());
      const scale = coarse ? 0.5 : 1;
      const tw = Math.max(2, Math.floor(buffer.x * scale));
      const th = Math.max(2, Math.floor(buffer.y * scale));
      if (streakTarget.width !== tw || streakTarget.height !== th) {
        streakTarget.setSize(tw, th);
      }
      const centreY =
        live.originY / 100 + pointer.y * (live.curve / 100) * 0.5;
      streakMaterial.uniforms.uCentre.value.set(
        live.originX / 100 + pointer.x * (live.curve / 100) * 0.5,
        1 - centreY
      );
      streakMaterial.uniforms.uAmount.value = streakAmount;
      renderer.setRenderTarget(streakTarget);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      renderer.render(streakScene, streakCamera);
    }
    placeButtons();
  };

  const ndc = new THREE.Vector3();
  const corner = new THREE.Vector3();
  const localCorners = [
    [-0.5, -0.5, 0],
    [0.5, -0.5, 0],
    [0.5, 0.5, 0],
    [-0.5, 0.5, 0],
  ] as const;

  const parkButton = (button: HTMLButtonElement) => {
    button.dataset.parked = 'true';
    button.style.transform = '';
    button.style.width = '';
    button.style.height = '';
  };

  const placeButtons = () => {
    if (options.isPreview?.()) {
      for (const button of buttons) {
        if (button) parkButton(button);
      }
      return;
    }
    const hostRect = host.getBoundingClientRect();
    const best: Array<Picture | null> = images.map(() => null);
    for (const pic of pictures) {
      if (!pic.mesh.visible) continue;
      const current = best[pic.imageIndex];
      if (!current || pic.shown > current.shown) best[pic.imageIndex] = pic;
    }
    best.forEach((pic, index) => {
      const button = buttons[index];
      if (!button) return;
      const shape = button.querySelector<HTMLElement>('[data-tunnel-hit]');
      if (!pic) {
        parkButton(button);
        return;
      }
      pic.mesh.updateMatrixWorld();
      const pts: Array<{ x: number; y: number }> = [];
      for (const [lx, ly, lz] of localCorners) {
        corner.set(lx, ly, lz);
        corner.applyMatrix4(pic.mesh.matrixWorld);
        ndc.copy(corner).project(camera);
        if (ndc.z < -1 || ndc.z > 1) continue;
        pts.push({
          x: (ndc.x * 0.5 + 0.5) * hostRect.width,
          y: (-ndc.y * 0.5 + 0.5) * hostRect.height,
        });
      }
      if (pts.length < 4) {
        parkButton(button);
        return;
      }
      const minX = Math.min(...pts.map((p) => p.x));
      const minY = Math.min(...pts.map((p) => p.y));
      const maxX = Math.max(...pts.map((p) => p.x));
      const maxY = Math.max(...pts.map((p) => p.y));
      const w = maxX - minX;
      const h = maxY - minY;
      if (w < 28 || h < 18) {
        parkButton(button);
        return;
      }
      delete button.dataset.parked;
      button.style.transform = `translate(${minX}px, ${minY}px)`;
      button.style.width = `${w}px`;
      button.style.height = `${h}px`;
      if (shape) {
        const poly = pts
          .map((p) => `${((p.x - minX) / w) * 100}% ${((p.y - minY) / h) * 100}%`)
          .join(', ');
        shape.style.clipPath = `polygon(${poly})`;
      }
    });
  };

  const raycaster = new THREE.Raycaster();
  const rayNdc = new THREE.Vector2();

  const pick = (clientX: number, clientY: number): number | null => {
    const rect = host.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) return null;
    rayNdc.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    raycaster.setFromCamera(rayNdc, camera);
    const hits = raycaster.intersectObjects(
      pictures.map((pic) => pic.mesh),
      false
    );
    for (const hit of hits) {
      const found = pictures.find((pic) => pic.mesh === hit.object);
      if (found && found.mesh.visible) return found.imageIndex;
    }
    return null;
  };

  const onPointerDown = (event: PointerEvent) => {
    if (blocked() || event.button !== 0 || interactiveTarget(event.target)) return;
    if (options.isPreview?.()) return;
    downX = event.clientX;
    downY = event.clientY;
    downAt = performance.now();
    dragging = false;
    if (event.pointerType === 'touch') {
      dragId = event.pointerId;
      lastDragY = event.clientY;
    }
    clearHold();
    holdTimer = setTimeout(() => {
      holdTimer = null;
      if (blocked()) return;
      swallowClick = true;
      pressed = true;
      launched = false;
      streakOn = 0;
      setHint(true);
      boost.lag = live.windupTime / 3;
      boost.goal = -live.windup;
      clearLaunch();
      launchTimer = setTimeout(() => {
        launchTimer = null;
        if (!pressed) return;
        launched = true;
        launchAt = performance.now();
        boost.lag = live.boostLag;
        boost.goal = live.boost;
      }, live.windupTime * 1000);
    }, HOLD_MS);
  };

  const onPointerMove = (event: PointerEvent) => {
    if (event.pointerType === 'touch' && event.pointerId === dragId) {
      const dy = lastDragY - event.clientY;
      lastDragY = event.clientY;
      if (!dragging && Math.abs(event.clientY - downY) > CLICK_SLOP) dragging = true;
      if (dragging && !blocked()) {
        event.preventDefault();
        travelTarget += dy / live.distance;
      }
      return;
    }
    if (event.pointerType === 'touch') return;
    const rect = pointerEl.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) return;
    pointerGoal.x = clamp(((event.clientX - rect.left) / rect.width) * 2 - 1, -1, 1);
    pointerGoal.y = clamp(((event.clientY - rect.top) / rect.height) * 2 - 1, -1, 1);
    if (options.isPreview?.() || blocked()) {
      pointerEl.style.cursor = '';
      return;
    }
    const hit = pick(event.clientX, event.clientY);
    pointerEl.style.cursor = hit === null ? '' : 'pointer';
  };

  const onPointerUp = (event: PointerEvent) => {
    if (event.pointerId === dragId) dragId = -1;
    const wasPressed = pressed;
    const moved = Math.hypot(event.clientX - downX, event.clientY - downY);
    const elapsed = performance.now() - downAt;
    releaseBoost();
    if (
      wasPressed ||
      dragging ||
      blocked() ||
      options.isPreview?.() ||
      interactiveTarget(event.target) ||
      moved > CLICK_SLOP ||
      elapsed > HOLD_MS + 40
    ) {
      dragging = false;
      return;
    }
    dragging = false;
    const index = pick(event.clientX, event.clientY);
    if (index !== null) options.onSelect?.(index);
  };

  const onPointerLeave = () => {
    pointerGoal.x = 0;
    pointerGoal.y = 0;
    pointerEl.style.cursor = '';
    releaseBoost();
  };

  const onWheel = (event: WheelEvent) => {
    if (blocked() || interactiveTarget(event.target)) return;
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? layout.vh : 1;
    event.preventDefault();
    travelTarget += (event.deltaY * unit) / live.distance;
  };

  const onLost = (event: Event) => {
    event.preventDefault();
    options.onContextLost?.();
  };

  const onClickCapture = (event: MouseEvent) => {
    if (!swallowClick) return;
    swallowClick = false;
    event.preventDefault();
    event.stopPropagation();
  };

  pointerEl.addEventListener('click', onClickCapture, true);
  pointerEl.addEventListener('pointerdown', onPointerDown);
  pointerEl.addEventListener('pointermove', onPointerMove);
  pointerEl.addEventListener('pointerup', onPointerUp);
  pointerEl.addEventListener('pointercancel', onPointerUp);
  pointerEl.addEventListener('pointerleave', onPointerLeave);
  pointerEl.addEventListener('wheel', onWheel, { passive: false });
  canvas.addEventListener('webglcontextlost', onLost);

  const tick = (now: number) => {
    if (disposed) return;
    const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
    lastTime = now;
    if (!document.hidden && !blocked()) {
      renderFrame(dt || 0.016);
    }
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);

  return {
    updateSettings(next: Partial<HeroTunnelSettings>) {
      live = normalizeHeroTunnel({ ...live, ...next });
      if (pressed && launched) {
        boost.lag = live.boostLag;
        boost.goal = live.boost;
      }
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(raf);
      clearHold();
      clearLaunch();
      observer.disconnect();
      pointerEl.removeEventListener('click', onClickCapture, true);
      pointerEl.removeEventListener('pointerdown', onPointerDown);
      pointerEl.removeEventListener('pointermove', onPointerMove);
      pointerEl.removeEventListener('pointerup', onPointerUp);
      pointerEl.removeEventListener('pointercancel', onPointerUp);
      pointerEl.removeEventListener('pointerleave', onPointerLeave);
      pointerEl.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('webglcontextlost', onLost);
      pointerEl.style.cursor = '';
      setHint(false);
      for (const pic of pictures) {
        scene.remove(pic.mesh);
        pic.geometry.dispose();
        pic.material.dispose();
      }
      for (const tex of textures) tex.dispose();
      streakTarget.dispose();
      streakQuad.geometry.dispose();
      streakMaterial.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}
