import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import {
  CAM_FOV,
  CAM_Z,
  clamp,
  glmod,
  makeConfig,
  settingsFor,
  type MagazineImage,
} from '../magazineConfig';
import { pickCorridorPage } from '../magazinePick';

const IMAGES: MagazineImage[] = [
  { src: '/landing/os-desktop.webp', alt: 'OS Desktop', previewUrl: '/preview/os-desktop' },
  { src: '/landing/infinite-canvas.webp', alt: 'Infinite Canvas', previewUrl: '/preview/infinite-canvas' },
  { src: '/landing/spatial-gallery.webp', alt: 'Spatial Gallery', previewUrl: '/preview/spatial-gallery' },
  { src: '/landing/leafthrough.webp', alt: 'LeafThrough', previewUrl: '/preview/leafthrough' },
];

/** Proyeksi tepat rumus vertex shader `PAGE_VERTEX` di `magazineShaders.ts` ke NDC. */
function projectShaderPointToNdc(
  pageIndex: number,
  localPos: [number, number, number],
  camera: THREE.PerspectiveCamera,
  S: ReturnType<typeof settingsFor>,
  scrollCurrent: number,
  scrollSpeed: number,
  focusIndex: number,
  focusProgress: number
): { x: number; y: number } {
  const baseX = localPos[0] * S.pageWidth;
  const baseY = localPos[1] * S.pageHeight;
  const baseZ = localPos[2] * S.thickness;

  const fromMiddle = pageIndex - (S.pages - 1) * 0.5;
  const yAngle = -Math.PI * 0.5 + S.turn;
  const xAngle = S.tilt;
  const boxCenterZ = S.pageSpacing * -fromMiddle;
  const maxZ = S.pages * (S.pageSpacing + S.thickness) * 0.5;

  const bow = Math.sin((localPos[1] + 0.5) * 2.0) * S.wave;
  const speed = clamp((scrollSpeed / S.pageWidth) * 4.0, -2.0, 2.0, 0);
  const zCorridor = glmod(boxCenterZ - scrollCurrent + maxZ, 2 * maxZ) - maxZ - bow * speed;

  const e = pageIndex === focusIndex ? focusProgress : 0;
  const k = 1 + (S.focusScale - 1) * e;
  const pivotX = -S.pageWidth * 0.5 * (1 - e);

  const vLocalX = baseX * k - pivotX;
  const vLocalY = baseY * k;
  const vLocalZ = baseZ * k + zCorridor * (1 - e);

  const ay = yAngle * (1 - e);
  const cosY = Math.cos(ay);
  const sinY = Math.sin(ay);
  // Column-major rotY(ay) * vLocal + pivot
  const rotYx = cosY * vLocalX - sinY * vLocalZ + pivotX;
  const rotYy = vLocalY;
  const rotYz = sinY * vLocalX + cosY * vLocalZ;

  const shiftX = rotYx + S.pageWidth * 0.5 * (1 - e);
  const shiftY = rotYy;
  const shiftZ = rotYz - S.pageWidth * 0.5 * (1 - e);

  const ax = xAngle * (1 - e);
  const cosX = Math.cos(ax);
  const sinX = Math.sin(ax);
  // Column-major rotX(ax) * shift
  const worldX = shiftX;
  const worldY = cosX * shiftY + sinX * shiftZ;
  const worldZ = -sinX * shiftY + cosX * shiftZ + S.focusZ * e;

  const projected = new THREE.Vector3(worldX, worldY, worldZ).project(camera);
  return { x: projected.x, y: projected.y };
}

function makeSceneSetup(width = 1920, height = 908) {
  const cfg = makeConfig(IMAGES);
  const S = settingsFor(cfg, width, height);
  const camera = new THREE.PerspectiveCamera(CAM_FOV, width / height, 0.1, 200);
  camera.position.z = CAM_Z;
  camera.updateMatrixWorld();
  return { S, camera };
}

