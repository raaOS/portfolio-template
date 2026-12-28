'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import dynamic from 'next/dynamic';
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  rectSortingStrategy,
  sortableKeyboardCoordinates,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  CheckCircle2,
  ChevronRight,
  GripVertical,
  ImagePlus,
  Play,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import type { Project } from '@/types/projects';
import type { LoaderConfig, LoaderStyle, LoaderTemplateConfig } from '@/types/about';
import type { ActiveTemplateKey } from '@/app/workspace/desktop/templateScope';
import { resolveCover } from '@/lib/images';
import { resolveLoaderConfigForTemplate } from '@/lib/loaderConfig';
import SaveActionBar, { useSaveBar, type SaveResult } from '@/components/admin/SaveActionBar';
import LoaderCoverDialog from './LoaderCoverDialog';

const DeckRevealLoader = dynamic(() => import('@/components/shared/DeckRevealLoader'), {
  ssr: false,
});

const HelloIntro = dynamic(() => import('@/components/shared/HelloIntro'), {
  ssr: false,
});

const MAX_IMAGES = 10;
const MIN_DURATION = 1000;
const MAX_DURATION = 10000;
const STEP_DURATION = 100;
const DEFAULT_DURATION_MS = 2800;
const DEFAULT_ACCENT = '#1500E1';
const DEFAULT_BACKGROUND = '#FFFFFF';

const SHORT_TEMPLATE_LABELS: Record<ActiveTemplateKey, string> = {
  'os-desktop': 'macOS Desktop',
  'infinite-canvas': 'Infinite Canvas',
  'spatial-gallery': 'Spatial Gallery',
  leafthrough: 'Majalah',
  'depth-scroll': 'Depth Scroll',
};

const STYLE_OPTIONS: { key: LoaderStyle; label: string; description: string }[] = [
  {
    key: 'deck-reveal',
    label: 'Deck Reveal',
    description: 'Tumpukan cover Showcase melebar berjenjang dengan counter persentase.',
  },
  {
    key: 'hello',
    label: 'Hello',
    description: 'Animasi tulisan HELLO satu putaran penuh, lalu memudar ke halaman utama.',
  },
];

const DEFAULT_TEMPLATE_CONFIG: LoaderTemplateConfig = {
  enabled: false,
  style: 'deck-reveal',
  imageProjectIds: [],
  durationMs: DEFAULT_DURATION_MS,
  accentColor: DEFAULT_ACCENT,
  backgroundColor: DEFAULT_BACKGROUND,
  showCounter: true,
};

const DEFAULT_CONFIG: LoaderConfig = {
  ...DEFAULT_TEMPLATE_CONFIG,
};

interface LoaderManagerFormProps {
  data?: LoaderConfig;
  projects: Project[];
  availableTemplates?: ActiveTemplateKey[];
  defaultTemplateKey?: ActiveTemplateKey;
  onUpdate: (data: LoaderConfig) => Promise<SaveResult | boolean | void> | void;
  isLoading?: boolean;
}

/** Ambil URL gambar statis dari project (cover image, atau poster untuk video). */
function pickProjectImage(project: Project): string | null {
  if (!project.cover) return null;
  const cover = resolveCover(project);
  if (cover.kind === 'image') return cover.src;
  return cover.poster ?? null;
}

function normalizeTemplateConfig(
  tpl: LoaderTemplateConfig | undefined
): LoaderTemplateConfig {
  return {
    enabled: tpl?.enabled ?? DEFAULT_TEMPLATE_CONFIG.enabled,
    style: tpl?.style ?? DEFAULT_TEMPLATE_CONFIG.style,
    imageProjectIds: tpl?.imageProjectIds ? [...tpl.imageProjectIds] : [],
    durationMs: tpl?.durationMs ?? DEFAULT_DURATION_MS,
    accentColor: tpl?.accentColor || DEFAULT_ACCENT,
    backgroundColor: tpl?.backgroundColor || DEFAULT_BACKGROUND,
    showCounter: tpl?.showCounter ?? true,
  };
}

interface LoaderStyleVisualProps {
  style: LoaderStyle;
  images: string[];
  backgroundColor?: string;
  className?: string;
}

/**
 * Thumbnail kecil yang meniru tampilan loader asli.
 * Dekoratif (`aria-hidden`) — teks label di sebelahnya yang membawa makna.
 * Animasi hanya dipicu hover/focus di dalam `group`, aman untuk reduced motion.
 */
