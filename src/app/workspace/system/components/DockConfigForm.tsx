'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  FileText,
  Grid,
  Image as ImageIcon,
  Mail,
  Pencil,
  RotateCcw,
  User,
  X,
} from 'lucide-react';
import type { DockItemConfig, DockPreferences, WallpaperConfig } from '@/types/about';
import AppIcon from '@/components/os/ui/AppIcon';
import WhatsAppIcon from '@/components/os/ui/WhatsAppIcon';
import { isVideoLink } from '@/lib/media';
import SaveActionBar, { useSaveBar, type SaveResult } from '@/components/admin/SaveActionBar';
import IconPickerModal from '../../content/components/IconPickerModal';

interface DockConfigFormProps {
  data?: DockPreferences;
  wallpaperConfig?: WallpaperConfig;
  onUpdate: (data: DockPreferences) => Promise<SaveResult | boolean | void> | void;
}

interface DefaultDockMeta {
  id: 'projects' | 'about' | 'whatsapp' | 'contact' | 'notes';
  defaultLabel: string;
  hint: string;
  defaultIcon: React.ReactNode;
}

const DEFAULT_DOCK_ITEMS: DefaultDockMeta[] = [
  {
    id: 'projects',
    defaultLabel: 'Projects',
    hint: 'Daftar karya & showcase portofolio',
    defaultIcon: <AppIcon icon={Grid} color="from-zinc-700 to-zinc-900" />,
  },
  {
    id: 'about',
    defaultLabel: 'About Me',
    hint: 'Jendela profil, CV, keahlian, & galeri foto',
    defaultIcon: <AppIcon icon={User} color="from-gray-300 to-gray-400" />,
  },
  {
    id: 'whatsapp',
    defaultLabel: 'WhatsApp',
    hint: 'Testimoni klien & pintasan chat WhatsApp',
    defaultIcon: <WhatsAppIcon />,
  },
  {
    id: 'contact',
    defaultLabel: 'Contact',
    hint: 'Info kontak, media sosial, & kirim pesan',
    defaultIcon: <AppIcon icon={Mail} color="from-blue-400 to-indigo-500" />,
  },
  {
    id: 'notes',
    defaultLabel: 'Notes',
    hint: 'Tampilkan atau sembunyikan catatan tempel',
    defaultIcon: <AppIcon icon={FileText} color="from-yellow-300 to-orange-400" />,
  },
];

function resolveWallpaperPreview(wallpaperConfig?: WallpaperConfig): {
  src: string | null;
  blur: number;
} {
  if (!wallpaperConfig?.collection?.length) return { src: null, blur: 0 };
  const entry =
    wallpaperConfig.collection.find((w) => w.id === wallpaperConfig.activeWallpaperId) ??
    wallpaperConfig.collection[0];
  if (!entry) return { src: null, blur: 0 };
  const blur = entry.blur ?? wallpaperConfig.blur ?? 0;
  if (isVideoLink(entry.url)) {
    return { src: entry.posterUrl || null, blur };
  }
  return { src: entry.url || null, blur };
}

