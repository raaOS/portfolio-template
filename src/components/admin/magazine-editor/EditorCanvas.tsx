'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignHorizontalDistributeCenter,
  AlignStartHorizontal,
  AlignStartVertical,
  AlignVerticalDistributeCenter,
  Layers,
  Trash2,
} from 'lucide-react';
import MagazineSheet from '@/components/templates/leafthrough/MagazineSheet';
import '@/components/templates/leafthrough/leafthrough.css';
import type { BlockAlignMode } from '@/lib/magazine/editorOps';
import {
  MAGAZINE_MARGIN,
  MAGAZINE_MAX_TEXT_LENGTH,
  MAGAZINE_PAGE_HEIGHT,
  MAGAZINE_PAGE_WIDTH,
  type MagazineBlock,
  type MagazineContactBinding,
  type MagazineMaster,
  type MagazinePage,
  type MagazineProjectBinding,
  type MagazineStackDirection,
  type MagazineTheme,
} from '@/types/magazine';
import { useBlockDrag } from './hooks/useBlockDrag';
import {
  boxesIntersect,
  computeDistanceGuides,
  type BlockBox,
  type DistanceGuide,
  type ResizeHandle,
  type SnapGuide,
} from './snapGuides';

interface EditorCanvasProps {
  page: MagazinePage;
  pageNumber: number;
  zoom: number;
  showGuides: boolean;
  theme?: MagazineTheme;
  master?: MagazineMaster;
  animateEffects?: boolean;
  effectReplayKey?: number;
  selectedBlockId: string | null;
  selectedBlockIds?: string[];
  projectMap: Record<string, MagazineProjectBinding>;
  contact?: MagazineContactBinding;
  onSelectBlock: (blockId: string | null) => void;
  onSelectBlocks?: (blockIds: string[]) => void;
  onPreviewBlockBox: (blockId: string, box: BlockBox) => void;
  onCommitBlockBox: (blockId: string, box: BlockBox) => void;
  onCancelBlockBox: () => void;
  onPreviewMultiMove?: (blockIds: string[], dx: number, dy: number) => void;
  onCommitMultiMove?: (blockIds: string[], dx: number, dy: number) => void;
  onCommitText: (blockId: string, text: string) => void;
  onAlignBlocks?: (mode: BlockAlignMode) => void;
  onDistributeBlocks?: (axis: 'horizontal' | 'vertical') => void;
  onCreateStack?: (direction: MagazineStackDirection) => void;
  onDeleteSelected?: () => void;
}

const HANDLES: Array<{
  id: ResizeHandle;
  style: React.CSSProperties;
  cursor: string;
}> = [
  { id: 'nw', cursor: 'nwse-resize', style: { left: -5, top: -5 } },
  { id: 'n', cursor: 'ns-resize', style: { left: '50%', top: -5, transform: 'translateX(-50%)' } },
  { id: 'ne', cursor: 'nesw-resize', style: { right: -5, top: -5 } },
  { id: 'e', cursor: 'ew-resize', style: { right: -5, top: '50%', transform: 'translateY(-50%)' } },
  { id: 'se', cursor: 'nwse-resize', style: { right: -5, bottom: -5 } },
  { id: 's', cursor: 'ns-resize', style: { left: '50%', bottom: -5, transform: 'translateX(-50%)' } },
  { id: 'sw', cursor: 'nesw-resize', style: { left: -5, bottom: -5 } },
  { id: 'w', cursor: 'ew-resize', style: { left: -5, top: '50%', transform: 'translateY(-50%)' } },
];

const TEXT_EDITABLE_TYPES = new Set<MagazineBlock['type']>(['text', 'heading', 'quote']);

function clampToPage(val: number, max: number): number {
  return Math.min(max, Math.max(0, val));
}

