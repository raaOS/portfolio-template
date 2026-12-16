'use client';

import React, { useEffect, useState } from 'react';
import { CANVAS_WORLD_BOUNDS, type CanvasWorldBounds } from '@/lib/infinite-canvas/layout';

interface MiniMapProject {
  id: string;
  title: string;
  x: number;
  y: number;
}

interface CanvasMiniMapProps {
  projects: MiniMapProject[];
  offset: { x: number; y: number };
  zoom: number;
  bounds?: CanvasWorldBounds;
  onJump: (x: number, y: number) => void;
}

const MAP_WIDTH = 144;
const MAP_HEIGHT = 96;

/**
 * CanvasMiniMap — peta ringkas posisi karya + kotak viewport.
 * Setiap titik adalah <button> agar bisa dicapai keyboard dan tidak bergantung hover.
 */
export function CanvasMiniMap({
  projects,
  offset,
  zoom,
  bounds = CANVAS_WORLD_BOUNDS,
  onJump,
}: CanvasMiniMapProps) {
  const [viewport, setViewport] = useState({ width: 0, height: 0 });

  useEffect(() => {
    const measure = () => setViewport({ width: window.innerWidth, height: window.innerHeight });
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);

  const toMapX = (x: number) =>
    ((x - bounds.minX) / Math.max(1, bounds.maxX - bounds.minX)) * MAP_WIDTH;
  const toMapY = (y: number) =>
    ((y - bounds.minY) / Math.max(1, bounds.maxY - bounds.minY)) * MAP_HEIGHT;

  if (projects.length === 0 || viewport.width === 0) return null;

  const halfW = viewport.width / (2 * zoom);
  const halfH = viewport.height / (2 * zoom);
  const centerX = -offset.x / zoom;
  const centerY = -offset.y / zoom;

  const clamp = (value: number, min: number, max: number) =>
    Math.min(max, Math.max(min, value));

  const rectLeft = clamp(toMapX(centerX - halfW), 0, MAP_WIDTH);
  const rectRight = clamp(toMapX(centerX + halfW), 0, MAP_WIDTH);
  const rectTop = clamp(toMapY(centerY - halfH), 0, MAP_HEIGHT);
  const rectBottom = clamp(toMapY(centerY + halfH), 0, MAP_HEIGHT);

  return (
    <div
      role="group"
      aria-label="Peta mini kanvas"
      className="fixed bottom-32 right-3 z-20 rounded-lg border border-neutral-200/80 bg-white/90 p-1.5 shadow-sm backdrop-blur-md sm:bottom-6 sm:right-6 dark:border-white/10 dark:bg-neutral-900/90"
    >
      <div className="relative" style={{ width: MAP_WIDTH, height: MAP_HEIGHT }}>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute rounded-[3px] border border-neutral-900/40 bg-neutral-900/5 dark:border-white/40 dark:bg-white/10"
          style={{
            left: rectLeft,
            top: rectTop,
            width: Math.max(6, rectRight - rectLeft),
            height: Math.max(6, rectBottom - rectTop),
          }}
        />

        {projects.map((project) => (
          <button
            key={project.id}
            type="button"
            onClick={() => onJump(project.x, project.y)}
            aria-label={`Lompat ke ${project.title}`}
            className="group absolute h-6 w-6 min-h-0 min-w-0 -translate-x-1/2 -translate-y-1/2 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 dark:focus-visible:ring-white"
            style={{ left: toMapX(project.x), top: toMapY(project.y) }}
          >
            <span
              className="absolute left-1/2 top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-neutral-400 transition-colors group-hover:bg-neutral-900 dark:bg-neutral-500 dark:group-hover:bg-white"
              aria-hidden="true"
            />
          </button>
        ))}
      </div>
    </div>
  );
}
