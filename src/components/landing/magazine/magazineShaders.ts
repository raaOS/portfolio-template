/**
 * Shader GLSL koridor majalah 3D (lembaran, pick pass, lapisan video).
 *
 * Diekstrak mekanis dari MagazineShowcase.tsx (v1.3.94) — tanpa
 * perubahan logika; hanya dipindah agar file komponen tidak 2.000+ baris.
 */

import { CORRIDOR_DIM } from './magazineConfig';

export const PAGE_VERTEX = `
 attribute float aIndex; attribute vec4 aRect; attribute float aAspect; attribute float aOffset;

 uniform float uPageThickness;
 uniform float uPageWidth;
 uniform float uPageHeight;
 uniform float uMeshCount;
 uniform float uPageSpacing;
 uniform float uScrollY;
 uniform float uSpeedY;
 uniform float uWave;
 uniform float uTilt;
 uniform float uTurn;
 uniform float uFocusIndex;
 uniform float uFocusProgress;
 uniform float uFocusScale;
 uniform float uFocusZ;
 uniform float uLiveActive;

 varying vec2 vUv;
 varying vec4 vRect;
 varying float vAspect;
 varying float vOffset;
 varying float vIndex;
 varying float vDim;

 const float TAU_HALF = 3.14159265359;

 mat3 rotY(float a) {
     return mat3(cos(a), 0.0, sin(a), 0.0, 1.0, 0.0, -sin(a), 0.0, cos(a));
 }
 mat3 rotX(float a) {
     return mat3(1.0, 0.0, 0.0, 0.0, cos(a), -sin(a), 0.0, sin(a), cos(a));
 }

 void main() {
     float PI = TAU_HALF;

     vec3 basePos = vec3(
         position.x * uPageWidth,
         position.y * uPageHeight,
         position.z * uPageThickness
     );

     vec3 rotationCenter = vec3(-uPageWidth * 0.5, 0.0, 0.0);

     float fromMiddle = aIndex - (uMeshCount - 1.0) * 0.5;

     float yAngle = -PI * 0.5 + uTurn;
     float xAngle = uTilt;

     float boxCenterZ = uPageSpacing * (-fromMiddle);
     float maxZ = uMeshCount * (uPageSpacing + uPageThickness) * 0.5;

     float bow = sin((position.y + 0.5) * 2.0) * uWave;
     float speed = clamp(uSpeedY / uPageWidth * 4.0, -2.0, 2.0);

     float zCorridor = mod(boxCenterZ - uScrollY + maxZ, 2.0 * maxZ) - maxZ
         - bow * speed;

     float focused = step(abs(aIndex - uFocusIndex), 0.5);
     float e = focused * uFocusProgress;
     if (uLiveActive > 0.5 && focused > 0.5) {
         gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
         return;
     }

     float k = mix(1.0, uFocusScale, e);
     vec3 pivot = rotationCenter * (1.0 - e);

     vec3 vertexLocal = basePos * k - pivot;
     vertexLocal.z += zCorridor * (1.0 - e);

     vec3 rotated = rotY(yAngle * (1.0 - e)) * vertexLocal + pivot;

     rotated.z -= uPageWidth * 0.5 * (1.0 - e);
     rotated.x += uPageWidth * 0.5 * (1.0 - e);

     vec3 newPosition = rotX(xAngle * (1.0 - e)) * rotated;
     newPosition.z += uFocusZ * e;

     vec4 modelPosition = modelMatrix * vec4(newPosition, 1.0);
     gl_Position = projectionMatrix * viewMatrix * modelPosition;

     vUv = uv;
     vRect = aRect;
     vAspect = aAspect;
     vOffset = aOffset;
     vIndex = aIndex;
     vDim = uFocusProgress * (1.0 - focused);
 }
`;

