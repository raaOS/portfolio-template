/**
 * Mesin koridor majalah 3D: render loop, fokus/live, pointer & video.
 *
 * Diekstrak mekanis dari MagazineShowcase.tsx (v1.3.94) — tanpa
 * perubahan logika; hanya dipindah agar file komponen tidak 2.000+ baris.
 */

import * as THREE from 'three';

import {
  CAM_FOV,
  CAM_Z,
  clamp,
  DEFAULTS,
  DRAG_THRESHOLD,
  MAX_PAGES,
  OFFSET_RANGE,
  PAGE_SEGMENTS,
  TAP_MS,
  TAP_SLOP,
  VIDEO_LAYERS,
  VIDEO_SKIP_CENTER,
  offsetOf,
  power2InOut,
  prefersStaticHero,
  previewUrlOf,
  previewVideoOf,
  settingsFor,
  srcOf,
  videoSlotIndices,
  type Config,
} from './magazineConfig';

import {
  PAGE_FRAGMENT,
  PAGE_VERTEX,
  VIDEO_FRAGMENT,
  VIDEO_VERTEX,
} from './magazineShaders';

import { Atlas, blankTexture, buildAtlas } from './magazineAtlas';
import { pickCorridorPage } from './magazinePick';

export class MagazineScene {
  private container: HTMLElement;
  private cfg: Config;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private geometry: THREE.BoxGeometry;
  private material: THREE.ShaderMaterial;
  private mesh: THREE.InstancedMesh;
  private blank: THREE.DataTexture;
  private atlas: Atlas | null = null;

  private width = 1;
  private height = 1;
  private frameId = 0;
  private lastT = 0;
  private disposed = false;
  private inView = true;
  private pendingResize = false;
  private contextLost = false;
  private atlasToken = 0;
  private atlasKey = '';
  private videoKey = '';
  private slotVideoMap: number[] = [];
  private videoLayerSlot: number[] = [];
  private lastLiveRect: { left: number; top: number; width: number; height: number } | null = null;

  private rectAttr: THREE.InstancedBufferAttribute;
  private aspectAttr: THREE.InstancedBufferAttribute;
  private offsetAttr: THREE.InstancedBufferAttribute;

  private scroll = { target: 0, current: 0, speed: 0 };
  private drag = {
    active: false,
    dragging: false,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    axis: '' as '' | 'x' | 'y',
    id: -1,
  };
  private externalPaused = false;

  private focus = { index: -1, t: 0, target: 0, fired: false };

  private tap = { x: 0, y: 0, at: 0, id: -1, downHit: -1 };

  private settingsCache: ReturnType<typeof settingsFor> | null = null;
  private liveActive = false;

  /** v1.3.49 — lapisan video preview (dibatasi VIDEO_LAYERS terdepan). */
  private videoMeshes: THREE.InstancedMesh[] = [];
  private videoAttrs: THREE.InstancedBufferAttribute[] = [];
  private videoEls: HTMLVideoElement[] = [];
  private videoTextures: THREE.VideoTexture[] = [];
  private videoUrls: string[] = [];
  private videoDead = new Set<string>();
  /** URL yang sudah pernah menghasilkan frame (sticky — lihat updateVideos). */
  private videoAlive = new Set<string>();
  private videoTabHidden = false;

  /** Dipanggil saat lembaran mulai diketuk/fokus ke depan (untuk preload iframe). */
  onFocusStart: ((index: number) => void) | null = null;
  /** Dipanggil saat lembaran siap menayangkan demo live (rect dalam piksel). */
  onLive:
    | ((index: number, rect: { left: number; top: number; width: number; height: number }) => void)
    | null = null;
  /** Dipanggil saat live/fokus ditutup (lembaran kembali jadi biasa). */
  onLiveEnd: (() => void) | null = null;
  /** Dipanggil jika konteks WebGL induk hilang (mis. GPU HP terdesak demo 3D). */
  onContextLost: (() => void) | null = null;

  /** Tutup lembaran terangkat (dipanggil ✕ saat live atau Esc saat masih naik). */
  releaseFocus(options?: { silent?: boolean }) {
    if (this.focus.index < 0) return;
    const wasRising = this.focus.target === 1;
    const wasLive = this.liveActive;
    this.focus.target = 0;
    if (wasLive) {
      this.liveActive = false;
      this.lastLiveRect = null;
      this.material.uniforms.uLiveActive.value = 0;
      if (this.pendingResize) {
        this.pendingResize = false;
        this.renderer.setSize(this.width, this.height, false);
      }
      this.ensureLoop();
    }
    if (!options?.silent && (wasLive || wasRising)) {
      this.onLiveEnd?.();
    }
  }

