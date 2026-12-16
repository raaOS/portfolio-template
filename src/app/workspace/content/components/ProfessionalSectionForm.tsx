'use client';

import React, { useEffect, useRef, useState } from 'react';
import type { AboutHero } from '@/types/about';
import { Loader2, Trash2, Upload, User } from 'lucide-react';
import SmoothSelect from '@/components/ui/SmoothSelect';
import { isVideoSource } from '@/lib/mediaPreview';
import { getWritableCsrfToken } from '@/lib/security/client-csrf';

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
  projects?: unknown[]; // Kept for API compatibility but not used
  onUpdate: (data: ProfessionalSectionUpdatePayload) => void | Promise<void>;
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

export default function ProfessionalSectionForm({
  data,
  heroData,
  projects: _projects,
  onUpdate,
  canvasMode = false,
  csrfToken,
}: ProfessionalSectionFormProps) {
  const [formData, setFormData] = useState<{
    profileName: string;
    profileRole: string;
    avatarUrl: string;
    mottoBadge: string;
    mottoQuote: string;
    bioContent: string;
    availStatus: AvailabilityStatus;
    availText: string;
  }>({
    profileName: heroData?.name || '',
    profileRole: heroData?.role || '',
    avatarUrl: heroData?.avatarUrl || '',
    mottoBadge: data?.motto?.badge || '',
    mottoQuote: data?.motto?.quote || '',
    bioContent: data?.bio?.content || '',
    // Availability
    availStatus: heroData?.availability?.status || 'available',
    availText: heroData?.availability?.text || 'Available for new projects',
  });
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const uploadAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      uploadAbortRef.current?.abort();
    };
  }, []);

  const handleAvatarUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setAvatarError(null);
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

    uploadAbortRef.current?.abort();
    const controller = new AbortController();
    uploadAbortRef.current = controller;
    setUploadingAvatar(true);

    try {
      const body = new FormData();
      body.append('file', file);
      const token = getWritableCsrfToken(csrfToken ?? '');
      const res = await fetch('/api/admin/upload?folder=assets/media', {
        method: 'POST',
        headers: token ? { 'x-csrf-token': token } : undefined,
        body,
        signal: controller.signal,
      });
      const json = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!res.ok || !json.url) {
        throw new Error(json.error || `Gagal mengunggah foto profil (HTTP ${res.status}).`);
      }
      setFormData((prev) => ({ ...prev, avatarUrl: json.url || '' }));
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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const submitData: ProfessionalSectionUpdatePayload = {
      professional: {
        motto: {
          badge: formData.mottoBadge,
          quote: formData.mottoQuote,
        },
        bio: {
          content: formData.bioContent,
        },
      },
      hero: {
        ...(canvasMode
          ? {
              name: formData.profileName,
              role: formData.profileRole,
              avatarUrl: formData.avatarUrl,
            }
          : {}),
        availability: {
          status: formData.availStatus,
          text: formData.availText,
        },
      },
    };

    onUpdate(submitData);
  };

  return (
    <div className="space-y-6">
      <div>
        <h3 className="mb-2 text-lg font-medium text-gray-900">Tentang Saya & Status Header</h3>
        <p className="mb-4 text-sm text-gray-600">
          {canvasMode
            ? 'Konten ini muncul di kartu profil pop-up & struk tengah pada Infinite Canvas.'
            : 'Konten ini muncul di window "Finder: About Me" pada halaman About OS.'}
        </p>
        <form
          onSubmit={handleSubmit}
          className="space-y-6 rounded-lg border border-gray-200 bg-gray-50 p-4"
        >
          {/* Khusus Infinite Canvas: Identitas & Foto Profil (PNG, JPEG, WebP, GIF, MP4/WebM) */}
          {canvasMode && (
            <div className="rounded border border-zinc-200 bg-white p-4 space-y-4">
              <h4 className="text-sm font-bold uppercase tracking-wider text-zinc-800">
                Identitas &amp; Foto Profil
              </h4>

              <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                <div className="relative aspect-[4/5] w-24 shrink-0 overflow-hidden rounded border border-zinc-200 bg-zinc-100">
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
                    <div className="flex h-full w-full items-center justify-center text-zinc-400">
                      <User className="h-7 w-7" aria-hidden="true" />
                    </div>
                  )}
                </div>

                <div className="flex-1 space-y-2">
                  <label
                    htmlFor="canvas-profile-avatar-input"
                    className="block text-sm font-medium text-zinc-800"
                  >
                    Foto / Video Profil (Polaroid)
                  </label>
                  <p className="text-xs text-zinc-500">
                    Mendukung PNG, JPEG, WebP, GIF, dan Video (MP4/WebM). Rasio ideal 4:5 (potret).
                  </p>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <input
                      ref={avatarInputRef}
                      id="canvas-profile-avatar-input"
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm"
                      onChange={handleAvatarUpload}
                      disabled={uploadingAvatar}
                      className="sr-only"
                    />
                    <button
                      type="button"
                      disabled={uploadingAvatar}
                      onClick={() => avatarInputRef.current?.click()}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-900 hover:bg-zinc-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {uploadingAvatar ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      ) : (
                        <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      {uploadingAvatar
                        ? 'Mengunggah…'
                        : formData.avatarUrl
                          ? 'Ganti Foto / Video'
                          : 'Unggah Foto / Video'}
                    </button>
                    {formData.avatarUrl && (
                      <button
                        type="button"
                        disabled={uploadingAvatar}
                        onClick={() => {
                          setAvatarError(null);
                          setFormData((prev) => ({ ...prev, avatarUrl: '' }));
                        }}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 disabled:opacity-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Hapus
                      </button>
                    )}
                  </div>
                  {avatarError && (
                    <p role="alert" className="text-xs text-red-600">
                      {avatarError}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 pt-1 md:grid-cols-2">
                <div>
                  <label
                    htmlFor="canvas-profile-name"
                    className="block text-sm font-medium text-zinc-700"
                  >
                    Nama
                  </label>
                  <input
                    id="canvas-profile-name"
                    type="text"
                    maxLength={120}
                    placeholder="Contoh: Ramos Studio"
                    value={formData.profileName}
                    onChange={(e) => setFormData({ ...formData, profileName: e.target.value })}
                    className="mt-1 block w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm shadow-sm outline-none focus:border-zinc-900 focus:ring-1 focus:ring-zinc-900"
                  />
                </div>
                <div>
                  <label
                    htmlFor="canvas-profile-role"
                    className="block text-sm font-medium text-zinc-700"
                  >
                    Peran / Profesi
                  </label>
                  <input
                    id="canvas-profile-role"
                    type="text"
                    maxLength={120}
                    placeholder="Contoh: Visual Designer & Art Director"
                    value={formData.profileRole}
                    onChange={(e) => setFormData({ ...formData, profileRole: e.target.value })}
                    className="mt-1 block w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm shadow-sm outline-none focus:border-zinc-900 focus:ring-1 focus:ring-zinc-900"
                  />
                </div>
              </div>
            </div>
          )}
          {/* Availability Status Section */}
          <div className="rounded border border-gray-200 bg-white p-4">
            <h4 className="mb-3 text-sm font-bold uppercase tracking-wider text-gray-700">
              Status Ketersediaan
            </h4>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="block text-sm font-medium text-gray-700">Status</label>
                <div className="mt-1">
                  <SmoothSelect
                    size="md"
                    ariaLabel="Status ketersediaan"
                    value={formData.availStatus}
                    options={[
                      { value: 'available', label: 'Available (Green)' },
                      { value: 'booked', label: 'Booked (Red)' },
                      { value: 'limited', label: 'Limited (Red)' },
                    ]}
                    onChange={(availStatus) =>
                      setFormData({
                        ...formData,
                        availStatus: availStatus as AvailabilityStatus,
                      })
                    }
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Teks Status</label>
                <input
                  type="text"
                  value={formData.availText}
                  onChange={(e) => setFormData({ ...formData, availText: e.target.value })}
                  className="mt-1 block w-full rounded-md border border-gray-300 bg-white px-3 py-2.5 text-sm shadow-sm outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-gray-700">Badge Motto</label>
              <input
                type="text"
                required
                className="mt-1 block w-full rounded-md border border-gray-300 bg-white px-3 py-2.5 text-sm shadow-sm outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                value={formData.mottoBadge}
                onChange={(e) => setFormData({ ...formData, mottoBadge: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Kutipan Motto</label>
              <input
                type="text"
                required
                className="mt-1 block w-full rounded-md border border-gray-300 bg-white px-3 py-2.5 text-sm shadow-sm outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                value={formData.mottoQuote}
                onChange={(e) => setFormData({ ...formData, mottoQuote: e.target.value })}
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700">Konten Bio</label>
            <textarea
              rows={4}
              required
              className="mt-1 block w-full rounded-md border border-gray-300 bg-white px-3 py-2.5 text-sm shadow-sm outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
              value={formData.bioContent}
              onChange={(e) => setFormData({ ...formData, bioContent: e.target.value })}
            />
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              className="cursor-pointer rounded-lg border-[1.5px] border-[#0D0D10] bg-[#1E45FB] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1738D8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E45FB] focus-visible:ring-offset-2"
            >
              Perbarui Info &amp; Status
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
