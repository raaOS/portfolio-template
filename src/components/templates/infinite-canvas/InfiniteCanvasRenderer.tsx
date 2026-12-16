'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { TemplateRendererProps } from '@/types/template';
import type { Project } from '@/types/projects';
import { Languages } from 'lucide-react';
import LanguageSwitch from '@/components/shared/LanguageSwitch';
import { useLanguage } from '@/contexts/LanguageContext';
import { HelloIntro } from '@/components/shared/HelloIntro';
import type {
  CanvasCardDoc,
  InfiniteCanvasDoc,
} from '@/lib/infinite-canvas/types';
import {
  CANONICAL_CANVAS_SEED,
  DEFAULT_ZOOM_STEP,
  MAX_CANVAS_ZOOM,
  MIN_CANVAS_ZOOM,
  createScatteredLayout,
  getCanvasSurfaceConfig,
  getCanvasWorldBounds,
  normalizeDefaultZoom,
  resolveCanvasCenterpieceData,
} from '@/lib/infinite-canvas/layout';
import {
  attachmentSide,
  resolveEffectiveAttachments,
} from '@/lib/infinite-canvas/attachments';
import { useCanvasControls } from './hooks/useCanvasControls';
import { CornerBrackets } from './components/CornerBrackets';
import { CanvasControls } from './components/CanvasControls';
import { CanvasProject } from './components/CanvasProject';
import { CanvasProjectSlideOver } from './components/CanvasProjectSlideOver';
import { CanvasLeftDrawer, type CanvasLeftPanelType } from './components/CanvasLeftDrawer';
import { CanvasDock } from './components/CanvasDock';
import { CanvasCenterpiece } from './components/CanvasCenterpiece';
import { CanvasAboutModal } from './components/CanvasAboutModal';
import { CanvasMiniMap } from './components/CanvasMiniMap';
import {
  CanvasArrowsLayer,
  CanvasNoteView,
  CanvasPhotoView,
  CanvasZoneView,
} from './components/CanvasDecorItems';

const FALLBACK_LAYOUT = createScatteredLayout(10, CANONICAL_CANVAS_SEED);

interface RenderableCard extends CanvasCardDoc {
  project: Project;
}