  /** Pause eksternal (panel section terbuka) tanpa memutus state koridor. */
  setPaused(paused: boolean) {
    if (this.externalPaused === paused) return;
    this.externalPaused = paused;
    if (paused) {
      this.stopLoop();
      for (const el of this.videoEls) el.pause();
    } else {
      this.ensureLoop();
    }
  }

  /** Pause rAF + video otomatis saat Hero di-scroll keluar layar (hemat GPU/baterai). */
  setInView(visible: boolean) {
    if (this.inView === visible) return;
    this.inView = visible;
    if (!visible) {
      this.stopLoop();
      for (const el of this.videoEls) el.pause();
    } else {
      this.ensureLoop();
    }
  }

  constructor(container: HTMLElement, cfg: Config) {
    this.container = container;
    this.cfg = cfg;

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(
      Math.min(
        window.devicePixelRatio || 1,
        window.innerWidth <= 640 || window.innerHeight <= 500 ? 1.5 : 2
      )
    );

    this.renderer.setClearColor(0x000000, 0);
    const canvas = this.renderer.domElement;
    canvas.style.cssText =
      'position:absolute;inset:0;width:100%;height:100%;display:block';
    container.appendChild(canvas);

    this.camera = new THREE.PerspectiveCamera(CAM_FOV, 1, 0.1, 200);
    this.camera.position.z = CAM_Z;
    this.scene.add(this.camera);

    this.blank = blankTexture();

    // Lengkungan `bow` pada shader hanya bergantung pada sumbu Y (`position.y`),
    // sehingga widthSegments = 1 menghemat 95%+ segitiga tanpa beda visual.
    this.geometry = new THREE.BoxGeometry(
      1,
      1,
      1,
      1,
      PAGE_SEGMENTS,
      1
    );

    this.material = new THREE.ShaderMaterial({
      vertexShader: PAGE_VERTEX,
      fragmentShader: PAGE_FRAGMENT,
      transparent: true,
      uniforms: {
        uPageThickness: { value: 0.01 },
        uPageWidth: { value: 2 },
        uPageHeight: { value: 3 },
        uMeshCount: { value: DEFAULTS.pages },
        uPageSpacing: { value: 1 },
        uScrollY: { value: 0 },
        uSpeedY: { value: 0 },
        uWave: { value: 0.4 },
        uTilt: { value: 0 },
        uTurn: { value: 0 },
        uFocusIndex: { value: -1 },
        uFocusProgress: { value: 0 },
        uFocusScale: { value: 1 },
        uFocusZ: { value: 0 },
        uLiveActive: { value: 0 },
        uPageAspect: { value: 2 / 3 },
        uAtlas: { value: this.blank as THREE.Texture },
      },
    });

    this.mesh = new THREE.InstancedMesh(this.geometry, this.material, MAX_PAGES);
    this.mesh.frustumCulled = false;

    const index = new Float32Array(MAX_PAGES);
    for (let i = 0; i < MAX_PAGES; i++) index[i] = i;
    this.geometry.setAttribute(
      'aIndex',
      new THREE.InstancedBufferAttribute(index, 1)
    );
    this.rectAttr = new THREE.InstancedBufferAttribute(
      new Float32Array(MAX_PAGES * 4),
      4
    );
    this.aspectAttr = new THREE.InstancedBufferAttribute(
      new Float32Array(MAX_PAGES).fill(1),
      1
    );
    this.offsetAttr = new THREE.InstancedBufferAttribute(
      new Float32Array(MAX_PAGES),
      1
    );
    this.geometry.setAttribute('aRect', this.rectAttr);
    this.geometry.setAttribute('aAspect', this.aspectAttr);
    this.geometry.setAttribute('aOffset', this.offsetAttr);

    for (let i = 0; i < MAX_PAGES; i++) this.rectAttr.setXYZW(i, 0, 0, 1, 1);
    this.rectAttr.needsUpdate = true;

    this.scene.add(this.mesh);

    this.applyConfig();
    this.loadAtlas();
    this.setupVideos();
  }

  private applyConfig() {
    const S = this.settings();
    const u = this.material.uniforms;
    this.mesh.count = S.pages;
    u.uMeshCount.value = S.pages;
    u.uPageWidth.value = S.pageWidth;
    u.uPageHeight.value = S.pageHeight;
    u.uPageThickness.value = S.thickness;
    u.uPageSpacing.value = S.pageSpacing;
    u.uWave.value = S.wave;
    u.uTilt.value = S.tilt;
    u.uTurn.value = S.turn;
    u.uPageAspect.value = S.pageWidthPx / S.pageHeightPx;
    u.uFocusScale.value = S.focusScale;
    u.uFocusZ.value = S.focusZ;
    this.writeOffsets();

    if (this.focus.index >= S.pages || !S.tapToView) this.clearFocus();
  }

