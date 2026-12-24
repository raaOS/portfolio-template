'use client';

import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Copy,
  Image as ImageIcon,
  Layers,
  Lock,
  Play,
  Search,
  Trash2,
  Ungroup,
} from 'lucide-react';
import {
  clampBlockBounds,
  MAGAZINE_THEME_PRESETS,
  type BlockAlignMode,
} from '@/lib/magazine/editorOps';
import { resolveStorageUrl } from '@/lib/urlResolver';
import { isProjectVisibleInTemplate } from '@/lib/templates/projectVisibility';
import {
  MAGAZINE_MAX_TEXT_LENGTH,
  type MagazineBlock,
  type MagazineBlockAction,
  type MagazineBlockAlign,
  type MagazineBlockEffectType,
  type MagazineBlockHover,
  type MagazineBlockType,
  type MagazineContactBinding,
  type MagazineDoc,
  type MagazineMaster,
  type MagazinePage,
  type MagazineProjectBinding,
  type MagazineSection,
  type MagazineStack,
  type MagazineStackAlign,
  type MagazineStackDirection,
} from '@/types/magazine';
import type { AboutData } from '@/types/about';
import type { Project } from '@/types/projects';
import MediaPickerModal from './MediaPickerModal';
import SlidingSegmented from './SlidingSegmented';
import SmoothSelect from './SmoothSelect';

interface InspectorProps {
  doc: MagazineDoc;
  page: MagazinePage;
  selectedBlock: MagazineBlock | null;
  selectedBlocks?: MagazineBlock[];
  projects: Project[];
  projectMap: Record<string, MagazineProjectBinding>;
  contactBinding: MagazineContactBinding;
  aboutData?: AboutData;
  csrfToken: string;
  onUpdatePage: (updater: (page: MagazinePage) => MagazinePage) => void;
  onUpdateBlock: (blockId: string, updater: (block: MagazineBlock) => MagazineBlock) => void;
  onUpdateTheme: (patch: Partial<MagazineDoc['theme']>) => void;
  onApplyThemePreset?: (presetId: string) => void;
  onUpdateMaster?: (patch: Partial<MagazineMaster>) => void;
  onReplayEffects?: () => void;
  onCreateStack?: (direction: MagazineStackDirection) => void;
  onUpdateStack?: (stackId: string, patch: Partial<Omit<MagazineStack, 'id'>>) => void;
  onUngroupStack?: (stackId: string) => void;
  onAlignBlocks?: (mode: BlockAlignMode) => void;
  onDistributeBlocks?: (axis: 'horizontal' | 'vertical') => void;
  onDeleteSelectedBlocks?: () => void;
  onDuplicateBlock: (blockId: string) => void;
  onDeleteBlock: (blockId: string) => void;
}

const FONT_OPTIONS = [
  { label: 'Serif Editorial (Georgia)', value: 'Georgia, "Times New Roman", serif' },
  { label: 'Sans Modern (Helvetica)', value: '"Helvetica Neue", Arial, sans-serif' },
  { label: 'System UI', value: 'system-ui, -apple-system, sans-serif' },
  { label: 'Monospace', value: '"Courier New", monospace' },
];

const SECTION_OPTIONS: Array<{ value: '' | MagazineSection; label: string }> = [
  { value: '', label: 'Tidak ada (bukan target nav)' },
  { value: 'about', label: 'About (#about)' },
  { value: 'work', label: 'Work (#work)' },
  { value: 'experience', label: 'Experience (#experience)' },
  { value: 'contact', label: 'Contact (#contact)' },
];

const BACKGROUND_OPTIONS = [
  { value: 'paper', label: 'Kertas' },
  { value: 'solid', label: 'Solid' },
  { value: 'image', label: 'Gambar' },
] as const;

const EFFECT_OPTIONS: Array<{ value: MagazineBlockEffectType; label: string }> = [
  { value: 'none', label: 'Tidak ada' },
  { value: 'fade', label: 'Fade In' },
  { value: 'slide-up', label: 'Slide Up' },
  { value: 'pop', label: 'Pop' },
];

const HOVER_OPTIONS: Array<{ value: MagazineBlockHover; label: string }> = [
  { value: 'none', label: 'Tidak ada' },
  { value: 'zoom', label: 'Zoom Halus' },
  { value: 'lift', label: 'Angkat (Lift)' },
  { value: 'accent', label: 'Sorot Aksen' },
];

const STACK_DIRECTION_OPTIONS = [
  { value: 'vertical', label: 'Vertikal' },
  { value: 'horizontal', label: 'Horizontal' },
] as const;

const STACK_ALIGN_OPTIONS: Array<{ value: MagazineStackAlign; label: string }> = [
  { value: 'start', label: 'Awal' },
  { value: 'center', label: 'Tengah' },
  { value: 'end', label: 'Akhir' },
];

const FONT_WEIGHT_OPTIONS = [
  { value: '400', label: 'Regular (400)' },
  { value: '500', label: 'Medium (500)' },
  { value: '600', label: 'Semibold (600)' },
  { value: '700', label: 'Bold (700)' },
] as const;

const ACTION_KIND_OPTIONS: Array<{ value: '' | MagazineBlockAction['kind']; label: string }> = [
  { value: '', label: 'Tidak ada aksi' },
  { value: 'project', label: 'Buka Karya (Drawer)' },
  { value: 'page', label: 'Lompat ke Halaman' },
  { value: 'copy-email', label: 'Salin Email (1 Klik)' },
  { value: 'url', label: 'Buka Tautan URL' },
  { value: 'email', label: 'Kirim Email (Mailto)' },
];

const THEME_TOKENS = ['ink', 'paper', 'accent'] as const;

const THEME_LABELS: Record<(typeof THEME_TOKENS)[number], string> = {
  ink: 'Tinta',
  paper: 'Kertas',
  accent: 'Aksen',
};

const BLOCK_LABELS: Record<MagazineBlockType, string> = {
  text: 'Teks',
  heading: 'Judul',
  image: 'Gambar',
  project: 'Karya',
  quote: 'Kutipan',
  contact: 'Kontak',
  divider: 'Garis',
  shape: 'Bentuk',
};