function LoaderStyleVisual({
  style,
  images,
  backgroundColor,
  className,
}: LoaderStyleVisualProps) {
  const frameClassName = `relative flex items-center justify-center overflow-hidden rounded-md ${
    className ?? 'h-12 w-[76px]'
  }`;

  if (style === 'hello') {
    return (
      <span aria-hidden="true" className={`${frameClassName} bg-[#0D0D10]`}>
        <span className="text-[10px] font-black tracking-[0.06em] text-[#FF7A1A] transition-[letter-spacing] duration-300 ease-out group-hover:tracking-[0.16em] group-focus-within:tracking-[0.16em] motion-reduce:transition-none">
          HELLO
        </span>
        <span className="absolute bottom-1 right-1 h-1 w-1 rounded-full bg-[#CDF22B]" />
      </span>
    );
  }

  const layers = images.slice(0, 3);
  return (
    <span
      aria-hidden="true"
      className={`${frameClassName} border border-[#E6E6EC]`}
      style={{ backgroundColor: backgroundColor || DEFAULT_BACKGROUND }}
    >
      {layers.length > 0
        ? layers.map((src, index) => (
            <span
              key={`${src}-${index}`}
              className={`absolute left-1/2 top-1/2 block h-8 overflow-hidden rounded-[2px] border border-white/70 transition-[width] duration-300 ease-out motion-reduce:transition-none ${
                index === 0
                  ? 'w-4 group-hover:w-5 group-focus-within:w-5'
                  : index === 1
                    ? 'w-5 group-hover:w-6 group-focus-within:w-6'
                    : 'w-6 group-hover:w-7 group-focus-within:w-7'
              }`}
              style={{ transform: 'translate(-50%, -50%)', zIndex: index + 1 }}
            >
              <img src={src} alt="" className="h-full w-full object-cover" />
            </span>
          ))
        : [0, 1, 2].map((index) => (
            <span
              key={index}
              className={`absolute left-1/2 top-1/2 block h-8 rounded-[2px] border border-[#1E45FB]/30 bg-[#1E45FB]/10 transition-[width] duration-300 ease-out motion-reduce:transition-none ${
                index === 0
                  ? 'w-4 group-hover:w-5 group-focus-within:w-5'
                  : index === 1
                    ? 'w-5 group-hover:w-6 group-focus-within:w-6'
                    : 'w-6 group-hover:w-7 group-focus-within:w-7'
              }`}
              style={{ transform: 'translate(-50%, -50%)', zIndex: index + 1 }}
            />
          ))}
      <span className="absolute right-1 top-1 z-10 rounded-sm bg-white/85 px-0.5 font-mono text-[7px] font-bold leading-none text-[#1500E1]">
        [42]
      </span>
    </span>
  );
}

interface LoaderStyleOptionCardProps {
  option: (typeof STYLE_OPTIONS)[number];
  selected: boolean;
  images: string[];
  backgroundColor?: string;
  onSelect: () => void;
}

/** Kartu pilihan gaya versi besar untuk mode satu template. */
function LoaderStyleOptionCard({
  option,
  selected,
  images,
  backgroundColor,
  onSelect,
}: LoaderStyleOptionCardProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      className={`group flex min-h-0 min-w-0 cursor-pointer items-start gap-3 rounded-lg border bg-white p-3.5 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB] ${
        selected ? 'border-[#1E45FB]' : 'border-[#E6E6EC] hover:border-[#C7C7D2]'
      }`}
    >
      <LoaderStyleVisual
        style={option.key}
        images={images}
        backgroundColor={backgroundColor}
        className="h-14 w-24 shrink-0"
      />
      <span className="min-w-0 flex-1 space-y-0.5">
        <span
          className={`flex items-center gap-1.5 text-xs font-semibold ${
            selected ? 'text-[#1E45FB]' : 'text-[#0D0D10]'
          }`}
        >
          {option.label}
          {selected && <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />}
        </span>
        <span className="block text-xs text-[#64646E]">{option.description}</span>
      </span>
    </button>
  );
}

interface SortableCoverTileProps {
  id: string;
  order: number;
  title: string;
  imageSrc: string;
  onRemove: (id: string) => void;
}

/**
 * Tile cover ringkas di strip "Gambar Loader". Seluruh gambar adalah pegangan
 * drag (keyboard & pointer via dnd-kit); tombol hapus melayang di pojok kanan.
 */
function SortableCoverTile({
  id,
  order,
  title,
  imageSrc,
  onRemove,
}: SortableCoverTileProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const isOpening = order === 1;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`group relative min-w-0 ${isDragging ? 'z-20' : ''}`}
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        aria-label={`Geser urutan ${title} (posisi ${order})`}
        title={`${title} · posisi #${order}`}
        className={`relative block aspect-square w-full cursor-grab overflow-hidden rounded-lg border bg-[#F5F5F7] transition-[border-color,box-shadow] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB] active:cursor-grabbing ${
          isDragging
            ? 'border-[#1E45FB] shadow-xl ring-2 ring-[#1E45FB]/25'
            : 'border-[#E6E6EC] hover:border-[#1E45FB]'
        }`}
      >
        <img
          src={imageSrc}
          alt=""
          draggable={false}
          className="h-full w-full object-cover"
        />
        <span
          aria-hidden="true"
          className={`absolute left-1 top-1 inline-flex h-4 min-w-4 items-center justify-center rounded px-1 font-mono text-[9px] font-bold leading-none ${
            isOpening ? 'bg-[#1E45FB] text-white' : 'bg-white/90 text-[#0D0D10]'
          }`}
        >
          #{order}
        </span>
        {isOpening && (
          <span
            aria-hidden="true"
            className="absolute bottom-1 left-1 rounded bg-[#0D0D10]/70 px-1 py-0.5 text-[8px] font-semibold leading-none text-white"
          >
            Pembuka
          </span>
        )}
        <GripVertical
          aria-hidden="true"
          className="absolute bottom-1 right-1 h-3.5 w-3.5 rounded bg-white/85 p-0.5 text-[#64646E] opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100"
        />
      </button>

      <button
        type="button"
        onClick={() => onRemove(id)}
        aria-label={`Hapus ${title} dari tumpukan loader`}
        title="Hapus dari tumpukan"
        className="absolute right-1 top-1 inline-flex h-4 w-4 cursor-pointer items-center justify-center rounded-full border-0 bg-white/90 text-[#64646E] opacity-70 shadow-sm transition-[opacity,color] hover:text-[#DC2626] focus-visible:opacity-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1E45FB] lg:opacity-0 lg:group-hover:opacity-100 lg:group-focus-within:opacity-100"
      >
        <X className="h-2.5 w-2.5" aria-hidden="true" />
      </button>
    </div>
  );
}

interface LoaderPreviewOverlayProps {
  templateLabel: string;
  config: LoaderTemplateConfig;
  images: string[];
  runId: number;
  finished: boolean;
  onFinish: () => void;
  onReplay: () => void;
  onClose: () => void;
}

