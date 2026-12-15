import type { AboutData } from '@/types/about';
import type { InfiniteCanvasDoc, CanvasCardDoc } from './types';
import { createScatteredLayout, normalizeDefaultZoom, clampCanvasPosition, normalizeAngle } from './layout';
import { isCardAttachmentStyle } from './attachments';

interface ProjectRef {
  id: string;
  status?: string;
}

function buildCards(projects: ProjectRef[], about?: AboutData | null): CanvasCardDoc[] {
  const selected = projects.slice(0, 10);
  const fallback = createScatteredLayout(Math.max(1, selected.length));
  const legacyPositions = about?.desktopPreferences?.iconPositions || {};

  return selected.map((project, index) => {
    const slot = fallback[index] || fallback[0];
    const legacy = legacyPositions[`canvas-${project.id}`];

    const legacyX =
      legacy && typeof legacy.x === 'number' && Number.isFinite(legacy.x) ? legacy.x : null;
    const legacyY =
      legacy && typeof legacy.y === 'number' && Number.isFinite(legacy.y) ? legacy.y : null;
    const position = clampCanvasPosition(
      legacyX ?? slot.offsetX,
      legacyY ?? slot.offsetY
    );

    const legacyRotate =
      legacy && typeof legacy.rotate === 'number' && Number.isFinite(legacy.rotate)
        ? legacy.rotate
        : null;
    const rotate = legacyRotate !== null ? normalizeAngle(legacyRotate) : slot.rotate;

    return {
      projectId: project.id,
      x: position.x,
      y: position.y,
      rotate,
      ...(isCardAttachmentStyle(legacy?.attachment)
        ? { attachment: legacy.attachment }
        : {}),
    };
  });
}

/** Impor data lama (posisi/rotasi/tempelan/zoom) yang masih valid. */
export function buildMigratedCanvasDoc(
  projects: ProjectRef[],
  about?: AboutData | null
): InfiniteCanvasDoc {
  return {
    cards: buildCards(projects, about),
    initialZoom: normalizeDefaultZoom(about?.infiniteCanvasConfig?.initialZoom),
    gridStyle: 'dots',
  };
}

/** Formasi kanonis baru tanpa data lama. */
export function buildScaffoldCanvasDoc(projects: ProjectRef[]): InfiniteCanvasDoc {
  return {
    cards: buildCards(projects, null),
    initialZoom: normalizeDefaultZoom(undefined),
    gridStyle: 'dots',
  };
}
