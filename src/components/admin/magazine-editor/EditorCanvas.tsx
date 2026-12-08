'use client';

import { useEffect, useRef, useState } from 'react';
import MagazineSheet from '@/components/templates/leafthrough/MagazineSheet';
import '@/components/templates/leafthrough/leafthrough.css';
import {
  MAGAZINE_MARGIN,
  MAGAZINE_MAX_TEXT_LENGTH,
  MAGAZINE_PAGE_HEIGHT,
  MAGAZINE_PAGE_WIDTH,
  type MagazineBlock,
  type MagazineContactBinding,
  type MagazinePage,
  type MagazineProjectBinding,
} from '@/types/magazine';
import { useBlockDrag } from './hooks/useBlockDrag';
import type { BlockBox, ResizeHandle, SnapGuide } from './snapGuides';

interface EditorCanvasProps {
  page: MagazinePage;
  pageNumber: number;
  zoom: number;
  showGuides: boolean;
  selectedBlockId: string | null;
  projectMap: Record<string, MagazineProjectBinding>;
  contact?: MagazineContactBinding;
  onSelectBlock: (blockId: string | null) => void;
  onPreviewBlockBox: (blockId: string, box: BlockBox) => void;
  onCommitBlockBox: (blockId: string, box: BlockBox) => void;
  onCancelBlockBox: () => void;
  onCommitText: (blockId: string, text: string) => void;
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

export default function EditorCanvas({
  page,
  pageNumber,
  zoom,
  showGuides,
  selectedBlockId,
  projectMap,
  contact,
  onSelectBlock,
  onPreviewBlockBox,
  onCommitBlockBox,
  onCancelBlockBox,
  onCommitText,
}: EditorCanvasProps) {
  const [guides, setGuides] = useState<SnapGuide[]>([]);
  const [editingBlockId, setEditingBlockId] = useState<string | null>(null);
  const [editingDraft, setEditingDraft] = useState('');
  const cancelEditRef = useRef(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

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

  const scaledW = Math.round(MAGAZINE_PAGE_WIDTH * zoom);
  const scaledH = Math.round(MAGAZINE_PAGE_HEIGHT * zoom);

  return (
    <div
      className="relative flex min-h-full min-w-full items-start justify-center p-10"
      style={{
        backgroundImage: 'radial-gradient(rgba(0,0,0,0.07) 1px, transparent 1px)',
        backgroundSize: '24px 24px',
        backgroundColor: '#f5f5f7',
      }}
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) {
          onSelectBlock(null);
        }
      }}
    >
      <div
        className="relative shrink-0 ring-1 ring-black/[0.06]"
        style={{
          width: scaledW,
          height: scaledH,
          boxShadow: '0 1px 2px rgba(0,0,0,0.06), 0 18px 48px rgba(0,0,0,0.14)',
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
            mode="editor"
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
                  border: '1px dashed rgba(0, 113, 227, 0.35)',
                }}
              />
              <div
                style={{
                  position: 'absolute',
                  left: MAGAZINE_PAGE_WIDTH / 2,
                  top: 0,
                  bottom: 0,
                  width: 1,
                  background: 'rgba(0, 113, 227, 0.16)',
                }}
              />
              <div
                style={{
                  position: 'absolute',
                  top: MAGAZINE_PAGE_HEIGHT / 2,
                  left: 0,
                  right: 0,
                  height: 1,
                  background: 'rgba(0, 113, 227, 0.16)',
                }}
              />
            </div>
          ) : null}

          {/* Lapisan interaksi blok (Framer overlay) */}
          <div
            className="absolute inset-0 z-[600]"
            data-editor-canvas-overlay
            onPointerDown={(e) => {
              if (e.target === e.currentTarget) {
                onSelectBlock(null);
              }
            }}
          >
            {page.blocks.map((block) => {
              const isSelected = block.id === selectedBlockId;
              const isEditing = block.id === editingBlockId;
              const isDragging = block.id === activeBlockId;
              const otherBlocks = page.blocks.filter((b) => b.id !== block.id);

              return (
                <div
                  key={block.id}
                  data-editor-block-id={block.id}
                  onPointerDown={(e) => {
                    onSelectBlock(block.id);
                    if (!isEditing) {
                      startMove(e, block, otherBlocks);
                    }
                  }}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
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
                      ? '2px solid #0071e3'
                      : '1px solid transparent',
                    outlineOffset: 0,
                  }}
                  className={isSelected ? '' : 'hover:!outline-blue-500/40'}
                >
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
                        outline: 'none',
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
                        color: block.style.color || '#1c1a17',
                        textTransform: block.style.uppercase ? 'uppercase' : undefined,
                      }}
                    />
                  ) : null}

                  {isSelected && !isEditing
                    ? HANDLES.map((handle) => (
                        <div
                          key={handle.id}
                          data-resize-handle={handle.id}
                          onPointerDown={(e) => {
                            onSelectBlock(block.id);
                            startResize(e, block, handle.id, otherBlocks);
                          }}
                          style={{
                            position: 'absolute',
                            width: 9,
                            height: 9,
                            borderRadius: 9999,
                            background: '#ffffff',
                            border: '1.5px solid #0071e3',
                            boxShadow: '0 1px 2px rgba(0,0,0,0.18)',
                            cursor: handle.cursor,
                            ...handle.style,
                          }}
                        />
                      ))
                    : null}

                  {isDragging ? (
                    <div
                      style={{
                        position: 'absolute',
                        left: 0,
                        top: -26,
                        pointerEvents: 'none',
                        whiteSpace: 'nowrap',
                      }}
                      className="rounded-md bg-[#1d1d1f] px-1.5 py-0.5 font-mono text-[10px] font-medium text-white shadow-lg"
                    >
                      {block.x}, {block.y} · {block.w}×{block.h}
                    </div>
                  ) : null}
                </div>
              );
            })}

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