  private clearFocus() {
    this.focus.index = -1;
    this.focus.t = 0;
    this.focus.target = 0;
    this.focus.fired = false;
    this.material.uniforms.uFocusIndex.value = -1;
    this.material.uniforms.uFocusProgress.value = 0;
    if (this.liveActive) {
      this.liveActive = false;
      this.lastLiveRect = null;
      this.material.uniforms.uLiveActive.value = 0;
      if (this.pendingResize) {
        this.pendingResize = false;
        this.renderer.setSize(this.width, this.height, false);
      }
      this.ensureLoop();
      this.onLiveEnd?.();
    }
  }

  private writeOffsets() {
    const list = this.cfg.images;
    const count = Math.max(1, list.length);
    for (let i = 0; i < MAX_PAGES; i++) {
      const entry = list.length ? list[i % count] : undefined;
      const offset = entry
        ? clamp(offsetOf(entry), -OFFSET_RANGE, OFFSET_RANGE, 0)
        : 0;
      this.offsetAttr.setX(i, offset / OFFSET_RANGE);
    }
    this.offsetAttr.needsUpdate = true;
  }

  private writeCells() {
    const cells = this.atlas?.cells;
    if (!cells || !cells.length) return;
    for (let i = 0; i < MAX_PAGES; i++) {
      const c = cells[i % cells.length];
      this.rectAttr.setXYZW(i, c.rect[0], c.rect[1], c.rect[2], c.rect[3]);
      this.aspectAttr.setX(i, c.aspect);
    }
    this.rectAttr.needsUpdate = true;
    this.aspectAttr.needsUpdate = true;
  }

  private sourceList(): string[] {
    const list = this.cfg.images;
    return list.map((entry) => srcOf(entry));
  }

  private loadAtlas() {
    const sources = this.sourceList();
    const key = sources.join('|');

    if (key === this.atlasKey) return;
    this.atlasKey = key;
    const token = ++this.atlasToken;
    buildAtlas(sources, this.renderer.capabilities.getMaxAnisotropy())
      .then((atlas) => {
        if (this.disposed || token !== this.atlasToken) {
          atlas?.texture.dispose();
          return;
        }
        this.atlas?.texture.dispose();
        this.atlas = atlas;
        if (atlas) {
          this.material.uniforms.uAtlas.value = atlas.texture;
          this.writeCells();
        }
      })
      .catch(() => {});
  }

  private computeVideoKey(): string {
    return this.cfg.images.map((img) => previewVideoOf(img)).join('|');
  }

