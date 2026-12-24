'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LayoutGroup, motion, useReducedMotion } from 'motion/react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  FileText,
  Folder,
  Grid,
  LayoutGrid,
  Mail,
  Minus,
  Plus,
  RotateCcw,
  StickyNote,
  User,
  X,
} from 'lucide-react';
import type {
  DesktopIconPosition,
  DesktopIconSize,
  DesktopPreferences,
  DockPreferences,
  UpdateAboutData,
  WallpaperConfig,
  WindowPreferences,
} from '@/types/about';
import type { Project } from '@/types/projects';
import type { NoteData } from '@/components/os/ui/elements/StickyNoteItem';
import AppIcon from '@/components/os/ui/AppIcon';
import WhatsAppIcon from '@/components/os/ui/WhatsAppIcon';
import { resolveCover } from '@/lib/images';
import { isVideoLink } from '@/lib/media';
import { getWritableCsrfToken } from '@/lib/security/client-csrf';
import SaveActionBar, { useSaveBar, type SaveResult } from '@/components/admin/SaveActionBar';
import { extractApiErrorMessage, formatSaveError } from '@/lib/admin/saveFeedback';
import {
  ADMIN_DATA_GC_TIME,
  ADMIN_DATA_STALE_TIME,
  ADMIN_QUERY_KEYS,
  fetchAdminStickyNotes,
} from '../../lib/adminQueries';
import {
  STUDIO_REF_H,
  STUDIO_REF_W,
  applyNoteFrameToNote,
  clampIconPosition,
  clampNoteFrame,
  clampWindowFrame,
  computeGridSlot,
  findOpenIconSlot,
  getIconDimensions,
  resolveAboutWindowFrame,
  resolveIconItem,
  resolveNoteFrame,
  round2,
  serializeIconPosition,
  serializeWindowFrame,
  stripHtmlPreview,
  type StudioIconItem,
  type StudioNoteFrame,
  type StudioWindowFrame,
} from './desktopStudioMath';

const SHORTCUT_HOME_ID = 'shortcut-home';
const SIZE_OPTIONS: Array<{ value: DesktopIconSize; label: string }> = [
  { value: 'small', label: 'Kecil' },
  { value: 'medium', label: 'Sedang' },
  { value: 'large', label: 'Besar' },
];

const DOCK_PREVIEW_APPS = [
  { id: 'projects', label: 'Projects', icon: <AppIcon icon={Grid} color="from-zinc-700 to-zinc-900" /> },
  { id: 'about', label: 'About Me', icon: <AppIcon icon={User} color="from-gray-300 to-gray-400" /> },
  { id: 'whatsapp', label: 'WhatsApp', icon: <WhatsAppIcon /> },
  { id: 'contact', label: 'Contact', icon: <AppIcon icon={Mail} color="from-blue-400 to-indigo-500" /> },
  { id: 'notes', label: 'Notes', icon: <AppIcon icon={FileText} color="from-yellow-300 to-orange-400" /> },
];

type SelectedTarget =
  | { kind: 'icon'; id: string }
  | { kind: 'note'; id: string }
  | { kind: 'window'; id: 'about' }
  | null;

type ActivePointerInteraction =
  | {
      mode: 'drag-icon';
      id: string;
      pointerId: number;
      startClientX: number;
      startClientY: number;
      originX: number;
      originY: number;
    }
  | {
      mode: 'drag-note';
      id: string;
      pointerId: number;
      startClientX: number;
      startClientY: number;
      originX: number;
      originY: number;
    }
  | {
      mode: 'resize-note';
      id: string;
      pointerId: number;
      startClientX: number;
      startClientY: number;
      originW: number;
      originH: number;
    }
  | {
      mode: 'drag-window';
      pointerId: number;
      startClientX: number;
      startClientY: number;
      originX: number;
      originY: number;
    }
  | {
      mode: 'resize-window';
      pointerId: number;
      startClientX: number;
      startClientY: number;
      originW: number;
      originH: number;
    };

export interface DesktopLayoutStudioProps {
  projects: Project[];
  data?: DesktopPreferences;
  wallpaperConfig?: WallpaperConfig;
  dockConfig?: DockPreferences;
  windowPreferences?: WindowPreferences;
  heroTitle?: string;
  heroName?: string;
  heroRole?: string;
  csrfToken?: string | null;
  onSaveAbout?: (
    update: UpdateAboutData
  ) => Promise<SaveResult | boolean | void> | void;
  /** Legacy callback fallback untuk route standalone lama. */
  onUpdate?: (data: DesktopPreferences) => Promise<SaveResult | boolean | void> | void;
}

function pickProjectThumb(project: Project): string | null {
  if (!project.cover) return null;
  const cover = resolveCover(project);
  if (cover.kind === 'image') return cover.src;
  return cover.poster ?? null;
}

function resolveWallpaperStage(wallpaperConfig?: WallpaperConfig): {
  src: string | null;
  blur: number;
} {
  if (!wallpaperConfig?.collection?.length) return { src: null, blur: 0 };
  const active =
    wallpaperConfig.collection.find((w) => w.id === wallpaperConfig.activeWallpaperId) ??
    wallpaperConfig.collection[0];
  if (!active) return { src: null, blur: 0 };
  const blur = active.blur ?? wallpaperConfig.blur ?? 0;
  if (isVideoLink(active.url)) {
    return { src: active.posterUrl || null, blur };
  }
  return { src: active.url || null, blur };
}

