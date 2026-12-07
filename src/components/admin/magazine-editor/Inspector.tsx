'use client';

import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Copy,
  Image as ImageIcon,
  Lock,
  Search,
  Trash2,
} from 'lucide-react';
import { clampBlockBounds } from '@/lib/magazine/editorOps';
import {
  MAGAZINE_MAX_TEXT_LENGTH,
  type MagazineBlock,
  type MagazineBlockAction,
  type MagazineBlockAlign,
  type MagazineContactBinding,
  type MagazineDoc,
  type MagazinePage,
  type MagazineProjectBinding,
  type MagazineSection,
} from '@/types/magazine';
import type { AboutData } from '@/types/about';
import type { Project } from '@/types/projects';
import MediaPickerModal from './MediaPickerModal';

interface InspectorProps {
  doc: MagazineDoc;
  page: MagazinePage;
  selectedBlock: MagazineBlock | null;
  projects: Project[];
  projectMap: Record<string, MagazineProjectBinding>;
  contactBinding: MagazineContactBinding;
  aboutData?: AboutData;
  csrfToken: string;
  onUpdatePage: (updater: (page: MagazinePage) => MagazinePage) => void;
  onUpdateBlock: (blockId: string, updater: (block: MagazineBlock) => MagazineBlock) => void;
  onUpdateTheme: (patch: Partial<MagazineDoc['theme']>) => void;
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
        className="h-7 w-9 cursor-pointer rounded border border-gray-300"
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
        className="w-24 rounded border border-gray-300 px-2 py-1 font-mono text-[11px]"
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
  projects,
  projectMap,
  contactBinding,
  aboutData,
  csrfToken,
  onUpdatePage,
  onUpdateBlock,
  onUpdateTheme,
  onDuplicateBlock,
  onDeleteBlock,
}: InspectorProps) {
  const [mediaTarget, setMediaTarget] = useState<'block' | 'page-bg' | null>(null);
  const [projectSearch, setProjectSearch] = useState('');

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

  const renderPageInspector = () => (
    <div className="space-y-5 p-3 text-xs">
      <div>
        <div className="flex items-center justify-between">
          <span className="font-semibold tracking-wide text-gray-500 uppercase">
            Pengaturan Halaman
          </span>
          {page.role !== 'inner' ? (
            <span className="inline-flex items-center gap-1 rounded bg-gray-900 px-1.5 py-0.5 text-[10px] font-medium text-white">
              <Lock className="h-2.5 w-2.5" />
              {page.role === 'cover' ? 'Cover' : 'Back Cover'}
            </span>
          ) : null}
        </div>

        <label className="mt-3 block">
          <span className="font-medium text-gray-700">Target Navigasi Header (Section)</span>
          <select
            value={page.section || ''}
            onChange={(e) => {
              const val = e.target.value as '' | MagazineSection;
              onUpdatePage((prev) => ({
                ...prev,
                section: val || undefined,
              }));
            }}
            className="mt-1 w-full rounded-md border border-gray-300 bg-white px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
          >
            {SECTION_OPTIONS.map((opt) => (
              <option key={opt.value || 'none'} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          <p className="mt-1 text-[11px] text-gray-500">
            Menu navigasi publik melompat ke halaman pertama yang memakai section ini.
          </p>
        </label>
      </div>

      <div className="border-t border-gray-200 pt-4">
        <span className="font-semibold tracking-wide text-gray-500 uppercase">
          Latar Halaman
        </span>

        <div className="mt-2 grid grid-cols-3 gap-1">
          {(['paper', 'solid', 'image'] as const).map((kind) => {
            const active = (page.background?.kind || 'paper') === kind;
            return (
              <button
                key={kind}
                type="button"
                onClick={() =>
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
                className={`rounded-md border px-2 py-1.5 text-[11px] font-medium capitalize ${
                  active
                    ? 'border-blue-600 bg-blue-50 text-blue-700'
                    : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50'
                }`}
              >
                {kind === 'paper' ? 'Kertas' : kind === 'solid' ? 'Solid' : 'Gambar'}
              </button>
            );
          })}
        </div>

        {page.background?.kind === 'solid' ? (
          <label className="mt-3 flex items-center justify-between gap-2">
            <span className="text-gray-700">Warna Latar</span>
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
            <button
              type="button"
              onClick={() => setMediaTarget('page-bg')}
              className="flex w-full items-center justify-center gap-1.5 rounded-md border border-gray-300 bg-white px-3 py-1.5 font-medium text-gray-700 hover:bg-gray-50"
            >
              <ImageIcon className="h-3.5 w-3.5" />
              {page.background.value ? 'Ganti Gambar Latar' : 'Pilih / Unggah Gambar'}
            </button>
            {page.background.value ? (
              <p className="truncate font-mono text-[10px] text-gray-500">
                {page.background.value}
              </p>
            ) : null}
          </div>
        ) : null}
      </div>

      <div className="border-t border-gray-200 pt-4">
        <span className="font-semibold tracking-wide text-gray-500 uppercase">
          Tema Majalah
        </span>
        <div className="mt-2 space-y-2">
          {(['ink', 'paper', 'accent'] as const).map((token) => (
            <label key={token} className="flex items-center justify-between">
              <span className="capitalize text-gray-700">
                {token === 'ink' ? 'Tinta' : token === 'paper' ? 'Kertas' : 'Aksen'}
              </span>
              <div className="flex items-center gap-1.5">
                <input
                  type="color"
                  value={doc.theme[token]}
                  onChange={(e) => onUpdateTheme({ [token]: e.target.value })}
                  className="h-6 w-8 cursor-pointer rounded border border-gray-300"
                />
                <span className="w-16 font-mono text-[11px] text-gray-600">
                  {doc.theme[token]}
                </span>
              </div>
            </label>
          ))}
        </div>
      </div>
    </div>
  );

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
        : block.action?.kind === 'email' &&
            block.action.value &&
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(block.action.value)
          ? 'Format email tidak valid'
          : null;

    return (
      <div className="space-y-4 p-3 text-xs">
        <div className="flex items-center justify-between border-b border-gray-200 pb-2.5">
          <div>
            <span className="font-semibold tracking-wide text-gray-500 uppercase">
              Blok: {block.type}
            </span>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onDuplicateBlock(block.id)}
              className="rounded border border-gray-200 p-1 text-gray-600 hover:bg-gray-100 hover:text-gray-900"
              title="Duplikat blok (Ctrl+D)"
              aria-label="Duplikat blok"
            >
              <Copy className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onDeleteBlock(block.id)}
              className="rounded border border-red-200 p-1 text-red-600 hover:bg-red-50"
              title="Hapus blok (Del)"
              aria-label="Hapus blok"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Koordinat & ukuran */}
        <div>
          <span className="font-semibold tracking-wide text-gray-500 uppercase">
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
              <label key={key} className="flex items-center gap-1.5 rounded border border-gray-200 bg-gray-50 px-2 py-1">
                <span className="w-4 font-mono text-[10px] font-semibold text-gray-500">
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
                  className="w-full bg-transparent font-mono text-xs text-gray-900 focus:outline-none"
                />
              </label>
            ))}
          </div>
        </div>

        {/* Konten spesifik tipe */}
        {(block.type === 'text' || block.type === 'heading' || block.type === 'quote') && (
          <div className="border-t border-gray-200 pt-3">
            <div className="flex items-center justify-between">
              <span className="font-semibold tracking-wide text-gray-500 uppercase">
                Isi Teks
              </span>
              <span className="font-mono text-[10px] text-gray-400">
                {(block.content.text || '').length}/{MAGAZINE_MAX_TEXT_LENGTH}
              </span>
            </div>
            <textarea
              rows={4}
              maxLength={MAGAZINE_MAX_TEXT_LENGTH}
              value={block.content.text || ''}
              onChange={(e) => patchContent({ text: e.target.value })}
              placeholder="Ketik plain text (double-click di kanvas juga bisa)..."
              className="mt-1.5 w-full rounded-md border border-gray-300 p-2 text-xs focus:border-blue-500 focus:outline-none"
            />
          </div>
        )}

        {block.type === 'image' && (
          <div className="space-y-2.5 border-t border-gray-200 pt-3">
            <span className="font-semibold tracking-wide text-gray-500 uppercase">
              Gambar
            </span>
            {block.content.mediaUrl ? (
              <div className="overflow-hidden rounded-md border border-gray-200 bg-gray-50">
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
              className="flex w-full items-center justify-center gap-1.5 rounded-md bg-gray-900 px-3 py-1.5 font-medium text-white hover:bg-gray-800"
            >
              <ImageIcon className="h-3.5 w-3.5" />
              {block.content.mediaUrl ? 'Ganti / Unggah Gambar' : 'Pilih / Unggah Gambar'}
            </button>

            <label className="block">
              <span className="text-gray-700">Alt Text (Aksesibilitas)</span>
              <input
                type="text"
                maxLength={300}
                value={block.content.alt || ''}
                onChange={(e) => patchContent({ alt: e.target.value })}
                placeholder="Deskripsi singkat gambar..."
                className="mt-1 w-full rounded border border-gray-300 px-2 py-1 text-xs"
              />
            </label>

            <div>
              <span className="text-gray-700">Penyesuaian Gambar</span>
              <div className="mt-1 grid grid-cols-2 gap-1.5">
                {(['contain', 'cover'] as const).map((fit) => {
                  const active = (block.style.fit || 'contain') === fit;
                  return (
                    <button
                      key={fit}
                      type="button"
                      onClick={() => patchStyle({ fit })}
                      className={`rounded border px-2 py-1 text-[11px] font-medium ${
                        active
                          ? 'border-blue-600 bg-blue-50 text-blue-700'
                          : 'border-gray-200 bg-white text-gray-700'
                      }`}
                    >
                      {fit === 'contain' ? 'Contain (Utuh)' : 'Cover (Potong)'}
                    </button>
                  );
                })}
              </div>
              {block.style.fit === 'cover' ? (
                <p className="mt-1.5 flex items-start gap-1.5 rounded bg-amber-50 p-2 text-[11px] text-amber-800">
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
          <div className="space-y-2.5 border-t border-gray-200 pt-3">
            <span className="font-semibold tracking-wide text-gray-500 uppercase">
              Binding Karya (CRUD Projects)
            </span>
            {boundProject ? (
              <div className="rounded-md border border-blue-200 bg-blue-50/70 p-2">
                <p className="font-semibold text-gray-900">{boundProject.title}</p>
                <p className="text-[11px] text-gray-600">
                  {[boundProject.client, boundProject.year].filter(Boolean).join(' · ')}
                </p>
              </div>
            ) : (
              <p className="rounded bg-amber-50 p-2 text-[11px] text-amber-800">
                Belum memilih karya — publish ditolak sampai karya dipilih.
              </p>
            )}

            <div className="relative">
              <Search className="pointer-events-none absolute top-2 left-2 h-3.5 w-3.5 text-gray-400" />
              <input
                type="text"
                value={projectSearch}
                onChange={(e) => setProjectSearch(e.target.value)}
                placeholder="Cari judul karya..."
                className="w-full rounded border border-gray-300 py-1 pr-2 pl-7 text-xs"
              />
            </div>

            <div className="max-h-44 space-y-1 overflow-y-auto rounded border border-gray-200 p-1">
              {filteredProjects.length === 0 ? (
                <p className="p-2 text-center text-[11px] text-gray-500">
                  Tidak ada karya yang cocok.
                </p>
              ) : (
                filteredProjects.map((proj) => {
                  const active = block.content.projectId === proj.id;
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
                      className={`flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-[11px] ${
                        active
                          ? 'bg-blue-600 text-white'
                          : 'text-gray-700 hover:bg-gray-100'
                      }`}
                    >
                      <span className="flex-1 truncate font-medium">{proj.title}</span>
                      <span
                        className={`shrink-0 text-[10px] ${
                          active ? 'text-blue-100' : 'text-gray-400'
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
          <div className="space-y-2 border-t border-gray-200 pt-3">
            <span className="font-semibold tracking-wide text-gray-500 uppercase">
              Data Kontak Terikat
            </span>
            {contactLines.length > 0 ? (
              <ul className="space-y-1 rounded border border-gray-200 bg-gray-50 p-2 text-[11px] text-gray-700">
                {contactLines.map((line) => (
                  <li key={line} className="truncate">
                    {line}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="rounded bg-amber-50 p-2 text-[11px] text-amber-800">
                Data kontak masih kosong. Isi melalui app <strong>Info Kontak</strong> agar
                tampil di sini.
              </p>
            )}
          </div>
        )}

        {/* Tipografi */}
        {showTypography ? (
          <div className="space-y-2.5 border-t border-gray-200 pt-3">
            <span className="font-semibold tracking-wide text-gray-500 uppercase">
              Tipografi
            </span>

            <select
              value={block.style.fontFamily || FONT_OPTIONS[1].value}
              onChange={(e) => patchStyle({ fontFamily: e.target.value })}
              className="w-full rounded border border-gray-300 bg-white px-2 py-1 text-xs"
            >
              {FONT_OPTIONS.map((font) => (
                <option key={font.value} value={font.value}>
                  {font.label}
                </option>
              ))}
            </select>

            <div className="grid grid-cols-2 gap-2">
              <label className="flex flex-col gap-0.5">
                <span className="text-[11px] text-gray-500">Ukuran (px)</span>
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
                  className="rounded border border-gray-300 px-2 py-1 font-mono text-xs"
                />
              </label>
              <label className="flex flex-col gap-0.5">
                <span className="text-[11px] text-gray-500">Line Height</span>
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
                  className="rounded border border-gray-300 px-2 py-1 font-mono text-xs"
                />
              </label>
              <label className="flex flex-col gap-0.5">
                <span className="text-[11px] text-gray-500">Bobot</span>
                <select
                  value={block.style.fontWeight ?? 400}
                  onChange={(e) => patchStyle({ fontWeight: Number(e.target.value) })}
                  className="rounded border border-gray-300 bg-white px-2 py-1 text-xs"
                >
                  <option value={400}>Regular (400)</option>
                  <option value={500}>Medium (500)</option>
                  <option value={600}>Semibold (600)</option>
                  <option value={700}>Bold (700)</option>
                </select>
              </label>
              <label className="flex flex-col gap-0.5">
                <span className="text-[11px] text-gray-500">Spasi Huruf</span>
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
                  className="rounded border border-gray-300 px-2 py-1 font-mono text-xs"
                />
              </label>
            </div>

            <div className="flex items-center justify-between gap-2">
              <div className="flex overflow-hidden rounded border border-gray-300">
                {(['left', 'center', 'right'] as MagazineBlockAlign[]).map((align) => (
                  <button
                    key={align}
                    type="button"
                    onClick={() => patchStyle({ align })}
                    className={`px-2 py-1 text-[11px] uppercase ${
                      (block.style.align || 'left') === align
                        ? 'bg-gray-900 text-white'
                        : 'bg-white text-gray-600 hover:bg-gray-100'
                    }`}
                  >
                    {align[0]}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => patchStyle({ uppercase: !block.style.uppercase })}
                className={`rounded border px-2 py-1 text-[11px] font-medium ${
                  block.style.uppercase
                    ? 'border-gray-900 bg-gray-900 text-white'
                    : 'border-gray-300 bg-white text-gray-600'
                }`}
              >
                AA
              </button>
              <input
                type="color"
                aria-label="Warna teks"
                value={block.style.color || '#1c1a17'}
                onChange={(e) => patchStyle({ color: e.target.value })}
                className="h-7 w-9 cursor-pointer rounded border border-gray-300"
              />
            </div>
          </div>
        ) : null}

        {/* Gaya / Warna / Radius */}
        {(block.type === 'shape' || block.type === 'divider' || block.type === 'image') && (
          <div className="space-y-2 border-t border-gray-200 pt-3">
            <span className="font-semibold tracking-wide text-gray-500 uppercase">
              Tampilan Blok
            </span>
            {block.type !== 'image' ? (
              <label className="flex items-center justify-between">
                <span className="text-gray-700">Warna Isi</span>
                <input
                  type="color"
                  value={block.style.background || '#a9b79a'}
                  onChange={(e) => patchStyle({ background: e.target.value })}
                  className="h-7 w-9 cursor-pointer rounded border border-gray-300"
                />
              </label>
            ) : null}
            {block.type !== 'divider' ? (
              <label className="flex items-center justify-between">
                <span className="text-gray-700">Radius Sudut</span>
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
                  className="w-20 rounded border border-gray-300 px-2 py-1 font-mono text-xs"
                />
              </label>
            ) : null}
          </div>
        )}

        {/* Aksi klik / hotspot */}
        {block.type !== 'divider' ? (
          <div className="space-y-2 border-t border-gray-200 pt-3">
            <span className="font-semibold tracking-wide text-gray-500 uppercase">
              Aksi Klik (Hotspot)
            </span>
            <select
              value={block.action?.kind || ''}
              onChange={(e) => {
                const kind = e.target.value as '' | MagazineBlockAction['kind'];
                if (!kind) {
                  setAction(undefined);
                } else if (kind === 'project') {
                  setAction({
                    kind: 'project',
                    value: block.content.projectId || projects[0]?.id || '',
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
              className="w-full rounded border border-gray-300 bg-white px-2 py-1 text-xs"
            >
              <option value="">Tidak ada aksi</option>
              <option value="project">Buka Karya (Drawer)</option>
              <option value="url">Buka Tautan URL</option>
              <option value="email">Kirim Email</option>
            </select>

            {block.action?.kind === 'project' ? (
              <select
                value={block.action.value || ''}
                onChange={(e) => setAction({ kind: 'project', value: e.target.value })}
                className="w-full rounded border border-gray-300 bg-white px-2 py-1 text-xs"
              >
                <option value="">Pilih karya target...</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            ) : null}

            {block.action?.kind === 'url' ? (
              <input
                type="url"
                value={block.action.value || ''}
                onChange={(e) =>
                  setAction({ kind: 'url', value: normalizeActionUrl(e.target.value) })
                }
                placeholder="https://example.com"
                className="w-full rounded border border-gray-300 px-2 py-1 font-mono text-xs"
              />
            ) : null}

            {block.action?.kind === 'email' ? (
              <input
                type="email"
                value={block.action.value || ''}
                onChange={(e) =>
                  setAction({ kind: 'email', value: normalizeActionUrl(e.target.value) })
                }
                placeholder="nama@domain.com"
                className="w-full rounded border border-gray-300 px-2 py-1 font-mono text-xs"
              />
            ) : null}

            {actionError ? <p className="text-[11px] text-red-600">{actionError}</p> : null}
          </div>
        ) : null}
      </div>
    );
  };

  return (
    <>
      <div className="h-full overflow-y-auto">
        {selectedBlock ? renderBlockInspector(selectedBlock) : renderPageInspector()}
      </div>

      <MediaPickerModal
        open={mediaTarget !== null}
        csrfToken={csrfToken}
        projects={projects}
        aboutData={aboutData}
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
