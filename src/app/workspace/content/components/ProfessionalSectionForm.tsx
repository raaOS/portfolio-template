'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { AboutHero } from '@/types/about';
import { Loader2, Trash2, Upload, User } from 'lucide-react';
import { isVideoSource } from '@/lib/mediaPreview';
import { getWritableCsrfToken } from '@/lib/security/client-csrf';
import { useCompressionPreset } from '@/components/admin/CompressionPresetDialog';
import SaveActionBar, { useSaveBar, type SaveResult } from '@/components/admin/SaveActionBar';
import { useFFmpeg } from '@/app/workspace/components/file-upload/hooks/useFFmpeg';
import { isCompressibleImage } from '@/lib/media/compressionPresets';
import { compressImageFile } from '@/lib/media/clientImageCompress';
import { extractStoragePath } from '@/lib/media';

const ACCEPTED_AVATAR_MIME = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'video/mp4',
  'video/webm',
]);
const MAX_AVATAR_IMAGE_BYTES = 15 * 1024 * 1024;
const MAX_AVATAR_VIDEO_BYTES = 25 * 1024 * 1024;

async function purgeUploadedAvatar(url: string, csrfToken?: string | null) {
  try {
    const path = extractStoragePath(url);
    if (!path || url.startsWith('blob:')) return;
    const token = getWritableCsrfToken(csrfToken);
    const response = await fetch(`/api/admin/upload?path=${encodeURIComponent(path)}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: token ? { 'x-csrf-token': token } : undefined,
    });
    if (!response.ok) {
      throw new Error(`Delete failed with status ${response.status}`);
    }
  } catch (error) {
    console.warn('[ProfessionalSectionForm] Gagal menghapus avatar sementara:', error);
  }
}

interface MottoData {
  badge?: string;
  quote?: string;
}

interface BioData {
  content?: string;
}

interface AvailabilityData {
  status?: NonNullable<AboutHero['availability']>['status'];
  text?: string;
}

interface HeroData {
  name?: string;
  role?: string;
  avatarUrl?: string;
  availability?: AvailabilityData;
}

interface ProfessionalData {
  motto?: MottoData;
  bio?: BioData;
}

interface ProfessionalSectionFormProps {
  data: ProfessionalData;
  heroData: HeroData;
  projects?: unknown[]; // Kept for API compatibility
  onUpdate: (
    data: ProfessionalSectionUpdatePayload
  ) => void | Promise<SaveResult | boolean | void>;
  canvasMode?: boolean;
  csrfToken?: string | null;
}

interface ProfessionalSectionUpdatePayload {
  professional: {
    motto: {
      badge: string;
      quote: string;
    };
    bio: {
      content: string;
    };
  };
  hero: {
    name?: string;
    role?: string;
    avatarUrl?: string;
    availability: {
      status: NonNullable<AboutHero['availability']>['status'];
      text: string;
    };
  };
}

type AvailabilityStatus = NonNullable<AboutHero['availability']>['status'];

const AVAILABILITY_OPTIONS: Array<{
  value: AvailabilityStatus;
  label: string;
  activeClass: string;
  hoverClass: string;
}> = [
  {
    value: 'available',
    label: 'Tersedia',
    activeClass: 'font-bold text-emerald-700',
    hoverClass: 'hover:text-emerald-700',
  },
  {
    value: 'limited',
    label: 'Terbatas',
    activeClass: 'font-bold text-amber-700',
    hoverClass: 'hover:text-amber-700',
  },
  {
    value: 'booked',
    label: 'Penuh',
    activeClass: 'font-bold text-red-600',
    hoverClass: 'hover:text-red-600',
  },
];

export default function ProfessionalSectionForm({
  data,
  heroData,
  projects: _projects,
  onUpdate,
  canvasMode = false,
  csrfToken,
}: ProfessionalSectionFormProps) {
  const buildInitialForm = useCallback(
    () => ({
      profileName: heroData?.name || '',
      profileRole: heroData?.role || '',
      avatarUrl: heroData?.avatarUrl || '',
      mottoBadge: data?.motto?.badge || '',
      mottoQuote: data?.motto?.quote || '',
      bioContent: data?.bio?.content || '',
      availStatus: (heroData?.availability?.status || 'available') as AvailabilityStatus,
      availText: heroData?.availability?.text || 'Tersedia untuk proyek baru',
    }),
    [data, heroData]
  );

  const [formData, setFormData] = useState(buildInitialForm);
  const [savedSnapshot, setSavedSnapshot] = useState(buildInitialForm);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const saveBar = useSaveBar();
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const uploadAbortRef = useRef<AbortController | null>(null);
  const sessionUploadsRef = useRef<Set<string>>(new Set());
  const csrfTokenRef = useRef(csrfToken);
  const { chooseCompressionPreset } = useCompressionPreset();
  const ignoreStatus = useCallback(() => undefined, []);
  const { compressVideo } = useFFmpeg(ignoreStatus);

  useEffect(() => {
    csrfTokenRef.current = csrfToken;
  }, [csrfToken]);

  useEffect(() => {
    const sessionUploads = sessionUploadsRef.current;
    return () => {
      uploadAbortRef.current?.abort();
      const leftovers = Array.from(sessionUploads);
      sessionUploads.clear();
      leftovers.forEach((url) => void purgeUploadedAvatar(url, csrfTokenRef.current));
    };
  }, []);

  const updateFormField = (
    updater:
      | Partial<ReturnType<typeof buildInitialForm>>
      | ((prev: ReturnType<typeof buildInitialForm>) => ReturnType<typeof buildInitialForm>)
  ) => {
    setFormData((prev) => (typeof updater === 'function' ? updater(prev) : { ...prev, ...updater }));
    saveBar.markDirty();
  };

  const handleAvatarUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setAvatarError(null);
    if (file.size <= 0) {
      setAvatarError('Berkas kosong (0 byte) tidak dapat diunggah.');
      return;
    }
    if (!ACCEPTED_AVATAR_MIME.has(file.type)) {
      setAvatarError('Format tidak didukung. Gunakan PNG, JPEG, WebP, GIF, MP4, atau WebM.');
      return;
    }
    const isVideo = file.type.startsWith('video/');
    const maxBytes = isVideo ? MAX_AVATAR_VIDEO_BYTES : MAX_AVATAR_IMAGE_BYTES;
    if (file.size > maxBytes) {
      setAvatarError(
        `Ukuran berkas terlalu besar (maks ${isVideo ? '25 MB untuk video' : '15 MB untuk gambar/GIF'}).`
      );
      return;
    }

    const preset = await chooseCompressionPreset({
      files: [file],
      context: 'default',
      title: 'Pilih Kompresi Foto / Video Profil',
    });
    if (!preset) return;

    uploadAbortRef.current?.abort();
    const controller = new AbortController();
    uploadAbortRef.current = controller;
    setUploadingAvatar(true);

    try {
      let fileToUpload: File = file;
      if (preset !== 'original' && isCompressibleImage(file)) {
        const compressedImg = await compressImageFile(file, preset, 'default');
        fileToUpload = compressedImg.file;
      } else if (preset !== 'original' && isVideo) {
        try {
          fileToUpload = await compressVideo(file, () => undefined, {
            compressionPreset: preset,
            context: 'default',
          });
        } catch (compressErr) {
          console.warn('[ProfessionalSectionForm] Kompresi video gagal, unggah asli:', compressErr);
        }
      }

      if (controller.signal.aborted) return;

      const body = new FormData();
      body.append('file', fileToUpload);
      const token = getWritableCsrfToken(csrfToken ?? '');
      const res = await fetch('/api/admin/upload?folder=assets/profile', {
        method: 'POST',
        headers: token ? { 'x-csrf-token': token } : undefined,
        body,
        signal: controller.signal,
      });
      const json = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!res.ok || !json.url) {
        throw new Error(json.error || `Gagal mengunggah foto profil (HTTP ${res.status}).`);
      }
      if (controller.signal.aborted) return;
      const uploadedUrl = json.url;
      sessionUploadsRef.current.add(uploadedUrl);
      updateFormField((prev) => {
        const previousUrl = prev.avatarUrl;
        if (
          previousUrl &&
          previousUrl !== uploadedUrl &&
          sessionUploadsRef.current.has(previousUrl)
        ) {
          sessionUploadsRef.current.delete(previousUrl);
          void purgeUploadedAvatar(previousUrl, csrfTokenRef.current);
        }
        return { ...prev, avatarUrl: uploadedUrl };
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setAvatarError(err instanceof Error ? err.message : 'Gagal mengunggah foto profil.');
    } finally {
      if (uploadAbortRef.current === controller) {
        uploadAbortRef.current = null;
        setUploadingAvatar(false);
      }
    }
  };

  const persistProfile = async () => {
    if (uploadingAvatar) {
      setAvatarError('Tunggu unggahan foto/video profil selesai sebelum menyimpan.');
      return;
    }

    if (!formData.availText.trim()) {
      await saveBar.runSave(async () => ({
        ok: false,
        error: 'Keterangan Status wajib diisi sebelum menyimpan.',
      }));
      return;
    }
    if (!formData.mottoBadge.trim() || !formData.mottoQuote.trim()) {
      await saveBar.runSave(async () => ({
        ok: false,
        error: 'Label Motto dan Kutipan Motto wajib diisi sebelum menyimpan.',
      }));
      return;
    }
    if (!formData.bioContent.trim()) {
      await saveBar.runSave(async () => ({
        ok: false,
        error: 'Biografi Singkat wajib diisi sebelum menyimpan.',
      }));
      return;
    }

    const submitData: ProfessionalSectionUpdatePayload = {
      professional: {
        motto: {
          badge: formData.mottoBadge.trim(),
          quote: formData.mottoQuote.trim(),
        },
        bio: {
          content: formData.bioContent.trim(),
        },
      },
      hero: {
        ...(canvasMode
          ? {
              name: formData.profileName.trim(),
              role: formData.profileRole.trim(),
              avatarUrl: formData.avatarUrl.trim(),
            }
          : {}),
        availability: {
          status: formData.availStatus,
          text: formData.availText.trim(),
        },
      },
    };

    const res = await saveBar.runSave(async () => onUpdate(submitData));
    if (res.ok) {
      const persistedAvatar = submitData.hero.avatarUrl;
      if (persistedAvatar) {
        sessionUploadsRef.current.delete(persistedAvatar);
      }
      setSavedSnapshot(formData);
    } else if (!res.superseded) {
      const savedAvatar = savedSnapshot.avatarUrl;
      const orphaned = Array.from(sessionUploadsRef.current).filter(
        (url) => url !== savedAvatar && url !== formData.avatarUrl
      );
      orphaned.forEach((url) => {
        sessionUploadsRef.current.delete(url);
        void purgeUploadedAvatar(url, csrfTokenRef.current);
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await persistProfile();
  };

  const handleDiscard = () => {
    uploadAbortRef.current?.abort();
    uploadAbortRef.current = null;
    const savedAvatar = savedSnapshot.avatarUrl;
    const leftovers = Array.from(sessionUploadsRef.current).filter((url) => url !== savedAvatar);
    sessionUploadsRef.current.clear();
    leftovers.forEach((url) => void purgeUploadedAvatar(url, csrfTokenRef.current));
    setUploadingAvatar(false);
    setAvatarError(null);
    setFormData(savedSnapshot);
    saveBar.clearDirty();
  };

  const inputClass =
    'h-10 w-full rounded-md border border-zinc-300 bg-white px-3 text-xs font-medium text-[#0D0D10] placeholder:text-[#64646E] transition-colors hover:border-[#0D0D10] focus:border-[#1E45FB] focus:outline-none';

  return (
    <form onSubmit={(event) => void handleSubmit(event)} className="space-y-8">
      {/* Khusus Infinite Canvas: Identitas & Foto Profil */}
      {canvasMode && (
        <section className="space-y-4" aria-label="Identitas dan foto profil">
          <div>
            <h3
              className="text-sm font-bold text-[#0D0D10]"
              title="Tampil pada kartu polaroid, struk tengah, dan drawer profil Infinite Canvas."
            >
              Identitas &amp; Foto Profil
            </h3>
            <p className="sr-only">
              Tampil pada kartu polaroid, struk tengah, dan drawer profil Infinite Canvas.
            </p>
          </div>

          <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
            <div className="relative aspect-[4/5] w-24 shrink-0 overflow-hidden rounded-md border border-zinc-200 bg-[#F8F8F6]">
              {formData.avatarUrl ? (
                isVideoSource(formData.avatarUrl) ? (
                  <video
                    key={formData.avatarUrl}
                    src={formData.avatarUrl}
                    muted
                    loop
                    playsInline
                    autoPlay
                    aria-label="Pratinjau video profil"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <img
                    key={formData.avatarUrl}
                    src={formData.avatarUrl}
                    alt="Pratinjau foto profil"
                    className="h-full w-full object-cover"
                  />
                )
              ) : (
                <div className="flex h-full w-full items-center justify-center text-[#64646E]">
                  <User className="h-7 w-7" aria-hidden="true" />
                </div>
              )}
            </div>

            <div className="flex-1 space-y-2">
              <label
                htmlFor="canvas-profile-avatar-input"
                className="block text-xs font-semibold text-[#0D0D10]"
              >
                Foto / Video Profil
              </label>
              <p className="text-xs text-[#64646E]">
                Mendukung PNG, JPEG, WebP, GIF, dan Video (MP4/WebM). Rasio ideal 4:5 (potret).
              </p>
              <div className="flex flex-wrap items-center gap-4 pt-1">
                <input
                  ref={avatarInputRef}
                  id="canvas-profile-avatar-input"
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm"
                  onChange={handleAvatarUpload}
                  disabled={uploadingAvatar}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={uploadingAvatar}
                  onClick={() => avatarInputRef.current?.click()}
                  className="inline-flex h-8 min-h-0 min-w-0 cursor-pointer items-center gap-1.5 border-0 bg-transparent px-0.5 text-xs font-semibold text-[#0D0D10] transition-colors hover:text-[#1E45FB] focus-visible:underline disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {uploadingAvatar ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>
                    {uploadingAvatar
                      ? 'Mengunggah…'
                      : formData.avatarUrl
                        ? 'Ganti Foto / Video'
                        : 'Unggah Foto / Video'}
                  </span>
                </button>
                {formData.avatarUrl && (
                  <button
                    type="button"
                    disabled={uploadingAvatar}
                    onClick={() => {
                      setAvatarError(null);
                      updateFormField((prev) => {
                        const previousUrl = prev.avatarUrl;
                        if (previousUrl && sessionUploadsRef.current.has(previousUrl)) {
                          sessionUploadsRef.current.delete(previousUrl);
                          void purgeUploadedAvatar(previousUrl, csrfTokenRef.current);
                        }
                        return { ...prev, avatarUrl: '' };
                      });
                    }}
                    className="inline-flex h-8 min-h-0 min-w-0 cursor-pointer items-center gap-1.5 border-0 bg-transparent px-0.5 text-xs font-semibold text-[#0D0D10] transition-colors hover:text-red-600 focus-visible:underline disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Hapus</span>
                  </button>
                )}
              </div>
              {avatarError && (
                <p role="alert" className="text-xs font-semibold text-red-600">
                  {avatarError}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 pt-1 md:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="canvas-profile-name"
                className="block text-xs font-semibold text-[#2E2E35]"
              >
                Nama Tampilan
              </label>
              <input
                id="canvas-profile-name"
                type="text"
                maxLength={120}
                placeholder="Contoh: Ramos Studio"
                value={formData.profileName}
                onChange={(e) => updateFormField({ profileName: e.target.value })}
                className={inputClass}
              />
            </div>
            <div className="space-y-1.5">
              <label
                htmlFor="canvas-profile-role"
                className="block text-xs font-semibold text-[#2E2E35]"
              >
                Peran / Profesi
              </label>
              <input
                id="canvas-profile-role"
                type="text"
                maxLength={120}
                placeholder="Contoh: Visual Designer & Art Director"
                value={formData.profileRole}
                onChange={(e) => updateFormField({ profileRole: e.target.value })}
                className={inputClass}
              />
            </div>
          </div>
        </section>
      )}

      {/* Status Ketersediaan */}
      <section
        className={`space-y-4 ${canvasMode ? 'border-t border-zinc-200 pt-7' : ''}`}
        aria-label="Status ketersediaan"
      >
        <div>
          <h3
            className="text-sm font-bold text-[#0D0D10]"
            title="Beri tahu calon klien apakah kamu sedang terbuka untuk proyek baru."
          >
            Status Ketersediaan
          </h3>
          <p className="sr-only">
            Beri tahu calon klien apakah kamu sedang terbuka untuk proyek baru.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="space-y-1.5">
            <span className="block text-xs font-semibold text-[#2E2E35]">Status</span>
            <div
              role="group"
              aria-label="Pilih status ketersediaan"
              className="flex h-10 items-center gap-5"
            >
              {AVAILABILITY_OPTIONS.map((option) => {
                const active = formData.availStatus === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => updateFormField({ availStatus: option.value })}
                    className={`inline-flex h-8 min-h-0 min-w-0 cursor-pointer items-center border-0 bg-transparent px-0.5 text-xs transition-colors focus-visible:underline ${
                      active
                        ? option.activeClass
                        : `font-medium text-[#0D0D10]/50 ${option.hoverClass}`
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="profile-avail-text"
              className="block text-xs font-semibold text-[#2E2E35]"
            >
              Keterangan Status <span className="text-red-600">*</span>
            </label>
            <input
              id="profile-avail-text"
              type="text"
              required
              maxLength={200}
              value={formData.availText}
              onChange={(e) => updateFormField({ availText: e.target.value })}
              placeholder="Contoh: Terbuka untuk proyek freelance & kolaborasi"
              className={inputClass}
            />
          </div>
        </div>
      </section>

      {/* Motto & Bio */}
      <section className="space-y-4 border-t border-zinc-200 pt-7" aria-label="Motto dan biografi">
        <div>
          <h3
            className="text-sm font-bold text-[#0D0D10]"
            title="Perkenalan singkat dan prinsip kerja yang muncul di halaman About."
          >
            Motto &amp; Tentang Saya
          </h3>
          <p className="sr-only">
            Perkenalan singkat dan prinsip kerja yang muncul di halaman About.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor="profile-motto-badge"
              className="block text-xs font-semibold text-[#2E2E35]"
            >
              Label Motto <span className="text-red-600">*</span>
            </label>
            <input
              id="profile-motto-badge"
              type="text"
              required
              maxLength={200}
              placeholder="Contoh: Prinsip Kerja"
              className={inputClass}
              value={formData.mottoBadge}
              onChange={(e) => updateFormField({ mottoBadge: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <label
              htmlFor="profile-motto-quote"
              className="block text-xs font-semibold text-[#2E2E35]"
            >
              Kutipan Motto <span className="text-red-600">*</span>
            </label>
            <input
              id="profile-motto-quote"
              type="text"
              required
              maxLength={1000}
              placeholder="Contoh: Desain yang baik selalu terasa sederhana."
              className={inputClass}
              value={formData.mottoQuote}
              onChange={(e) => updateFormField({ mottoQuote: e.target.value })}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="profile-bio-content"
            className="block text-xs font-semibold text-[#2E2E35]"
          >
            Biografi Singkat <span className="text-red-600">*</span>
          </label>
          <textarea
            id="profile-bio-content"
            rows={5}
            required
            maxLength={10000}
            placeholder="Ceritakan latar belakang, fokus keahlian, dan pendekatan kerjamu..."
            className="w-full resize-y rounded-md border border-zinc-300 bg-white px-3 py-2.5 text-xs leading-relaxed text-[#0D0D10] placeholder:text-[#64646E] transition-colors hover:border-[#0D0D10] focus:border-[#1E45FB] focus:outline-none"
            value={formData.bioContent}
            onChange={(e) => updateFormField({ bioContent: e.target.value })}
          />
        </div>
      </section>

      {/* Bilah Simpan Manual + Progress & Animasi Ceklis */}
      <SaveActionBar
        status={saveBar.status}
        errorMessage={saveBar.errorMessage}
        dirtyLabel="Perubahan Bio & Status belum disimpan"
        savingLabel="Menyimpan Bio & Status…"
        savedLabel="Bio & Status tersimpan"
        onSave={() => void persistProfile()}
        onDiscard={handleDiscard}
        onDismissError={saveBar.dismissError}
      />
    </form>
  );
}