export default function DesktopLayoutStudio({
  projects,
  data,
  wallpaperConfig,
  dockConfig,
  windowPreferences,
  heroTitle,
  heroName,
  heroRole,
  csrfToken = null,
  onSaveAbout,
  onUpdate,
}: DesktopLayoutStudioProps) {
  const prefersReducedMotion = useReducedMotion();
  const queryClient = useQueryClient();
  const saveBar = useSaveBar();

  // Hanya proyek berstatus publik yang tampil di desktop pengunjung
  const publishedProjects = useMemo(
    () => projects.filter((p) => p.status !== 'draft'),
    [projects]
  );

  const projectById = useMemo(
    () => new Map(publishedProjects.map((p) => [p.id, p])),
    [publishedProjects]
  );

  // Muat Sticky Notes dari cache React Query (terbagi dengan panel Catatan Tempel)
  const notesQuery = useQuery({
    queryKey: ADMIN_QUERY_KEYS.stickyNotes,
    queryFn: fetchAdminStickyNotes,
    staleTime: ADMIN_DATA_STALE_TIME,
    gcTime: ADMIN_DATA_GC_TIME,
  });

  const activeNotes = useMemo(
    () => (notesQuery.data ?? []).filter((n) => !n.isDeleted),
    [notesQuery.data]
  );

  // Bangun daftar ikon awal dari desktopPreferences
  const buildInitialIcons = useCallback((): StudioIconItem[] => {
    const savedPositions = data?.iconPositions ?? {};
    const validVisibleIds = (data?.visibleProjectIds ?? []).filter((id) =>
      projectById.has(id)
    );
    const hasExplicitStudioSave = Boolean(savedPositions[SHORTCUT_HOME_ID]);
    const seedProjectIds =
      validVisibleIds.length > 0
        ? validVisibleIds
        : hasExplicitStudioSave
          ? []
          : publishedProjects.slice(0, data?.maxIcons || 8).map((p) => p.id);

    const list: StudioIconItem[] = [
      resolveIconItem(SHORTCUT_HOME_ID, savedPositions[SHORTCUT_HOME_ID], 0),
    ];
    seedProjectIds.forEach((id, idx) => {
      list.push(resolveIconItem(id, savedPositions[id], idx + 1, projectById.get(id)));
    });
    return list;
  }, [data, projectById, publishedProjects]);

  const [icons, setIcons] = useState<StudioIconItem[]>(() => buildInitialIcons());
  const [aboutWindow, setAboutWindow] = useState<StudioWindowFrame>(() =>
    resolveAboutWindowFrame(windowPreferences?.about)
  );
  const [noteFrames, setNoteFrames] = useState<Record<string, StudioNoteFrame>>(() => {
    const map: Record<string, StudioNoteFrame> = {};
    activeNotes.forEach((note, idx) => {
      map[note.id] = resolveNoteFrame(note, idx);
    });
    return map;
  });

  const [selected, setSelected] = useState<SelectedTarget>(null);
  const [showAboutLayer, setShowAboutLayer] = useState(true);
  const [showNotesLayer, setShowNotesLayer] = useState(true);
  const [notesDirty, setNotesDirty] = useState(false);
  const [draggingId, setDraggingId] = useState<string | null>(null);

  const stageContainerRef = useRef<HTMLDivElement | null>(null);
  const [stageWidth, setStageWidth] = useState<number>(960);
  const interactionRef = useRef<ActivePointerInteraction | null>(null);
  const didDragRef = useRef(false);
  const scaleRef = useRef<number>(960 / STUDIO_REF_W);

  // Re-sync props dari server hanya saat user tidak memiliki perubahan belum tersimpan
  const [lastSyncKey, setLastSyncKey] = useState(() =>
    JSON.stringify({
      ids: data?.visibleProjectIds ?? [],
      iconPositions: data?.iconPositions ?? null,
      win: windowPreferences?.about ?? null,
      projCount: publishedProjects.length,
    })
  );
  const currentSyncKey = JSON.stringify({
    ids: data?.visibleProjectIds ?? [],
    iconPositions: data?.iconPositions ?? null,
    win: windowPreferences?.about ?? null,
    projCount: publishedProjects.length,
  });
  if (currentSyncKey !== lastSyncKey) {
    setLastSyncKey(currentSyncKey);
    if (!saveBar.isDirty) {
      setIcons(buildInitialIcons());
      setAboutWindow(resolveAboutWindowFrame(windowPreferences?.about));
    }
  }

  // Sync catatan tempel baru yang masuk dari server
  const [lastNoteSyncKey, setLastNoteSyncKey] = useState(() =>
    activeNotes
      .map((n) => `${n.id}:${n.x}:${n.y}:${n.width}:${n.height}:${n.zIndex}:${n.xPct}:${n.yPct}:${n.widthPct}:${n.heightPct}`)
      .join('|')
  );
  const currentNoteSyncKey = activeNotes
    .map((n) => `${n.id}:${n.x}:${n.y}:${n.width}:${n.height}:${n.zIndex}:${n.xPct}:${n.yPct}:${n.widthPct}:${n.heightPct}`)
    .join('|');
  if (currentNoteSyncKey !== lastNoteSyncKey) {
    setLastNoteSyncKey(currentNoteSyncKey);
    if (!notesDirty) {
      const nextMap: Record<string, StudioNoteFrame> = {};
      activeNotes.forEach((note, idx) => {
        nextMap[note.id] = resolveNoteFrame(note, idx);
      });
      setNoteFrames(nextMap);
    }
  }

  // Pantau lebar panggung untuk skala presisi 16:10 (1440×900)
  useEffect(() => {
    const el = stageContainerRef.current;
    if (!el) return;
    const measure = () => {
      const w = el.clientWidth;
      if (w > 0) {
        setStageWidth(w);
        scaleRef.current = w / STUDIO_REF_W;
      }
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const stageScale = Math.max(0.2, stageWidth / STUDIO_REF_W);
  const wallpaper = useMemo(() => resolveWallpaperStage(wallpaperConfig), [wallpaperConfig]);

  const visibleDockApps = useMemo(() => {
    const defaultIndexMap = new Map(DOCK_PREVIEW_APPS.map((a, idx) => [a.id, idx]));
    return DOCK_PREVIEW_APPS.filter((a) => !dockConfig?.[a.id]?.isHidden).sort((a, b) => {
      const oA = dockConfig?.[a.id]?.order ?? defaultIndexMap.get(a.id) ?? 99;
      const oB = dockConfig?.[b.id]?.order ?? defaultIndexMap.get(b.id) ?? 99;
      return oA - oB;
    });
  }, [dockConfig]);

  // Daftar proyek aktif di desktop vs yang tersedia di rak horizontal bawah
  const desktopProjectIdSet = useMemo(
    () => new Set(icons.filter((i) => i.id !== SHORTCUT_HOME_ID).map((i) => i.id)),
    [icons]
  );

  const trayProjects = useMemo(
    () => publishedProjects.filter((p) => !desktopProjectIdSet.has(p.id)),
    [publishedProjects, desktopProjectIdSet]
  );

  // Hitung max & min z-index seluruh elemen di panggung
  const getZRange = useCallback(() => {
    const zs: number[] = [aboutWindow.zIndex];
    icons.forEach((i) => zs.push(i.zIndex));
    Object.values(noteFrames).forEach((n) => zs.push(n.zIndex));
    return {
      min: Math.min(...zs),
      max: Math.max(...zs),
    };
  }, [aboutWindow.zIndex, icons, noteFrames]);

  const bringSelected = useCallback(
    (direction: 'front' | 'back') => {
      if (!selected) return;
      const { min, max } = getZRange();
      const shouldNormalize =
        (direction === 'front' && max >= 790) || (direction === 'back' && min <= 1);

      if (shouldNormalize) {
        type Entry = { key: string; kind: 'icon' | 'window' | 'note'; id: string; z: number };
        const entries: Entry[] = [
          { key: 'window:about', kind: 'window' as const, id: 'about', z: aboutWindow.zIndex },
          ...icons.map((i) => ({ key: `icon:${i.id}`, kind: 'icon' as const, id: i.id, z: i.zIndex })),
          ...Object.entries(noteFrames).map(([id, n]) => ({
            key: `note:${id}`,
            kind: 'note' as const,
            id,
            z: n.zIndex,
          })),
        ].sort((a, b) => a.z - b.z);

        const selKey = `${selected.kind}:${selected.id}`;
        const ordered = [
          ...(direction === 'back' ? entries.filter((e) => e.key === selKey) : []),
          ...entries.filter((e) => e.key !== selKey),
          ...(direction === 'front' ? entries.filter((e) => e.key === selKey) : []),
        ];
        const nextZMap = new Map(ordered.map((e, idx) => [e.key, 10 + idx]));

        setAboutWindow((prev) => ({ ...prev, zIndex: nextZMap.get('window:about') ?? prev.zIndex }));
        setIcons((prev) =>
          prev.map((item) => ({ ...item, zIndex: nextZMap.get(`icon:${item.id}`) ?? item.zIndex }))
        );
        setNoteFrames((prev) => {
          const next = { ...prev };
          for (const id of Object.keys(next)) {
            const z = nextZMap.get(`note:${id}`);
            if (z !== undefined) next[id] = { ...next[id], zIndex: z };
          }
          return next;
        });
        if (Object.keys(noteFrames).length > 0) setNotesDirty(true);
        saveBar.markDirty();
        return;
      }

      const targetZ =
        direction === 'front' ? Math.min(790, max + 1) : Math.max(1, min - 1);

      if (selected.kind === 'icon') {
        setIcons((prev) =>
          prev.map((item) => (item.id === selected.id ? { ...item, zIndex: targetZ } : item))
        );
      } else if (selected.kind === 'window') {
        setAboutWindow((prev) => ({ ...prev, zIndex: targetZ }));
      } else if (selected.kind === 'note') {
        setNoteFrames((prev) => {
          const curr = prev[selected.id];
          if (!curr) return prev;
          return { ...prev, [selected.id]: { ...curr, zIndex: targetZ } };
        });
        setNotesDirty(true);
      }
      saveBar.markDirty();
    },
    [aboutWindow.zIndex, getZRange, icons, noteFrames, saveBar, selected]
  );

  const addProjectToDesktop = useCallback(
    (projectId: string) => {
      const project = projectById.get(projectId);
      if (!project) return;

      setIcons((prev) => {
        if (prev.some((item) => item.id === projectId)) return prev;
        const slot = findOpenIconSlot(prev);
        const maxZ = Math.max(
          aboutWindow.zIndex,
          ...prev.map((i) => i.zIndex),
          ...Object.values(noteFrames).map((n) => n.zIndex)
        );
        const newIcon: StudioIconItem = {
          id: projectId,
          x: slot.x,
          y: slot.y,
          size: 'medium',
          zIndex: Math.min(790, maxZ + 1),
        };
        return [...prev, newIcon];
      });
      setSelected({ kind: 'icon', id: projectId });
      saveBar.markDirty();
    },
    [aboutWindow.zIndex, noteFrames, projectById, saveBar]
  );

  const removeProjectFromDesktop = useCallback(
    (projectId: string) => {
      if (projectId === SHORTCUT_HOME_ID) return;
      setIcons((prev) => prev.filter((item) => item.id !== projectId));
      setSelected((prev) =>
        prev?.kind === 'icon' && prev.id === projectId ? null : prev
      );
      saveBar.markDirty();
    },
    [saveBar]
  );

  const updateIconSize = useCallback(
    (id: string, size: DesktopIconSize) => {
      setIcons((prev) =>
        prev.map((item) => {
          if (item.id !== id) return item;
          const dims = getIconDimensions(size, projectById.get(id));
          const clamped = clampIconPosition(item.x, item.y, dims.width, dims.height);
          return { ...item, size, x: clamped.x, y: clamped.y };
        })
      );
      saveBar.markDirty();
    },
    [projectById, saveBar]
  );

  const handleArrangeGrid = useCallback(() => {
    setIcons((prev) =>
      prev.map((item, idx) => {
        const slot = computeGridSlot(idx);
        const dims = getIconDimensions(item.size, projectById.get(item.id));
        const clamped = clampIconPosition(slot.x, slot.y, dims.width, dims.height);
        return { ...item, x: clamped.x, y: clamped.y };
      })
    );
    saveBar.markDirty();
  }, [projectById, saveBar]);

  // Keyboard nudge & hapus cepat
  useEffect(() => {
    if (!selected) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (event.key === 'Escape') {
        setSelected(null);
        return;
      }

      if (
        (event.key === 'Delete' || event.key === 'Backspace') &&
        selected.kind === 'icon' &&
        selected.id !== SHORTCUT_HOME_ID
      ) {
        event.preventDefault();
        removeProjectFromDesktop(selected.id);
        return;
      }

      const step = event.shiftKey ? 30 : 10;
      let dx = 0;
      let dy = 0;
      if (event.key === 'ArrowLeft') dx = -step;
      else if (event.key === 'ArrowRight') dx = step;
      else if (event.key === 'ArrowUp') dy = -step;
      else if (event.key === 'ArrowDown') dy = step;
      else return;

      event.preventDefault();

      if (selected.kind === 'icon') {
        setIcons((prev) =>
          prev.map((item) => {
            if (item.id !== selected.id) return item;
            const dims = getIconDimensions(item.size, projectById.get(item.id));
            const clamped = clampIconPosition(
              item.x + dx,
              item.y + dy,
              dims.width,
              dims.height
            );
            return { ...item, x: clamped.x, y: clamped.y };
          })
        );
        saveBar.markDirty();
      } else if (selected.kind === 'window') {
        setAboutWindow((prev) =>
          clampWindowFrame({ ...prev, x: prev.x + dx, y: prev.y + dy })
        );
        saveBar.markDirty();
      } else if (selected.kind === 'note') {
        setNoteFrames((prev) => {
          const curr = prev[selected.id];
          if (!curr) return prev;
          return {
            ...prev,
            [selected.id]: clampNoteFrame({ ...curr, x: curr.x + dx, y: curr.y + dy }),
          };
        });
        setNotesDirty(true);
        saveBar.markDirty();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [projectById, removeProjectFromDesktop, saveBar, selected]);

  // Pointer drag & resize handlers (terhubung ke panggung dengan setPointerCapture)
  const handleStagePointerMove = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      const active = interactionRef.current;
      if (!active || active.pointerId !== event.pointerId) return;

      const scale = Math.max(0.2, scaleRef.current);
      const dx = (event.clientX - active.startClientX) / scale;
      const dy = (event.clientY - active.startClientY) / scale;
      if (Math.hypot(dx, dy) > 3) {
        didDragRef.current = true;
      }

      if (active.mode === 'drag-icon') {
        setIcons((prev) =>
          prev.map((item) => {
            if (item.id !== active.id) return item;
            const dims = getIconDimensions(item.size, projectById.get(item.id));
            const clamped = clampIconPosition(
              active.originX + dx,
              active.originY + dy,
              dims.width,
              dims.height
            );
            return { ...item, x: clamped.x, y: clamped.y };
          })
        );
        saveBar.markDirty();
      } else if (active.mode === 'drag-note') {
        setNoteFrames((prev) => {
          const curr = prev[active.id];
          if (!curr) return prev;
          return {
            ...prev,
            [active.id]: clampNoteFrame({
              ...curr,
              x: active.originX + dx,
              y: active.originY + dy,
            }),
          };
        });
        setNotesDirty(true);
        saveBar.markDirty();
      } else if (active.mode === 'resize-note') {
        setNoteFrames((prev) => {
          const curr = prev[active.id];
          if (!curr) return prev;
          return {
            ...prev,
            [active.id]: clampNoteFrame({
              ...curr,
              width: active.originW + dx,
              height: active.originH + dy,
            }),
          };
        });
        setNotesDirty(true);
        saveBar.markDirty();
      } else if (active.mode === 'drag-window') {
        setAboutWindow((prev) =>
          clampWindowFrame({
            ...prev,
            x: active.originX + dx,
            y: active.originY + dy,
          })
        );
        saveBar.markDirty();
      } else if (active.mode === 'resize-window') {
        setAboutWindow((prev) =>
          clampWindowFrame({
            ...prev,
            width: active.originW + dx,
            height: active.originH + dy,
          })
        );
        saveBar.markDirty();
      }
    },
    [projectById, saveBar]
  );

  const endInteraction = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    const active = interactionRef.current;
    if (!active || active.pointerId !== event.pointerId) return;
    interactionRef.current = null;
    setDraggingId(null);
    try {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
    } catch {
      // Abaikan bila pointer sudah lepas
    }
  }, []);

  const beginInteraction = useCallback(
    (
      event: React.PointerEvent,
      interaction: ActivePointerInteraction,
      dragTag: string
    ) => {
      event.stopPropagation();
      event.preventDefault();
      didDragRef.current = false;
      interactionRef.current = interaction;
      setDraggingId(dragTag);
      try {
        stageContainerRef.current?.setPointerCapture(event.pointerId);
      } catch {
        // Fallback jika browser menolak pointer capture
      }
    },
    []
  );

  // Kembalikan panggung ke snapshot tersimpan terakhir
  const handleDiscard = useCallback(() => {
    setIcons(buildInitialIcons());
    setAboutWindow(resolveAboutWindowFrame(windowPreferences?.about));
    const resetNotes: Record<string, StudioNoteFrame> = {};
    activeNotes.forEach((note, idx) => {
      resetNotes[note.id] = resolveNoteFrame(note, idx);
    });
    setNoteFrames(resetNotes);
    setSelected(null);
    setNotesDirty(false);
    saveBar.clearDirty();
  }, [activeNotes, buildInitialIcons, saveBar, windowPreferences?.about]);

  // Simpan semua perubahan tata letak (ikon + jendela About Me + sticky notes)
  const handleSave = async () => {
    await saveBar.runSave(async (): Promise<SaveResult> => {
      try {
        const existingIconPositions = data?.iconPositions ?? {};
        // Hanya kirim key ikon aktif agar field legacy dari endpoint lain tidak memicu error Zod .strict().
        const nextIconPositions: Record<string, DesktopIconPosition> = {};
        icons.forEach((icon) => {
          nextIconPositions[icon.id] = serializeIconPosition(
            icon,
            existingIconPositions[icon.id]
          );
        });

        const activeProjectIds = icons
          .filter((i) => i.id !== SHORTCUT_HOME_ID)
          .map((i) => i.id);

        const nextDesktopPrefs: DesktopPreferences = {
          visibleProjectIds: activeProjectIds,
          maxIcons: Math.max(
            1,
            Math.min(100, Math.max(activeProjectIds.length, data?.maxIcons ?? 12))
          ),
          layout: 'scattered',
          iconPositions: nextIconPositions,
        };

        const nextWindowPrefs: WindowPreferences = {
          about: serializeWindowFrame(aboutWindow),
        };

        // 1. Simpan desktopPreferences + windowPreferences ke /api/about
        if (onSaveAbout) {
          const res = await onSaveAbout({
            desktopPreferences: nextDesktopPrefs,
            windowPreferences: nextWindowPrefs,
          });
          if (res === false) {
            return {
              ok: false,
              error: 'Gagal menyimpan tata letak ikon & jendela. Periksa koneksi lalu coba lagi.',
            };
          }
          if (res && typeof res === 'object' && 'ok' in res && !res.ok) {
            return res;
          }
        } else if (onUpdate) {
          const res = await onUpdate(nextDesktopPrefs);
          if (res === false) {
            return {
              ok: false,
              error: 'Gagal menyimpan tata letak ikon desktop. Periksa koneksi lalu coba lagi.',
            };
          }
          if (res && typeof res === 'object' && 'ok' in res && !res.ok) {
            return res;
          }
        }

        // 2. Simpan posisi & ukuran Sticky Notes jika diubah (hanya bila data asli sudah dimuat)
        if (notesDirty && notesQuery.data && !notesQuery.isPlaceholderData) {
          const updatedNotes: NoteData[] = notesQuery.data.map((note) => {
            const frame = noteFrames[note.id];
            return frame ? applyNoteFrameToNote(note, frame) : note;
          });

          const noteRes = await fetch('/api/sticky-notes', {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
              'x-csrf-token': getWritableCsrfToken(csrfToken),
            },
            credentials: 'include',
            body: JSON.stringify(updatedNotes),
          });

          if (!noteRes.ok) {
            const noteErr = await extractApiErrorMessage(noteRes);
            return {
              ok: false,
              status: noteRes.status,
              error: `Ikon & jendela About Me sudah tersimpan, namun posisi catatan tempel gagal disimpan: ${noteErr}`,
            };
          }
          queryClient.setQueryData(ADMIN_QUERY_KEYS.stickyNotes, updatedNotes);
        }

        setNotesDirty(false);
        return { ok: true };
      } catch (err) {
        return { ok: false, error: formatSaveError(err) };
      }
    });
  };

  const selectedIcon =
    selected?.kind === 'icon'
      ? icons.find((i) => i.id === selected.id) ?? null
      : null;
  const selectedNoteFrame =
    selected?.kind === 'note' ? noteFrames[selected.id] ?? null : null;

  const springTransition = prefersReducedMotion
    ? { duration: 0 }
    : { type: 'spring' as const, stiffness: 360, damping: 28, mass: 0.85 };

  return (
    <LayoutGroup id="desktop-layout-studio">
      <div className="space-y-4">
        {/* Bar Kontrol Atas — Layer Toggles + Rapikan Grid + Simpan */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-y border-[#E6E6EC] py-3">
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              aria-pressed={showAboutLayer}
              onClick={() => {
                setShowAboutLayer((prev) => !prev);
                if (showAboutLayer && selected?.kind === 'window') setSelected(null);
              }}
              className={`inline-flex h-8 min-h-0 min-w-0 cursor-pointer items-center gap-1.5 border-0 bg-transparent px-0 text-xs font-semibold transition-colors ${
                showAboutLayer
                  ? 'text-[#1E45FB]'
                  : 'text-[#64646E] hover:text-[#0D0D10]'
              }`}
            >
              {showAboutLayer ? (
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>Jendela About Me</span>
            </button>

            <button
              type="button"
              aria-pressed={showNotesLayer}
              onClick={() => {
                setShowNotesLayer((prev) => !prev);
                if (showNotesLayer && selected?.kind === 'note') setSelected(null);
              }}
              className={`inline-flex h-8 min-h-0 min-w-0 cursor-pointer items-center gap-1.5 border-0 bg-transparent px-0 text-xs font-semibold transition-colors ${
                showNotesLayer
                  ? 'text-[#1E45FB]'
                  : 'text-[#64646E] hover:text-[#0D0D10]'
              }`}
            >
              <StickyNote className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Catatan ({activeNotes.length})</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleArrangeGrid}
            className="inline-flex h-8 min-h-0 min-w-0 cursor-pointer items-center gap-1.5 border-0 bg-transparent px-0 text-xs font-semibold text-[#0D0D10] transition-colors hover:text-[#1E45FB]"
          >
            <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Rapikan Grid</span>
          </button>
        </div>

        {/* Inspector Kontekstual — properti item terpilih */}
        <div className="flex min-h-[38px] flex-wrap items-center justify-between gap-3 text-xs">
          {selectedIcon ? (
            <>
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-semibold text-[#0D0D10]">
                  {selectedIcon.id === SHORTCUT_HOME_ID
                    ? 'Folder My Projects'
                    : projectById.get(selectedIcon.id)?.title ?? 'Ikon'}
                </span>
                <span className="font-mono text-[11px] text-[#64646E]">
                  {round2((selectedIcon.x / STUDIO_REF_W) * 100)}% ·{' '}
                  {round2((selectedIcon.y / STUDIO_REF_H) * 100)}% · z{selectedIcon.zIndex}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <div className="flex items-center gap-2" role="group" aria-label="Ukuran ikon">
                  <span className="text-[11px] text-[#64646E]">Ukuran:</span>
                  {SIZE_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      aria-pressed={selectedIcon.size === opt.value}
                      onClick={() => updateIconSize(selectedIcon.id, opt.value)}
                      className={`h-7 min-h-0 min-w-0 cursor-pointer border-0 bg-transparent px-0 text-xs transition-colors ${
                        selectedIcon.size === opt.value
                          ? 'font-bold text-[#1E45FB]'
                          : 'font-medium text-[#64646E] hover:text-[#0D0D10]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => bringSelected('front')}
                    className="inline-flex h-7 min-h-0 min-w-0 cursor-pointer items-center gap-1 border-0 bg-transparent px-0 text-xs font-semibold text-[#0D0D10] transition-colors hover:text-[#1E45FB]"
                  >
                    <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Depan</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => bringSelected('back')}
                    className="inline-flex h-7 min-h-0 min-w-0 cursor-pointer items-center gap-1 border-0 bg-transparent px-0 text-xs font-semibold text-[#0D0D10] transition-colors hover:text-[#1E45FB]"
                  >
                    <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Belakang</span>
                  </button>
                </div>

                {selectedIcon.id !== SHORTCUT_HOME_ID && (
                  <button
                    type="button"
                    onClick={() => removeProjectFromDesktop(selectedIcon.id)}
                    className="inline-flex h-7 min-h-0 min-w-0 cursor-pointer items-center gap-1 border-0 bg-transparent px-0 text-xs font-semibold text-[#64646E] transition-colors hover:text-[#DC2626]"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Keluarkan</span>
                  </button>
                )}
              </div>
            </>
          ) : selected?.kind === 'window' ? (
            <>
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-semibold text-[#0D0D10]">Jendela About Me</span>
                <span className="font-mono text-[11px] text-[#64646E]">
                  {aboutWindow.width}×{aboutWindow.height}px · z{aboutWindow.zIndex}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <div className="flex items-center gap-1.5" role="group" aria-label="Ubah ukuran jendela About Me">
                  <button
                    type="button"
                    aria-label="Perkecil jendela About Me"
                    onClick={() => {
                      setAboutWindow((prev) =>
                        clampWindowFrame({
                          ...prev,
                          width: prev.width - 60,
                          height: prev.height - 40,
                        })
                      );
                      saveBar.markDirty();
                    }}
                    className="inline-flex h-7 w-7 min-h-0 min-w-0 cursor-pointer items-center justify-center border-0 bg-transparent text-[#0D0D10] transition-colors hover:text-[#1E45FB]"
                  >
                    <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <span className="text-[11px] font-medium text-[#64646E]">Ukuran</span>
                  <button
                    type="button"
                    aria-label="Perbesar jendela About Me"
                    onClick={() => {
                      setAboutWindow((prev) =>
                        clampWindowFrame({
                          ...prev,
                          width: prev.width + 60,
                          height: prev.height + 40,
                        })
                      );
                      saveBar.markDirty();
                    }}
                    className="inline-flex h-7 w-7 min-h-0 min-w-0 cursor-pointer items-center justify-center border-0 bg-transparent text-[#0D0D10] transition-colors hover:text-[#1E45FB]"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={aboutWindow.isOpenByDefault}
                    aria-label="Buka jendela About Me otomatis saat pengunjung datang"
                    onClick={() => {
                      setAboutWindow((prev) => ({
                        ...prev,
                        isOpenByDefault: !prev.isOpenByDefault,
                      }));
                      saveBar.markDirty();
                    }}
                    className={`inline-flex h-5 w-9 min-h-0 min-w-0 shrink-0 cursor-pointer items-center rounded-full border-0 p-0.5 transition-colors ${
                      aboutWindow.isOpenByDefault ? 'bg-emerald-600' : 'bg-[#D5D5DC]'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`block h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${
                        aboutWindow.isOpenByDefault ? 'translate-x-4' : 'translate-x-0'
                      }`}
                    />
                  </button>
                  <span className="text-xs font-medium text-[#0D0D10]">
                    {aboutWindow.isOpenByDefault ? 'Terbuka otomatis' : 'Tertutup saat awal'}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => bringSelected('front')}
                  className="inline-flex h-7 min-h-0 min-w-0 cursor-pointer items-center gap-1 border-0 bg-transparent px-0 text-xs font-semibold text-[#0D0D10] transition-colors hover:text-[#1E45FB]"
                >
                  <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Depan</span>
                </button>
                <button
                  type="button"
                  onClick={() => bringSelected('back')}
                  className="inline-flex h-7 min-h-0 min-w-0 cursor-pointer items-center gap-1 border-0 bg-transparent px-0 text-xs font-semibold text-[#0D0D10] transition-colors hover:text-[#1E45FB]"
                >
                  <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Belakang</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAboutWindow((prev) =>
                      clampWindowFrame({ ...prev, x: 100, y: 80, width: 900, height: 600 })
                    );
                    saveBar.markDirty();
                  }}
                  className="inline-flex h-7 min-h-0 min-w-0 cursor-pointer items-center gap-1 border-0 bg-transparent px-0 text-xs font-semibold text-[#64646E] transition-colors hover:text-[#0D0D10]"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Reset</span>
                </button>
              </div>
            </>
          ) : selectedNoteFrame ? (
            <>
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-semibold text-[#0D0D10]">Catatan Tempel</span>
                <span className="font-mono text-[11px] text-[#64646E]">
                  {selectedNoteFrame.width}×{selectedNoteFrame.height}px · z
                  {selectedNoteFrame.zIndex}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-4">
                <div className="flex items-center gap-1.5" role="group" aria-label="Ubah ukuran catatan tempel">
                  <button
                    type="button"
                    aria-label="Perkecil catatan tempel"
                    onClick={() => {
                      setNoteFrames((prev) => {
                        const curr = prev[selectedNoteFrame.id];
                        if (!curr) return prev;
                        return {
                          ...prev,
                          [selectedNoteFrame.id]: clampNoteFrame({
                            ...curr,
                            width: curr.width - 30,
                            height: curr.height - 30,
                          }),
                        };
                      });
                      setNotesDirty(true);
                      saveBar.markDirty();
                    }}
                    className="inline-flex h-7 w-7 min-h-0 min-w-0 cursor-pointer items-center justify-center border-0 bg-transparent text-[#0D0D10] transition-colors hover:text-[#1E45FB]"
                  >
                    <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <span className="text-[11px] font-medium text-[#64646E]">Ukuran</span>
                  <button
                    type="button"
                    aria-label="Perbesar catatan tempel"
                    onClick={() => {
                      setNoteFrames((prev) => {
                        const curr = prev[selectedNoteFrame.id];
                        if (!curr) return prev;
                        return {
                          ...prev,
                          [selectedNoteFrame.id]: clampNoteFrame({
                            ...curr,
                            width: curr.width + 30,
                            height: curr.height + 30,
                          }),
                        };
                      });
                      setNotesDirty(true);
                      saveBar.markDirty();
                    }}
                    className="inline-flex h-7 w-7 min-h-0 min-w-0 cursor-pointer items-center justify-center border-0 bg-transparent text-[#0D0D10] transition-colors hover:text-[#1E45FB]"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => bringSelected('front')}
                  className="inline-flex h-7 min-h-0 min-w-0 cursor-pointer items-center gap-1 border-0 bg-transparent px-0 text-xs font-semibold text-[#0D0D10] transition-colors hover:text-[#1E45FB]"
                >
                  <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Depan</span>
                </button>
                <button
                  type="button"
                  onClick={() => bringSelected('back')}
                  className="inline-flex h-7 min-h-0 min-w-0 cursor-pointer items-center gap-1 border-0 bg-transparent px-0 text-xs font-semibold text-[#0D0D10] transition-colors hover:text-[#1E45FB]"
                >
                  <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Belakang</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setNoteFrames((prev) => {
                      const curr = prev[selectedNoteFrame.id];
                      if (!curr) return prev;
                      return {
                        ...prev,
                        [selectedNoteFrame.id]: clampNoteFrame({
                          ...curr,
                          width: 280,
                          height: 280,
                        }),
                      };
                    });
                    setNotesDirty(true);
                    saveBar.markDirty();
                  }}
                  className="inline-flex h-7 min-h-0 min-w-0 cursor-pointer items-center gap-1 border-0 bg-transparent px-0 text-xs font-semibold text-[#64646E] transition-colors hover:text-[#0D0D10]"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Reset Ukuran</span>
                </button>
              </div>
            </>
          ) : (
            <p className="text-xs text-[#64646E]">
              Seret ikon, catatan, atau jendela <strong className="text-[#0D0D10]">About Me</strong>{' '}
              di panggung desktop. Tarik sudut kanan-bawah untuk ubah ukuran, atau klik aset di rak
              bawah untuk memasukkannya ke desktop.
            </p>
          )}
        </div>

        {/* PANGGUNG LIVE DESKTOP 16:10 (skala presisi dari 1440×900) */}
        <div
          ref={stageContainerRef}
          onPointerMove={handleStagePointerMove}
          onPointerUp={endInteraction}
          onPointerCancel={endInteraction}
          onClick={() => {
            if (didDragRef.current) {
              didDragRef.current = false;
              return;
            }
            setSelected(null);
          }}
          className="relative aspect-[16/10] w-full select-none overflow-hidden rounded-xl border border-[#0D0D10]/15 bg-[#111116]"
        >
          <div
            style={{
              width: STUDIO_REF_W,
              height: STUDIO_REF_H,
              transform: `scale(${stageScale})`,
              transformOrigin: 'top left',
            }}
            className="relative overflow-hidden"
          >
            {/* Lapisan 0: Wallpaper Asli + Blur */}
            {wallpaper.src ? (
              <img
                src={wallpaper.src}
                alt=""
                draggable={false}
                style={
                  wallpaper.blur > 0
                    ? { filter: `blur(${wallpaper.blur}px)`, transform: 'scale(1.06)' }
                    : undefined
                }
                className="pointer-events-none absolute inset-0 h-full w-full object-cover"
              />
            ) : (
              <div className="pointer-events-none absolute inset-0 bg-[#1B1D24]" />
            )}

            {/* Lapisan Atas: Mini MenuBar Referensi (28px) */}
            <div className="pointer-events-none absolute inset-x-0 top-0 z-[900] flex h-[28px] items-center justify-between bg-white/80 px-4 text-[12px] font-semibold text-[#0D0D10] backdrop-blur-md">
              <div className="flex items-center gap-4">
                <span>Finder</span>
                <span className="font-normal text-[#64646E]">
                  {heroName || heroTitle || 'Portfolio OS'}
                </span>
              </div>
              <span className="font-mono text-[11px] text-[#64646E]">1440 × 900</span>
            </div>

            {/* Lapisan Elemen: Jendela About Me */}
            {showAboutLayer && (
              <div
                role="button"
                tabIndex={0}
                aria-label="Jendela About Me — seret untuk pindah posisi"
                onClick={(e) => {
                  e.stopPropagation();
                  setSelected({ kind: 'window', id: 'about' });
                }}
                onPointerDown={(e) => {
                  setSelected({ kind: 'window', id: 'about' });
                  beginInteraction(
                    e,
                    {
                      mode: 'drag-window',
                      pointerId: e.pointerId,
                      startClientX: e.clientX,
                      startClientY: e.clientY,
                      originX: aboutWindow.x,
                      originY: aboutWindow.y,
                    },
                    'window-about'
                  );
                }}
                style={{
                  left: aboutWindow.x,
                  top: aboutWindow.y,
                  width: aboutWindow.width,
                  height: aboutWindow.height,
                  zIndex: aboutWindow.zIndex,
                }}
                className={`touch-none absolute flex cursor-grab flex-col overflow-hidden rounded-2xl border bg-white/92 shadow-2xl backdrop-blur-xl active:cursor-grabbing ${
                  selected?.kind === 'window'
                    ? 'border-[#1E45FB] ring-4 ring-[#1E45FB]/35'
                    : 'border-black/15'
                } ${aboutWindow.isOpenByDefault ? 'opacity-100' : 'opacity-55'}`}
              >
                {/* Title bar ala macOS */}
                <div className="flex h-11 shrink-0 items-center justify-between border-b border-black/10 bg-white/80 px-4">
                  <div className="flex items-center gap-2">
                    <span className="h-3 w-3 rounded-full bg-[#FF5F56]" />
                    <span className="h-3 w-3 rounded-full bg-[#FFBD2E]" />
                    <span className="h-3 w-3 rounded-full bg-[#27C93F]" />
                  </div>
                  <span className="text-xs font-semibold text-[#0D0D10]">
                    Finder: About Me
                    {!aboutWindow.isOpenByDefault ? ' (Tertutup saat awal)' : ''}
                  </span>
                  <span className="font-mono text-[11px] text-[#64646E]">
                    {aboutWindow.width}×{aboutWindow.height}
                  </span>
                </div>

                {/* Isi mock ringan About Me */}
                <div className="flex flex-1 flex-col items-center justify-center gap-2 p-8 text-center">
                  <p className="text-2xl font-bold text-[#0D0D10]">
                    {heroName || heroTitle || 'About Me'}
                  </p>
                  {heroRole && <p className="text-sm text-[#64646E]">{heroRole}</p>}
                  <p className="mt-2 max-w-md text-xs text-[#8E8E98]">
                    Pratinjau area jendela About Me. Geser untuk atur posisi atau tarik sudut
                    kanan-bawah untuk atur ukuran awal di layar pengunjung.
                  </p>
                </div>

                {/* Handle Resize Sudut Kanan-Bawah */}
                <div
                  role="button"
                  tabIndex={0}
                  aria-label="Ubah ukuran jendela About Me"
                  onPointerDown={(e) => {
                    setSelected({ kind: 'window', id: 'about' });
                    beginInteraction(
                      e,
                      {
                        mode: 'resize-window',
                        pointerId: e.pointerId,
                        startClientX: e.clientX,
                        startClientY: e.clientY,
                        originW: aboutWindow.width,
                        originH: aboutWindow.height,
                      },
                      'window-about-resize'
                    );
                  }}
                  className="touch-none absolute bottom-0 right-0 flex h-11 w-11 cursor-nwse-resize items-end justify-end p-2"
                >
                  <span className="block h-4 w-4 rounded-br border-b-[3px] border-r-[3px] border-[#1E45FB]" />
                </div>
              </div>
            )}

            {/* Lapisan Elemen: Sticky Notes */}
            {showNotesLayer &&
              activeNotes.map((note, idx) => {
                const frame = noteFrames[note.id] ?? resolveNoteFrame(note, idx);
                const isNoteSelected = selected?.kind === 'note' && selected.id === note.id;
                const previewText = stripHtmlPreview(note.text) || 'Catatan kosong';

                return (
                  <div
                    key={note.id}
                    role="button"
                    tabIndex={0}
                    aria-label="Catatan tempel — seret untuk pindah posisi"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelected({ kind: 'note', id: note.id });
                    }}
                    onPointerDown={(e) => {
                      setSelected({ kind: 'note', id: note.id });
                      beginInteraction(
                        e,
                        {
                          mode: 'drag-note',
                          id: note.id,
                          pointerId: e.pointerId,
                          startClientX: e.clientX,
                          startClientY: e.clientY,
                          originX: frame.x,
                          originY: frame.y,
                        },
                        `note-${note.id}`
                      );
                    }}
                    style={{
                      left: frame.x,
                      top: frame.y,
                      width: frame.width,
                      height: frame.height,
                      zIndex: frame.zIndex,
                      backgroundColor: note.color || '#fef08a',
                    }}
                    className={`touch-none absolute flex cursor-grab flex-col overflow-hidden rounded-xl border p-4 shadow-xl active:cursor-grabbing ${
                      isNoteSelected
                        ? 'border-[#1E45FB] ring-4 ring-[#1E45FB]/40'
                        : 'border-black/15'
                    }`}
                  >
                    <div className="mb-2 flex items-center justify-between text-[11px] font-semibold text-black/55">
                      <span>Catatan</span>
                      <span className="font-mono">
                        {frame.width}×{frame.height}
                      </span>
                    </div>
                    <p
                      className="flex-1 overflow-hidden whitespace-pre-wrap text-sm leading-snug text-black/80"
                      style={{
                        fontFamily:
                          'var(--font-handwritten, "Comic Sans MS", "Chalkboard SE", cursive)',
                      }}
                    >
                      {previewText}
                    </p>

                    {/* Handle Resize Catatan */}
                    <div
                      role="button"
                      tabIndex={0}
                      aria-label="Ubah ukuran catatan tempel"
                      onPointerDown={(e) => {
                        setSelected({ kind: 'note', id: note.id });
                        beginInteraction(
                          e,
                          {
                            mode: 'resize-note',
                            id: note.id,
                            pointerId: e.pointerId,
                            startClientX: e.clientX,
                            startClientY: e.clientY,
                            originW: frame.width,
                            originH: frame.height,
                          },
                          `note-resize-${note.id}`
                        );
                      }}
                      className="touch-none absolute bottom-0 right-0 flex h-11 w-11 cursor-nwse-resize items-end justify-end p-2"
                    >
                      <span className="block h-3.5 w-3.5 rounded-br border-b-[3px] border-r-[3px] border-[#1E45FB]" />
                    </div>
                  </div>
                );
              })}

            {/* Lapisan Elemen: Desktop Icons (Folder My Projects + Aset Showcase) */}
            {icons.map((icon) => {
              const isFolder = icon.id === SHORTCUT_HOME_ID;
              const project = isFolder ? undefined : projectById.get(icon.id);
              if (!isFolder && !project) return null;

              const dims = getIconDimensions(icon.size, project);
              const thumb = project ? pickProjectThumb(project) : null;
              const isSelected = selected?.kind === 'icon' && selected.id === icon.id;
              const isBeingDragged = draggingId === `icon-${icon.id}`;
              const label = isFolder ? 'My Projects' : project!.title;

              return (
                <motion.div
                  key={icon.id}
                  layoutId={isFolder || isBeingDragged ? undefined : `studio-asset-${icon.id}`}
                  transition={springTransition}
                  role="button"
                  tabIndex={0}
                  aria-label={`Ikon desktop ${label} — seret untuk atur posisi`}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelected({ kind: 'icon', id: icon.id });
                  }}
                  onPointerDown={(e) => {
                    setSelected({ kind: 'icon', id: icon.id });
                    beginInteraction(
                      e,
                      {
                        mode: 'drag-icon',
                        id: icon.id,
                        pointerId: e.pointerId,
                        startClientX: e.clientX,
                        startClientY: e.clientY,
                        originX: icon.x,
                        originY: icon.y,
                      },
                      `icon-${icon.id}`
                    );
                  }}
                  style={{
                    left: icon.x,
                    top: icon.y,
                    zIndex: icon.zIndex,
                    width: Math.max(dims.width + 16, 100),
                  }}
                  className={`group touch-none absolute flex cursor-grab flex-col items-center gap-1.5 rounded-xl p-2 active:cursor-grabbing ${
                    isSelected ? 'bg-[#1E45FB]/25 ring-2 ring-[#1E45FB]' : 'hover:bg-white/10'
                  }`}
                >
                  {/* Tombol cepat lepas ikon proyek balik ke rak bawah */}
                  {!isFolder && (
                    <button
                      type="button"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        removeProjectFromDesktop(icon.id);
                      }}
                      aria-label={`Keluarkan ${label} dari desktop`}
                      title="Keluarkan ke rak bawah"
                      className={`absolute -right-2 -top-2 flex h-6 w-6 min-h-0 min-w-0 cursor-pointer items-center justify-center rounded-full border-0 bg-[#0D0D10]/90 text-white shadow transition-opacity hover:bg-[#DC2626] ${
                        isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                      }`}
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}

                  {isFolder ? (
                    <div
                      style={{ width: dims.width, height: dims.height }}
                      className="flex items-center justify-center rounded-xl bg-sky-500/90 text-white shadow-lg"
                    >
                      <Folder className="h-1/2 w-1/2 fill-current" aria-hidden="true" />
                    </div>
                  ) : (
                    <div
                      style={{ width: dims.width, height: dims.height }}
                      className="overflow-hidden rounded-lg border border-white/25 bg-black/30 shadow-lg"
                    >
                      {thumb ? (
                        <img
                          src={thumb}
                          alt={label}
                          draggable={false}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center bg-zinc-800 text-xs font-bold text-white/60">
                          {label.slice(0, 2).toUpperCase()}
                        </div>
                      )}
                    </div>
                  )}

                  <span className="max-w-full truncate rounded bg-black/55 px-2 py-0.5 text-[12px] font-medium text-white shadow-sm backdrop-blur-sm">
                    {label}
                  </span>
                </motion.div>
              );
            })}

            {/* Lapisan Bawah: Mini Dock Referensi (agar ikon tidak ketutup Dock) */}
            <div className="pointer-events-none absolute bottom-3 left-1/2 z-[900] flex -translate-x-1/2 items-center gap-3 rounded-2xl border border-white/25 bg-white/25 px-4 py-2 backdrop-blur-xl">
              {visibleDockApps.map((app) => {
                const customUrl = dockConfig?.[app.id]?.iconUrl;
                return (
                  <div
                    key={app.id}
                    className="flex h-12 w-12 items-center justify-center overflow-hidden rounded-xl"
                  >
                    {customUrl ? (
                      <img
                        src={customUrl}
                        alt=""
                        draggable={false}
                        className="h-full w-full object-contain"
                      />
                    ) : (
                      app.icon
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* RAK HORIZONTAL ASET SHOWCASE — klik untuk melempar masuk ke desktop */}
        <section className="space-y-2.5 border-t border-[#E6E6EC] pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-semibold text-[#0D0D10]">
                Rak Aset Showcase — Klik untuk masukkan ke desktop
              </h3>
              <p className="text-[11px] text-[#64646E]">
                {desktopProjectIdSet.size} di desktop · {trayProjects.length} tersedia di rak
              </p>
            </div>
            {desktopProjectIdSet.size === 0 && (
              <span className="text-[11px] font-medium text-[#64646E]">
                Hanya folder My Projects yang tampil di desktop. Klik aset di bawah untuk menambah ikon proyek.
              </span>
            )}
          </div>

          {trayProjects.length === 0 ? (
            <p className="py-3 text-xs text-[#64646E]">
              {publishedProjects.length === 0
                ? 'Belum ada proyek Showcase berstatus Publik.'
                : 'Semua aset Showcase sudah berada di desktop. Klik tanda × pada ikon di desktop untuk mengembalikannya ke rak.'}
            </p>
          ) : (
            <div className="flex gap-3 overflow-x-auto pb-2 pt-1">
              {trayProjects.map((project) => {
                const thumb = pickProjectThumb(project);
                return (
                  <motion.button
                    key={project.id}
                    layoutId={`studio-asset-${project.id}`}
                    transition={springTransition}
                    type="button"
                    onClick={() => addProjectToDesktop(project.id)}
                    aria-label={`Tambahkan ${project.title} ke desktop`}
                    className="group flex w-28 min-h-0 min-w-0 shrink-0 cursor-pointer flex-col gap-1.5 rounded-lg border border-[#E6E6EC] bg-white p-1.5 text-left transition-colors hover:border-[#1E45FB]"
                  >
                    <div className="relative aspect-[4/3] w-full overflow-hidden rounded bg-[#F5F5F7]">
                      {thumb ? (
                        <img
                          src={thumb}
                          alt=""
                          draggable={false}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-[10px] font-bold text-[#8E8E98]">
                          {project.title.slice(0, 2).toUpperCase()}
                        </div>
                      )}
                      <span
                        aria-hidden="true"
                        className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-[#1E45FB] text-white opacity-0 transition-opacity group-hover:opacity-100"
                      >
                        <Plus className="h-3 w-3" />
                      </span>
                    </div>
                    <span className="truncate text-[11px] font-medium text-[#0D0D10] group-hover:text-[#1E45FB]">
                      {project.title}
                    </span>
                  </motion.button>
                );
              })}
            </div>
          )}
        </section>

        <SaveActionBar
          status={saveBar.status}
          errorMessage={saveBar.errorMessage}
          dirtyLabel="Tata letak desktop belum disimpan"
          savingLabel="Menyimpan tata letak desktop…"
          savedLabel="Tata letak desktop tersimpan"
          saveButtonLabel="Simpan Tata Letak"
          onSave={() => void handleSave()}
          onDiscard={handleDiscard}
          onDismissError={saveBar.dismissError}
        />
      </div>
    </LayoutGroup>
  );
}