export default function InfiniteCanvasRenderer({
  data,
  doc = null,
  suppressIntro = false,
}: TemplateRendererProps & { doc?: InfiniteCanvasDoc | null; suppressIntro?: boolean }) {
  const { about, projects, hardSkills, experiences, contact, testimonials, site } = data;
  const { locale } = useLanguage();

  const cards = useMemo<RenderableCard[]>(() => {
    const projectMap = new Map((projects || []).map((project) => [project.id, project]));

    const source: CanvasCardDoc[] =
      doc && doc.cards.length > 0
        ? doc.cards
        : (projects || []).slice(0, 10).map((project, index) => {
            const slot = FALLBACK_LAYOUT[index % FALLBACK_LAYOUT.length];
            return {
              projectId: project.id,
              x: slot.offsetX,
              y: slot.offsetY,
              rotate: slot.rotate,
            };
          });

    return source.flatMap((card) => {
      const project = projectMap.get(card.projectId);
      return project ? [{ ...card, project }] : [];
    });
  }, [doc, projects]);

  const effectiveAttachments = useMemo(
    () => resolveEffectiveAttachments(cards),
    [cards]
  );

  const initialZoom = normalizeDefaultZoom(doc?.initialZoom);
  const gridStyle = doc?.gridStyle ?? 'dots';
  const worldBounds = useMemo(() => getCanvasWorldBounds(doc?.boardSize), [doc?.boardSize]);
  const worldWidth = worldBounds.maxX - worldBounds.minX;
  const worldHeight = worldBounds.maxY - worldBounds.minY;
  const surface = useMemo(() => getCanvasSurfaceConfig(doc?.surface), [doc?.surface]);
  const notes = useMemo(() => doc?.notes ?? [], [doc?.notes]);
  const zones = useMemo(() => doc?.zones ?? [], [doc?.zones]);
  const photos = useMemo(() => doc?.photos ?? [], [doc?.photos]);
  const arrows = useMemo(() => doc?.arrows ?? [], [doc?.arrows]);

  const centerpiece = resolveCanvasCenterpieceData({
    siteTitle: about?.hero?.name?.trim() || site?.title,
    heroTitle: about?.hero?.role?.trim() || about?.hero?.title,
    mottoBadge: about?.professional?.motto?.badge,
    availabilityStatus: about?.hero?.availability?.status,
    availabilityText: about?.hero?.availability?.text,
    hardSkills,
    projectCount: (projects || []).length,
    cardCount: cards.length,
    email: contact?.info?.email,
    location: contact?.info?.address,
    locale,
  });

  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [activeLeftPanel, setActiveLeftPanel] = useState<CanvasLeftPanelType | null>(null);
  const [aboutModalOpen, setAboutModalOpen] = useState(false);
  const [hintDismissed, setHintDismissed] = useState(false);

  const cameraBounds = useMemo(() => {
    const xs = [
      ...cards.map((card) => card.x),
      ...notes.map((n) => n.x),
      ...zones.map((z) => z.x),
      ...photos.map((p) => p.x),
    ];
    const ys = [
      ...cards.map((card) => card.y),
      ...notes.map((n) => n.y),
      ...zones.map((z) => z.y),
      ...photos.map((p) => p.y),
    ];
    if (xs.length === 0) return worldBounds;
    const padding = 160;
    return {
      minX: Math.max(worldBounds.minX, Math.min(...xs) - padding),
      maxX: Math.min(worldBounds.maxX, Math.max(...xs) + padding),
      minY: Math.max(worldBounds.minY, Math.min(...ys) - padding),
      maxY: Math.min(worldBounds.maxY, Math.max(...ys) + padding),
    };
  }, [cards, notes, photos, worldBounds, zones]);

  const {
    zoom,
    offset,
    isDragging,
    hasDragged,
    handleWheel,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
    zoomIn,
    zoomOut,
    panTo,
  } = useCanvasControls({
    minZoom: MIN_CANVAS_ZOOM,
    maxZoom: MAX_CANVAS_ZOOM,
    zoomStep: DEFAULT_ZOOM_STEP,
    initialZoom,
    bounds: cameraBounds,
  });

  const canvasContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = canvasContainerRef.current;
    if (!el) return;
    const onNativeWheel = (event: WheelEvent) => {
      handleWheel(event);
      setHintDismissed(true);
    };
    el.addEventListener('wheel', onNativeWheel, { passive: false });
    return () => el.removeEventListener('wheel', onNativeWheel);
  }, [handleWheel]);

  const showHint = !hasDragged && !hintDismissed;

  const getGridBackgroundStyle = (): React.CSSProperties => {
    const position = `${offset.x}px ${offset.y}px`;
    const base: React.CSSProperties = {
      cursor: isDragging ? 'grabbing' : 'grab',
      backgroundColor: surface.bg,
      color: surface.ink,
    };
    if (gridStyle === 'grid') {
      return {
        ...base,
        backgroundImage: `linear-gradient(to right, ${surface.gridColor} 1px, transparent 1px), linear-gradient(to bottom, ${surface.gridColor} 1px, transparent 1px)`,
        backgroundSize: '32px 32px',
        backgroundPosition: position,
      };
    }
    if (gridStyle === 'blank') {
      return { ...base, backgroundImage: 'none' };
    }
    return {
      ...base,
      backgroundImage: `radial-gradient(${surface.dotColor} 1.25px, transparent 1.25px)`,
      backgroundSize: '24px 24px',
      backgroundPosition: position,
    };
  };

  return (
    <div
      id="main-content"
      ref={canvasContainerRef}
      className="relative h-screen w-full overflow-hidden touch-none bg-[#f8f9fa] dark:bg-[#0c0d0e] text-neutral-900 dark:text-neutral-100 select-none [--canvas-grid-dot:#d4d4d8] dark:[--canvas-grid-dot:rgba(255,255,255,0.15)] [--canvas-grid-line:rgba(0,0,0,0.07)] dark:[--canvas-grid-line:rgba(255,255,255,0.08)]"
      style={getGridBackgroundStyle()}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onPointerLeave={handlePointerUp}
    >
      {!suppressIntro && <HelloIntro />}
      <CornerBrackets />

      <div
        data-testid="canvas-language-switch"
        className="fixed top-20 right-4 z-20 flex items-center gap-1.5 p-1 rounded-full bg-white/95 dark:bg-neutral-900/90 backdrop-blur-md border border-neutral-200 dark:border-white/10 select-none transition duration-300 sm:top-5 sm:right-14"
      >
        <div className="pl-1.5 pr-0.5 text-neutral-500 dark:text-neutral-400">
          <Languages className="w-3.5 h-3.5" />
        </div>
        <LanguageSwitch />
      </div>

      <CanvasControls
        onZoomIn={zoomIn}
        onZoomOut={zoomOut}
        onReset={() => panTo(0, 0, initialZoom)}
        zoom={zoom}
        className="top-6"
        gridStyle={gridStyle}
      />

      <CanvasDock
        activeLeftPanel={activeLeftPanel}
        onSelectLeftPanel={(panel) =>
          setActiveLeftPanel((prev) => (prev === panel ? null : panel))
        }
        onProjectClick={() => {
          setActiveLeftPanel(null);
          panTo(0, 0, Math.max(initialZoom, 0.75));
        }}
      />

      <div
        className="absolute inset-0 flex items-center justify-center"
        style={{
          transform: `translate(${offset.x}px, ${offset.y}px) scale(${zoom})`,
          transformOrigin: 'center center',
          willChange: 'transform',
        }}
      >
        {/* Label Zona di lantai kanvas */}
        {zones.map((zone) => (
          <div
            key={zone.id}
            className="pointer-events-none absolute"
            style={{
              left: `calc(50% + ${zone.x}px)`,
              top: `calc(50% + ${zone.y}px)`,
              transform: `translate(-50%, -50%) rotate(${zone.rotate ?? 0}deg)`,
            }}
          >
            <CanvasZoneView zone={zone} surface={surface} />
          </div>
        ))}

        <CanvasCenterpiece
          {...centerpiece}
          locale={locale}
          hasDragged={hasDragged}
          onOpenAbout={() => {
            setActiveLeftPanel(null);
            setAboutModalOpen(true);
          }}
        />

        {cards.map((card, index) => (
          <CanvasProject
            key={card.projectId}
            project={card.project}
            hasDragged={hasDragged}
            eager={index < 4}
            size={card.size}
            attachment={effectiveAttachments[card.projectId] ?? 'none'}
            attachmentSide={attachmentSide(card.projectId)}
            onSelect={(project) => setSelectedProject(project)}
            style={{
              left: `calc(50% + ${card.x}px)`,
              top: `calc(50% + ${card.y}px)`,
              transform: `translate(-50%, -50%) rotate(${card.rotate}deg)`,
            }}
          />
        ))}

        {/* Foto Polaroid lepas */}
        {photos.map((photo) =>
          photo.mediaUrl ? (
            <div
              key={photo.id}
              className="pointer-events-none absolute"
              style={{
                left: `calc(50% + ${photo.x}px)`,
                top: `calc(50% + ${photo.y}px)`,
                transform: `translate(-50%, -50%) rotate(${photo.rotate}deg)`,
              }}
            >
              <CanvasPhotoView photo={photo} />
            </div>
          ) : null
        )}

        {/* Sticky Notes */}
        {notes.map((note) => (
          <div
            key={note.id}
            className="pointer-events-none absolute"
            style={{
              left: `calc(50% + ${note.x}px)`,
              top: `calc(50% + ${note.y}px)`,
              transform: `translate(-50%, -50%) rotate(${note.rotate}deg)`,
            }}
          >
            <CanvasNoteView note={note} />
          </div>
        ))}

        {/* Lapisan Panah Petunjuk */}
        {arrows.length > 0 ? (
          <div
            className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
            style={{ width: worldWidth, height: worldHeight }}
          >
            <CanvasArrowsLayer
              arrows={arrows}
              surface={surface}
              worldWidth={worldWidth}
              worldHeight={worldHeight}
            />
          </div>
        ) : null}
      </div>

      <div
        className={`pointer-events-none fixed bottom-[5.5rem] left-1/2 z-20 -translate-x-1/2 whitespace-nowrap rounded-full border border-neutral-200/80 bg-white/90 px-3 py-1.5 text-[11px] font-medium text-neutral-600 backdrop-blur-md transition-opacity duration-500 sm:bottom-24 dark:border-white/10 dark:bg-neutral-900/90 dark:text-neutral-300 ${
          showHint ? 'opacity-100' : 'opacity-0'
        }`}
        aria-hidden={!showHint}
      >
        {locale === 'en'
          ? 'Drag to explore · Scroll to zoom'
          : 'Drag untuk jelajah · Scroll untuk zoom'}
      </div>

      <CanvasMiniMap
        projects={cards.map((card) => ({
          id: card.projectId,
          title: card.project.title,
          x: card.x,
          y: card.y,
        }))}
        offset={offset}
        zoom={zoom}
        bounds={worldBounds}
        onJump={(x, y) => panTo(x, y)}
      />

      <CanvasLeftDrawer
        activePanel={activeLeftPanel}
        onClose={() => setActiveLeftPanel(null)}
        about={about}
        hardSkills={hardSkills}
        experiences={experiences}
        contact={contact}
        testimonials={testimonials}
        site={site}
      />

      <CanvasProjectSlideOver
        project={selectedProject}
        projects={projects || []}
        siteId={site?.id}
        onClose={() => setSelectedProject(null)}
      />

      <CanvasAboutModal
        open={aboutModalOpen}
        onClose={() => setAboutModalOpen(false)}
        about={about}
        hardSkills={hardSkills}
        experiences={experiences}
        contact={contact}
        site={site}
        locale={locale}
      />
    </div>
  );
}