  /** v1.3.49 — bangun elemen <video> (muted, loop, off-screen) + tekstur
      VideoTexture + mesh lapisan video per slot (berbagi uniform objek
      dengan material utama → otomatis sinkron nol biaya per frame). */
  private setupVideos() {
    this.videoKey = this.computeVideoKey();
    this.slotVideoMap = [];
    this.videoLayerSlot = [];
    // v1.5.7 — HP / layar pendek / mode hemat data: tanpa Video Hero, cukup
    // poster atlas. Video adalah penyumbang berat terbesar kedua di buka
    // pertama (±5 MB untuk 3 rekaman) dan tidak terbaca di lembaran sekecil HP.
    if (prefersStaticHero()) return;
    const seen = new Set<string>();
    for (const img of this.cfg.images) {
      // v1.5.7 — maksimal VIDEO_LAYERS rekaman per kunjungan. Terukur: dengan
      // satu layer pun, koridor yang terus meluncur bergiliran memutar (dan
      // mengunduh) SEMUA rekaman (±4,9 MB / 25 dtk). Dibatasi di sumbernya
      // supaya beban tetap 1 rekaman berapa pun jumlah template.
      if (this.videoEls.length >= VIDEO_LAYERS) break;
      const url = previewVideoOf(img);
      if (!url || seen.has(url)) continue;
      seen.add(url);
      const el = document.createElement('video');
      el.muted = true;
      el.loop = true;
      el.playsInline = true;
      // v1.5.7 — 'none': video baru diunduh saat benar-benar diputar
      // (updateVideos → play()). Dulu 'metadata' membuat SEMUA rekaman ikut
      // mengunduh sejak halaman dibuka walau tidak pernah tampil.
      el.preload = 'none';
      // CORS-clean: video dipakai sebagai tekstur WebGL (texImage2D menolak
      // data lintas domain). Lewat proxy /r2/ sudah same-origin; atribut ini
      // tetap dipasang sebagai jaring pengaman bila URL ternyata eksternal —
      // kalau server tak mengirim ACAO, video gagal muat → jatuh ke gambar
      // statis (handler `error` di bawah), bukan SecurityError di loop render.
      el.crossOrigin = 'anonymous';
      el.setAttribute('aria-hidden', 'true');
      el.src = url;
      el.style.cssText =
        'position:fixed;left:-9999px;width:1px;height:1px;opacity:0;pointer-events:none';
      document.body.appendChild(el);
      el.addEventListener('error', () => {
        this.videoDead.add(url);
        this.updateVideos(this.settings());
      });
      this.videoEls.push(el);
      this.videoTextures.push(new THREE.VideoTexture(el));
      this.videoUrls.push(url);
    }
    if (!this.videoEls.length) return;

    this.slotVideoMap = this.cfg.images.map((img) => {
      const url = previewVideoOf(img);
      return url ? this.videoUrls.indexOf(url) : -1;
    });

    const vcount = Math.max(1, this.cfg.images.length);
    const vpages = this.settings().pages;
    let videoSlots = 0;
    for (let i = 0; i < vpages; i++) {
      const vIdx = this.slotVideoMap[i % vcount] ?? -1;
      if (vIdx >= 0 && !this.videoDead.has(this.videoUrls[vIdx])) videoSlots++;
    }
    // Batasi mesh video aktif hanya ke VIDEO_LAYERS lembaran terdepan
    // agar tidak menumpuk 20 mesh/shader tambahan untuk 3 video saja.
    const layers = Math.min(VIDEO_LAYERS, videoSlots);

    const shared = this.material.uniforms;
    for (let layer = 0; layer < layers; layer++) {
      const geo = new THREE.BoxGeometry(
        1,
        1,
        1,
        1,
        PAGE_SEGMENTS,
        1
      );
      geo.setAttribute(
        'aIndex',
        new THREE.InstancedBufferAttribute(new Float32Array([-1]), 1)
      );
      const mat = new THREE.ShaderMaterial({
        vertexShader: VIDEO_VERTEX,
        fragmentShader: VIDEO_FRAGMENT,
        uniforms: {
          // Berbagi objek uniform dengan material utama: gerak & lengkungan
          // tersinkron otomatis tanpa disalin tiap frame.
          uPageThickness: shared.uPageThickness,
          uPageWidth: shared.uPageWidth,
          uPageHeight: shared.uPageHeight,
          uMeshCount: shared.uMeshCount,
          uPageSpacing: shared.uPageSpacing,
          uScrollY: shared.uScrollY,
          uSpeedY: shared.uSpeedY,
          uWave: shared.uWave,
          uTilt: shared.uTilt,
          uTurn: shared.uTurn,
          uPageAspect: shared.uPageAspect,
          uVideoTex: { value: this.videoTextures[0] },
          uVideoAspect: { value: 16 / 10 },
        },
      });
      const mesh = new THREE.InstancedMesh(geo, mat, 1);
      mesh.frustumCulled = false;
      mesh.visible = false;
      this.scene.add(mesh);
      this.videoMeshes.push(mesh);
      this.videoAttrs.push(
        geo.getAttribute('aIndex') as THREE.InstancedBufferAttribute
      );
      this.videoLayerSlot.push(-1);
    }
  }

  /** Perbarui slot video paling terbaca + play/pause (dipanggil tiap frame). */
  private updateVideos(S: ReturnType<typeof settingsFor>) {
    if (!this.videoMeshes.length) return;
    const count = Math.max(1, this.cfg.images.length);
    const cands =
      this.focus.index >= 0
        ? []
        : videoSlotIndices(
            this.scroll.current,
            S.pages,
            S.pageSpacing,
            S.thickness,
            S.pages,
            S.pageSpacing * VIDEO_SKIP_CENTER
          );
    const slots: number[] = [];
    for (let ci = 0; ci < cands.length && slots.length < this.videoMeshes.length; ci++) {
      const slot = cands[ci];
      const vIdx = this.slotVideoMap[slot % count] ?? -1;
      if (vIdx >= 0 && !this.videoDead.has(this.videoUrls[vIdx])) {
        slots.push(slot);
      }
    }
    const wantPlaying = new Set<number>();

    for (let layer = 0; layer < this.videoMeshes.length; layer++) {
      const mesh = this.videoMeshes[layer];
      const slot = slots[layer];
      const v = typeof slot === 'number' ? (this.slotVideoMap[slot % count] ?? -1) : -1;
      const url = v >= 0 ? this.videoUrls[v] : '';
      if (v < 0 || !url || this.videoDead.has(url)) {
        mesh.visible = false;
        continue;
      }
      if (this.videoEls[v].readyState >= 2) this.videoAlive.add(url);
      mesh.visible = this.videoAlive.has(url);
      if (this.videoLayerSlot[layer] !== slot) {
        this.videoLayerSlot[layer] = slot;
        this.videoAttrs[layer].setX(0, slot);
        this.videoAttrs[layer].needsUpdate = true;
      }
      const mat = mesh.material as THREE.ShaderMaterial;
      mat.uniforms.uVideoTex.value = this.videoTextures[v];
      const el = this.videoEls[v];
      mat.uniforms.uVideoAspect.value =
        el.videoWidth > 0 && el.videoHeight > 0
          ? el.videoWidth / el.videoHeight
          : 16 / 10;
      wantPlaying.add(v);
    }

    for (let v = 0; v < this.videoEls.length; v++) {
      this.setVideoPlaying(v, wantPlaying.has(v) && !this.videoTabHidden && this.inView);
    }
  }