function parseNumericInput(raw: string, fallback: number): number {
  const trimmed = raw.trim();
  if (!trimmed) return fallback;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : fallback;
}

const VALID_HEX_COLOR = /^#[0-9a-fA-F]{3,8}$/;

function HexColorControl({
  value,
  onCommit,
}: {
  value: string;
  onCommit: (hex: string) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const shown = draft ?? value;

  return (
    <div className="flex items-center gap-1.5">
      <input
        type="color"
        value={VALID_HEX_COLOR.test(value) ? value : '#f4f0e6'}
        onChange={(e) => {
          setDraft(null);
          onCommit(e.target.value);
        }}
        className="h-8 w-9 cursor-pointer rounded-md border border-black/10"
      />
      <input
        type="text"
        value={shown}
        onChange={(e) => {
          const next = e.target.value;
          setDraft(next);
          if (VALID_HEX_COLOR.test(next.trim())) {
            onCommit(next.trim());
          }
        }}
        onBlur={() => setDraft(null)}
        className="w-24 rounded-md border border-black/10 px-2 py-1 font-mono text-[11px]"
      />
    </div>
  );
}

function normalizeActionUrl(value: string): string {
  return value.trim();
}

export default function Inspector({
  doc,
  page,
  selectedBlock,
  selectedBlocks,
  projects,
  projectMap,
  contactBinding,
  aboutData,
  csrfToken,
  onUpdatePage,
  onUpdateBlock,
  onUpdateTheme,
  onApplyThemePreset,
  onUpdateMaster,
  onReplayEffects,
  onCreateStack,
  onUpdateStack,
  onUngroupStack,
  onAlignBlocks,
  onDistributeBlocks,
  onDeleteSelectedBlocks,
  onDuplicateBlock,
  onDeleteBlock,
}: InspectorProps) {
  const [mediaTarget, setMediaTarget] = useState<'block' | 'page-bg' | null>(null);
  const [projectSearch, setProjectSearch] = useState('');

  const multiBlocks = useMemo(
    () => (selectedBlocks && selectedBlocks.length >= 2 ? selectedBlocks : null),
    [selectedBlocks]
  );

  const filteredProjects = useMemo(() => {
    const q = projectSearch.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        (p.client || '').toLowerCase().includes(q)
    );
  }, [projectSearch, projects]);

  const contactLines = [
    contactBinding.email,
    contactBinding.phone,
    contactBinding.whatsapp,
    contactBinding.address,
  ].filter((line): line is string => Boolean(line && line.trim()));

  const renderStackControls = (stack: MagazineStack) => (
    <div className="space-y-2.5 rounded-lg border border-[#0D0D10]/15 bg-white p-2.5">
      <div className="flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#0D0D10]">
          <Layers className="h-3.5 w-3.5 text-[#1E45FB]" />
          Stack (Susunan Otomatis)
        </span>
        <button
          type="button"
          onClick={() => onUngroupStack?.(stack.id)}
          className="inline-flex h-6 min-h-0 items-center gap-1 rounded border border-black/15 px-1.5 text-[10px] font-medium text-[#424245] transition-colors hover:border-[#0D0D10] hover:text-[#0D0D10]"
          title="Lepas susunan Stack"
        >
          <Ungroup className="h-3 w-3" />
          Lepas
        </button>
      </div>

      <SlidingSegmented
        ariaLabel="Arah Stack"
        variant="chips"
        value={stack.direction}
        options={STACK_DIRECTION_OPTIONS}
        onChange={(direction) => onUpdateStack?.(stack.id, { direction })}
      />

      <div className="grid grid-cols-2 gap-2">
        <label className="flex flex-col gap-0.5">
          <span className="text-[10px] text-[#86868b]">Jarak / Gap (px)</span>
          <input
            type="number"
            min={0}
            max={120}
            aria-label="Jarak Stack"
            value={stack.gap}
            onChange={(e) =>
              onUpdateStack?.(stack.id, {
                gap: Math.min(120, Math.max(0, Math.round(parseNumericInput(e.target.value, stack.gap)))),
              })
            }
            className="h-8 rounded-md border border-black/10 px-2 font-mono text-[11px] tabular-nums"
          />
        </label>

        <div className="flex flex-col gap-0.5">
          <span className="text-[10px] text-[#86868b]">Perataan</span>
          <SmoothSelect
            size="sm"
            ariaLabel="Perataan Stack"
            value={stack.align ?? 'start'}
            options={STACK_ALIGN_OPTIONS}
            onChange={(align) => onUpdateStack?.(stack.id, { align })}
          />
        </div>
      </div>
    </div>
  );

  const renderMultiSelectInspector = (blocks: MagazineBlock[]) => {
    const sharedStackId =
      blocks[0]?.stackId && blocks.every((b) => b.stackId === blocks[0].stackId)
        ? blocks[0].stackId
        : null;
    const activeStack = sharedStackId
      ? page.stacks?.find((s) => s.id === sharedStackId) ?? null
      : null;

    return (
      <div className="space-y-4 px-4 py-4 text-[12px]">
        <div className="flex items-center justify-between border-b border-black/[0.06] pb-2.5">
          <span className="text-[11px] font-semibold tracking-[0.08em] text-[#0D0D10] uppercase">
            {blocks.length} Blok Dipilih
          </span>
          <button
            type="button"
            onClick={() => onDeleteSelectedBlocks?.()}
            className="inline-flex h-7 min-h-0 items-center gap-1 rounded-md px-2 text-[11px] font-medium text-[#ff3b30] transition-colors hover:bg-[#ff3b30]/10"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Hapus
          </button>
        </div>

        <div>
          <span className="text-[11px] font-semibold tracking-[0.08em] text-[#86868b] uppercase">
            Ratakan & Sebar
          </span>
          <div className="mt-2 grid grid-cols-3 gap-1.5">
            {(
              [
                ['left', 'Rata Kiri'],
                ['center', 'Tengah X'],
                ['right', 'Rata Kanan'],
                ['top', 'Rata Atas'],
                ['middle', 'Tengah Y'],
                ['bottom', 'Rata Bawah'],
              ] as Array<[BlockAlignMode, string]>
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                onClick={() => onAlignBlocks?.(mode)}
                className="h-7 min-h-0 rounded-md border border-black/10 bg-white px-2 text-[11px] font-medium text-[#0D0D10] transition-colors hover:border-[#0D0D10]"
              >
                {label}
              </button>
            ))}
          </div>

          {blocks.length >= 3 ? (
            <div className="mt-1.5 grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => onDistributeBlocks?.('horizontal')}
                className="h-7 min-h-0 rounded-md border border-black/10 bg-white px-2 text-[11px] font-medium text-[#0D0D10] transition-colors hover:border-[#0D0D10]"
              >
                Sebar Horizontal
              </button>
              <button
                type="button"
                onClick={() => onDistributeBlocks?.('vertical')}
                className="h-7 min-h-0 rounded-md border border-black/10 bg-white px-2 text-[11px] font-medium text-[#0D0D10] transition-colors hover:border-[#0D0D10]"
              >
                Sebar Vertikal
              </button>
            </div>
          ) : null}
        </div>

        <div className="border-t border-black/[0.06] pt-3">
          {activeStack ? (
            renderStackControls(activeStack)
          ) : (
            <div className="space-y-2">
              <span className="text-[11px] font-semibold tracking-[0.08em] text-[#86868b] uppercase">
                Stack (Susunan Otomatis)
              </span>
              <p className="text-[11px] leading-relaxed text-[#6e6e73]">
                Gabungkan blok terpilih agar jaraknya rapi otomatis saat isi teks bertambah.
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => onCreateStack?.('vertical')}
                  className="inline-flex h-8 min-h-0 items-center justify-center gap-1 rounded-md border border-[#0D0D10] bg-[#CDF22B] px-2 text-[11px] font-semibold text-[#0D0D10] transition-colors hover:bg-[#c2e81f]"
                >
                  <Layers className="h-3.5 w-3.5" />
                  Stack Vertikal
                </button>
                <button
                  type="button"
                  onClick={() => onCreateStack?.('horizontal')}
                  className="inline-flex h-8 min-h-0 items-center justify-center gap-1 rounded-md border border-[#0D0D10] bg-white px-2 text-[11px] font-semibold text-[#0D0D10] transition-colors hover:bg-black/[0.04]"
                >
                  <Layers className="h-3.5 w-3.5" />
                  Stack Horizontal
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderPageInspector = () => {
    const master = doc.master ?? {
      enabled: false,
      headerText: '',
      footerText: '',
      showPageNumbers: true,
    };

    return (
      <div className="space-y-5 px-4 py-4 text-[12px]">
        <div>
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold tracking-[0.08em] text-[#86868b] uppercase">
              Pengaturan Halaman
            </span>
            {page.role !== 'inner' ? (
              <span className="inline-flex items-center gap-1 rounded-md bg-[#0D0D10] px-1.5 py-0.5 text-[10px] font-medium text-white">
                <Lock className="h-2.5 w-2.5" />
                {page.role === 'cover' ? 'Cover' : 'Back Cover'}
              </span>
            ) : null}
          </div>

          <div className="mt-3">
            <SmoothSelect
              label="Target Navigasi Header (Section)"
              value={page.section || ''}
              options={SECTION_OPTIONS}
              onChange={(val) =>
                onUpdatePage((prev) => ({
                  ...prev,
                  section: val || undefined,
                }))
              }
              hint="Menu navigasi publik melompat ke halaman pertama yang memakai section ini."
            />
          </div>
        </div>

        <div className="border-t border-black/[0.06] pt-4">
          <span className="text-[11px] font-semibold tracking-[0.08em] text-[#86868b] uppercase">
            Latar Halaman
          </span>

          <SlidingSegmented
            ariaLabel="Latar halaman"
            variant="chips"
            value={page.background?.kind || 'paper'}
            options={BACKGROUND_OPTIONS}
            onChange={(kind) =>
              onUpdatePage((prev) => ({
                ...prev,
                background:
                  kind === 'solid'
                    ? { kind: 'solid', value: prev.background?.value || doc.theme.paper }
                    : kind === 'image'
                      ? {
                          kind: 'image',
                          value:
                            prev.background?.kind === 'image' ? prev.background.value : '',
                        }
                      : { kind: 'paper' },
              }))
            }
            className="mt-2"
          />

          {page.background?.kind === 'solid' ? (
            <label className="mt-3 flex items-center justify-between gap-2">
              <span className="text-[#424245]">Warna Latar</span>
              <HexColorControl
                value={page.background.value || '#f4f0e6'}
                onCommit={(hex) =>
                  onUpdatePage((prev) => ({
                    ...prev,
                    background: { kind: 'solid', value: hex },
                  }))
                }
              />
            </label>
          ) : null}

          {page.background?.kind === 'image' ? (
            <div className="mt-3 space-y-2">
              {page.background.value ? (
                <div className="overflow-hidden rounded-lg border border-black/[0.08] bg-black/[0.03]">
                  <img
                    src={resolveStorageUrl(page.background.value)}
                    alt="Pratinjau latar belakang halaman"
                    className="h-28 w-full object-cover"
                  />
                </div>
              ) : null}

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setMediaTarget('page-bg')}
                  className="flex h-8 min-h-0 flex-1 items-center justify-center gap-1.5 rounded-md border border-black/10 bg-white px-2 font-medium text-[#424245] transition-colors hover:border-black/25 hover:text-black"
                >
                  <ImageIcon className="h-3.5 w-3.5" />
                  {page.background.value ? 'Ganti Gambar Latar' : 'Pilih / Unggah Gambar'}
                </button>
                {page.background.value ? (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdatePage((prev) => ({
                        ...prev,
                        background: { kind: 'paper' },
                      }))
                    }
                    className="flex h-8 min-h-0 w-8 shrink-0 items-center justify-center rounded-md border border-[#ff3b30]/20 text-[#ff3b30] transition-colors hover:border-[#ff3b30]/40 hover:text-[#d70015]"
                    title="Hapus gambar latar"
                    aria-label="Hapus gambar latar"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                ) : null}
              </div>

              {page.background.value ? (
                <p
                  className="truncate font-mono text-[10px] text-[#86868b]"
                  title={page.background.value}
                >
                  {page.background.value}
                </p>
              ) : null}
            </div>
          ) : null}
        </div>

        {/* Fitur 4: Tema Global Sekali Klik & Tipografi Dokumen */}
        <div className="border-t border-black/[0.06] pt-4">
          <span className="text-[11px] font-semibold tracking-[0.08em] text-[#86868b] uppercase">
            Tema Global (1 Klik)
          </span>

          <div className="mt-2 space-y-1.5">
            {MAGAZINE_THEME_PRESETS.map((preset) => {
              const isActive = doc.theme.presetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    if (onApplyThemePreset) {
                      onApplyThemePreset(preset.id);
                    } else {
                      onUpdateTheme(preset.theme);
                    }
                  }}
                  className={`flex min-h-0 w-full items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-left transition-colors ${
                    isActive
                      ? 'border-[#1E45FB] bg-[#1E45FB]/[0.05]'
                      : 'border-black/10 bg-white hover:border-[#0D0D10]'
                  }`}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12px] font-semibold text-[#0D0D10]">
                      {preset.name}
                    </span>
                    <span className="block truncate text-[10px] text-[#6e6e73]">
                      {preset.tagline}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-1" aria-hidden="true">
                    <span
                      className="h-4 w-4 rounded-full border border-black/20"
                      style={{ backgroundColor: preset.theme.paper }}
                    />
                    <span
                      className="h-4 w-4 rounded-full border border-black/20"
                      style={{ backgroundColor: preset.theme.ink }}
                    />
                    <span
                      className="h-4 w-4 rounded-full border border-black/20"
                      style={{ backgroundColor: preset.theme.accent }}
                    />
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-3 space-y-2">
            <div>
              <span className="mb-1 block text-[11px] text-[#6e6e73]">Font Judul Global</span>
              <SmoothSelect
                size="sm"
                ariaLabel="Font Judul Global"
                value={doc.theme.headingFont || FONT_OPTIONS[0].value}
                options={FONT_OPTIONS}
                onChange={(headingFont) => onUpdateTheme({ headingFont })}
              />
            </div>

            <div>
              <span className="mb-1 block text-[11px] text-[#6e6e73]">Font Isi Global</span>
              <SmoothSelect
                size="sm"
                ariaLabel="Font Isi Global"
                value={doc.theme.bodyFont || FONT_OPTIONS[1].value}
                options={FONT_OPTIONS}
                onChange={(bodyFont) => onUpdateTheme({ bodyFont })}
              />
            </div>
          </div>

          <div className="mt-3 overflow-hidden rounded-lg border border-black/[0.08] bg-white">
            {THEME_TOKENS.map((token, index) => {
              const hex = VALID_HEX_COLOR.test(doc.theme[token])
                ? doc.theme[token]
                : '#000000';
              return (
                <label
                  key={token}
                  className={`flex items-center justify-between gap-3 px-2.5 py-2 ${
                    index > 0 ? 'border-t border-black/[0.06]' : ''
                  }`}
                >
                  <span className="text-[#424245]">{THEME_LABELS[token]}</span>
                  <span className="flex items-center gap-2">
                    <span
                      className="relative block h-6 w-8 overflow-hidden rounded-[6px] border border-black/15"
                      style={{ backgroundColor: hex }}
                    >
                      <input
                        type="color"
                        value={hex}
                        onChange={(e) => onUpdateTheme({ [token]: e.target.value })}
                        aria-label={`Warna ${THEME_LABELS[token]}`}
                        className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                      />
                    </span>
                    <span
                      className="w-[64px] text-right font-mono text-[11px] tabular-nums text-[#86868b]"
                      title={hex}
                    >
                      {hex}
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
        </div>

        {/* Fitur 5: Header & Footer Master */}
        <div className="border-t border-black/[0.06] pt-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold tracking-[0.08em] text-[#86868b] uppercase">
              Header & Footer Master
            </span>
            <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-medium text-[#0D0D10]">
              <input
                type="checkbox"
                checked={Boolean(master.enabled)}
                onChange={(e) =>
                  onUpdateMaster?.({
                    enabled: e.target.checked,
                    showPageNumbers: master.showPageNumbers ?? true,
                  })
                }
                aria-label="Aktifkan Header & Footer Master"
                className="h-3.5 w-3.5 rounded border-black/20 accent-[#1E45FB]"
              />
              Aktif
            </label>
          </div>
          <p className="mt-1 text-[11px] leading-relaxed text-[#6e6e73]">
            Tampil otomatis di seluruh halaman isi (tidak menimpa cover).
          </p>

          {master.enabled ? (
            <div className="mt-2.5 space-y-2">
              <label className="block">
                <span className="text-[11px] text-[#424245]">Teks Header Atas</span>
                <input
                  type="text"
                  maxLength={120}
                  value={master.headerText || ''}
                  onChange={(e) => onUpdateMaster?.({ headerText: e.target.value })}
                  placeholder="Misal: STUDIO RUPA — EDISI 2026"
                  className="mt-1 h-8 w-full rounded-md border border-black/10 bg-white px-2 text-[12px]"
                />
              </label>

              <label className="block">
                <span className="text-[11px] text-[#424245]">Teks Footer Bawah</span>
                <input
                  type="text"
                  maxLength={120}
                  value={master.footerText || ''}
                  onChange={(e) => onUpdateMaster?.({ footerText: e.target.value })}
                  placeholder="Misal: PORTOFOLIO PILIHAN"
                  className="mt-1 h-8 w-full rounded-md border border-black/10 bg-white px-2 text-[12px]"
                />
              </label>

              <label className="inline-flex cursor-pointer items-center gap-2 pt-0.5 text-[11px] text-[#424245]">
                <input
                  type="checkbox"
                  checked={Boolean(master.showPageNumbers)}
                  onChange={(e) => onUpdateMaster?.({ showPageNumbers: e.target.checked })}
                  className="h-3.5 w-3.5 rounded border-black/20 accent-[#1E45FB]"
                />
                Tampilkan nomor halaman otomatis (02, 03, ...)
              </label>
            </div>
          ) : null}
        </div>
      </div>
    );
  };

  const renderBlockInspector = (block: MagazineBlock) => {
    const patchStyle = (patch: Partial<MagazineBlock['style']>) =>
      onUpdateBlock(block.id, (prev) => ({ ...prev, style: { ...prev.style, ...patch } }));

    const patchContent = (patch: Partial<MagazineBlock['content']>) =>
      onUpdateBlock(block.id, (prev) => ({ ...prev, content: { ...prev.content, ...patch } }));

    const setAction = (action: MagazineBlockAction | undefined) =>
      onUpdateBlock(block.id, (prev) => ({ ...prev, action }));

    const boundProject = block.content.projectId
      ? projectMap[block.content.projectId]
      : undefined;

    const parentStack = block.stackId
      ? page.stacks?.find((s) => s.id === block.stackId) ?? null
      : null;

    const showTypography =
      block.type === 'text' ||
      block.type === 'heading' ||
      block.type === 'quote' ||
      block.type === 'project' ||
      block.type === 'contact';

    const actionError =
      block.action?.kind === 'url' &&
      block.action.value &&
      !/^https?:\/\/\S+$/i.test(block.action.value)
        ? 'URL harus diawali http:// atau https://'
        : (block.action?.kind === 'email' || block.action?.kind === 'copy-email') &&
            block.action.value &&
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(block.action.value)
          ? 'Format email tidak valid'
          : null;

    const activeEffectType: MagazineBlockEffectType = block.effect?.type || 'none';
    const activeHoverType: MagazineBlockHover = block.hover || 'none';

    return (
      <div className="space-y-4 px-4 py-4 text-[12px]">
        <div className="flex items-center justify-between border-b border-black/[0.06] pb-2.5">
          <div>
            <span className="text-[11px] font-semibold tracking-[0.08em] text-[#86868b] uppercase">
              Blok: {BLOCK_LABELS[block.type]}
            </span>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onDuplicateBlock(block.id)}
              className="flex h-7 min-h-0 w-7 items-center justify-center rounded-md text-[#6e6e73] transition-colors hover:text-[#1d1d1f]"
              title="Duplikat blok (Ctrl+D)"
              aria-label="Duplikat blok"
            >
              <Copy className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onDeleteBlock(block.id)}
              className="flex h-7 min-h-0 w-7 items-center justify-center rounded-md text-[#ff3b30] transition-colors hover:text-[#d70015]"
              title="Hapus blok (Del)"
              aria-label="Hapus blok"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Fitur 3: Stack Auto-Layout bila blok tergabung di Stack */}
        {parentStack ? renderStackControls(parentStack) : null}

        {/* Koordinat & ukuran */}
        <div>
          <span className="text-[11px] font-semibold tracking-[0.08em] text-[#86868b] uppercase">
            Posisi & Ukuran
          </span>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {(
              [
                ['x', 'X'],
                ['y', 'Y'],
                ['w', 'W'],
                ['h', 'H'],
              ] as const
            ).map(([key, label]) => (
              <label
                key={key}
                className="flex h-8 items-center gap-1.5 rounded-md border border-black/10 bg-white px-2"
              >
                <span className="w-4 font-mono text-[10px] font-semibold text-[#86868b]">
                  {label}
                </span>
                <input
                  type="number"
                  value={block[key]}
                  onChange={(e) => {
                    if (!e.target.value.trim()) return;
                    const val = Math.round(parseNumericInput(e.target.value, block[key]));
                    onUpdateBlock(block.id, (prev) => clampBlockBounds({ ...prev, [key]: val }));
                  }}
                  className="w-full bg-transparent font-mono text-[12px] text-[#1d1d1f] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E45FB]/50"
                />
              </label>
            ))}
          </div>
        </div>

        {/* Konten spesifik tipe */}
        {(block.type === 'text' || block.type === 'heading' || block.type === 'quote') && (
          <div className="border-t border-black/[0.06] pt-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold tracking-[0.08em] text-[#86868b] uppercase">
                Isi Teks
              </span>
              <span className="font-mono text-[10px] text-[#a1a1aa]">
                {(block.content.text || '').length}/{MAGAZINE_MAX_TEXT_LENGTH}
              </span>
            </div>
            <textarea
              rows={4}
              maxLength={MAGAZINE_MAX_TEXT_LENGTH}
              value={block.content.text || ''}
              aria-label="Isi teks blok"
              onChange={(e) => patchContent({ text: e.target.value })}
              placeholder="Ketik plain text (double-click di kanvas juga bisa)..."
              className="mt-1.5 w-full rounded-md border border-black/10 p-2 text-[12px] focus:border-[#1E45FB] focus:outline-none"
            />
          </div>
        )}

        {block.type === 'image' && (
          <div className="space-y-2.5 border-t border-black/[0.06] pt-3">
            <span className="text-[11px] font-semibold tracking-[0.08em] text-[#86868b] uppercase">
              Gambar
            </span>
            {block.content.mediaUrl ? (
              <div className="overflow-hidden rounded-md border border-black/[0.06] bg-black/[0.03]">
                <img
                  src={block.content.mediaUrl}
                  alt={block.content.alt || ''}
                  className="h-28 w-full object-contain"
                />
              </div>
            ) : null}

            <button
              type="button"
              onClick={() => setMediaTarget('block')}
              className="flex h-8 min-h-0 w-full items-center justify-center gap-1.5 rounded-md bg-[#0D0D10] px-3 font-medium text-white hover:bg-black"
            >
              <ImageIcon className="h-3.5 w-3.5" />
              {block.content.mediaUrl ? 'Ganti / Unggah Gambar' : 'Pilih / Unggah Gambar'}
            </button>

            <label className="block">
              <span className="text-[#424245]">Alt Text (Aksesibilitas)</span>
              <input
                type="text"
                maxLength={300}
                value={block.content.alt || ''}
                onChange={(e) => patchContent({ alt: e.target.value })}
                placeholder="Deskripsi singkat gambar..."
                className="mt-1 h-8 w-full rounded-md border border-black/10 px-2 text-[12px]"
              />
            </label>

            <div>
              <span className="text-[#424245]">Penyesuaian Gambar</span>
              <div className="mt-1 grid grid-cols-2 gap-1.5">
                {(['contain', 'cover'] as const).map((fit) => {
                  const active = (block.style.fit || 'contain') === fit;
                  return (
                    <button
                      key={fit}
                      type="button"
                      onClick={() => patchStyle({ fit })}
                      className={`h-8 min-h-0 rounded-md border px-2 text-[11px] font-medium transition-colors ${
                        active
                          ? 'border-[#1E45FB] bg-[#1E45FB]/10 text-[#1E45FB]'
                          : 'border-black/[0.08] bg-white text-[#424245]'
                      }`}
                    >
                      {fit === 'contain' ? 'Contain (Utuh)' : 'Cover (Potong)'}
                    </button>
                  );
                })}
              </div>
              {block.style.fit === 'cover' ? (
                <p className="mt-1.5 flex items-start gap-1.5 rounded-lg bg-amber-50 p-2 text-[11px] text-amber-800">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                  <span>
                    Mode Cover memotong tepi gambar agar memenuhi kotak. Pilih Contain jika
                    karya harus tampil utuh.
                  </span>
                </p>
              ) : null}
            </div>
          </div>
        )}

        {block.type === 'project' && (
          <div className="space-y-2.5 border-t border-black/[0.06] pt-3">
            <span className="text-[11px] font-semibold tracking-[0.08em] text-[#86868b] uppercase">
              Binding Karya (CRUD Projects)
            </span>
            {boundProject ? (
              <div className="space-y-1.5">
                <div className="rounded-md border border-[#1E45FB]/25 bg-[#1E45FB]/[0.06] p-2">
                  <p className="font-semibold text-[#0D0D10]">{boundProject.title}</p>
                  <p className="text-[11px] text-[#6e6e73]">
                    {[boundProject.client, boundProject.year].filter(Boolean).join(' · ')}
                  </p>
                </div>
                {!isProjectVisibleInTemplate(boundProject, 'leafthrough') && (
                  <p className="rounded-md border border-amber-300 bg-amber-50 p-2 text-[11px] text-amber-900">
                    Karya ini sedang disembunyikan dari template Majalah (LeafThrough). Aktifkan di
                    tab <strong>Konten → Karya</strong> agar tampil saat majalah dibuka publik.
                  </p>
                )}
              </div>
            ) : (
              <p className="rounded-lg bg-amber-50 p-2 text-[11px] text-amber-800">
                Belum memilih karya — publish ditolak sampai karya dipilih.
              </p>
            )}

            <div className="relative">
              <Search className="pointer-events-none absolute top-2 left-2 h-3.5 w-3.5 text-[#a1a1aa]" />
              <input
                type="text"
                value={projectSearch}
                aria-label="Cari karya"
                onChange={(e) => setProjectSearch(e.target.value)}
                placeholder="Cari judul karya..."
                className="w-full rounded-md border border-black/10 py-1 pr-2 pl-7 text-[12px]"
              />
            </div>

            <div className="max-h-44 space-y-1 overflow-y-auto rounded-lg border border-black/[0.06] p-1">
              {filteredProjects.length === 0 ? (
                <p className="p-2 text-center text-[11px] text-[#86868b]">
                  Tidak ada karya yang cocok.
                </p>
              ) : (
                filteredProjects.map((proj) => {
                  const active = block.content.projectId === proj.id;
                  const hiddenInLeafThrough = !isProjectVisibleInTemplate(proj, 'leafthrough');
                  return (
                    <button
                      key={proj.id}
                      type="button"
                      onClick={() =>
                        onUpdateBlock(block.id, (prev) => ({
                          ...prev,
                          content: { ...prev.content, projectId: proj.id },
                          action:
                            prev.action?.kind === 'project'
                              ? { kind: 'project', value: proj.id }
                              : prev.action ?? { kind: 'project', value: proj.id },
                        }))
                      }
                      className={`flex min-h-0 w-full items-center gap-2 rounded px-2 py-1.5 text-left text-[11px] ${
                        active
                          ? 'bg-[#1E45FB] text-white'
                          : 'text-[#424245] hover:bg-black/[0.04]'
                      }`}
                    >
                      <span className="flex-1 truncate font-medium">
                        {proj.title}
                        {hiddenInLeafThrough ? ' (tersembunyi di Majalah)' : ''}
                      </span>
                      <span
                        className={`shrink-0 text-[10px] ${
                          active ? 'text-white/80' : 'text-[#a1a1aa]'
                        }`}
                      >
                        {proj.year}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        )}

        {block.type === 'contact' && (
          <div className="space-y-2 border-t border-black/[0.06] pt-3">
            <span className="text-[11px] font-semibold tracking-[0.08em] text-[#86868b] uppercase">
              Data Kontak Terikat
            </span>
            {contactLines.length > 0 ? (
              <ul className="space-y-1 rounded-lg border border-black/[0.06] bg-black/[0.03] p-2 text-[11px] text-[#424245]">
                {contactLines.map((line) => (
                  <li key={line} className="truncate">
                    {line}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="rounded-lg bg-amber-50 p-2 text-[11px] text-amber-800">
                Data kontak masih kosong. Isi melalui tab <strong>Konten</strong> agar tampil di
                sini.
              </p>
            )}
          </div>
        )}

        {/* Tipografi */}
        {showTypography ? (
          <div className="space-y-2.5 border-t border-black/[0.06] pt-3">
            <span className="text-[11px] font-semibold tracking-[0.08em] text-[#86868b] uppercase">
              Tipografi
            </span>

            <SmoothSelect
              size="sm"
              ariaLabel="Font Blok"
              value={block.style.fontFamily || FONT_OPTIONS[1].value}
              options={FONT_OPTIONS}
              onChange={(fontFamily) => patchStyle({ fontFamily })}
            />

            <div className="grid grid-cols-2 gap-2">
              <label className="flex flex-col gap-0.5">
                <span className="text-[11px] text-[#86868b]">Ukuran (px)</span>
                <input
                  type="number"
                  min={4}
                  max={400}
                  value={block.style.fontSize ?? 16}
                  onChange={(e) =>
                    patchStyle({
                      fontSize: Math.min(400, Math.max(4, parseNumericInput(e.target.value, 16))),
                    })
                  }
                  className="h-8 rounded-md border border-black/10 px-2 font-mono text-[11px] tabular-nums"
                />
              </label>
              <label className="flex flex-col gap-0.5">
                <span className="text-[11px] text-[#86868b]">Line Height</span>
                <input
                  type="number"
                  step={0.05}
                  min={0.5}
                  max={5}
                  value={block.style.lineHeight ?? 1.4}
                  onChange={(e) =>
                    patchStyle({
                      lineHeight: Math.min(5, Math.max(0.5, parseNumericInput(e.target.value, 1.4))),
                    })
                  }
                  className="h-8 rounded-md border border-black/10 px-2 font-mono text-[11px] tabular-nums"
                />
              </label>
              <div className="flex flex-col gap-0.5">
                <span className="text-[11px] text-[#86868b]">Bobot</span>
                <SmoothSelect
                  size="sm"
                  ariaLabel="Bobot Font"
                  value={String(block.style.fontWeight ?? 400)}
                  options={FONT_WEIGHT_OPTIONS}
                  onChange={(weight) => patchStyle({ fontWeight: Number(weight) })}
                />
              </div>
              <label className="flex flex-col gap-0.5">
                <span className="text-[11px] text-[#86868b]">Spasi Huruf</span>
                <input
                  type="number"
                  step={0.5}
                  min={-20}
                  max={100}
                  value={block.style.letterSpacing ?? 0}
                  onChange={(e) =>
                    patchStyle({
                      letterSpacing: Math.min(
                        100,
                        Math.max(-20, parseNumericInput(e.target.value, 0))
                      ),
                    })
                  }
                  className="h-8 rounded-md border border-black/10 px-2 font-mono text-[11px] tabular-nums"
                />
              </label>
            </div>

            <div className="flex items-center justify-between gap-2">
              <div className="flex overflow-hidden rounded-md border border-black/10">
                {(['left', 'center', 'right'] as MagazineBlockAlign[]).map((align) => (
                  <button
                    key={align}
                    type="button"
                    onClick={() => patchStyle({ align })}
                    className={`h-8 min-h-0 px-2.5 text-[11px] uppercase transition-colors ${
                      (block.style.align || 'left') === align
                        ? 'bg-[#0D0D10] text-white'
                        : 'bg-white text-[#6e6e73] hover:text-[#0D0D10]'
                    }`}
                  >
                    {align[0]}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => patchStyle({ uppercase: !block.style.uppercase })}
                className={`h-8 min-h-0 rounded-md border px-2.5 text-[11px] font-medium transition-colors ${
                  block.style.uppercase
                    ? 'border-[#0D0D10] bg-[#0D0D10] text-white'
                    : 'border-black/10 bg-white text-[#6e6e73] hover:text-[#0D0D10]'
                }`}
              >
                AA
              </button>
              <input
                type="color"
                aria-label="Warna teks"
                value={block.style.color || doc.theme.ink || '#1c1a17'}
                onChange={(e) => patchStyle({ color: e.target.value })}
                className="h-8 w-9 cursor-pointer rounded-md border border-black/10"
              />
            </div>
          </div>
        ) : null}

        {/* Gaya / Warna / Radius */}
        {(block.type === 'shape' || block.type === 'divider' || block.type === 'image') && (
          <div className="space-y-2 border-t border-black/[0.06] pt-3">
            <span className="text-[11px] font-semibold tracking-[0.08em] text-[#86868b] uppercase">
              Tampilan Blok
            </span>
            {block.type !== 'image' ? (
              <label className="flex items-center justify-between">
                <span className="text-[#424245]">Warna Isi</span>
                <input
                  type="color"
                  value={block.style.background || '#a9b79a'}
                  onChange={(e) => patchStyle({ background: e.target.value })}
                  className="h-8 w-9 cursor-pointer rounded-md border border-black/10"
                />
              </label>
            ) : null}
            {block.type !== 'divider' ? (
              <label className="flex items-center justify-between">
                <span className="text-[#424245]">Radius Sudut</span>
                <input
                  type="number"
                  min={0}
                  max={999}
                  value={block.style.radius ?? 0}
                  onChange={(e) =>
                    patchStyle({
                      radius: Math.min(999, Math.max(0, parseNumericInput(e.target.value, 0))),
                    })
                  }
                  className="h-8 w-20 rounded-md border border-black/10 px-2 font-mono text-[11px] tabular-nums"
                />
              </label>
            ) : null}
          </div>
        )}

        {/* Fitur 1: Efek Muncul (Appear) */}
        <div className="space-y-2 border-t border-black/[0.06] pt-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold tracking-[0.08em] text-[#86868b] uppercase">
              Efek Muncul (Appear)
            </span>
            {activeEffectType !== 'none' && onReplayEffects ? (
              <button
                type="button"
                onClick={onReplayEffects}
                className="inline-flex h-6 min-h-0 items-center gap-1 rounded border border-[#0D0D10] bg-[#CDF22B] px-2 text-[10px] font-semibold text-[#0D0D10] transition-colors hover:bg-[#c2e81f]"
              >
                <Play className="h-2.5 w-2.5" />
                Putar Efek
              </button>
            ) : null}
          </div>

          <SmoothSelect
            size="sm"
            ariaLabel="Efek Muncul Blok"
            value={activeEffectType}
            options={EFFECT_OPTIONS}
            onChange={(type) => {
              onUpdateBlock(block.id, (prev) => ({
                ...prev,
                effect:
                  type === 'none'
                    ? undefined
                    : { type, delayMs: prev.effect?.delayMs ?? 0 },
              }));
              if (type !== 'none') onReplayEffects?.();
            }}
          />

          {activeEffectType !== 'none' ? (
            <label className="flex items-center justify-between gap-2">
              <span className="text-[#424245]">Jeda Muncul (ms)</span>
              <input
                type="number"
                min={0}
                max={2000}
                step={50}
                aria-label="Jeda Muncul"
                value={block.effect?.delayMs ?? 0}
                onChange={(e) => {
                  const delayMs = Math.min(
                    2000,
                    Math.max(0, Math.round(parseNumericInput(e.target.value, 0)))
                  );
                  onUpdateBlock(block.id, (prev) => ({
                    ...prev,
                    effect: {
                      type: prev.effect?.type && prev.effect.type !== 'none' ? prev.effect.type : 'fade',
                      delayMs,
                    },
                  }));
                }}
                className="h-8 w-24 rounded-md border border-black/10 px-2 font-mono text-[11px] tabular-nums"
              />
            </label>
          ) : null}
        </div>

        {/* Fitur 2: Hover & Interaksi Klik */}
        {block.type !== 'divider' ? (
          <div className="space-y-2 border-t border-black/[0.06] pt-3">
            <span className="text-[11px] font-semibold tracking-[0.08em] text-[#86868b] uppercase">
              Hover & Interaksi
            </span>

            <div>
              <span className="mb-1 block text-[11px] text-[#6e6e73]">
                Efek Saat Disentuh (Hover)
              </span>
              <SmoothSelect
                size="sm"
                ariaLabel="Efek Hover Blok"
                value={activeHoverType}
                options={HOVER_OPTIONS}
                onChange={(hover) => {
                  onUpdateBlock(block.id, (prev) => ({
                    ...prev,
                    hover: hover === 'none' ? undefined : hover,
                  }));
                }}
              />
            </div>

            <div className="pt-1">
              <span className="mb-1 block text-[11px] text-[#6e6e73]">Aksi Saat Diklik</span>
              <SmoothSelect
                size="sm"
                ariaLabel="Aksi Klik Blok"
                value={(block.action?.kind || '') as '' | MagazineBlockAction['kind']}
                options={ACTION_KIND_OPTIONS}
                onChange={(kind) => {
                  if (!kind) {
                    setAction(undefined);
                  } else if (kind === 'project') {
                    setAction({
                      kind: 'project',
                      value: block.content.projectId || projects[0]?.id || '',
                    });
                  } else if (kind === 'page') {
                    setAction({
                      kind: 'page',
                      value: Math.min(doc.pages.length, 2),
                    });
                  } else if (kind === 'copy-email') {
                    setAction({
                      kind: 'copy-email',
                      value: contactBinding.email || 'halo@example.com',
                    });
                  } else if (kind === 'url') {
                    setAction({ kind: 'url', value: 'https://' });
                  } else {
                    setAction({
                      kind: 'email',
                      value: contactBinding.email || 'halo@example.com',
                    });
                  }
                }}
              />
            </div>

            {block.action?.kind === 'project' ? (
              <SmoothSelect
                size="sm"
                ariaLabel="Karya Tujuan"
                value={block.action.value || ''}
                options={[
                  { value: '', label: 'Pilih karya target...' },
                  ...projects.map((p) => ({ value: p.id, label: p.title })),
                ]}
                onChange={(projectId) => setAction({ kind: 'project', value: projectId })}
              />
            ) : null}

            {block.action?.kind === 'page' ? (
              <SmoothSelect
                size="sm"
                ariaLabel="Halaman Tujuan"
                value={String(block.action.value ?? 1)}
                options={doc.pages.map((p, idx) => ({
                  value: String(idx + 1),
                  label: `Halaman ${idx + 1}${
                    p.role === 'cover' ? ' (Cover)' : p.role === 'back' ? ' (Back Cover)' : ''
                  }`,
                }))}
                onChange={(val) =>
                  setAction({
                    kind: 'page',
                    value: Math.min(doc.pages.length, Math.max(1, Number(val) || 1)),
                  })
                }
              />
            ) : null}

            {block.action?.kind === 'url' ? (
              <input
                type="url"
                value={block.action.value || ''}
                onChange={(e) =>
                  setAction({ kind: 'url', value: normalizeActionUrl(e.target.value) })
                }
                placeholder="https://example.com"
                aria-label="URL tautan"
                className="h-8 w-full rounded-md border border-black/10 px-2 font-mono text-[11px] tabular-nums"
              />
            ) : null}

            {block.action?.kind === 'email' || block.action?.kind === 'copy-email' ? (
              <input
                type="email"
                value={block.action.value || ''}
                onChange={(e) =>
                  setAction({
                    kind: block.action?.kind === 'copy-email' ? 'copy-email' : 'email',
                    value: normalizeActionUrl(e.target.value),
                  })
                }
                placeholder="nama@domain.com"
                aria-label="Alamat email tautan"
                className="h-8 w-full rounded-md border border-black/10 px-2 font-mono text-[11px] tabular-nums"
              />
            ) : null}

            {actionError ? <p className="text-[11px] text-[#ff3b30]">{actionError}</p> : null}
          </div>
        ) : null}
      </div>
    );
  };

  return (
    <>
      <div className="magazine-panel-scroll h-full overflow-y-auto">
        {multiBlocks
          ? renderMultiSelectInspector(multiBlocks)
          : selectedBlock
            ? renderBlockInspector(selectedBlock)
            : renderPageInspector()}
      </div>

      <MediaPickerModal
        open={mediaTarget !== null}
        csrfToken={csrfToken}
        projects={projects}
        aboutData={aboutData}
        uploadFolder="assets/templates/leafthrough/media"
        onClose={() => setMediaTarget(null)}
        onSelect={(url, alt) => {
          if (mediaTarget === 'page-bg') {
            onUpdatePage((prev) => ({
              ...prev,
              background: { kind: 'image', value: url },
            }));
          } else if (mediaTarget === 'block' && selectedBlock) {
            onUpdateBlock(selectedBlock.id, (prev) => ({
              ...prev,
              content: {
                ...prev.content,
                mediaUrl: url,
                alt: prev.content.alt || alt || '',
              },
            }));
          }
        }}
      />
    </>
  );
}