export default function DockConfigForm({
  data,
  wallpaperConfig,
  onUpdate,
}: DockConfigFormProps) {
  const [preferences, setPreferences] = useState<DockPreferences>(data || {});
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [isEditingLabel, setIsEditingLabel] = useState(false);
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const labelInputRef = useRef<HTMLInputElement | null>(null);
  const saveBar = useSaveBar();
  const [savedSnapshot, setSavedSnapshot] = useState<DockPreferences>(() => data || {});

  // Sync props eksternal hanya saat tidak ada perubahan lokal belum disimpan
  const [prevData, setPrevData] = useState(data);
  if (data && data !== prevData) {
    setPrevData(data);
    setSavedSnapshot(data);
    if (!saveBar.isDirty) {
      setPreferences(data);
    }
  }

  // Tutup bubble dengan Esc atau klik luar (selama IconPickerModal tidak terbuka)
  useEffect(() => {
    if (!selectedId || isPickerOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSelectedId(null);
        setIsEditingLabel(false);
      }
    };
    const onPointerDown = (event: MouseEvent) => {
      if (stageRef.current && !stageRef.current.contains(event.target as Node)) {
        setSelectedId(null);
        setIsEditingLabel(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, [selectedId, isPickerOpen]);

  useEffect(() => {
    if (isEditingLabel && labelInputRef.current) {
      labelInputRef.current.focus();
      labelInputRef.current.select();
    }
  }, [isEditingLabel]);

  const orderedItems = useMemo(() => {
    const defaultIndexMap = new Map(DEFAULT_DOCK_ITEMS.map((item, idx) => [item.id, idx]));
    return [...DEFAULT_DOCK_ITEMS].sort((a, b) => {
      const orderA = preferences[a.id]?.order ?? defaultIndexMap.get(a.id) ?? 100;
      const orderB = preferences[b.id]?.order ?? defaultIndexMap.get(b.id) ?? 100;
      return orderA - orderB;
    });
  }, [preferences]);

  const handleUpdateItem = useCallback(
    (id: string, updates: Partial<DockItemConfig>) => {
      setPreferences((prev) => ({
        ...prev,
        [id]: { ...(prev[id] || {}), ...updates },
      }));
      saveBar.markDirty();
    },
    [saveBar]
  );

  const handleMoveOrder = useCallback(
    (id: string, direction: -1 | 1) => {
      const ids = orderedItems.map((item) => item.id);
      const currentIdx = ids.indexOf(id as DefaultDockMeta['id']);
      const targetIdx = currentIdx + direction;
      if (currentIdx < 0 || targetIdx < 0 || targetIdx >= ids.length) return;
      const swapped = [...ids];
      [swapped[currentIdx], swapped[targetIdx]] = [swapped[targetIdx], swapped[currentIdx]];
      setPreferences((prev) => {
        const next: DockPreferences = { ...prev };
        swapped.forEach((itemId, idx) => {
          next[itemId] = { ...(next[itemId] || {}), order: idx };
        });
        return next;
      });
      saveBar.markDirty();
    },
    [orderedItems, saveBar]
  );

  const handleResetItem = useCallback(
    (id: string) => {
      setPreferences((prev) => {
        const next = { ...prev };
        const existingOrder = next[id]?.order;
        if (existingOrder !== undefined) {
          next[id] = { order: existingOrder };
        } else {
          delete next[id];
        }
        return next;
      });
      setIsEditingLabel(false);
      saveBar.markDirty();
    },
    [saveBar]
  );

  const handleSave = useCallback(async () => {
    const cleaned: DockPreferences = {};
    for (const [key, item] of Object.entries(preferences)) {
      const trimmedLabel = item.label?.trim();
      cleaned[key] = {
        ...item,
        label: trimmedLabel && trimmedLabel.length > 0 ? trimmedLabel : undefined,
      };
    }
    const res = await saveBar.runSave(async () => onUpdate(cleaned));
    if (res.ok) {
      setSavedSnapshot(cleaned);
    }
  }, [onUpdate, preferences, saveBar]);

  const handleDiscard = useCallback(() => {
    setPreferences(savedSnapshot);
    setIsEditingLabel(false);
    saveBar.clearDirty();
  }, [saveBar, savedSnapshot]);

  const handleSelectIcon = (url: string) => {
    if (selectedId) {
      handleUpdateItem(selectedId, { iconUrl: url });
      setIsPickerOpen(false);
    }
  };

  const selectedMeta = selectedId
    ? orderedItems.find((item) => item.id === selectedId) ?? null
    : null;
  const selectedIndex = selectedMeta
    ? orderedItems.findIndex((item) => item.id === selectedMeta.id)
    : -1;
  const selectedPref = selectedMeta ? preferences[selectedMeta.id] || {} : {};
  const selectedVisible = !selectedPref.isHidden;
  const selectedLabel = selectedPref.label ?? selectedMeta?.defaultLabel ?? '';
  const isSelectedCustomized = Boolean(
    selectedPref.iconUrl ||
      selectedPref.isHidden ||
      (selectedPref.label && selectedPref.label !== selectedMeta?.defaultLabel)
  );

  const visibleCount = orderedItems.filter((item) => !preferences[item.id]?.isHidden).length;
  const hiddenCount = orderedItems.length - visibleCount;
  const wallpaper = useMemo(() => resolveWallpaperPreview(wallpaperConfig), [wallpaperConfig]);

  return (
    <div className="space-y-5">
      {/* Panggung Visual macOS Dock */}
      <div
        ref={stageRef}
        className="relative flex min-h-[380px] flex-col items-center justify-end overflow-visible rounded-xl border border-[#E6E6EC] px-4 pb-7 pt-44 sm:px-6"
        style={{
          backgroundColor: '#111116',
        }}
      >
        {/* Latar Wallpaper (dipotong di dalam frame) */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-xl">
          {wallpaper.src ? (
            <img
              src={wallpaper.src}
              alt=""
              style={
                wallpaper.blur > 0
                  ? { filter: `blur(${wallpaper.blur}px)`, transform: 'scale(1.06)' }
                  : undefined
              }
              className="h-full w-full object-cover opacity-80"
            />
          ) : (
            <div className="h-full w-full bg-[#18181F]" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/15 to-black/25" />
        </div>

        {/* Status Ringkas Pojok Kiri Atas */}
        <div className="pointer-events-none absolute left-4 top-4 z-10 flex items-center gap-2 text-[11px] font-medium text-white/85">
          <span>Pratinjau Dock macOS</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono text-white/70">
            {visibleCount} publik{hiddenCount > 0 ? ` · ${hiddenCount} sembunyi` : ''}
          </span>
        </div>

        {/* Panggung bawah: popup menempel di atas bilah Dock agar tidak pernah menimpanya */}
        <div className="relative flex w-full flex-col items-center">
          {/* Floating Action Bubble — absolute agar muncul/hilang tidak menggeser tinggi tombol Simpan */}
          {selectedMeta && (
            <div
              role="dialog"
              aria-label={`Pengaturan ikon Dock ${selectedLabel}`}
              className="absolute bottom-full left-1/2 z-30 mb-4 w-full max-w-md -translate-x-1/2 rounded-xl border border-white/15 bg-white/95 p-4 text-[#0D0D10] shadow-xl backdrop-blur-xl"
            >
              {/* Header Bubble: Nama + Urutan + Tutup */}
              <div className="flex items-start justify-between gap-3 border-b border-[#E6E6EC] pb-3">
                <div className="min-w-0 flex-1">
                  {isEditingLabel ? (
                    <div className="space-y-1">
                      <label htmlFor="dock-bubble-label" className="sr-only">
                        Nama aplikasi {selectedMeta.defaultLabel}
                      </label>
                      <input
                        id="dock-bubble-label"
                        ref={labelInputRef}
                        type="text"
                        aria-label={`Nama aplikasi ${selectedMeta.defaultLabel}`}
                        value={selectedLabel}
                        maxLength={40}
                        onChange={(e) =>
                          handleUpdateItem(selectedMeta.id, { label: e.target.value })
                        }
                        onBlur={(e) => {
                          const trimmed = e.target.value.trim();
                          const nextLabel = trimmed.length > 0 ? trimmed : undefined;
                          if (nextLabel === selectedPref.label) return;
                          handleUpdateItem(selectedMeta.id, { label: nextLabel });
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            const trimmed = selectedLabel.trim();
                            handleUpdateItem(selectedMeta.id, {
                              label: trimmed.length > 0 ? trimmed : undefined,
                            });
                            setIsEditingLabel(false);
                          }
                        }}
                        placeholder={selectedMeta.defaultLabel}
                        className="h-8 w-full rounded-md border border-[#D5D5DC] bg-white px-2.5 text-xs font-semibold text-[#0D0D10] focus:border-[#1E45FB] focus:outline-none"
                      />
                    </div>
                  ) : (
                    <p className="truncate text-sm font-bold text-[#0D0D10]">
                      {selectedLabel || selectedMeta.defaultLabel}
                    </p>
                  )}
                  <p className="mt-0.5 text-[11px] text-[#64646E]">{selectedMeta.hint}</p>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    disabled={selectedIndex <= 0}
                    onClick={() => handleMoveOrder(selectedMeta.id, -1)}
                    aria-label="Geser ikon ke kiri"
                    title="Geser ke kiri"
                    className="inline-flex h-7 w-7 min-h-0 min-w-0 cursor-pointer items-center justify-center border-0 bg-transparent text-[#0D0D10] transition-colors hover:text-[#1E45FB] disabled:cursor-not-allowed disabled:opacity-30"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    disabled={selectedIndex >= orderedItems.length - 1}
                    onClick={() => handleMoveOrder(selectedMeta.id, 1)}
                    aria-label="Geser ikon ke kanan"
                    title="Geser ke kanan"
                    className="inline-flex h-7 w-7 min-h-0 min-w-0 cursor-pointer items-center justify-center border-0 bg-transparent text-[#0D0D10] transition-colors hover:text-[#1E45FB] disabled:cursor-not-allowed disabled:opacity-30"
                  >
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedId(null);
                      setIsEditingLabel(false);
                    }}
                    aria-label="Tutup panel edit ikon"
                    className="inline-flex h-7 w-7 min-h-0 min-w-0 cursor-pointer items-center justify-center border-0 bg-transparent text-[#64646E] transition-colors hover:text-[#0D0D10]"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Baris Aksi: Publik/Sembunyi · Edit Nama · Ganti Ikon · Reset */}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                {/* Toggle Publik / Sembunyi */}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={selectedVisible}
                    aria-label={`${selectedVisible ? 'Sembunyikan' : 'Tampilkan'} ${selectedLabel} di Dock`}
                    onClick={() =>
                      handleUpdateItem(selectedMeta.id, { isHidden: selectedVisible })
                    }
                    className={`inline-flex h-5 w-9 min-h-0 min-w-0 shrink-0 cursor-pointer items-center rounded-full border-0 p-0.5 transition-colors ${
                      selectedVisible ? 'bg-emerald-600' : 'bg-[#D5D5DC]'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`block h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${
                        selectedVisible ? 'translate-x-4' : 'translate-x-0'
                      }`}
                    />
                  </button>
                  <span
                    className={`inline-flex items-center gap-1 text-xs font-semibold ${
                      selectedVisible ? 'text-emerald-700' : 'text-[#64646E]'
                    }`}
                  >
                    {selectedVisible ? (
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>{selectedVisible ? 'Publik' : 'Sembunyi'}</span>
                  </span>
                </div>

                {/* Aksi Edit & Reset (borderless, ubah warna saat hover) */}
                <div className="flex items-center gap-3.5">
                  <button
                    type="button"
                    onClick={() => setIsEditingLabel((prev) => !prev)}
                    className={`inline-flex h-7 min-h-0 min-w-0 cursor-pointer items-center gap-1 border-0 bg-transparent px-0 text-xs font-semibold transition-colors ${
                      isEditingLabel
                        ? 'text-[#1E45FB]'
                        : 'text-[#0D0D10] hover:text-[#1E45FB]'
                    }`}
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isEditingLabel ? 'Selesai' : 'Ubah Nama'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsPickerOpen(true)}
                    className="inline-flex h-7 min-h-0 min-w-0 cursor-pointer items-center gap-1 border-0 bg-transparent px-0 text-xs font-semibold text-[#0D0D10] transition-colors hover:text-[#1E45FB]"
                  >
                    <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Ganti Ikon</span>
                  </button>

                  {isSelectedCustomized && (
                    <button
                      type="button"
                      onClick={() => handleResetItem(selectedMeta.id)}
                      title="Kembalikan nama, ikon, & status bawaan"
                      className="inline-flex h-7 min-h-0 min-w-0 cursor-pointer items-center gap-1 border-0 bg-transparent px-0 text-xs font-semibold text-[#64646E] transition-colors hover:text-[#DC2626]"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Reset</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Bilah Dock Kaca ala macOS */}
          <div
            role="toolbar"
            aria-label="Pratinjau bilah Dock macOS"
            className="relative z-20 flex items-end gap-3 rounded-2xl border border-white/25 bg-white/20 px-4 py-2.5 shadow-2xl backdrop-blur-xl sm:gap-4 sm:px-5"
          >
            {orderedItems.map((item) => {
              const pref = preferences[item.id] || {};
              const label = pref.label || item.defaultLabel;
              const isHidden = Boolean(pref.isHidden);
              const isSelected = selectedId === item.id;
              const showTooltip = hoveredId === item.id && !selectedMeta;

              return (
                <div key={item.id} className="relative flex flex-col items-center">
                  {/* Tooltip nama saat hover (seperti macOS asli) */}
                  {showTooltip && (
                    <span
                      role="tooltip"
                      className="pointer-events-none absolute -top-9 whitespace-nowrap rounded-md bg-[#0D0D10]/90 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-md"
                    >
                      {label}
                      {isHidden ? ' (Sembunyi)' : ''}
                    </span>
                  )}

                  <button
                    type="button"
                    aria-pressed={isSelected}
                    aria-label={`Kelola ikon Dock ${label}${isHidden ? ' (tersembunyi)' : ''}`}
                    onMouseEnter={() => setHoveredId(item.id)}
                    onMouseLeave={() => setHoveredId((prev) => (prev === item.id ? null : prev))}
                    onClick={() => {
                      setSelectedId((prev) => (prev === item.id ? null : item.id));
                      setIsEditingLabel(false);
                    }}
                    className={`group relative flex h-12 w-12 min-h-0 min-w-0 cursor-pointer items-center justify-center rounded-xl border-0 bg-transparent p-0 transition-transform duration-150 motion-reduce:transition-none sm:h-14 sm:w-14 ${
                      isSelected
                        ? '-translate-y-1.5 scale-105'
                        : 'hover:-translate-y-1.5 hover:scale-105'
                    } ${isHidden ? 'opacity-40 grayscale-[50%]' : 'opacity-100'}`}
                  >
                    {pref.iconUrl ? (
                      <img
                        src={pref.iconUrl}
                        alt={label}
                        className="h-full w-full rounded-xl object-contain"
                      />
                    ) : (
                      <span className="flex h-full w-full items-center justify-center">
                        {item.defaultIcon}
                      </span>
                    )}

                    {/* Penanda tersembunyi */}
                    {isHidden && (
                      <span
                        aria-hidden="true"
                        className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#0D0D10]/85 text-white"
                      >
                        <EyeOff className="h-2.5 w-2.5" />
                      </span>
                    )}
                  </button>

                  {/* Indikator aktif di bawah ikon (ala titik macOS Dock) */}
                  <span
                    aria-hidden="true"
                    className={`mt-1.5 h-1.5 w-1.5 rounded-full transition-colors ${
                      isSelected
                        ? 'bg-[#1E45FB]'
                        : isHidden
                          ? 'bg-transparent'
                          : 'bg-white/80'
                    }`}
                  />
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Peringatan jika seluruh ikon disembunyikan */}
      {visibleCount === 0 && (
        <p
          role="alert"
          className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-800"
        >
          Semua ikon Dock sedang disembunyikan — bilah Dock tidak akan tampil di desktop pengunjung.
          Klik ikon yang pudar di atas untuk menyalakannya kembali.
        </p>
      )}

      <p
        className="sr-only"
        title="Klik salah satu ikon di Dock untuk mengedit nama, mengganti gambar ikon, memindahkan urutan, atau menyembunyikannya. Ikon yang disembunyikan tampil pudar agar mudah diaktifkan kembali."
      >
        Klik salah satu ikon di Dock untuk mengedit nama, mengganti gambar ikon, memindahkan urutan,
        atau menyembunyikannya. Ikon yang disembunyikan tampil pudar agar mudah diaktifkan kembali.
      </p>

      <IconPickerModal
        isOpen={isPickerOpen}
        onClose={() => setIsPickerOpen(false)}
        onSelect={handleSelectIcon}
        currentIcon={selectedId ? preferences[selectedId]?.iconUrl : undefined}
      />

      <SaveActionBar
        status={saveBar.status}
        errorMessage={saveBar.errorMessage}
        dirtyLabel="Perubahan Dock belum disimpan"
        savingLabel="Menyimpan pengaturan Dock…"
        savedLabel="Pengaturan Dock tersimpan"
        onSave={() => void handleSave()}
        onDiscard={handleDiscard}
        onDismissError={saveBar.dismissError}
      />
    </div>
  );
}