describe('pickCorridorPage (analytic 3D ray-sheet picker)', () => {
  it('round-trip 1:1 dengan PAGE_VERTEX: klik titik lembaran kiri, kanan, & ber-bow memetakan tepat ke index i', () => {
    const { S, camera } = makeSceneSetup(1920, 908);
    // Geser scroll sedikit agar lembaran tengah & kiri/kanan terdefinisi jelas
    const scrollCurrent = S.pageSpacing * 0.35;
    const scrollSpeed = 0.25;

    // Pilih titik pada strip depan lembaran yang tidak tertutup lembaran depan
    const testIndices = [4, 7, 8, 11, 12, 15];
    for (const idx of testIndices) {
      const ndc = projectShaderPointToNdc(
        idx,
        [-0.42, 0.1, 0],
        camera,
        S,
        scrollCurrent,
        scrollSpeed,
        -1,
        0
      );
      if (Math.abs(ndc.x) <= 0.98 && Math.abs(ndc.y) <= 0.98) {
        const picked = pickCorridorPage(
          ndc.x,
          ndc.y,
          camera,
          S,
          scrollCurrent,
          scrollSpeed,
          -1,
          0,
          false
        );
        expect(picked).toBe(idx);
      }
    }
  });

  it('menangkap lembaran tipis tepat di tengah koridor (ndcX = 0, ndcY = 0)', () => {
    const { S, camera } = makeSceneSetup(1920, 908);
    // Dengan pages = 20, scrollCurrent = +0.5 * pageSpacing menaruh lembaran #9 tepat di world.x = 0 (zCorridor = 0)
    const scrollCurrent = S.pageSpacing * 0.5;
    const picked = pickCorridorPage(0, 0, camera, S, scrollCurrent, 0, -1, 0, false);
    expect(picked).toBe(9);
  });

  it('menangkap tepi tipis 10 CSS px dari pusat di kanvas 1920x604 dan menolak celah kosong 45 CSS px', () => {
    // Tinggi panggung hero di viewport 1920x908 adalah ~604px; aspect kamera & worldPerPx mengikuti kontainer tersebut.
    const { S, camera } = makeSceneSetup(1920, 604);
    const scrollCurrent = S.pageSpacing * 0.5;
    // 10 CSS px di kanan pusat pada lebar 1920px → ndcX = (2 * 10) / 1920 = 10 / 960
    expect(pickCorridorPage(10 / 960, 0, camera, S, scrollCurrent, 0, -1, 0, false)).toBe(9);
    // 45 CSS px di celah biru kosong antara lembaran #9 dan #10 → harus -1
    expect(pickCorridorPage(45 / 960, 0, camera, S, scrollCurrent, 0, -1, 0, false)).toBe(-1);
  });

  it('memilih tepi lembaran #10 saat posisinya lebih dekat ke pusat koridor dibanding #9', () => {
    const cfg = makeConfig(IMAGES);
    cfg.spacing = 0; // rapatkan jarak antarlembaran
    const S = settingsFor(cfg, 1920, 604);
    const camera = new THREE.PerspectiveCamera(CAM_FOV, 1920 / 604, 0.1, 200);
    camera.position.z = CAM_Z;
    camera.updateMatrixWorld();

    // scrollCurrent = -0.2 * pageSpacing → lembaran #10 di -0.3*pageSpacing (dalam toleransi), #9 di +0.7*pageSpacing (di luar)
    const picked = pickCorridorPage(0, 0, camera, S, -S.pageSpacing * 0.2, 0, -1, 0, false);
    expect(picked).toBe(10);
  });

  it('klik area kosong jauh di atas/bawah koridor mengembalikan -1', () => {
    const { S, camera } = makeSceneSetup(1920, 908);
    expect(pickCorridorPage(0, 0.97, camera, S, 0, 0, -1, 0, false)).toBe(-1);
    expect(pickCorridorPage(0, -0.97, camera, S, 0, 0, -1, 0, false)).toBe(-1);
    expect(pickCorridorPage(1.2, 0, camera, S, 0, 0, -1, 0, false)).toBe(-1);
  });

  it('menangkap lembaran fokus saat animasi naik (focusProgress = 0.5) & melewati saat liveActive = true', () => {
    const { S, camera } = makeSceneSetup(1440, 900);
    const focusIndex = 8;
    const ndc = projectShaderPointToNdc(
      focusIndex,
      [0.15, -0.1, 0],
      camera,
      S,
      0,
      0,
      focusIndex,
      0.5
    );
    expect(
      pickCorridorPage(ndc.x, ndc.y, camera, S, 0, 0, focusIndex, 0.5, false)
    ).toBe(focusIndex);

    // Saat liveActive = true, lembaran yang sedang live di-clip (dilewati)
    expect(
      pickCorridorPage(ndc.x, ndc.y, camera, S, 0, 0, focusIndex, 1, true)
    ).not.toBe(focusIndex);
  });
});