  private setVideoPlaying(v: number, play: boolean) {
    const el = this.videoEls[v];
    if (!el || el.paused === !play) return; // hindari spam play()/pause()
    if (play) {
      el.play().catch(() => {});
    } else {
      el.pause();
    }
  }

  /** v1.3.97 — matikan seluruh Video Hero tanpa menunggu frame render
      berikutnya. Dipanggil tepat saat lembaran diketuk; `updateVideos`
      tetap menjadi penjaga rutin tiap frame setelahnya. */
  private suspendVideos() {
    for (const mesh of this.videoMeshes) mesh.visible = false;
    for (const el of this.videoEls) el.pause();
  }

  /** Tab tersembunyi → jeda rAF & semua video (hemat baterai); saat kembali
      tampil, ensureLoop melanjutkan render dan updateVideos memutarnya lagi. */
  private onVisibilityChange = () => {
    this.videoTabHidden = document.hidden;
    if (document.hidden) {
      this.stopLoop();
      for (const el of this.videoEls) el.pause();
    } else {
      this.ensureLoop();
    }
  };

  private handleContextLost = (event: Event) => {
    event.preventDefault();
    this.contextLost = true;
    this.stopLoop();
    this.suspendVideos();
    this.onContextLost?.();
  };

  private handleContextRestored = () => {
    this.contextLost = false;
    this.atlasKey = '';
    this.loadAtlas();
    this.applyConfig();
    this.ensureLoop();
  };

  private settings() {
    if (!this.settingsCache) {
      this.settingsCache = settingsFor(this.cfg, this.width, this.height);
    }
    return this.settingsCache;
  }

  private pick(clientX: number, clientY: number): number {
    const rect = this.container.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return -1;

    const u = (clientX - rect.left) / rect.width;
    const v = (clientY - rect.top) / rect.height;
    if (u < 0 || v < 0 || u >= 1 || v >= 1) return -1;

    const ndcX = u * 2 - 1;
    const ndcY = 1 - v * 2;
    return pickCorridorPage(
      ndcX,
      ndcY,
      this.camera,
      this.settings(),
      this.scroll.current,
      this.scroll.speed,
      this.focus.index,
      power2InOut(this.focus.t),
      this.liveActive
    );
  }

  private onTap(hit: number) {
    if (!this.settings().tapToView) return;
    // Sedang naik / sudah live → tap TIDAK pernah membatalkan (v1.3.94).
    if (this.focus.index >= 0 && this.focus.target === 1) return;
    if (hit < 0) return;
    // v1.3.97 — hentikan Video Hero SEKETIKA saat lembaran diketuk, jangan
    // menunggu frame berikutnya. Lembaran naik/live tidak boleh menampilkan
    // video sama sekali (permintaan owner: Video Hero hanya di tumpukan).
    this.suspendVideos();
    // v1.3.94 — saat lembaran sedang TURUN (baru ditutup), tap harus langsung
    // membuka lagi. Dulu `focus.index >= 0` membuat tap pertama setelah tutup
    // diabaikan sampai animasi turun selesai (~0,56 dtk) → terasa "klik
    // pertama gagal, klik kedua baru jalan".
    if (hit !== this.focus.index) this.focus.t = 0;
    this.focus.index = hit;
    this.focus.target = 1;
    this.focus.fired = false;
    this.onFocusStart?.(hit);
  }

  private onKeyDown = (event: KeyboardEvent) => {
    // v1.4.5 — demo live HANYA ditutup lewat tombol ✕. Esc masih boleh
    // membatalkan lembaran yang naik tetapi belum sempat live; setelah live
    // aktif Esc diabaikan (dulu sering dipakai untuk menutup UI browser dan
    // ikut mengembalikan pengunjung ke tumpukan).
    if (event.key === 'Escape' && this.focus.index >= 0 && !this.liveActive) {
      this.releaseFocus();
    }
  };

