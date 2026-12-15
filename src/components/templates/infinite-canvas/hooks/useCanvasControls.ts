'use client';

import { useState, useCallback, useEffect, useRef } from 'react';
import {
  clampCameraOffset,
  clampNumber,
  type CanvasWorldBounds,
} from '@/lib/infinite-canvas/layout';

interface CanvasOffset {
  x: number;
  y: number;
}

interface UseCanvasControlsOptions {
  minZoom?: number;
  maxZoom?: number;
  zoomStep?: number;
  initialZoom?: number;
  /** Bila diisi, kamera tidak bisa keluar dari ruang kerja ini. */
  bounds?: CanvasWorldBounds;
}

interface UseCanvasControlsReturn {
  zoom: number;
  offset: CanvasOffset;
  isDragging: boolean;
  hasDragged: boolean;
  handleWheel: (e: WheelEvent | React.WheelEvent) => void;
  handlePointerDown: (e: React.PointerEvent) => void;
  handlePointerMove: (e: React.PointerEvent) => void;
  handlePointerUp: () => void;
  resetCamera: () => void;
  zoomIn: () => void;
  zoomOut: () => void;
  /** Set zoom langsung (dipakai admin saat mengatur zoom awal). */
  setCameraZoom: (zoom: number) => void;
  panTo: (x: number, y: number, targetZoom?: number) => void;
}

/**
 * Hook untuk mengontrol canvas: drag (pointer), zoom (wheel), dan smooth panTo.
 */
export function useCanvasControls(
  options: UseCanvasControlsOptions = {}
): UseCanvasControlsReturn {
  const {
    minZoom = 0.3,
    maxZoom = 3,
    zoomStep = 0.1,
    initialZoom = 1,
    bounds,
  } = options;

  const [zoom, setZoom] = useState(initialZoom);
  const [offset, setOffset] = useState<CanvasOffset>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [hasDragged, setHasDragged] = useState(false);

  const dragStart = useRef<CanvasOffset>({ x: 0, y: 0 });
  const offsetStart = useRef<CanvasOffset>({ x: 0, y: 0 });
  const animFrameRef = useRef<number | null>(null);

  const stopAnimation = useCallback(() => {
    if (animFrameRef.current !== null) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
  }, []);

  useEffect(() => stopAnimation, [stopAnimation]);

  const clampOffset = useCallback(
    (next: CanvasOffset, targetZoom: number) =>
      bounds ? clampCameraOffset(next, targetZoom, bounds) : next,
    [bounds]
  );

  const handleWheel = useCallback(
    (e: WheelEvent | React.WheelEvent) => {
      if (e.cancelable) {
        e.preventDefault();
      }
      stopAnimation();
      const delta = e.deltaY > 0 ? -zoomStep : zoomStep;
      const nextZoom = clampNumber(zoom + delta, minZoom, maxZoom);
      setZoom(nextZoom);
      setOffset((prev) => clampOffset(prev, nextZoom));
    },
    [zoom, minZoom, maxZoom, zoomStep, stopAnimation, clampOffset]
  );

  const handlePointerDown = useCallback(
    (e: React.PointerEvent) => {
      if (e.button !== 0) return;
      stopAnimation();
      setIsDragging(true);
      setHasDragged(false);
      dragStart.current = { x: e.clientX, y: e.clientY };
      offsetStart.current = { ...offset };
      try {
        (e.target as Element)?.setPointerCapture?.(e.pointerId);
      } catch {
        // Ignore if pointer capture is unsupported or pointer already ended
      }
    },
    [offset, stopAnimation]
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (!isDragging) return;
      const dx = e.clientX - dragStart.current.x;
      const dy = e.clientY - dragStart.current.y;
      if (Math.hypot(dx, dy) > 5) {
        setHasDragged(true);
      }
      setOffset(
        clampOffset(
          {
            x: offsetStart.current.x + dx,
            y: offsetStart.current.y + dy,
          },
          zoom
        )
      );
    },
    [isDragging, clampOffset, zoom]
  );

  const handlePointerUp = useCallback(() => {
    setIsDragging(false);
  }, []);

  const panTo = useCallback(
    (targetCanvasX: number, targetCanvasY: number, targetZoom?: number) => {
      stopAnimation();
      const finalZoom = targetZoom !== undefined ? targetZoom : zoom;
      const startZoom = zoom;
      const startOffset = { ...offset };
      // Canvas transform is: translate(offset.x, offset.y) scale(zoom)
      // To bring canvas coordinate (targetCanvasX, targetCanvasY) to the center (0, 0):
      const targetOffset = clampOffset(
        {
          x: -targetCanvasX * finalZoom,
          y: -targetCanvasY * finalZoom,
        },
        finalZoom
      );

      const duration = 750; // ms
      const startTime = performance.now();

      const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

      const animate = (currentTime: number) => {
        const elapsed = currentTime - startTime;
        const progress = Math.min(elapsed / duration, 1);
        const eased = easeOutCubic(progress);

        setOffset({
          x: startOffset.x + (targetOffset.x - startOffset.x) * eased,
          y: startOffset.y + (targetOffset.y - startOffset.y) * eased,
        });

        if (targetZoom !== undefined) {
          setZoom(startZoom + (finalZoom - startZoom) * eased);
        }

        if (progress < 1) {
          animFrameRef.current = requestAnimationFrame(animate);
        } else {
          animFrameRef.current = null;
        }
      };

      animFrameRef.current = requestAnimationFrame(animate);
    },
    [offset, zoom, stopAnimation, clampOffset]
  );

  const resetCamera = useCallback(() => {
    panTo(0, 0, initialZoom);
  }, [initialZoom, panTo]);

  const setCameraZoom = useCallback(
    (nextZoom: number) => {
      stopAnimation();
      const clamped = clampNumber(nextZoom, minZoom, maxZoom);
      setZoom(clamped);
      setOffset((prev) => clampOffset(prev, clamped));
    },
    [minZoom, maxZoom, stopAnimation, clampOffset]
  );

  const zoomIn = useCallback(() => {
    stopAnimation();
    const nextZoom = clampNumber(zoom + zoomStep, minZoom, maxZoom);
    setZoom(nextZoom);
    setOffset((prev) => clampOffset(prev, nextZoom));
  }, [zoom, minZoom, maxZoom, zoomStep, stopAnimation, clampOffset]);

  const zoomOut = useCallback(() => {
    stopAnimation();
    const nextZoom = clampNumber(zoom - zoomStep, minZoom, maxZoom);
    setZoom(nextZoom);
    setOffset((prev) => clampOffset(prev, nextZoom));
  }, [zoom, minZoom, maxZoom, zoomStep, stopAnimation, clampOffset]);

  return {
    zoom,
    offset,
    isDragging,
    hasDragged,
    handleWheel,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
    resetCamera,
    zoomIn,
    zoomOut,
    setCameraZoom,
    panTo,
  };
}
