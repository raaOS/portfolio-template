'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { MagazineBlock } from '@/types/magazine';
import {
  computeResizeBox,
  computeSnapPosition,
  type BlockBox,
  type ResizeHandle,
  type SnapGuide,
} from '../snapGuides';

interface DragSession {
  mode: 'move' | 'resize';
  blockId: string;
  handle?: ResizeHandle;
  startClientX: number;
  startClientY: number;
  startBox: BlockBox;
  blockType: MagazineBlock['type'];
  keepAspectOnShift: boolean;
  otherBlocks: MagazineBlock[];
  moved: boolean;
  latestBox: BlockBox;
  pointerId: number;
  target: HTMLElement | null;
}

interface UseBlockDragOptions {
  zoom: number;
  onPreview: (blockId: string, box: BlockBox, guides: SnapGuide[]) => void;
  onCommit: (blockId: string, box: BlockBox) => void;
  onCancel?: () => void;
}

export function useBlockDrag({ zoom, onPreview, onCommit, onCancel }: UseBlockDragOptions) {
  const sessionRef = useRef<DragSession | null>(null);
  const rafRef = useRef<number | null>(null);
  const pendingEventRef = useRef<{ clientX: number; clientY: number; shiftKey: boolean } | null>(
    null
  );
  const [activeBlockId, setActiveBlockId] = useState<string | null>(null);

  const flushPending = useCallback(() => {
    rafRef.current = null;
    const session = sessionRef.current;
    const evt = pendingEventRef.current;
    if (!session || !evt) return;

    const safeZoom = zoom > 0 ? zoom : 1;
    const dx = (evt.clientX - session.startClientX) / safeZoom;
    const dy = (evt.clientY - session.startClientY) / safeZoom;

    if (!session.moved && Math.hypot(evt.clientX - session.startClientX, evt.clientY - session.startClientY) < 2) {
      return;
    }
    session.moved = true;

    if (session.mode === 'move') {
      const snapped = computeSnapPosition({
        x: session.startBox.x + dx,
        y: session.startBox.y + dy,
        w: session.startBox.w,
        h: session.startBox.h,
        otherBlocks: session.otherBlocks,
      });
      const box = {
        x: snapped.x,
        y: snapped.y,
        w: session.startBox.w,
        h: session.startBox.h,
      };
      session.latestBox = box;
      onPreview(session.blockId, box, snapped.guides);
    } else if (session.handle) {
      const resized = computeResizeBox({
        handle: session.handle,
        startBox: session.startBox,
        dx,
        dy,
        keepAspect: evt.shiftKey || (session.keepAspectOnShift && evt.shiftKey),
        blockType: session.blockType,
        otherBlocks: session.otherBlocks,
      });
      session.latestBox = resized.box;
      onPreview(session.blockId, resized.box, resized.guides);
    }
  }, [onPreview, zoom]);

  const stopSession = useCallback(
    (commit: boolean) => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      const session = sessionRef.current;
      sessionRef.current = null;
      pendingEventRef.current = null;
      setActiveBlockId(null);

      if (!session) return;
      try {
        if (session.target?.hasPointerCapture?.(session.pointerId)) {
          session.target.releasePointerCapture(session.pointerId);
        }
      } catch {
        // Ignore if element unmounted
      }

      if (commit && session.moved) {
        onCommit(session.blockId, session.latestBox);
      } else {
        onCancel?.();
      }
    },
    [onCancel, onCommit]
  );

  useEffect(() => {
    const handlePointerMove = (event: PointerEvent) => {
      const session = sessionRef.current;
      if (!session || event.pointerId !== session.pointerId) return;
      pendingEventRef.current = {
        clientX: event.clientX,
        clientY: event.clientY,
        shiftKey: event.shiftKey,
      };
      if (rafRef.current === null) {
        rafRef.current = requestAnimationFrame(flushPending);
      }
    };

    const handlePointerUp = (event: PointerEvent) => {
      const session = sessionRef.current;
      if (!session || event.pointerId !== session.pointerId) return;
      if (pendingEventRef.current) {
        flushPending();
      }
      stopSession(true);
    };

    const handlePointerCancel = (event: PointerEvent) => {
      const session = sessionRef.current;
      if (!session || event.pointerId !== session.pointerId) return;
      stopSession(false);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerCancel);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerCancel);
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, [flushPending, stopSession]);

  const startMove = useCallback(
    (
      event: React.PointerEvent<HTMLElement>,
      block: MagazineBlock,
      otherBlocks: MagazineBlock[]
    ) => {
      if (event.button !== 0) return;
      event.stopPropagation();
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        // jsdom fallback
      }
      const startBox = { x: block.x, y: block.y, w: block.w, h: block.h };
      sessionRef.current = {
        mode: 'move',
        blockId: block.id,
        startClientX: event.clientX,
        startClientY: event.clientY,
        startBox,
        blockType: block.type,
        keepAspectOnShift: false,
        otherBlocks,
        moved: false,
        latestBox: startBox,
        pointerId: event.pointerId,
        target: event.currentTarget,
      };
      setActiveBlockId(block.id);
    },
    []
  );

  const startResize = useCallback(
    (
      event: React.PointerEvent<HTMLElement>,
      block: MagazineBlock,
      handle: ResizeHandle,
      otherBlocks: MagazineBlock[]
    ) => {
      if (event.button !== 0) return;
      event.stopPropagation();
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        // jsdom fallback
      }
      const startBox = { x: block.x, y: block.y, w: block.w, h: block.h };
      sessionRef.current = {
        mode: 'resize',
        blockId: block.id,
        handle,
        startClientX: event.clientX,
        startClientY: event.clientY,
        startBox,
        blockType: block.type,
        keepAspectOnShift: block.type === 'image',
        otherBlocks,
        moved: false,
        latestBox: startBox,
        pointerId: event.pointerId,
        target: event.currentTarget,
      };
      setActiveBlockId(block.id);
    },
    []
  );

  return {
    activeBlockId,
    startMove,
    startResize,
  };
}