  /** Rect layar lembaran terangkat (proyeksi 2 sudut via kamera WebGL). */
  private computeFocusRect() {
    const S = this.settings();
    const hw = (S.pageWidth * S.focusScale) / 2;
    const hh = (S.pageHeight * S.focusScale) / 2;
    const a = new THREE.Vector3(-hw, -hh, S.focusZ).project(this.camera);
    const b = new THREE.Vector3(hw, hh, S.focusZ).project(this.camera);
    const minX = Math.min(a.x, b.x);
    const maxX = Math.max(a.x, b.x);
    const minY = Math.min(a.y, b.y);
    const maxY = Math.max(a.y, b.y);

    const left = (minX * 0.5 + 0.5) * this.width;
    const right = (maxX * 0.5 + 0.5) * this.width;
    // In NDC: +1 is top, -1 is bottom. In screen space: 0 is top, this.height is bottom.
    const top = (-maxY * 0.5 + 0.5) * this.height;
    const bottom = (-minY * 0.5 + 0.5) * this.height;

    return {
      left,
      top,
      width: Math.max(10, right - left),
      height: Math.max(10, bottom - top),
    };
  }

  private wheelScale(event: WheelEvent): number {
    if (event.deltaMode === 1) return 16;
    if (event.deltaMode === 2) return this.height;
    return 1;
  }

  private onWheel = (event: WheelEvent) => {
    if (this.disposed || this.externalPaused) return;
    if (this.focus.index >= 0) return;
    const scale = this.wheelScale(event);
    const dx = event.deltaX * scale;
    const dy = event.deltaY * scale;

    // Homepage single-page: gulir vertikal & horizontal sama-sama menyusuri
    // koridor (halaman tidak lagi menggulir ke section bawah).
    event.preventDefault();
    const dominant = Math.abs(dx) > Math.abs(dy) ? dx : dy;
    const S = this.settings();
    this.push(dominant * S.worldPerPx * S.wheel);
  };

  private onPointerDown = (event: PointerEvent) => {
    if (this.disposed || event.button !== 0) return;
    /* Hanya kanvas 3D (satu-satunya permukaan drag) yang boleh menangkap
       pointer. Overlay UI di atasnya — backdrop dan bilah "Live Web" dengan
       tombol Tab Baru / ✕ — harus menerima click biasa: `setPointerCapture`
       di container me-retarget click ke container, sehingga tombol overlay
       tak pernah terpicu (bug: Tab Baru tidak membuka tab apa pun). */
    if (event.target !== this.renderer.domElement) return;
    // Abaikan jari kedua saat multi-touch agar pointer pertama tidak bocor capture.
    if (this.tap.id !== -1 && event.pointerId !== this.tap.id) return;
    // Lembaran sedang naik / live → tap diabaikan; selain itu (diam atau
    // sedang turun) hit dihitung supaya tap saat turun bisa langsung membuka.
    const rising = this.focus.index >= 0 && this.focus.target === 1;
    // Catat timestamp event hardware (bukan performance.now() setelah pick)
    // agar render GPU lambat tidak membatalkan tap sebagai "tekan lama".
    // Analytic pick saat pointerdown juga mengunci target lembaran tipis/bergerak
    // sebelum drift/easing menggeser lembaran keluar kursor saat pointerup.
    this.tap = {
      x: event.clientX,
      y: event.clientY,
      at: event.timeStamp || performance.now(),
      id: event.pointerId,
      downHit: !rising && this.settings().tapToView ? this.pick(event.clientX, event.clientY) : -1,
    };
    try {
      this.container.setPointerCapture?.(event.pointerId);
    } catch {
      // Abaikan jika pointer sudah dilepas browser (mis. synthetic event / iOS Safari).
    }

    if (rising) return;
    this.drag = {
      active: true,
      dragging: false,
      startX: event.clientX,
      startY: event.clientY,
      lastX: event.clientX,
      lastY: event.clientY,
      axis: '',
      id: event.pointerId,
    };
  };

  private onPointerMove = (event: PointerEvent) => {
    if (!this.drag.active || event.pointerId !== this.drag.id) return;
    // Jangan mulai geser koridor sebelum melewati ambang drag: klik dengan
    // getaran halus tidak boleh menggeser tumpukan atau memicu snap.
    if (!this.drag.dragging) {
      const dxTotal = event.clientX - this.drag.startX;
      const dyTotal = event.clientY - this.drag.startY;
      if (Math.hypot(dxTotal, dyTotal) < DRAG_THRESHOLD) return;
      this.drag.dragging = true;
      this.drag.axis = Math.abs(dxTotal) >= Math.abs(dyTotal) ? 'x' : 'y';
      this.drag.lastX = event.clientX;
      this.drag.lastY = event.clientY;
      return;
    }
    const S = this.settings();
    if (this.drag.axis === 'y') {
      const delta = this.drag.lastY - event.clientY;
      this.drag.lastY = event.clientY;
      this.push(delta * 2 * S.worldPerPx * S.wheel);
    } else {
      const delta = this.drag.lastX - event.clientX;
      this.drag.lastX = event.clientX;
      this.push(delta * 2 * S.worldPerPx * S.wheel);
    }
  };