function LoaderPreviewOverlay({
  templateLabel,
  config,
  images,
  runId,
  finished,
  onFinish,
  onReplay,
  onClose,
}: LoaderPreviewOverlayProps) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  if (typeof document === 'undefined') return null;

  const durationSec = Math.round((config.durationMs ?? DEFAULT_DURATION_MS) / 100) / 10;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Pratinjau Loader Animasi ${templateLabel}`}
      className="ws-modal-root fixed inset-0 z-[99990] isolate bg-[#0D0D10] [&_button]:!min-h-0 [&_button]:!min-w-0"
    >
      {/* Kontrol melayang di atas stage isolasi animasi agar tidak tertimpa zIndex 2147483646 DeckReveal */}
      <div className="fixed right-4 top-4 z-10 flex items-center gap-3 rounded-lg bg-[#0D0D10]/85 px-3.5 py-2 text-xs text-white backdrop-blur-md">
        <span className="hidden text-[#A1A1AA] sm:inline">
          Pratinjau · {templateLabel}
        </span>
        <button
          type="button"
          onClick={onReplay}
          className="inline-flex h-7 cursor-pointer items-center gap-1.5 border-0 bg-transparent px-1 font-medium text-white transition-colors hover:text-[#60A5FA]"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Putar Ulang</span>
        </button>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex h-7 cursor-pointer items-center gap-1 border-0 bg-transparent px-1 font-medium text-white transition-colors hover:text-[#F87171]"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Tutup</span>
        </button>
      </div>

      {/* Stage animasi sebenarnya — dikurung dalam stacking context z-0 */}
      <div className="relative z-0 h-full w-full isolate">
      {!finished ? (
        config.style === 'hello' ? (
          <HelloIntro key={`hello-${runId}`} allowEmbedded onDone={onFinish} />
        ) : (
          <DeckRevealLoader
            key={`deck-${runId}`}
            images={images}
            durationMs={config.durationMs ?? DEFAULT_DURATION_MS}
            accentColor={config.accentColor || DEFAULT_ACCENT}
            backgroundColor={config.backgroundColor || DEFAULT_BACKGROUND}
            showCounter={config.showCounter !== false}
            onDone={onFinish}
          />
        )
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center gap-4 px-6 text-center text-white">
          <p className="text-sm font-semibold">Pratinjau selesai</p>
          <p className="text-xs text-[#A1A1AA]">
            {config.style === 'hello'
              ? 'Animasi HELLO selesai satu putaran penuh, lalu menampilkan halaman utama.'
              : `Deck Reveal (${images.length} gambar · ${durationSec} dtk) selesai, lalu menampilkan halaman utama.`}
          </p>
          <div className="flex items-center gap-4 pt-1">
            <button
              type="button"
              onClick={onReplay}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-[#1E45FB] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#1638D6]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Putar Ulang</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-9 cursor-pointer items-center gap-1 border-0 bg-transparent px-2 text-xs font-semibold text-[#D4D4D8] transition-colors hover:text-white"
            >
              <span>Tutup</span>
            </button>
          </div>
        </div>
      )}
      </div>
    </div>,
    document.body
  );
}

export default function LoaderManagerForm({
  data,
  projects,
  availableTemplates = [],
  defaultTemplateKey = 'os-desktop',
  onUpdate,
  isLoading,
}: LoaderManagerFormProps) {
  const [config, setConfig] = useState<LoaderConfig>(() => ({
    ...DEFAULT_CONFIG,
    ...data,
    imageProjectIds: data?.imageProjectIds || [],
    perTemplate: data?.perTemplate ? { ...data.perTemplate } : undefined,
  }));

  const saveBar = useSaveBar();
  const [savedSnapshot, setSavedSnapshot] = useState<LoaderConfig>(() => ({
    ...DEFAULT_CONFIG,
    ...data,
    imageProjectIds: data?.imageProjectIds || [],
    perTemplate: data?.perTemplate ? { ...data.perTemplate } : undefined,
  }));

  // Sync state dengan props saat data dari server berubah (hanya bila tidak ada draft lokal)
  const [lastData, setLastData] = useState(data);
  if (data && data !== lastData) {
    const normalizedServer: LoaderConfig = {
      ...DEFAULT_CONFIG,
      ...data,
      imageProjectIds: data.imageProjectIds || [],
      perTemplate: data.perTemplate ? { ...data.perTemplate } : undefined,
    };
    setSavedSnapshot(normalizedServer);
    if (!saveBar.isDirty) {
      setConfig(normalizedServer);
    }
    setLastData(data);
  }

  const showTemplateSwitcher = availableTemplates.length > 1;
  const [selectedTemplate, setSelectedTemplate] = useState<ActiveTemplateKey>(() =>
    availableTemplates.includes(defaultTemplateKey)
      ? defaultTemplateKey
      : (availableTemplates[0] ?? defaultTemplateKey)
  );

  const effectiveTemplateKey: ActiveTemplateKey = showTemplateSwitcher
    ? availableTemplates.includes(selectedTemplate)
      ? selectedTemplate
      : availableTemplates[0]
    : defaultTemplateKey;

  const activeConfig = useMemo<LoaderTemplateConfig>(
    () =>
      normalizeTemplateConfig(
        resolveLoaderConfigForTemplate(config, effectiveTemplateKey)
      ),
    [config, effectiveTemplateKey]
  );

  // Snapshot konfigurasi tiap template untuk board ringkasan (tanpa membuka tab satu-satu).
  const templateConfigs = useMemo(() => {
    const map = new Map<ActiveTemplateKey, LoaderTemplateConfig>();
    for (const tplKey of availableTemplates) {
      map.set(
        tplKey,
        normalizeTemplateConfig(resolveLoaderConfigForTemplate(config, tplKey))
      );
    }
    return map;
  }, [availableTemplates, config]);

  const activeTemplateCount = useMemo(
    () => Array.from(templateConfigs.values()).filter((tpl) => tpl.enabled).length,
    [templateConfigs]
  );

  // Live preview state
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewFinished, setPreviewFinished] = useState(false);
  const [previewRunId, setPreviewRunId] = useState(0);
  const [previewTemplateKey, setPreviewTemplateKey] = useState<ActiveTemplateKey | null>(
    null
  );
  // Dialog "Kelola Gambar" (picker cover Showcase).
  const [coverDialogOpen, setCoverDialogOpen] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  // Project publik yang punya gambar statis layak jadi layer loader.
  const projectsWithImage = useMemo(
    () =>
      projects
        .filter((p) => p.status !== 'draft')
        .map((p) => ({ project: p, imageSrc: pickProjectImage(p) }))
        .filter((item): item is { project: Project; imageSrc: string } => Boolean(item.imageSrc)),
    [projects]
  );

  const imageByProjectId = useMemo(
    () => new Map(projectsWithImage.map((item) => [item.project.id, item])),
    [projectsWithImage]
  );

  // Gambar efektif sebuah template: urutan pilihan, atau fallback 10 cover pertama
  // (identik dengan HomepageLoaderGate) agar thumbnail tidak pernah kosong.
  const imagesForTemplate = useCallback(
    (tplConfig: LoaderTemplateConfig): string[] => {
      const selected = tplConfig.imageProjectIds
        .map((id) => imageByProjectId.get(id))
        .filter(
          (item): item is { project: Project; imageSrc: string } => Boolean(item)
        )
        .map((item) => item.imageSrc);
      if (selected.length > 0) return selected.slice(0, MAX_IMAGES);
      return projectsWithImage.map((item) => item.imageSrc).slice(0, MAX_IMAGES);
    },
    [imageByProjectId, projectsWithImage]
  );

  // Konfigurasi yang sedang dipratinjau (bisa template lain lewat tombol ▶ di board).
  const previewConfig = useMemo(
    () =>
      normalizeTemplateConfig(
        resolveLoaderConfigForTemplate(
          config,
          previewTemplateKey ?? effectiveTemplateKey
        )
      ),
    [config, effectiveTemplateKey, previewTemplateKey]
  );

  const previewImages = useMemo(
    () => imagesForTemplate(previewConfig),
    [imagesForTemplate, previewConfig]
  );

  // Daftar item terpilih yang valid (punya gambar) sesuai urutan aktif
  const selectedItems = useMemo(
    () =>
      activeConfig.imageProjectIds
        .map((id) => imageByProjectId.get(id))
        .filter(
          (item): item is { project: Project; imageSrc: string } => Boolean(item)
        ),
    [activeConfig.imageProjectIds, imageByProjectId]
  );

  const validSelectedIds = useMemo(
    () => selectedItems.map((item) => item.project.id),
    [selectedItems]
  );

  const updateTemplateConfig = useCallback(
    (templateKey: ActiveTemplateKey, updates: Partial<LoaderTemplateConfig>) => {
      const nextTemplateCfg: LoaderTemplateConfig = {
        ...normalizeTemplateConfig(
          resolveLoaderConfigForTemplate(config, templateKey)
        ),
        ...updates,
      };

      // Bangun peta perTemplate agar perubahan satu template tidak memengaruhi template lain.
      const nextPerTemplate: Partial<Record<string, LoaderTemplateConfig>> = {
        ...(config.perTemplate ?? {}),
      };

      if (showTemplateSwitcher) {
        for (const tplKey of availableTemplates) {
          if (!nextPerTemplate[tplKey]) {
            nextPerTemplate[tplKey] = normalizeTemplateConfig(
              resolveLoaderConfigForTemplate(config, tplKey)
            );
          }
        }
      }
      nextPerTemplate[templateKey] = nextTemplateCfg;

      // Mirror field root agar pembaca lama tetap kompatibel:
      // - Mode single-template klien: root mengikuti template klien.
      // - Mode multi-template/owner: root mengikuti os-desktop (tidak terpengaruh edit leafthrough).
      const rootSource = showTemplateSwitcher
        ? normalizeTemplateConfig(
            nextPerTemplate['os-desktop'] ??
              resolveLoaderConfigForTemplate(config, 'os-desktop')
          )
        : nextTemplateCfg;

      const nextConfig: LoaderConfig = {
        enabled: rootSource.enabled,
        style: rootSource.style,
        imageProjectIds: rootSource.imageProjectIds,
        durationMs: rootSource.durationMs,
        accentColor: rootSource.accentColor,
        backgroundColor: rootSource.backgroundColor,
        showCounter: rootSource.showCounter,
        perTemplate: nextPerTemplate,
      };

      setConfig(nextConfig);
      saveBar.markDirty();
    },
    [availableTemplates, config, saveBar, showTemplateSwitcher]
  );

  const updateActiveTemplate = useCallback(
    (updates: Partial<LoaderTemplateConfig>) => {
      updateTemplateConfig(effectiveTemplateKey, updates);
    },
    [effectiveTemplateKey, updateTemplateConfig]
  );

  const handleStyleSelect = (
    templateKey: ActiveTemplateKey,
    style: LoaderStyle
  ) => {
    updateTemplateConfig(templateKey, { style });
    setSelectedTemplate(templateKey);
  };

  const handleSave = useCallback(async () => {
    const res = await saveBar.runSave(async () => onUpdate(config));
    if (res.ok) {
      setSavedSnapshot(config);
    }
  }, [config, onUpdate, saveBar]);

  const handleDiscard = useCallback(() => {
    setConfig(savedSnapshot);
    saveBar.clearDirty();
  }, [saveBar, savedSnapshot]);

  const toggleProject = (id: string) => {
    if (validSelectedIds.includes(id)) {
      updateActiveTemplate({
        imageProjectIds: validSelectedIds.filter((pid) => pid !== id),
      });
      return;
    }
    if (validSelectedIds.length >= MAX_IMAGES) return;
    updateActiveTemplate({ imageProjectIds: [...validSelectedIds, id] });
  };

  const removeProject = useCallback(
    (id: string) => {
      updateActiveTemplate({
        imageProjectIds: validSelectedIds.filter((pid) => pid !== id),
      });
    },
    [validSelectedIds, updateActiveTemplate]
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = validSelectedIds.indexOf(String(active.id));
    const newIndex = validSelectedIds.indexOf(String(over.id));
    if (oldIndex < 0 || newIndex < 0) return;
    updateActiveTemplate({
      imageProjectIds: arrayMove(validSelectedIds, oldIndex, newIndex),
    });
  };

  const openPreview = (templateKey: ActiveTemplateKey) => {
    setPreviewTemplateKey(templateKey);
    setSelectedTemplate(templateKey);
    setPreviewFinished(false);
    setPreviewRunId((prev) => prev + 1);
    setPreviewOpen(true);
  };

  const replayPreview = useCallback(() => {
    setPreviewFinished(false);
    setPreviewRunId((prev) => prev + 1);
  }, []);

  const closePreview = useCallback(() => {
    setPreviewTemplateKey(null);
    setPreviewOpen(false);
    setPreviewFinished(false);
  }, []);

  const canPreview =
    previewConfig.style === 'hello' || previewImages.length > 0;
  const selectedCount = selectedItems.length;
  const durationSec =
    Math.round((activeConfig.durationMs ?? DEFAULT_DURATION_MS) / 100) / 10;

  const selectedTplIndex = Math.max(
    0,
    availableTemplates.indexOf(effectiveTemplateKey)
  );

  const detailContent = (
    <>
      {/* Bar Status Aktif + Tombol Pratinjau */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E6E6EC] pb-5">
        <div className="flex items-center gap-3">
          <button
            type="button"
            role="switch"
            aria-checked={activeConfig.enabled}
            aria-label={`Aktifkan loader animasi ${SHORT_TEMPLATE_LABELS[effectiveTemplateKey]}`}
            disabled={isLoading}
            onClick={() => updateActiveTemplate({ enabled: !activeConfig.enabled })}
            className={`inline-flex h-5 w-9 min-h-0 min-w-0 shrink-0 cursor-pointer items-center rounded-full border-0 p-0.5 transition-colors disabled:opacity-50 ${
              activeConfig.enabled ? 'bg-emerald-600' : 'bg-[#D5D5DC]'
            }`}
          >
            <span
              className={`h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${
                activeConfig.enabled ? 'translate-x-4' : 'translate-x-0'
              }`}
            />
          </button>
          <div>
            <p className="text-sm font-semibold text-[#0D0D10]">
              {activeConfig.enabled ? 'Loader Aktif' : 'Loader Nonaktif'}
            </p>
            <p className="text-xs text-[#64646E]">
              {activeConfig.enabled
                ? 'Animasi tampil sekali per sesi saat pengunjung membuka halaman utama.'
                : effectiveTemplateKey === 'os-desktop'
                  ? 'Saat nonaktif, macOS Desktop memakai layar boot bawaan.'
                  : 'Pengunjung langsung masuk ke halaman utama tanpa animasi tambahan.'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => openPreview(effectiveTemplateKey)}
          disabled={!canPreview}
          title={
            canPreview
              ? 'Lihat animasi loader secara langsung'
              : 'Tambahkan minimal 1 cover gambar di Showcase untuk memutar Deck Reveal'
          }
          className="inline-flex h-9 min-h-0 min-w-0 cursor-pointer items-center gap-1.5 rounded-lg bg-[#1E45FB] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#1638D6] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
          <span>Putar Pratinjau</span>
        </button>
      </div>

      {activeConfig.enabled && (
        <div className="space-y-6">
          {/* Pemilih Gaya — board sudah jadi pemilih saat multi-template */}
          {showTemplateSwitcher ? (
            <div className="flex items-center gap-2.5 rounded-lg border border-[#E6E6EC] bg-[#F8F8F6] px-3 py-2">
              <LoaderStyleVisual
                style={activeConfig.style}
                images={imagesForTemplate(activeConfig)}
                backgroundColor={activeConfig.backgroundColor}
                className="h-9 w-14 shrink-0"
              />
              <p className="min-w-0 text-xs text-[#64646E]">
                Gaya{' '}
                <span className="font-semibold text-[#0D0D10]">
                  {STYLE_OPTIONS.find((opt) => opt.key === activeConfig.style)?.label ??
                    activeConfig.style}
                </span>{' '}
                untuk {SHORT_TEMPLATE_LABELS[effectiveTemplateKey]} — ganti gaya lewat
                board di atas.
              </p>
            </div>
          ) : (
            <section className="space-y-2.5">
              <h3 className="text-xs font-semibold text-[#0D0D10]">Gaya Animasi</h3>
              <div className="grid gap-3 sm:grid-cols-2">
                {STYLE_OPTIONS.map((opt) => (
                  <LoaderStyleOptionCard
                    key={opt.key}
                    option={opt}
                    selected={activeConfig.style === opt.key}
                    images={imagesForTemplate(activeConfig)}
                    backgroundColor={activeConfig.backgroundColor}
                    onSelect={() => updateActiveTemplate({ style: opt.key })}
                  />
                ))}
              </div>
            </section>
          )}

          {activeConfig.style === 'hello' ? (
            <p
              className="sr-only"
              title="Animasi HELLO diputar otomatis selama satu putaran (±6 detik) dengan warna dan tempo bawaan. Klik Putar Pratinjau untuk melihat tampilannya."
            >
              Animasi HELLO diputar otomatis selama satu putaran (±6 detik) dengan warna dan tempo
              bawaan. Klik Putar Pratinjau di kanan atas untuk melihat tampilannya secara langsung.
            </p>
          ) : (
            <>
              {/* Parameter Deck Reveal */}
              <section className="grid gap-5 border-t border-[#E6E6EC] pt-5 md:grid-cols-3">
                {/* Durasi */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="loader-duration"
                      className="text-xs font-semibold text-[#0D0D10]"
                    >
                      Durasi
                    </label>
                    <span className="font-mono text-xs font-semibold text-[#1E45FB]">
                      {durationSec} dtk
                    </span>
                  </div>
                  <input
                    id="loader-duration"
                    type="range"
                    min={MIN_DURATION}
                    max={MAX_DURATION}
                    step={STEP_DURATION}
                    value={activeConfig.durationMs ?? DEFAULT_DURATION_MS}
                    onChange={(e) =>
                      updateActiveTemplate({ durationMs: parseInt(e.target.value, 10) })
                    }
                    className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-[#E6E6EC] accent-[#1E45FB]"
                  />
                  <p className="text-[11px] text-[#8E8E98]">Rentang 1,0 – 10,0 detik.</p>
                </div>

                {/* Warna Background */}
                <div className="space-y-2">
                  <label
                    htmlFor="loader-background"
                    className="block text-xs font-semibold text-[#0D0D10]"
                  >
                    Warna Background
                  </label>
                  <div className="flex items-center gap-2.5">
                    <input
                      id="loader-background"
                      type="color"
                      value={activeConfig.backgroundColor || DEFAULT_BACKGROUND}
                      onChange={(e) =>
                        updateActiveTemplate({ backgroundColor: e.target.value })
                      }
                      className="h-8 w-9 cursor-pointer rounded border border-[#D5D5DC] bg-white p-0.5 focus:border-[#1E45FB] focus:outline-none"
                    />
                    <span className="font-mono text-xs font-semibold uppercase text-[#0D0D10]">
                      {activeConfig.backgroundColor || DEFAULT_BACKGROUND}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#8E8E98]">
                    Warna latar layar animasi Deck Reveal.
                  </p>
                </div>

                {/* Counter [0]-[100] */}
                <div className="space-y-2">
                  <span className="block text-xs font-semibold text-[#0D0D10]">
                    Counter [0]–[100]
                  </span>
                  <div className="flex items-center gap-2.5 pt-0.5">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={activeConfig.showCounter !== false}
                      aria-label="Tampilkan counter persentase 0 sampai 100"
                      onClick={() =>
                        updateActiveTemplate({
                          showCounter: activeConfig.showCounter === false,
                        })
                      }
                      className={`inline-flex h-5 w-9 min-h-0 min-w-0 shrink-0 cursor-pointer items-center rounded-full border-0 p-0.5 transition-colors ${
                        activeConfig.showCounter !== false
                          ? 'bg-emerald-600'
                          : 'bg-[#D5D5DC]'
                      }`}
                    >
                      <span
                        className={`h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${
                          activeConfig.showCounter !== false
                            ? 'translate-x-4'
                            : 'translate-x-0'
                        }`}
                      />
                    </button>
                    <span className="text-xs font-medium text-[#0D0D10]">
                      {activeConfig.showCounter !== false ? 'Tampil' : 'Sembunyi'}
                    </span>
                  </div>
                </div>
              </section>

              {/* Gambar Loader — strip thumbnail rapat; pemilihan cover lewat dialog */}
              <section className="space-y-3 border-t border-[#E6E6EC] pt-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-xs font-semibold text-[#0D0D10]">
                      Gambar Loader
                      <span className="ml-1.5 font-mono text-[11px] font-medium text-[#8E8E98]">
                        {selectedCount}/{MAX_IMAGES} terpilih
                      </span>
                    </h3>
                    <p className="text-[11px] text-[#64646E]">
                      {selectedCount > 0
                        ? 'Seret kartu untuk mengatur urutan tampil — #1 muncul paling awal.'
                        : projectsWithImage.length > 0
                          ? `Belum ada yang dipilih. Loader otomatis memakai ${Math.min(MAX_IMAGES, projectsWithImage.length)} cover Showcase pertama.`
                          : 'Belum ada cover Showcase yang bisa dipakai.'}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    {selectedCount > 0 && (
                      <button
                        type="button"
                        onClick={() => updateActiveTemplate({ imageProjectIds: [] })}
                        title="Kosongkan pilihan dan pakai cover Showcase pertama secara otomatis"
                        className="inline-flex h-8 min-h-0 min-w-0 cursor-pointer items-center gap-1 rounded-lg border-0 bg-transparent px-2 text-xs font-medium text-[#64646E] transition-colors hover:bg-[#FEF2F2] hover:text-[#DC2626] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB]"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Kosongkan</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setCoverDialogOpen(true)}
                      disabled={projectsWithImage.length === 0}
                      title={
                        projectsWithImage.length === 0
                          ? 'Tambahkan cover di menu Showcase terlebih dahulu'
                          : 'Pilih cover Showcase untuk tumpukan loader'
                      }
                      className="inline-flex h-8 min-h-0 min-w-0 cursor-pointer items-center gap-1.5 rounded-lg border border-[#D5D5DC] bg-white px-3 text-xs font-semibold text-[#0D0D10] transition-colors hover:border-[#1E45FB] hover:text-[#1E45FB] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Kelola Gambar</span>
                    </button>
                  </div>
                </div>

                {selectedCount > 0 ? (
                  <DndContext
                    sensors={sensors}
                    collisionDetection={closestCenter}
                    onDragEnd={handleDragEnd}
                  >
                    <SortableContext
                      items={selectedItems.map((item) => item.project.id)}
                      strategy={rectSortingStrategy}
                    >
                      <div className="grid grid-cols-5 gap-2.5">
                        {selectedItems.map((item, idx) => (
                          <SortableCoverTile
                            key={item.project.id}
                            id={item.project.id}
                            order={idx + 1}
                            title={item.project.title}
                            imageSrc={item.imageSrc}
                            onRemove={removeProject}
                          />
                        ))}
                      </div>
                    </SortableContext>
                  </DndContext>
                ) : projectsWithImage.length > 0 ? (
                  <div className="flex flex-wrap items-center gap-3 rounded-xl border border-dashed border-[#D5D5DC] bg-[#F8F8F6] p-3">
                    <div className="flex -space-x-2" aria-hidden="true">
                      {projectsWithImage.slice(0, 5).map(({ project, imageSrc }) => (
                        <img
                          key={project.id}
                          src={imageSrc}
                          alt=""
                          className="h-10 w-10 rounded-md border-2 border-white object-cover"
                        />
                      ))}
                    </div>
                    <p className="min-w-0 flex-1 text-[11px] leading-relaxed text-[#64646E]">
                      Mode otomatis aktif — tidak ada urutan khusus. Klik{' '}
                      <span className="font-semibold text-[#0D0D10]">Kelola Gambar</span>{' '}
                      untuk memilih dan menyusun cover sendiri.
                    </p>
                  </div>
                ) : null}
              </section>
            </>
          )}
        </div>
      )}

      {/* Bilah Simpan Manual + Progress & Animasi Ceklis */}
      <SaveActionBar
        status={saveBar.status}
        errorMessage={saveBar.errorMessage}
        dirtyLabel="Pengaturan loader animasi belum disimpan"
        savingLabel="Menyimpan loader animasi…"
        savedLabel="Loader animasi tersimpan"
        onSave={() => void handleSave()}
        onDiscard={handleDiscard}
        onDismissError={saveBar.dismissError}
      />
    </>
  );

  return (
    <div className="space-y-6">
      {showTemplateSwitcher ? (
        <div className="flex flex-col gap-3 lg:grid lg:grid-cols-[300px_minmax(0,1fr)] lg:items-start lg:gap-x-6">
          <div className="contents lg:sticky lg:top-4 lg:col-start-1 lg:row-start-1 lg:flex lg:flex-col lg:gap-2.5">
            <header className="space-y-1 px-0.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-[#0D0D10]">
                  Loader per Template
                </h3>
                <span className="font-mono text-[11px] font-semibold text-[#8E8E98]">
                  {activeTemplateCount}/{availableTemplates.length} aktif
                </span>
              </div>
              <p className="text-[11px] text-[#64646E]">
                Pilih gaya tiap template sekaligus. Klik baris untuk mengatur
                detailnya.
              </p>
            </header>

            {availableTemplates.map((tplKey, idx) => {
              const tplConfig = templateConfigs.get(tplKey) ?? DEFAULT_TEMPLATE_CONFIG;
              const isSelected = tplKey === effectiveTemplateKey;
              const tplLabel = SHORT_TEMPLATE_LABELS[tplKey];
              const tplImages = imagesForTemplate(tplConfig);
              const tplCanPreview =
                tplConfig.style === 'hello' || tplImages.length > 0;

              return (
                <div
                  key={tplKey}
                  style={{ order: idx * 2 }}
                  className={`rounded-xl border bg-white transition-colors lg:!order-none ${
                    isSelected
                      ? 'border-[#1E45FB]'
                      : 'border-[#E6E6EC] hover:border-[#C7C7D2]'
                  }`}
                >
                  <div className="flex flex-col gap-2.5 p-3">
                    {/* Identitas + toggle aktif */}
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedTemplate(tplKey)}
                        aria-current={isSelected ? 'true' : undefined}
                        aria-label={`Atur detail loader ${tplLabel}`}
                        className="group flex min-w-0 items-start gap-2 border-0 bg-transparent p-0 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB]"
                      >
                        <span
                          aria-hidden="true"
                          className={`mt-1 h-1.5 w-1.5 shrink-0 rounded-full ${
                            tplConfig.enabled ? 'bg-emerald-500' : 'bg-[#D5D5DC]'
                          }`}
                        />
                        <span className="min-w-0">
                          <span
                            className={`block truncate text-xs font-semibold transition-colors ${
                              isSelected
                                ? 'text-[#1E45FB]'
                                : 'text-[#0D0D10] group-hover:text-[#1E45FB]'
                            }`}
                          >
                            {tplLabel}
                          </span>
                          <span className="mt-0.5 block text-[10px] text-[#8E8E98]">
                            {tplConfig.enabled
                              ? `${tplConfig.style === 'hello' ? 'Hello' : 'Deck Reveal'} aktif`
                              : 'Nonaktif'}
                          </span>
                        </span>
                        <ChevronRight
                          className={`mt-0.5 h-3.5 w-3.5 shrink-0 text-[#8E8E98] transition-transform duration-200 lg:hidden ${
                            isSelected ? 'rotate-90 text-[#1E45FB]' : ''
                          }`}
                          aria-hidden="true"
                        />
                      </button>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <span className="text-[10px] font-medium text-[#8E8E98]">
                          Aktif
                        </span>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={tplConfig.enabled}
                          aria-label={`${tplConfig.enabled ? 'Nonaktifkan' : 'Aktifkan'} loader ${tplLabel}`}
                          onClick={() =>
                            updateTemplateConfig(tplKey, {
                              enabled: !tplConfig.enabled,
                            })
                          }
                          className={`inline-flex h-5 w-9 min-h-0 min-w-0 shrink-0 cursor-pointer items-center rounded-full border-0 p-0.5 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB] ${
                            tplConfig.enabled ? 'bg-emerald-600' : 'bg-[#D5D5DC]'
                          }`}
                        >
                          <span
                            aria-hidden="true"
                            className={`block h-4 w-4 rounded-full bg-white transition-transform ${
                              tplConfig.enabled ? 'translate-x-4' : 'translate-x-0'
                            }`}
                          />
                        </button>
                      </div>
                    </div>

                    {/* Dua chip visual (satu gaya per template) + pratinjau */}
                    <div className="flex items-center justify-between gap-2">
                      <div
                        role="radiogroup"
                        aria-label={`Gaya loader ${tplLabel}`}
                        className="flex items-center gap-1.5"
                      >
                        {STYLE_OPTIONS.map((opt) => {
                          const isStyleSelected = tplConfig.style === opt.key;
                          return (
                            <label
                              key={opt.key}
                              title={opt.description}
                              onClick={() => setSelectedTemplate(tplKey)}
                              className={`group relative flex cursor-pointer flex-col gap-1 rounded-lg border bg-white p-1.5 transition-colors ${
                                isStyleSelected
                                  ? 'border-[#1E45FB]'
                                  : 'border-[#E6E6EC] hover:border-[#C7C7D2]'
                              }`}
                            >
                              <input
                                type="radio"
                                name={`loader-style-${tplKey}`}
                                value={opt.key}
                                checked={isStyleSelected}
                                onChange={() => handleStyleSelect(tplKey, opt.key)}
                                className="peer sr-only"
                              />
                              <LoaderStyleVisual
                                style={opt.key}
                                images={tplImages}
                                backgroundColor={tplConfig.backgroundColor}
                                className="h-9 w-16"
                              />
                              <span className="flex items-center justify-between gap-1">
                                <span
                                  className={`text-[10px] font-semibold ${
                                    isStyleSelected
                                      ? 'text-[#1E45FB]'
                                      : 'text-[#0D0D10]'
                                  }`}
                                >
                                  {opt.label}
                                </span>
                                <CheckCircle2
                                  className={`h-3 w-3 shrink-0 transition-opacity ${
                                    isStyleSelected
                                      ? 'text-[#1E45FB] opacity-100'
                                      : 'text-[#D5D5DC] opacity-0 group-hover:opacity-100'
                                  }`}
                                  aria-hidden="true"
                                />
                              </span>
                              <span
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-0 rounded-lg peer-focus-visible:ring-2 peer-focus-visible:ring-[#1E45FB] peer-focus-visible:ring-offset-1"
                              />
                            </label>
                          );
                        })}
                      </div>

                      <button
                        type="button"
                        onClick={() => openPreview(tplKey)}
                        disabled={!tplCanPreview}
                        title={
                          tplCanPreview
                            ? `Putar pratinjau loader ${tplLabel}`
                            : 'Tambahkan minimal 1 cover Showcase untuk memutar Deck Reveal'
                        }
                        aria-label={`Putar pratinjau loader ${tplLabel}`}
                        className="inline-flex h-8 w-8 min-h-0 min-w-0 shrink-0 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent text-[#64646E] transition-colors hover:text-[#1E45FB] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB] disabled:cursor-not-allowed disabled:opacity-30"
                      >
                        <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}

            <p className="px-0.5 text-[11px] text-[#8E8E98]">
              {effectiveTemplateKey === 'leafthrough'
                ? 'Khusus Majalah: loader opsional dan hanya tampil bila diaktifkan.'
                : effectiveTemplateKey === 'depth-scroll'
                  ? 'Khusus Depth Scroll: loader opsional dan hanya tampil bila diaktifkan.'
                  : `Detail di kanan berlaku untuk ${SHORT_TEMPLATE_LABELS[effectiveTemplateKey]}.`}
            </p>
          </div>

          <div
            style={{ order: selectedTplIndex * 2 + 1 }}
            className="min-w-0 lg:col-start-2 lg:row-start-1 lg:!order-none"
          >
            {detailContent}
          </div>
        </div>
      ) : (
        detailContent
      )}


      {/* Dialog Kelola Gambar Loader */}
      {coverDialogOpen && (
        <LoaderCoverDialog
          templateLabel={SHORT_TEMPLATE_LABELS[effectiveTemplateKey]}
          covers={projectsWithImage.map(({ project, imageSrc }) => ({
            id: project.id,
            title: project.title,
            imageSrc,
          }))}
          selectedIds={validSelectedIds}
          maxImages={MAX_IMAGES}
          onToggle={toggleProject}
          onClear={() => updateActiveTemplate({ imageProjectIds: [] })}
          onClose={() => setCoverDialogOpen(false)}
        />
      )}

      {/* Portal Pratinjau Langsung */}
      {previewOpen && (
        <LoaderPreviewOverlay
          templateLabel={
            SHORT_TEMPLATE_LABELS[previewTemplateKey ?? effectiveTemplateKey]
          }
          config={previewConfig}
          images={previewImages}
          runId={previewRunId}
          finished={previewFinished}
          onFinish={() => setPreviewFinished(true)}
          onReplay={replayPreview}
          onClose={closePreview}
        />
      )}
    </div>
  );
}