export const PAGE_FRAGMENT = `
 uniform sampler2D uAtlas;
 uniform float uPageAspect;

 varying vec2 vUv;
 varying vec4 vRect;
 varying float vAspect;
 varying float vOffset;
 varying float vDim;

 void main() {
     vec2 uv = vUv;
     float s = vAspect / uPageAspect;

     float band = min(s, 1.0 / s);
     float slack = (1.0 - band) * 0.5;
     float slide = clamp(vOffset, -1.0, 1.0) * slack;
     if (s >= 1.0) {
         uv.x = (uv.x - 0.5) * band + 0.5 - slide;
     } else {
         uv.y = (uv.y - 0.5) * band + 0.5 + slide;
     }

     vec2 atlasUv = mix(vRect.xy, vRect.zw, clamp(uv, 0.0, 1.0));
     vec4 color = texture2D(uAtlas, atlasUv);

     gl_FragColor = vec4(color.rgb * mix(1.0, ${CORRIDOR_DIM.toFixed(2)}, vDim), color.a);
 }
`;

export const PICK_FRAGMENT = `
 varying float vIndex;

 void main() {
     gl_FragColor = vec4((vIndex + 1.0) / 255.0, 0.0, 0.0, 1.0);
 }
`;

/** v1.3.49 — shader lapisan video: salinan 1:1 fisika PAGE_VERTEX (gerak,
    lengkungan bow, rumus zCorridor yang sama) supaya video menempel presisi
    pada lembaran sambil meluncur. Dua pembeda: (1) ketebalan ×1.6 supaya
    kedua muka kotak video menonjol ±0.3 ketebalan dari lembaran induk —
    bebas z-fighting dari sisi kiri maupun kanan; (2) sumber warna = video
    texture, bukan atlas. */
export const VIDEO_VERTEX = `
 attribute float aIndex;

 uniform float uPageThickness;
 uniform float uPageWidth;
 uniform float uPageHeight;
 uniform float uMeshCount;
 uniform float uPageSpacing;
 uniform float uScrollY;
 uniform float uSpeedY;
 uniform float uWave;
 uniform float uTilt;
 uniform float uTurn;

 varying vec2 vUv;

 const float TAU_HALF = 3.14159265359;

 mat3 rotY(float a) {
     return mat3(cos(a), 0.0, sin(a), 0.0, 1.0, 0.0, -sin(a), 0.0, cos(a));
 }
 mat3 rotX(float a) {
     return mat3(1.0, 0.0, 0.0, 0.0, cos(a), -sin(a), 0.0, sin(a), cos(a));
 }

 void main() {
     float PI = TAU_HALF;

     vec3 basePos = vec3(
         position.x * uPageWidth,
         position.y * uPageHeight,
         position.z * uPageThickness * 1.6
     );

     vec3 rotationCenter = vec3(-uPageWidth * 0.5, 0.0, 0.0);

     float fromMiddle = aIndex - (uMeshCount - 1.0) * 0.5;

     float yAngle = -PI * 0.5 + uTurn;
     float xAngle = uTilt;

     float boxCenterZ = uPageSpacing * (-fromMiddle);
     float maxZ = uMeshCount * (uPageSpacing + uPageThickness) * 0.5;

     float bow = sin((position.y + 0.5) * 2.0) * uWave;
     float speed = clamp(uSpeedY / uPageWidth * 4.0, -2.0, 2.0);

     float zCorridor = mod(boxCenterZ - uScrollY + maxZ, 2.0 * maxZ) - maxZ
         - bow * speed;

     vec3 vertexLocal = basePos - rotationCenter;
     vertexLocal.z += zCorridor;

     vec3 rotated = rotY(yAngle) * vertexLocal + rotationCenter;

     rotated.z -= uPageWidth * 0.5;
     rotated.x += uPageWidth * 0.5;

     vec3 newPosition = rotX(xAngle) * rotated;

     vec4 modelPosition = modelMatrix * vec4(newPosition, 1.0);
     gl_Position = projectionMatrix * viewMatrix * modelPosition;

     vUv = uv;
 }
`;

export const VIDEO_FRAGMENT = `
 uniform sampler2D uVideoTex;
 uniform float uPageAspect;
 uniform float uVideoAspect;

 varying vec2 vUv;

 void main() {
     vec2 uv = vUv;
     float s = uVideoAspect / uPageAspect;
     float band = min(s, 1.0 / s);
     if (s >= 1.0) {
         uv.x = (uv.x - 0.5) * band + 0.5;
     } else {
         uv.y = (uv.y - 0.5) * band + 0.5;
     }
     vec4 color = texture2D(uVideoTex, clamp(uv, 0.0, 1.0));
     gl_FragColor = vec4(color.rgb, 1.0);
 }
`;
