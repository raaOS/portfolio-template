import {
  MAGAZINE_MARGIN,
  MAGAZINE_MIN_BLOCK_SIZE,
  MAGAZINE_PAGE_HEIGHT,
  MAGAZINE_PAGE_WIDTH,
  type MagazineBlock,
  type MagazineBlockType,
} from '@/types/magazine';

export const SNAP_THRESHOLD = 6;
export const EDITOR_MIN_BLOCK_SIZE = 24;

export interface BlockBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type ResizeHandle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

export interface SnapGuide {
  axis: 'x' | 'y';
  pos: number;
  from: number;
  to: number;
}

interface TargetCandidate {
  pos: number;
  from: number;
  to: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function minDimensionsFor(type?: MagazineBlockType): { minW: number; minH: number } {
  if (type === 'divider') {
    return { minW: MAGAZINE_MIN_BLOCK_SIZE, minH: MAGAZINE_MIN_BLOCK_SIZE };
  }
  return { minW: EDITOR_MIN_BLOCK_SIZE, minH: EDITOR_MIN_BLOCK_SIZE };
}

function buildXTargets(otherBlocks: MagazineBlock[]): TargetCandidate[] {
  const targets: TargetCandidate[] = [
    { pos: 0, from: 0, to: MAGAZINE_PAGE_HEIGHT },
    { pos: MAGAZINE_MARGIN, from: 0, to: MAGAZINE_PAGE_HEIGHT },
    { pos: MAGAZINE_PAGE_WIDTH / 2, from: 0, to: MAGAZINE_PAGE_HEIGHT },
    { pos: MAGAZINE_PAGE_WIDTH - MAGAZINE_MARGIN, from: 0, to: MAGAZINE_PAGE_HEIGHT },
    { pos: MAGAZINE_PAGE_WIDTH, from: 0, to: MAGAZINE_PAGE_HEIGHT },
  ];

  for (const b of otherBlocks) {
    targets.push(
      { pos: b.x, from: b.y, to: b.y + b.h },
      { pos: b.x + b.w / 2, from: b.y, to: b.y + b.h },
      { pos: b.x + b.w, from: b.y, to: b.y + b.h }
    );
  }
  return targets;
}

function buildYTargets(otherBlocks: MagazineBlock[]): TargetCandidate[] {
  const targets: TargetCandidate[] = [
    { pos: 0, from: 0, to: MAGAZINE_PAGE_WIDTH },
    { pos: MAGAZINE_MARGIN, from: 0, to: MAGAZINE_PAGE_WIDTH },
    { pos: MAGAZINE_PAGE_HEIGHT / 2, from: 0, to: MAGAZINE_PAGE_WIDTH },
    { pos: MAGAZINE_PAGE_HEIGHT - MAGAZINE_MARGIN, from: 0, to: MAGAZINE_PAGE_WIDTH },
    { pos: MAGAZINE_PAGE_HEIGHT, from: 0, to: MAGAZINE_PAGE_WIDTH },
  ];

  for (const b of otherBlocks) {
    targets.push(
      { pos: b.y, from: b.x, to: b.x + b.w },
      { pos: b.y + b.h / 2, from: b.x, to: b.x + b.w },
      { pos: b.y + b.h, from: b.x, to: b.x + b.w }
    );
  }
  return targets;
}

function findBestSnap(
  anchors: Array<{ value: number; offset: number }>,
  targets: TargetCandidate[],
  spanStart: number,
  spanEnd: number,
  axis: 'x' | 'y'
): { delta: number; guide: SnapGuide | null } {
  let bestDist = SNAP_THRESHOLD + 1;
  let bestDelta = 0;
  let bestTarget: TargetCandidate | null = null;

  for (const anchor of anchors) {
    for (const target of targets) {
      const dist = Math.abs(target.pos - anchor.value);
      if (dist <= SNAP_THRESHOLD && dist < bestDist) {
        bestDist = dist;
        bestDelta = target.pos - anchor.value;
        bestTarget = target;
      }
    }
  }

  if (!bestTarget) {
    return { delta: 0, guide: null };
  }

  return {
    delta: bestDelta,
    guide: {
      axis,
      pos: Math.round(bestTarget.pos),
      from: Math.min(spanStart, bestTarget.from),
      to: Math.max(spanEnd, bestTarget.to),
    },
  };
}

/**
 * Hitung posisi baru dengan smart guides terhadap margin (68 px), tengah
 * halaman, dan tepi/tengah blok lain (threshold ±6 px).
 */
export function computeSnapPosition(params: {
  x: number;
  y: number;
  w: number;
  h: number;
  otherBlocks: MagazineBlock[];
}): { x: number; y: number; guides: SnapGuide[] } {
  const { w, h, otherBlocks } = params;
  const clampedX = clamp(params.x, 0, MAGAZINE_PAGE_WIDTH - w);
  const clampedY = clamp(params.y, 0, MAGAZINE_PAGE_HEIGHT - h);

  const xSnap = findBestSnap(
    [
      { value: clampedX, offset: 0 },
      { value: clampedX + w / 2, offset: w / 2 },
      { value: clampedX + w, offset: w },
    ],
    buildXTargets(otherBlocks),
    clampedY,
    clampedY + h,
    'x'
  );

  const ySnap = findBestSnap(
    [
      { value: clampedY, offset: 0 },
      { value: clampedY + h / 2, offset: h / 2 },
      { value: clampedY + h, offset: h },
    ],
    buildYTargets(otherBlocks),
    clampedX,
    clampedX + w,
    'y'
  );

  const nextX = Math.round(clamp(clampedX + xSnap.delta, 0, MAGAZINE_PAGE_WIDTH - w));
  const nextY = Math.round(clamp(clampedY + ySnap.delta, 0, MAGAZINE_PAGE_HEIGHT - h));

  const guides: SnapGuide[] = [];
  if (xSnap.guide) guides.push(xSnap.guide);
  if (ySnap.guide) guides.push(ySnap.guide);

  return { x: nextX, y: nextY, guides };
}

/**
 * Hitung kotak resize untuk 8 handle dengan clamp halaman, ukuran minimum,
 * opsional kunci rasio (`Shift`), dan smart snap di tepi yang ditarik.
 */
export function computeResizeBox(params: {
  handle: ResizeHandle;
  startBox: BlockBox;
  dx: number;
  dy: number;
  keepAspect?: boolean;
  blockType?: MagazineBlockType;
  otherBlocks?: MagazineBlock[];
}): { box: BlockBox; guides: SnapGuide[] } {
  const { handle, startBox, dx, dy, keepAspect = false, blockType, otherBlocks = [] } = params;
  const { minW, minH } = minDimensionsFor(blockType);
  const aspect = startBox.h > 0 ? startBox.w / startBox.h : 1;

  let left = startBox.x;
  let top = startBox.y;
  let right = startBox.x + startBox.w;
  let bottom = startBox.y + startBox.h;

  const movesLeft = handle.includes('w');
  const movesRight = handle.includes('e');
  const movesTop = handle.includes('n');
  const movesBottom = handle.includes('s');

  if (movesLeft) {
    left = clamp(startBox.x + dx, 0, right - minW);
  }
  if (movesRight) {
    right = clamp(startBox.x + startBox.w + dx, left + minW, MAGAZINE_PAGE_WIDTH);
  }
  if (movesTop) {
    top = clamp(startBox.y + dy, 0, bottom - minH);
  }
  if (movesBottom) {
    bottom = clamp(startBox.y + startBox.h + dy, top + minH, MAGAZINE_PAGE_HEIGHT);
  }

  const guides: SnapGuide[] = [];

  // Smart snap hanya pada tepi yang sedang aktif ditarik (saat tidak lock aspect)
  if (!keepAspect && otherBlocks.length >= 0) {
    if (movesLeft || movesRight) {
      const edge = movesLeft ? left : right;
      const snap = findBestSnap(
        [{ value: edge, offset: 0 }],
        buildXTargets(otherBlocks),
        top,
        bottom,
        'x'
      );
      if (snap.guide) {
        if (movesLeft) {
          const snapped = clamp(left + snap.delta, 0, right - minW);
          if (Math.abs(snapped - (left + snap.delta)) < 0.5) {
            left = snapped;
            guides.push(snap.guide);
          }
        } else {
          const snapped = clamp(right + snap.delta, left + minW, MAGAZINE_PAGE_WIDTH);
          if (Math.abs(snapped - (right + snap.delta)) < 0.5) {
            right = snapped;
            guides.push(snap.guide);
          }
        }
      }
    }
    if (movesTop || movesBottom) {
      const edge = movesTop ? top : bottom;
      const snap = findBestSnap(
        [{ value: edge, offset: 0 }],
        buildYTargets(otherBlocks),
        left,
        right,
        'y'
      );
      if (snap.guide) {
        if (movesTop) {
          const snapped = clamp(top + snap.delta, 0, bottom - minH);
          if (Math.abs(snapped - (top + snap.delta)) < 0.5) {
            top = snapped;
            guides.push(snap.guide);
          }
        } else {
          const snapped = clamp(bottom + snap.delta, top + minH, MAGAZINE_PAGE_HEIGHT);
          if (Math.abs(snapped - (bottom + snap.delta)) < 0.5) {
            bottom = snapped;
            guides.push(snap.guide);
          }
        }
      }
    }
  }

  if (keepAspect && aspect > 0) {
    const isCorner = (movesLeft || movesRight) && (movesTop || movesBottom);
    const rawW = right - left;
    const rawH = bottom - top;

    if (isCorner || movesLeft || movesRight) {
      let targetW = rawW;
      let targetH = targetW / aspect;

      if (targetH < minH) {
        targetH = minH;
        targetW = targetH * aspect;
      }

      const maxW = movesLeft ? right : MAGAZINE_PAGE_WIDTH - left;
      const maxH = movesTop ? bottom : MAGAZINE_PAGE_HEIGHT - top;
      if (targetW > maxW) {
        targetW = maxW;
        targetH = targetW / aspect;
      }
      if (targetH > maxH) {
        targetH = maxH;
        targetW = targetH * aspect;
      }

      if (movesLeft) left = right - targetW;
      else right = left + targetW;

      if (movesTop) top = bottom - targetH;
      else bottom = top + targetH;
    } else if (movesTop || movesBottom) {
      let targetH = rawH;
      let targetW = targetH * aspect;
      if (targetW < minW) {
        targetW = minW;
        targetH = targetW / aspect;
      }
      const maxW = MAGAZINE_PAGE_WIDTH - left;
      if (targetW > maxW) {
        targetW = maxW;
        targetH = targetW / aspect;
      }
      right = left + targetW;
      if (movesTop) top = bottom - targetH;
      else bottom = top + targetH;
    }
  }

  const x = Math.round(clamp(left, 0, MAGAZINE_PAGE_WIDTH - minW));
  const y = Math.round(clamp(top, 0, MAGAZINE_PAGE_HEIGHT - minH));
  const w = Math.round(clamp(right - x, minW, MAGAZINE_PAGE_WIDTH - x));
  const h = Math.round(clamp(bottom - y, minH, MAGAZINE_PAGE_HEIGHT - y));

  return {
    box: { x, y, w, h },
    guides,
  };
}

export interface DistanceGuide {
  axis: 'x' | 'y';
  /** Posisi pada sumbu tegak lurus (y untuk garis horizontal 'x', x untuk garis vertikal 'y'). */
  crossPos: number;
  from: number;
  to: number;
  distance: number;
}

export function boxesIntersect(a: BlockBox, b: BlockBox): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

/**
 * Hitung garis ukur jarak (`Alt + Hover` ala Framer/Figma) dari blok terpilih
 * ke blok lain atau ke 4 tepi halaman (744x1024).
 */
export function computeDistanceGuides(
  source: BlockBox,
  target: BlockBox | 'page'
): DistanceGuide[] {
  const sLeft = source.x;
  const sRight = source.x + source.w;
  const sTop = source.y;
  const sBottom = source.y + source.h;
  const sMidX = Math.round(source.x + source.w / 2);
  const sMidY = Math.round(source.y + source.h / 2);

  if (target === 'page') {
    const result: DistanceGuide[] = [];
    if (sLeft > 0) {
      result.push({ axis: 'x', crossPos: sMidY, from: 0, to: sLeft, distance: Math.round(sLeft) });
    }
    if (MAGAZINE_PAGE_WIDTH - sRight > 0) {
      result.push({
        axis: 'x',
        crossPos: sMidY,
        from: sRight,
        to: MAGAZINE_PAGE_WIDTH,
        distance: Math.round(MAGAZINE_PAGE_WIDTH - sRight),
      });
    }
    if (sTop > 0) {
      result.push({ axis: 'y', crossPos: sMidX, from: 0, to: sTop, distance: Math.round(sTop) });
    }
    if (MAGAZINE_PAGE_HEIGHT - sBottom > 0) {
      result.push({
        axis: 'y',
        crossPos: sMidX,
        from: sBottom,
        to: MAGAZINE_PAGE_HEIGHT,
        distance: Math.round(MAGAZINE_PAGE_HEIGHT - sBottom),
      });
    }
    return result;
  }

  const tLeft = target.x;
  const tRight = target.x + target.w;
  const tTop = target.y;
  const tBottom = target.y + target.h;

  const guides: DistanceGuide[] = [];

  // Jarak horizontal bila tidak tumpang tindih di sumbu X
  const overlapYStart = Math.max(sTop, tTop);
  const overlapYEnd = Math.min(sBottom, tBottom);
  const crossY =
    overlapYEnd > overlapYStart ? Math.round((overlapYStart + overlapYEnd) / 2) : sMidY;

  if (sRight < tLeft) {
    guides.push({
      axis: 'x',
      crossPos: crossY,
      from: sRight,
      to: tLeft,
      distance: Math.round(tLeft - sRight),
    });
  } else if (tRight < sLeft) {
    guides.push({
      axis: 'x',
      crossPos: crossY,
      from: tRight,
      to: sLeft,
      distance: Math.round(sLeft - tRight),
    });
  }

  // Jarak vertikal bila tidak tumpang tindih di sumbu Y
  const overlapXStart = Math.max(sLeft, tLeft);
  const overlapXEnd = Math.min(sRight, tRight);
  const crossX =
    overlapXEnd > overlapXStart ? Math.round((overlapXStart + overlapXEnd) / 2) : sMidX;

  if (sBottom < tTop) {
    guides.push({
      axis: 'y',
      crossPos: crossX,
      from: sBottom,
      to: tTop,
      distance: Math.round(tTop - sBottom),
    });
  } else if (tBottom < sTop) {
    guides.push({
      axis: 'y',
      crossPos: crossX,
      from: tBottom,
      to: sTop,
      distance: Math.round(sTop - tBottom),
    });
  }

  return guides;
}
