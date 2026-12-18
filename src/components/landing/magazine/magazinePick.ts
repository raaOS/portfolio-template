import * as THREE from 'three';
import { clamp, glmod, type settingsFor } from './magazineConfig';

type CorridorSettings = ReturnType<typeof settingsFor>;

const _raycaster = new THREE.Raycaster();
const _ndc = new THREE.Vector2();

/**
 * Analytic 3D ray-sheet picker yang mencerminkan transformasi `PAGE_VERTEX`
 * (`magazineShaders.ts`) 1:1. Menggantikan WebGL FBO + `readRenderTargetPixels`
 * sehingga klik bebas GPU stall, akurat sub-piksel di layar lebar, dan tetap
 * menangkap lembaran tipis tepat di tengah koridor.
 */
export function pickCorridorPage(
  ndcX: number,
  ndcY: number,
  camera: THREE.Camera,
  S: CorridorSettings,
  scrollCurrent: number,
  scrollSpeed: number,
  focusIndex: number,
  focusProgress: number,
  liveActive: boolean
): number {
  if (!isFinite(ndcX) || !isFinite(ndcY) || S.pages <= 0) return -1;
  if (ndcX < -1 || ndcX > 1 || ndcY < -1 || ndcY > 1) return -1;

  camera.updateMatrixWorld();
  _ndc.set(ndcX, ndcY);
  _raycaster.setFromCamera(_ndc, camera);
  const origin = _raycaster.ray.origin;
  const dir = _raycaster.ray.direction;

  const maxZ = (S.pages * (S.pageSpacing + S.thickness)) * 0.5;
  if (maxZ <= 0) return -1;

  const middle = (S.pages - 1) * 0.5;
  const baseYAngle = -Math.PI * 0.5 + S.turn;
  const speed = clamp((scrollSpeed / Math.max(1e-6, S.pageWidth)) * 4, -2, 2, 0);
  const camDist = Math.max(1e-3, origin.length());

  let bestFaceHit = -1;
  let bestFaceT = Infinity;
  let bestEdgeHit = -1;
  let bestEdgeDist = Infinity;

  for (let i = 0; i < S.pages; i++) {
    const isFocused = i === focusIndex;
    if (liveActive && isFocused) continue;

    const e = isFocused ? focusProgress : 0;
    const oneMinusE = 1 - e;
    const k = 1 + (S.focusScale - 1) * e;
    const hw = S.pageWidth * k * 0.5;
    const hh = S.pageHeight * k * 0.5;
    const centerX = S.pageWidth * 0.5 * oneMinusE;

    const boxCenterZ = S.pageSpacing * -(i - middle);
    const zCorridor = glmod(boxCenterZ - scrollCurrent + maxZ, 2 * maxZ) - maxZ;

    const yAngle = baseYAngle * oneMinusE;
    const xAngle = S.tilt * oneMinusE;
    const cosX = Math.cos(xAngle);
    const sinX = Math.sin(xAngle);
    const cosY = Math.cos(yAngle);
    const sinY = Math.sin(yAngle);

    // 1. Kurangi translasi fokus akhir: + (0, 0, focusZ * e)
    const oxSub = origin.x;
    const oySub = origin.y;
    const ozSub = origin.z - S.focusZ * e;

    // 2. Invers rotX(xAngle) — GLSL mat3 kolom-mayor:
    //    y' = cosX*y + sinX*z, z' = -sinX*y + cosX*z
    const oxRx = oxSub;
    const oyRx = cosX * oySub - sinX * ozSub;
    const ozRx = sinX * oySub + cosX * ozSub;
    const dxRx = dir.x;
    const dyRx = cosX * dir.y - sinX * dir.z;
    const dzRx = sinX * dir.y + cosX * dir.z;

    // 3. Batalkan pergeseran Z akhir: rotated.z -= pageWidth * 0.5 * (1 - e)
    //    (pivot.x + pageWidth * 0.5 * (1 - e) == 0 pada sumbu X)
    const ozShift = ozRx + S.pageWidth * 0.5 * oneMinusE;

    // 4. Invers rotY(yAngle) — GLSL mat3 kolom-mayor:
    //    x' = cosY*x - sinY*z, z' = sinY*x + cosY*z
    const o1x = cosY * oxRx + sinY * ozShift;
    const o1y = oyRx;
    const o1z = -sinY * oxRx + cosY * ozShift;
    const d1x = cosY * dxRx + sinY * dzRx;
    const d1y = dyRx;
    const d1z = -sinY * dxRx + cosY * dzRx;

    // Pass 1: Hit langsung pada bidang muka/belakang lembaran
    if (Math.abs(d1z) > 1e-5) {
      const t0 = (zCorridor * oneMinusE - o1z) / d1z;
      const py0 = clamp(
        (o1y + t0 * d1y) / Math.max(1e-6, S.pageHeight * k),
        -0.5,
        0.5,
        0
      );
      const bow = Math.sin((py0 + 0.5) * 2.0) * S.wave;
      const zPlane = (zCorridor - bow * speed) * oneMinusE;
      const t = (zPlane - o1z) / d1z;
      if (t > 0 && t < bestFaceT) {
        const hitX = o1x + t * d1x;
        const hitY = o1y + t * d1y;
        if (Math.abs(hitX - centerX) <= hw && Math.abs(hitY) <= hh) {
          bestFaceT = t;
          bestFaceHit = i;
          continue;
        }
      }
    }

    // Pass 2: Fallback lembaran tipis di pusat koridor (tepi menghadap kamera)
    if (bestFaceHit === -1 && Math.abs(d1x) > 1e-4) {
      const frontEdgeX = centerX - hw;
      const tEdge = (frontEdgeX - o1x) / d1x;
      if (tEdge > 0) {
        const hitY = o1y + tEdge * d1y;
        if (Math.abs(hitY) <= hh) {
          const hitZ = o1z + tEdge * d1z;
          const py = clamp(hitY / Math.max(1e-6, S.pageHeight * k), -0.5, 0.5, 0);
          const bow = Math.sin((py + 0.5) * 2.0) * S.wave;
          const zPlane = (zCorridor - bow * speed) * oneMinusE;
          const worldPerPxAtEdge = S.worldPerPx * (tEdge / camDist);
          const edgeHalfTol = Math.min(
            S.pageSpacing * 0.45,
            Math.max(S.thickness * 2, 18 * worldPerPxAtEdge)
          );
          const edgeDist = Math.abs(hitZ - zPlane);
          if (edgeDist <= edgeHalfTol && edgeDist < bestEdgeDist) {
            bestEdgeDist = edgeDist;
            bestEdgeHit = i;
          }
        }
      }
    }
  }

  return bestFaceHit >= 0 ? bestFaceHit : bestEdgeHit;
}