  private onPointerUp = (event: PointerEvent) => {
    let wasDragging = false;
    if (event.pointerId === this.drag.id) {
      wasDragging = this.drag.dragging;
      this.drag.active = false;
      this.drag.dragging = false;
      this.drag.axis = '';
      this.drag.id = -1;
      // Snap ala carousel hanya jika pengguna benar-benar menggeser.
      if (wasDragging) {
        const S = this.settings();
        if (S.pageSpacing > 0) {
          this.scroll.target =
            Math.round(this.scroll.target / S.pageSpacing) * S.pageSpacing;
        }
      }
    }
    if (event.pointerId !== this.tap.id) return;
    try {
      this.container.releasePointerCapture?.(event.pointerId);
    } catch {
      // Abaikan jika browser sudah melepas capture saat pan-y scroll.
    }
    const downHit = this.tap.downHit;
    this.tap.id = -1;
    this.tap.downHit = -1;

    const moved = Math.hypot(
      event.clientX - this.tap.x,
      event.clientY - this.tap.y
    );
    const heldMs = (event.timeStamp || performance.now()) - this.tap.at;
    const rising = this.focus.index >= 0 && this.focus.target === 1;
    if (!wasDragging && !rising && this.settings().tapToView && moved <= TAP_SLOP && heldMs <= TAP_MS) {
      const hit = downHit >= 0 ? downHit : this.pick(event.clientX, event.clientY);
      this.onTap(hit);
    }
  };

  private onPointerCancel = (event: PointerEvent) => {
    if (event.pointerId === this.drag.id) {
      this.drag.active = false;
      this.drag.dragging = false;
      this.drag.axis = '';
      this.drag.id = -1;
    }
    if (event.pointerId === this.tap.id) {
      try {
        this.container.releasePointerCapture?.(event.pointerId);
      } catch {
        // Abaikan jika browser sudah melepas capture.
      }
      this.tap.id = -1;
      this.tap.downHit = -1;
    }
  };

  private push(worldDelta: number) {
    if (!isFinite(worldDelta)) return;
    this.scroll.target += worldDelta;
    this.scroll.speed += worldDelta;
  }