export default function EditorCanvas({
  page,
  pageNumber,
  zoom,
  showGuides,
  theme,
  master,
  animateEffects = false,
  effectReplayKey = 0,
  selectedBlockId,
  selectedBlockIds,
  projectMap,
  contact,
  onSelectBlock,
  onSelectBlocks,
  onPreviewBlockBox,
  onCommitBlockBox,
  onCancelBlockBox,
  onPreviewMultiMove,
  onCommitMultiMove,
  onCommitText,
  onAlignBlocks,
  onDistributeBlocks,
  onCreateStack,
  onDeleteSelected,
}: EditorCanvasProps) {
  const [guides, setGuides] = useState<SnapGuide[]>([]);
  const [editingBlockId, setEditingBlockId] = useState<string | null>(null);
  const [editingDraft, setEditingDraft] = useState('');
  const [altPressed, setAltPressed] = useState(false);
  const [hoveredBlockId, setHoveredBlockId] = useState<string | null>(null);
  const [hoveringSheet, setHoveringSheet] = useState(false);
  const [marqueeBox, setMarqueeBox] = useState<BlockBox | null>(null);
  const [multiDragging, setMultiDragging] = useState(false);

  const cancelEditRef = useRef(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const marqueeSessionRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    additive: boolean;
    baseIds: string[];
  } | null>(null);
  const multiDragSessionRef = useRef<{
    pointerId: number;
    clickedId: string;
    blockIds: string[];
    startClientX: number;
    startClientY: number;
    moved: boolean;
    dx: number;
    dy: number;
  } | null>(null);

  const activeIds = useMemo(
    () =>
      selectedBlockIds ??
      (selectedBlockId ? [selectedBlockId] : []),
    [selectedBlockId, selectedBlockIds]
  );
  const selectedIdSet = useMemo(() => new Set(activeIds), [activeIds]);

  const applySelection = useCallback(
    (ids: string[]) => {
      const unique = Array.from(new Set(ids));
      if (onSelectBlocks) {
        onSelectBlocks(unique);
      } else {
        onSelectBlock(unique[0] ?? null);
      }
    },
    [onSelectBlock, onSelectBlocks]
  );

  const { activeBlockId, startMove, startResize } = useBlockDrag({
    zoom,
    onPreview: (blockId, box, nextGuides) => {
      setGuides(nextGuides);
      onPreviewBlockBox(blockId, box);
    },
    onCommit: (blockId, box) => {
      setGuides([]);
      onCommitBlockBox(blockId, box);
    },
    onCancel: () => {
      setGuides([]);
      onCancelBlockBox();
    },
  });

  useEffect(() => {
    if (editingBlockId && textareaRef.current) {
      textareaRef.current.focus();
      textareaRef.current.select();
    }
  }, [editingBlockId]);

  // Lacak tombol Alt untuk fitur ukur jarak (Alt + Hover)
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Alt') setAltPressed(true);
    };
    const handleKeyUp = (event: KeyboardEvent) => {
      if (event.key === 'Alt') setAltPressed(false);
    };
    const handleBlur = () => setAltPressed(false);

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, []);

  const clientToPagePoint = useCallback(
    (clientX: number, clientY: number): { x: number; y: number } | null => {
      const overlay = overlayRef.current;
      if (!overlay) return null;
      const rect = overlay.getBoundingClientRect();
      const safeZoom = zoom > 0 ? zoom : 1;
      return {
        x: clampToPage((clientX - rect.left) / safeZoom, MAGAZINE_PAGE_WIDTH),
        y: clampToPage((clientY - rect.top) / safeZoom, MAGAZINE_PAGE_HEIGHT),
      };
    },
    [zoom]
  );

  // Listener global untuk Marquee Selection & Multi-Block Drag
  useEffect(() => {
    const handlePointerMove = (event: PointerEvent) => {
      const marquee = marqueeSessionRef.current;
      if (marquee && event.pointerId === marquee.pointerId) {
        const pt = clientToPagePoint(event.clientX, event.clientY);
        if (!pt) return;
        const x = Math.min(marquee.startX, pt.x);
        const y = Math.min(marquee.startY, pt.y);
        const w = Math.abs(pt.x - marquee.startX);
        const h = Math.abs(pt.y - marquee.startY);
        const box = { x, y, w, h };
        setMarqueeBox(box);
        if (w >= 4 || h >= 4) {
          const hitIds = page.blocks
            .filter((b) => boxesIntersect(box, b))
            .map((b) => b.id);
          const merged = marquee.additive
            ? Array.from(new Set([...marquee.baseIds, ...hitIds]))
            : hitIds;
          applySelection(merged);
        }
        return;
      }

      const multi = multiDragSessionRef.current;
      if (multi && event.pointerId === multi.pointerId) {
        const dist = Math.hypot(
          event.clientX - multi.startClientX,
          event.clientY - multi.startClientY
        );
        if (!multi.moved && dist < 2) return;
        multi.moved = true;
        setMultiDragging(true);
        const safeZoom = zoom > 0 ? zoom : 1;
        multi.dx = Math.round((event.clientX - multi.startClientX) / safeZoom);
        multi.dy = Math.round((event.clientY - multi.startClientY) / safeZoom);
        onPreviewMultiMove?.(multi.blockIds, multi.dx, multi.dy);
      }
    };

    const handlePointerUp = (event: PointerEvent) => {
      const marquee = marqueeSessionRef.current;
      if (marquee && event.pointerId === marquee.pointerId) {
        marqueeSessionRef.current = null;
        const pt = clientToPagePoint(event.clientX, event.clientY);
        const movedEnough =
          pt &&
          (Math.abs(pt.x - marquee.startX) >= 4 || Math.abs(pt.y - marquee.startY) >= 4);
        setMarqueeBox(null);
        if (!movedEnough && !marquee.additive) {
          applySelection([]);
        }
        return;
      }

      const multi = multiDragSessionRef.current;
      if (multi && event.pointerId === multi.pointerId) {
        multiDragSessionRef.current = null;
        setMultiDragging(false);
        if (multi.moved) {
          onCommitMultiMove?.(multi.blockIds, multi.dx, multi.dy);
        } else {
          applySelection([multi.clickedId]);
        }
      }
    };

    const handlePointerCancel = (event: PointerEvent) => {
      if (marqueeSessionRef.current?.pointerId === event.pointerId) {
        marqueeSessionRef.current = null;
        setMarqueeBox(null);
      }
      if (multiDragSessionRef.current?.pointerId === event.pointerId) {
        const wasMoved = multiDragSessionRef.current.moved;
        multiDragSessionRef.current = null;
        setMultiDragging(false);
        if (wasMoved) onCancelBlockBox();
      }
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerCancel);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerCancel);
    };
  }, [
    applySelection,
    clientToPagePoint,
    onCancelBlockBox,
    onCommitMultiMove,
    onPreviewMultiMove,
    page.blocks,
    zoom,
  ]);

  const startInlineEdit = (block: MagazineBlock) => {
    if (!TEXT_EDITABLE_TYPES.has(block.type)) return;
    cancelEditRef.current = false;
    setEditingBlockId(block.id);
    setEditingDraft(block.content.text || '');
  };

  const commitInlineEdit = (blockId: string) => {
    if (cancelEditRef.current) {
      cancelEditRef.current = false;
      setEditingBlockId(null);
      return;
    }
    setEditingBlockId(null);
    onCommitText(blockId, editingDraft.slice(0, MAGAZINE_MAX_TEXT_LENGTH));
  };

  // Hitung garis ukur jarak saat tombol Alt ditahan dan tepat 1 blok dipilih
  const distanceGuides = useMemo<DistanceGuide[]>(() => {
    if (!altPressed || activeIds.length !== 1 || activeBlockId || multiDragging || marqueeBox) {
      return [];
    }
    const primary = page.blocks.find((b) => b.id === activeIds[0]);
    if (!primary) return [];

    if (hoveredBlockId && hoveredBlockId !== primary.id) {
      const target = page.blocks.find((b) => b.id === hoveredBlockId);
      if (target) return computeDistanceGuides(primary, target);
    }
    if (hoveringSheet) {
      return computeDistanceGuides(primary, 'page');
    }
    return [];
  }, [
    activeBlockId,
    activeIds,
    altPressed,
    hoveredBlockId,
    hoveringSheet,
    marqueeBox,
    multiDragging,
    page.blocks,
  ]);

  const scaledW = Math.round(MAGAZINE_PAGE_WIDTH * zoom);
  const scaledH = Math.round(MAGAZINE_PAGE_HEIGHT * zoom);

  return (
    <div
      className="relative flex min-h-full min-w-full flex-col items-center justify-start p-10"
      style={{
        backgroundImage: 'radial-gradient(rgba(0,0,0,0.07) 1px, transparent 1px)',
        backgroundSize: '24px 24px',
        backgroundColor: '#f5f5f7',
      }}
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) {
          applySelection([]);
        }
      }}
    >
      {/* Floating Multi-Select Align, Distribute & Stack Toolbar */}
      {activeIds.length >= 2 ? (
        <div
          data-multiselect-toolbar
          role="toolbar"
          aria-label="Alat perataan multi-blok"
          onPointerDown={(e) => e.stopPropagation()}
          className="sticky top-2 z-[980] mb-4 flex flex-wrap items-center gap-1 rounded-lg border border-[#0D0D10] bg-white px-2.5 py-1.5 text-[11px]"
        >
          <span className="mr-1 rounded bg-[#0D0D10] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white">
            {activeIds.length} dipilih
          </span>

          <button
            type="button"
            onClick={() => onAlignBlocks?.('left')}
            className="flex h-7 min-h-0 w-7 items-center justify-center rounded text-[#0D0D10] transition-colors hover:bg-black/[0.06]"
            title="Rata Kiri"
            aria-label="Rata Kiri"
          >
            <AlignStartVertical className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onAlignBlocks?.('center')}
            className="flex h-7 min-h-0 w-7 items-center justify-center rounded text-[#0D0D10] transition-colors hover:bg-black/[0.06]"
            title="Rata Tengah Horizontal"
            aria-label="Rata Tengah Horizontal"
          >
            <AlignCenterVertical className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onAlignBlocks?.('right')}
            className="flex h-7 min-h-0 w-7 items-center justify-center rounded text-[#0D0D10] transition-colors hover:bg-black/[0.06]"
            title="Rata Kanan"
            aria-label="Rata Kanan"
          >
            <AlignEndVertical className="h-3.5 w-3.5" />
          </button>

          <div className="mx-0.5 h-4 w-px bg-black/10" />

          <button
            type="button"
            onClick={() => onAlignBlocks?.('top')}
            className="flex h-7 min-h-0 w-7 items-center justify-center rounded text-[#0D0D10] transition-colors hover:bg-black/[0.06]"
            title="Rata Atas"
            aria-label="Rata Atas"
          >
            <AlignStartHorizontal className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onAlignBlocks?.('middle')}
            className="flex h-7 min-h-0 w-7 items-center justify-center rounded text-[#0D0D10] transition-colors hover:bg-black/[0.06]"
            title="Rata Tengah Vertikal"
            aria-label="Rata Tengah Vertikal"
          >
            <AlignCenterHorizontal className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onAlignBlocks?.('bottom')}
            className="flex h-7 min-h-0 w-7 items-center justify-center rounded text-[#0D0D10] transition-colors hover:bg-black/[0.06]"
            title="Rata Bawah"
            aria-label="Rata Bawah"
          >
            <AlignEndHorizontal className="h-3.5 w-3.5" />
          </button>

          {activeIds.length >= 3 ? (
            <>
              <div className="mx-0.5 h-4 w-px bg-black/10" />
              <button
                type="button"
                onClick={() => onDistributeBlocks?.('horizontal')}
                className="flex h-7 min-h-0 w-7 items-center justify-center rounded text-[#0D0D10] transition-colors hover:bg-black/[0.06]"
                title="Sebar Jarak Horizontal"
                aria-label="Sebar Jarak Horizontal"
              >
                <AlignHorizontalDistributeCenter className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onDistributeBlocks?.('vertical')}
                className="flex h-7 min-h-0 w-7 items-center justify-center rounded text-[#0D0D10] transition-colors hover:bg-black/[0.06]"
                title="Sebar Jarak Vertikal"
                aria-label="Sebar Jarak Vertikal"
              >
                <AlignVerticalDistributeCenter className="h-3.5 w-3.5" />
              </button>
            </>
          ) : null}

          <div className="mx-0.5 h-4 w-px bg-black/10" />

          <button
            type="button"
            onClick={() => onCreateStack?.('vertical')}
            className="inline-flex h-7 min-h-0 items-center gap-1 rounded border border-[#0D0D10] bg-[#CDF22B] px-2 font-semibold text-[#0D0D10] transition-colors hover:bg-[#c2e81f]"
            title="Gabungkan menjadi Stack (Susunan Otomatis)"
          >
            <Layers className="h-3.5 w-3.5" />
            Buat Stack
          </button>

          <button
            type="button"
            onClick={() => onDeleteSelected?.()}
            className="flex h-7 min-h-0 w-7 items-center justify-center rounded text-[#ff3b30] transition-colors hover:bg-[#ff3b30]/10"
            title="Hapus blok terpilih"
            aria-label="Hapus blok terpilih"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}

      <div
        className="relative shrink-0 border border-black/15 bg-white"
        style={{
          width: scaledW,
          height: scaledH,
        }}
      >
        <div
          style={{
            width: MAGAZINE_PAGE_WIDTH,
            height: MAGAZINE_PAGE_HEIGHT,
            transform: `scale(${zoom})`,
            transformOrigin: 'top left',
            position: 'relative',
          }}
        >
          <MagazineSheet
            page={page}
            pageNumber={pageNumber}
            projectMap={projectMap}
            contact={contact}
            theme={theme}
            master={master}
            mode="editor"
            animateEffects={animateEffects}
            effectReplayKey={effectReplayKey}
          />

          {/* Lapisan margin & crosshair opsional */}
          {showGuides ? (
            <div className="pointer-events-none absolute inset-0 z-[500]">
              <div
                style={{
                  position: 'absolute',
                  left: MAGAZINE_MARGIN,
                  top: MAGAZINE_MARGIN,
                  right: MAGAZINE_MARGIN,
                  bottom: MAGAZINE_MARGIN,
                  border: '1px dashed rgba(30, 69, 251, 0.35)',
                }}
              />
              <div
                style={{
                  position: 'absolute',
                  left: MAGAZINE_PAGE_WIDTH / 2,
                  top: 0,
                  bottom: 0,
                  width: 1,
                  background: 'rgba(30, 69, 251, 0.16)',
                }}
              />
              <div
                style={{
                  position: 'absolute',
                  top: MAGAZINE_PAGE_HEIGHT / 2,
                  left: 0,
                  right: 0,
                  height: 1,
                  background: 'rgba(30, 69, 251, 0.16)',
                }}
              />
            </div>
          ) : null}

          {/* Lapisan interaksi blok (Framer overlay) */}
          <div
            ref={overlayRef}
            className="absolute inset-0 z-[600]"
            data-editor-canvas-overlay
            onPointerEnter={() => setHoveringSheet(true)}
            onPointerLeave={() => {
              setHoveringSheet(false);
              setHoveredBlockId(null);
            }}
            onPointerDown={(e) => {
              if (e.target === e.currentTarget && e.button === 0) {
                const pt = clientToPagePoint(e.clientX, e.clientY);
                if (!pt) {
                  applySelection([]);
                  return;
                }
                marqueeSessionRef.current = {
                  pointerId: e.pointerId,
                  startX: pt.x,
                  startY: pt.y,
                  additive: e.shiftKey,
                  baseIds: activeIds,
                };
              }
            }}
          >
            {page.blocks.map((block) => {
              const isSelected = selectedIdSet.has(block.id);
              const isSingleSelected = isSelected && activeIds.length === 1;
              const isEditing = block.id === editingBlockId;
              const isDragging =
                block.id === activeBlockId || (multiDragging && isSelected);
              const isAltTarget =
                altPressed &&
                activeIds.length === 1 &&
                hoveredBlockId === block.id &&
                activeIds[0] !== block.id;
              const otherBlocks = page.blocks.filter((b) => b.id !== block.id);

              return (
                <div
                  key={block.id}
                  data-editor-block-id={block.id}
                  data-editor-block-selected={isSelected ? 'true' : undefined}
                  onPointerEnter={() => setHoveredBlockId(block.id)}
                  onPointerLeave={() =>
                    setHoveredBlockId((prev) => (prev === block.id ? null : prev))
                  }
                  onPointerDown={(e) => {
                    if (e.button !== 0) return;
                    e.stopPropagation();

                    if (e.shiftKey) {
                      const next = selectedIdSet.has(block.id)
                        ? activeIds.filter((id) => id !== block.id)
                        : [...activeIds, block.id];
                      applySelection(next);
                      return;
                    }

                    if (selectedIdSet.has(block.id) && activeIds.length > 1 && onPreviewMultiMove) {
                      multiDragSessionRef.current = {
                        pointerId: e.pointerId,
                        clickedId: block.id,
                        blockIds: activeIds,
                        startClientX: e.clientX,
                        startClientY: e.clientY,
                        moved: false,
                        dx: 0,
                        dy: 0,
                      };
                      return;
                    }

                    applySelection([block.id]);
                    if (!isEditing) {
                      startMove(e, block, otherBlocks);
                    }
                  }}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    applySelection([block.id]);
                    startInlineEdit(block);
                  }}
                  style={{
                    position: 'absolute',
                    left: block.x,
                    top: block.y,
                    width: block.w,
                    height: block.h,
                    zIndex: isSelected ? 900 : block.z + 100,
                    cursor: isEditing ? 'text' : isDragging ? 'grabbing' : 'grab',
                    outline: isSelected
                      ? '2px solid #1E45FB'
                      : isAltTarget
                        ? '1.5px dashed #1E45FB'
                        : '1px solid transparent',
                    outlineOffset: 0,
                  }}
                  className={isSelected ? '' : 'hover:!outline-[#1E45FB]/45'}
                >
                  {block.stackId && isSelected ? (
                    <span
                      style={{
                        position: 'absolute',
                        right: 0,
                        top: -20,
                        pointerEvents: 'none',
                      }}
                      className="rounded border border-[#0D0D10] bg-[#CDF22B] px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-[#0D0D10]"
                    >
                      Stack
                    </span>
                  ) : null}

                  {isEditing ? (
                    <textarea
                      ref={textareaRef}
                      value={editingDraft}
                      maxLength={MAGAZINE_MAX_TEXT_LENGTH}
                      onChange={(e) => setEditingDraft(e.target.value)}
                      onBlur={() => commitInlineEdit(block.id)}
                      onPointerDown={(e) => e.stopPropagation()}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') {
                          e.preventDefault();
                          e.stopPropagation();
                          cancelEditRef.current = true;
                          setEditingBlockId(null);
                        }
                      }}
                      style={{
                        width: '100%',
                        height: '100%',
                        resize: 'none',
                        border: 'none',
                        padding: 0,
                        margin: 0,
                        background: 'rgba(255,255,255,0.92)',
                        fontFamily: block.style.fontFamily || 'inherit',
                        fontSize: block.style.fontSize ? `${block.style.fontSize}px` : '16px',
                        fontWeight: block.style.fontWeight,
                        lineHeight: block.style.lineHeight,
                        letterSpacing:
                          typeof block.style.letterSpacing === 'number'
                            ? `${block.style.letterSpacing}px`
                            : undefined,
                        textAlign: block.style.align,
                        color: block.style.color || theme?.ink || '#1c1a17',
                        textTransform: block.style.uppercase ? 'uppercase' : undefined,
                      }}
                    />
                  ) : null}

                  {isSingleSelected && !isEditing
                    ? HANDLES.map((handle) => (
                        <div
                          key={handle.id}
                          data-resize-handle={handle.id}
                          onPointerDown={(e) => {
                            applySelection([block.id]);
                            startResize(e, block, handle.id, otherBlocks);
                          }}
                          style={{
                            position: 'absolute',
                            width: 9,
                            height: 9,
                            borderRadius: 9999,
                            background: '#ffffff',
                            border: '1.5px solid #1E45FB',
                            cursor: handle.cursor,
                            ...handle.style,
                          }}
                        />
                      ))
                    : null}

                  {isDragging && isSingleSelected ? (
                    <div
                      style={{
                        position: 'absolute',
                        left: 0,
                        top: -26,
                        pointerEvents: 'none',
                        whiteSpace: 'nowrap',
                      }}
                      className="rounded border border-[#0D0D10] bg-[#0D0D10] px-1.5 py-0.5 font-mono text-[10px] font-medium text-white"
                    >
                      {block.x}, {block.y} · {block.w}×{block.h}
                    </div>
                  ) : null}
                </div>
              );
            })}

            {/* Kotak Marquee Selection */}
            {marqueeBox && (marqueeBox.w >= 2 || marqueeBox.h >= 2) ? (
              <div
                data-marquee-box
                className="pointer-events-none"
                style={{
                  position: 'absolute',
                  left: marqueeBox.x,
                  top: marqueeBox.y,
                  width: marqueeBox.w,
                  height: marqueeBox.h,
                  border: '1.5px solid #1E45FB',
                  backgroundColor: 'rgba(30, 69, 251, 0.08)',
                  zIndex: 960,
                }}
              />
            ) : null}

            {/* Alt + Hover Distance Measurement Guides */}
            {distanceGuides.map((dg, idx) =>
              dg.axis === 'x' ? (
                <div
                  key={`dist-x-${idx}`}
                  data-distance-guide="x"
                  className="pointer-events-none"
                  style={{
                    position: 'absolute',
                    left: dg.from,
                    top: dg.crossPos,
                    width: Math.max(1, dg.to - dg.from),
                    height: 1.5,
                    background: '#1E45FB',
                    zIndex: 970,
                  }}
                >
                  <span
                    style={{
                      position: 'absolute',
                      left: '50%',
                      top: -18,
                      transform: 'translateX(-50%)',
                    }}
                    className="rounded bg-[#1E45FB] px-1 py-0.5 font-mono text-[10px] font-semibold text-white"
                  >
                    {dg.distance}
                  </span>
                </div>
              ) : (
                <div
                  key={`dist-y-${idx}`}
                  data-distance-guide="y"
                  className="pointer-events-none"
                  style={{
                    position: 'absolute',
                    left: dg.crossPos,
                    top: dg.from,
                    width: 1.5,
                    height: Math.max(1, dg.to - dg.from),
                    background: '#1E45FB',
                    zIndex: 970,
                  }}
                >
                  <span
                    style={{
                      position: 'absolute',
                      left: 6,
                      top: '50%',
                      transform: 'translateY(-50%)',
                    }}
                    className="rounded bg-[#1E45FB] px-1 py-0.5 font-mono text-[10px] font-semibold text-white"
                  >
                    {dg.distance}
                  </span>
                </div>
              )
            )}

            {/* Smart guides */}
            {guides.map((guide, index) => (
              <div
                key={`${guide.axis}-${guide.pos}-${index}`}
                data-snap-guide={guide.axis}
                className="pointer-events-none"
                style={
                  guide.axis === 'x'
                    ? {
                        position: 'absolute',
                        left: guide.pos,
                        top: guide.from,
                        height: Math.max(1, guide.to - guide.from),
                        width: 1,
                        background: '#f43f5e',
                        zIndex: 950,
                      }
                    : {
                        position: 'absolute',
                        top: guide.pos,
                        left: guide.from,
                        width: Math.max(1, guide.to - guide.from),
                        height: 1,
                        background: '#f43f5e',
                        zIndex: 950,
                      }
                }
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
