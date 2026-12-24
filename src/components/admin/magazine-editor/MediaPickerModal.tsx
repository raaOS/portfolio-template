'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Image as ImageIcon, Loader2, Search, Upload, X } from 'lucide-react';
import { useStorageUpload } from '@/app/workspace/components/file-upload/hooks/useStorageUpload';
import { useCompressionPreset } from '@/components/admin/CompressionPresetDialog';
import { compressImageFile } from '@/lib/media/clientImageCompress';
import { getWritableCsrfToken } from '@/lib/security/client-csrf';
import { resolveStorageUrl } from '@/lib/urlResolver';
import type { AboutData } from '@/types/about';
import type { Project } from '@/types/projects';

interface MediaCandidate {
  url: string;
  label: string;
  source: string;
}

interface MediaPickerModalProps {
  open: boolean;
  csrfToken: string;
  projects: Project[];
  aboutData?: AboutData;
  uploadFolder?: string;
  onSelect: (url: string, alt?: string) => void;
  onClose: () => void;
}

const ALLOWED_IMAGE_MIME = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
]);

export default function MediaPickerModal({
  open,
  csrfToken,
  projects,
  aboutData,
  uploadFolder = 'media',
  onSelect,
  onClose,
}: MediaPickerModalProps) {
  const [tab, setTab] = useState<'library' | 'upload'>('library');
  const [search, setSearch] = useState('');
  const [explorerImages, setExplorerImages] = useState<MediaCandidate[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const isOpenRef = useRef(open);
  useEffect(() => {
    isOpenRef.current = open;
  }, [open]);
  const { chooseCompressionPreset } = useCompressionPreset();

  const { upload } = useStorageUpload({
    folder: uploadFolder,
    csrfToken: getWritableCsrfToken(csrfToken),
  });

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();

    async function loadExplorerImages() {
      try {
        const res = await fetch('/api/explorer?all=true', {
          credentials: 'include',
          signal: controller.signal,
        });
        if (!res.ok) return;
        const data = (await res.json()) as {
          data?: {
            nodes?: Array<{
              type?: string;
              fileType?: string;
              name?: string;
              url?: string;
            }>;
          };
          nodes?: Array<{
            type?: string;
            fileType?: string;
            name?: string;
            url?: string;
          }>;
        };
        const rawNodes = data.data?.nodes ?? data.nodes;
        const nodes = Array.isArray(rawNodes) ? rawNodes : [];
        const imgs: MediaCandidate[] = [];
        for (const node of nodes) {
          if (node.type === 'file' && node.fileType === 'image' && node.url) {
            imgs.push({
              url: resolveStorageUrl(node.url),
              label: node.name || 'Berkas Explorer',
              source: 'Explorer',
            });
          }
        }
        if (!controller.signal.aborted) {
          setExplorerImages(imgs);
        }
      } catch {
        // Explorer opsional — gambar dari projects/wallpaper tetap tersedia
      }
    }

    void loadExplorerImages();
    return () => controller.abort();
  }, [open]);

  const candidates = useMemo(() => {
    const seen = new Set<string>();
    const list: MediaCandidate[] = [];

    const add = (url: string | undefined, label: string, source: string) => {
      if (!url) return;
      const resolved = resolveStorageUrl(url);
      if (!resolved || seen.has(resolved)) return;
      seen.add(resolved);
      list.push({ url: resolved, label, source });
    };

    for (const project of projects) {
      add(project.cover, project.title, 'Sampul Karya');
      for (const item of project.galleryItems || []) {
        if (item.kind === 'image') {
          add(item.src, item.alt || project.title, 'Galeri Karya');
        }
      }
    }

    for (const wp of aboutData?.wallpaperConfig?.collection || []) {
      if (wp.type === 'image') {
        add(wp.url, wp.name || 'Wallpaper', 'Wallpaper');
      }
    }

    for (const item of explorerImages) {
      add(item.url, item.label, item.source);
    }

    const term = search.trim().toLowerCase();
    if (!term) return list;
    return list.filter(
      (item) =>
        item.label.toLowerCase().includes(term) ||
        item.source.toLowerCase().includes(term)
    );
  }, [aboutData?.wallpaperConfig?.collection, explorerImages, projects, search]);

  if (!open) return null;

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    if (file.size <= 0) {
      setUploadError('Berkas kosong (0 byte) tidak dapat diunggah.');
      return;
    }

    if (!ALLOWED_IMAGE_MIME.has(file.type)) {
      setUploadError('Gunakan format JPEG, PNG, WebP, GIF, atau AVIF.');
      return;
    }

    const MAX_IMAGE_BYTES = 30 * 1024 * 1024;
    if (file.size > MAX_IMAGE_BYTES) {
      setUploadError('Ukuran gambar melewati batas 30 MB.');
      return;
    }

    const preset = await chooseCompressionPreset({
      files: [file],
      context: 'default',
      title: 'Pilih Kompresi Gambar Majalah',
    });
    if (!preset || !isOpenRef.current) return;

    setUploading(true);
    setUploadProgress(0);
    setUploadError(null);

    try {
      const compressed = await compressImageFile(file, preset, 'default');
      if (!isOpenRef.current) return;
      const result = await upload(compressed.file, {
        onUploadProgress: (pct) => setUploadProgress(pct),
      });
      if (!isOpenRef.current) return;
      if (!result?.success || !result.url) {
        setUploadError(result?.error || 'Gagal mengunggah gambar ke R2.');
        return;
      }
      onSelect(resolveStorageUrl(result.url), file.name.replace(/\.[^.]+$/, ''));
      onClose();
    } catch {
      setUploadError('Terjadi kesalahan saat mengunggah gambar.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[10000] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Pilih atau Unggah Gambar"
    >
      <button
        type="button"
        aria-label="Tutup pemilih media"
        onClick={onClose}
        className="fixed inset-0 cursor-default border-0 bg-zinc-950/40 p-0"
      />
      <div className="relative z-10 flex max-h-[82vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white text-zinc-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-black/10 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <ImageIcon className="h-4 w-4 text-[#0071e3]" />
            <h2 className="text-sm font-semibold">Pilih Media Situs</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-md text-[#6e6e73] transition-colors hover:text-[#1d1d1f]"
            aria-label="Tutup pemilih media"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex border-b border-black/10 px-5">
          <button
            type="button"
            onClick={() => setTab('library')}
            className={`border-b-2 px-3 py-2 text-xs font-semibold ${
              tab === 'library'
                ? 'border-[#0071e3] text-[#0071e3]'
                : 'border-transparent text-[#86868b] hover:text-[#1d1d1f]'
            }`}
          >
            Aset Situs ({candidates.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('upload')}
            className={`border-b-2 px-3 py-2 text-xs font-semibold ${
              tab === 'upload'
                ? 'border-[#0071e3] text-[#0071e3]'
                : 'border-transparent text-[#86868b] hover:text-[#1d1d1f]'
            }`}
          >
            Unggah Baru ke R2
          </button>
        </div>

        {tab === 'library' ? (
          <div className="flex flex-1 flex-col overflow-hidden">
            <div className="border-b border-black/[0.06] p-3">
              <div className="relative">
                <Search className="pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5 text-[#a1a1aa]" />
                <input
                  type="text"
                  value={search} aria-label="Cari media"
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari nama karya atau sumber gambar..."
                  className="w-full rounded-md border border-black/15 py-1.5 pr-3 pl-8 text-xs focus:border-[#0071e3] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              {candidates.length === 0 ? (
                <div className="py-12 text-center text-xs text-[#86868b]">
                  Belum ada gambar yang cocok. Gunakan tab <strong>Unggah Baru ke R2</strong>.
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
                  {candidates.map((item) => (
                    <button
                      key={item.url}
                      type="button"
                      onClick={() => {
                        onSelect(item.url, item.label);
                        onClose();
                      }}
                      className="group overflow-hidden rounded-lg border border-black/10 bg-black/[0.03] text-left transition hover:border-[#0071e3] hover:ring-2 hover:ring-[#0071e3]/20"
                    >
                      <div className="aspect-square overflow-hidden bg-black/[0.05]">
                        <img
                          src={item.url}
                          alt={item.label}
                          className="h-full w-full object-cover transition"
                        />
                      </div>
                      <div className="p-1.5">
                        <p className="truncate text-[11px] font-medium text-[#1d1d1f]">
                          {item.label}
                        </p>
                        <p className="truncate text-[10px] text-[#86868b]">{item.source}</p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="p-6">
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-black/15 bg-black/[0.03] p-10 text-center transition hover:border-[#0071e3] hover:bg-[#0071e3]/[0.04]">
              {uploading ? (
                <Loader2 className="h-8 w-8 animate-spin text-[#0071e3]" />
              ) : (
                <Upload className="h-8 w-8 text-[#a1a1aa]" />
              )}
              <span className="mt-2 text-sm font-medium text-[#1d1d1f]">
                {uploading
                  ? `Mengunggah ke R2 (${uploadProgress}%)...`
                  : 'Pilih gambar untuk diunggah ke R2 situs'}
              </span>
              <span className="mt-1 text-xs text-[#86868b]">
                JPEG, PNG, WebP, GIF, atau AVIF (SVG dinonaktifkan demi keamanan).
              </span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                disabled={uploading}
                onChange={(e) => void handleFileChange(e)}
                className="sr-only"
              />
            </label>

            {uploadError ? (
              <p className="mt-3 rounded-md bg-red-50 px-3 py-2 text-xs text-red-700">
                {uploadError}
              </p>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}