  private attach() {
    const node = this.container;
    node.addEventListener('wheel', this.onWheel, { passive: false });
    node.addEventListener('pointerdown', this.onPointerDown);
    node.addEventListener('pointermove', this.onPointerMove);
    node.addEventListener('pointerup', this.onPointerUp);
    node.addEventListener('pointercancel', this.onPointerCancel);

    window.addEventListener('keydown', this.onKeyDown);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored);
  }

  private detach() {
    const node = this.container;
    node.removeEventListener('wheel', this.onWheel);
    node.removeEventListener('pointerdown', this.onPointerDown);
    node.removeEventListener('pointermove', this.onPointerMove);
    node.removeEventListener('pointerup', this.onPointerUp);
    node.removeEventListener('pointercancel', this.onPointerCancel);

    window.removeEventListener('keydown', this.onKeyDown);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);
  }

  setSize(width: number, height: number) {
    if (this.disposed) return;
    const nextW = Math.max(1, width);
    const nextH = Math.max(1, height);
    if (nextW === this.width && nextH === this.height) return;
    this.width = nextW;
    this.height = nextH;
    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();
    this.settingsCache = null;
    if (this.liveActive) {
      // Kanvas WebGL tersembunyi saat live: tunda realokasi backbuffer hingga
      // kembali ke koridor, dan hanya kirim onLive jika rect benar-benar berubah.
      this.pendingResize = true;
      this.applyConfig();
      if (this.focus.index >= 0) {
        const nextRect = this.computeFocusRect();
        const prev = this.lastLiveRect;
        if (
          !prev ||
          Math.abs(prev.left - nextRect.left) > 0.5 ||
          Math.abs(prev.top - nextRect.top) > 0.5 ||
          Math.abs(prev.width - nextRect.width) > 0.5 ||
          Math.abs(prev.height - nextRect.height) > 0.5
        ) {
          this.lastLiveRect = nextRect;
          this.onLive?.(this.focus.index, nextRect);
        }
      }
      return;
    }
    this.pendingResize = false;
    this.renderer.setSize(this.width, this.height, false);
    this.applyConfig();
  }

  private tearDownVideos() {
    for (const el of this.videoEls) {
      el.pause();
      el.removeAttribute('src');
      el.load();
      el.remove();
    }
    for (const t of this.videoTextures) t.dispose();
    for (const m of this.videoMeshes) {
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
      m.dispose();
      this.scene.remove(m);
    }
    this.videoEls = [];
    this.videoTextures = [];
    this.videoUrls = [];
    this.videoMeshes = [];
    this.videoAttrs = [];
    this.slotVideoMap = [];
    this.videoLayerSlot = [];
    this.videoDead.clear();
    this.videoAlive.clear();
  }

  updateConfig(cfg: Config) {
    if (this.disposed) return;
    this.cfg = cfg;
    this.settingsCache = null;
    this.loadAtlas();
    // Hindari teardown & rebuild video ganda saat video URL tidak berubah (mis. di mount).
    if (this.computeVideoKey() !== this.videoKey) {
      this.tearDownVideos();
      this.setupVideos();
    }
    this.applyConfig();
    this.writeCells();
  }

  private setCursor(value: string) {
    if (this.container.style.cursor === value) return;
    this.container.style.cursor = value;
  }

  private shouldRunLoop(): boolean {
    return (
      !this.disposed &&
      !this.externalPaused &&
      !this.liveActive &&
      this.inView &&
      !this.videoTabHidden &&
      !this.contextLost
    );
  }

  private stopLoop() {
    if (this.frameId !== 0) {
      cancelAnimationFrame(this.frameId);
      this.frameId = 0;
    }
  }

  private ensureLoop() {
    if (!this.shouldRunLoop() || this.frameId !== 0) return;
    this.lastT = performance.now();
    const loop = () => {
      this.frameId = 0;
      if (!this.shouldRunLoop()) return;
      this.step();
      if (this.shouldRunLoop()) {
        this.frameId = requestAnimationFrame(loop);
      }
    };
    this.frameId = requestAnimationFrame(loop);
  }

  start() {
    this.attach();
    this.ensureLoop();
  }

  private step() {
    const now = performance.now();
    let dt = (now - this.lastT) / 1000;
    this.lastT = now;
    if (!isFinite(dt) || dt < 0) dt = 0;
    if (dt > 0.05) dt = 0.05;

    const S = this.settings();
    const u = this.material.uniforms;

    // Live terbuka → jeda render WebGL untuk hemat GPU & baterai
    if (this.liveActive) {
      return;
    }

    if (this.focus.index >= 0) {
      const rate = dt / Math.max(0.05, S.viewDuration);
      if (this.focus.target === 1) {
        this.focus.t = Math.min(1, this.focus.t + rate);
        // Angkat tuntas → tayangkan demo LIVE sungguhan di atas lembaran
        if (this.focus.t >= 0.999 && !this.focus.fired) {
          this.focus.t = 1;
          this.focus.fired = true;
          const list = this.cfg.images;
          const img = list.length
            ? list[this.focus.index % list.length]
            : undefined;
          if (img && previewUrlOf(img)) {
            this.liveActive = true;
            this.material.uniforms.uLiveActive.value = 1;
            this.stopLoop();
            const rect = this.computeFocusRect();
            this.lastLiveRect = rect;
            this.onLive?.(this.focus.index, rect);
            return;
          }
        }
      } else {
        this.focus.t = Math.max(0, this.focus.t - rate);
        if (this.focus.t <= 0.001) {
          this.focus.t = 0;
          this.focus.index = -1;
        }
      }
    } else {
      // Normal: hanya drift lambat jika tidak sedang di-drag
      if (S.driftPerSecond !== 0 && !this.drag.active) {
        this.push(S.driftPerSecond * dt);
      }
    }
    u.uFocusIndex.value = this.focus.index;
    u.uFocusProgress.value = power2InOut(this.focus.t);

    this.setCursor(
      this.focus.index >= 0 && this.focus.target === 1 ? 'zoom-out' : 'grab'
    );

    const k = dt * 60;
    const ease = 1 - Math.pow(1 - S.lerp, k);
    this.scroll.current += (this.scroll.target - this.scroll.current) * ease;
    this.scroll.speed *= Math.pow(0.835, k);

    const period = S.pages * (S.pageSpacing + S.thickness);
    if (Math.abs(this.scroll.current) > period) {
      const wrap = Math.sign(this.scroll.current) * period;
      this.scroll.current -= wrap;
      this.scroll.target -= wrap;
    }

    u.uScrollY.value = this.scroll.current;
    u.uSpeedY.value = this.scroll.speed;

    this.updateVideos(S);

    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.disposed = true;
    this.stopLoop();
    this.detach();
    this.geometry.dispose();
    this.material.dispose();
    this.blank.dispose();
    this.atlas?.texture.dispose();
    this.mesh.dispose();
    this.tearDownVideos();
    this.renderer.dispose();
    const canvas = this.renderer.domElement;
    canvas.parentNode?.removeChild(canvas);
  }
}
