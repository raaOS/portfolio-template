'use client';

import React, { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { Building2, ChevronDown, Link2, Loader2, Plus, Trash2, X } from 'lucide-react';
import { WorkExperience } from '@/types/experience';
import AdminFileUpload from '@/app/workspace/components/AdminFileUpload';
import { useConfirm } from '@/components/admin/ConfirmDialog';

interface ExperienceFormProps {
  work?: Partial<WorkExperience>;
  onSave: (work: WorkExperience) => Promise<void> | void;
  onCancel: () => void;
  onDirtyChange?: (dirty: boolean) => void;
}

export default function ExperienceForm({
  work,
  onSave,
  onCancel,
  onDirtyChange,
}: ExperienceFormProps) {
  const { confirm } = useConfirm();
  const [position, setPosition] = useState(work?.position || '');
  const [company, setCompany] = useState(work?.company || '');
  const [year, setYear] = useState(work?.year || '');
  const [duration, setDuration] = useState(work?.duration || '');
  const [imageUrl, setImageUrl] = useState(work?.imageUrl || '');
  const [failedLogoUrl, setFailedLogoUrl] = useState<string | null>(null);
  const [showManualUrl, setShowManualUrl] = useState(false);
  const [isActive, setIsActive] = useState(work?.isActive !== false);
  const [bullets, setBullets] = useState<string[]>(() => {
    if (Array.isArray(work?.description) && work.description.length > 0) {
      return [...work.description];
    }
    return [''];
  });
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const bulletInputRefs = useRef<Array<HTMLInputElement | null>>([]);

  const [initialSnapshot] = useState(() =>
    JSON.stringify({
      position: work?.position || '',
      company: work?.company || '',
      year: work?.year || '',
      duration: work?.duration || '',
      imageUrl: work?.imageUrl || '',
      isActive: work?.isActive !== false,
      bullets:
        Array.isArray(work?.description) && work.description.length > 0 ? work.description : [''],
    })
  );

  const isDirty =
    JSON.stringify({ position, company, year, duration, imageUrl, isActive, bullets }) !==
    initialSnapshot;

  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  useEffect(() => {
    return () => onDirtyChange?.(false);
  }, [onDirtyChange]);

  const handleRequestCancel = async () => {
    if (isDirty) {
      const ok = await confirm({
        title: 'Buang perubahan?',
        message: 'Perubahan pada pengalaman kerja ini belum disimpan dan akan hilang.',
        confirmText: 'Buang',
        cancelText: 'Lanjut Edit',
        tone: 'danger',
      });
      if (!ok) return;
    }
    onCancel();
  };

  const handleBulletChange = (index: number, value: string) => {
    setBullets((prev) => prev.map((item, i) => (i === index ? value : item)));
  };

  const handleAddBullet = (afterIndex?: number) => {
    const insertAt = afterIndex !== undefined ? afterIndex + 1 : bullets.length;
    setBullets((prev) => [...prev.slice(0, insertAt), '', ...prev.slice(insertAt)]);
    window.requestAnimationFrame(() => {
      bulletInputRefs.current[insertAt]?.focus();
    });
  };

  const handleRemoveBullet = (index: number) => {
    if (bullets.length <= 1) {
      setBullets(['']);
      return;
    }
    setBullets((prev) => prev.filter((_, i) => i !== index));
    window.requestAnimationFrame(() => {
      const targetIndex = Math.max(0, index - 1);
      bulletInputRefs.current[targetIndex]?.focus();
    });
  };

  const handleBulletKeyDown = (e: React.KeyboardEvent<HTMLInputElement>, index: number) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAddBullet(index);
    } else if (e.key === 'Backspace' && bullets[index] === '' && bullets.length > 1) {
      e.preventDefault();
      handleRemoveBullet(index);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;

    const trimmedPosition = position.trim();
    const trimmedCompany = company.trim();
    const trimmedYear = year.trim();
    const trimmedDuration = duration.trim();
    if (!trimmedPosition || !trimmedCompany) {
      setFormError('Posisi dan nama perusahaan wajib diisi.');
      return;
    }
    if (!trimmedYear || !trimmedDuration) {
      setFormError('Tahun dan durasi kerja wajib diisi (contoh: "2023 – Sekarang" dan "1 tahun").');
      return;
    }
    if (trimmedYear.length > 50 || trimmedDuration.length > 50) {
      setFormError('Tahun dan durasi maksimal 50 karakter.');
      return;
    }
    const cleanDescription = bullets.map((item) => item.trim()).filter(Boolean);
    if (cleanDescription.length > 20) {
      setFormError('Maksimal 20 poin deskripsi pekerjaan.');
      return;
    }
    if (cleanDescription.some((line) => line.length > 500)) {
      setFormError('Setiap poin deskripsi maksimal 500 karakter.');
      return;
    }

    setFormError(null);
    setIsSaving(true);
    try {
      await onSave({
        id: work?.id || crypto.randomUUID(),
        position: trimmedPosition,
        company: trimmedCompany,
        year: trimmedYear,
        duration: trimmedDuration,
        position_id: work?.position_id,
        description: cleanDescription,
        description_id: work?.description_id,
        imageUrl: imageUrl.trim(),
        isActive,
      });
    } finally {
      setIsSaving(false);
    }
  };

  const inputClass =
    'h-9 w-full rounded-md border border-zinc-300 bg-white px-3 text-xs font-medium text-[#0D0D10] placeholder:text-[#64646E] transition-colors hover:border-[#0D0D10] focus:border-[#1E45FB] focus:outline-none';

  const hasValidLogo = Boolean(imageUrl.trim()) && failedLogoUrl !== imageUrl;

  return (
    <form
      onSubmit={(event) => void handleSubmit(event)}
      className="space-y-6 border-y border-zinc-200 bg-[#F8F8F6]/70 px-4 py-5 md:px-5"
    >
      {/* Header Inline Editor */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-[#0D0D10]">
            {work?.id ? 'Edit Pengalaman Kerja' : 'Tambah Pengalaman Baru'}
          </h3>
          <p
            className="sr-only"
            title="Data ini langsung tampil di tab CV pada jendela About Me dan halaman CV portofoliomu."
          >
            Data ini langsung tampil di tab CV pada jendela About Me dan halaman CV portofoliomu.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleRequestCancel()}
          aria-label="Tutup editor pengalaman"
          title="Tutup"
          className="inline-flex h-8 w-8 min-h-0 min-w-0 cursor-pointer items-center justify-center border-0 bg-transparent text-[#0D0D10] transition-colors hover:text-red-600 focus-visible:underline"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {formError && (
        <div
          role="alert"
          className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700"
        >
          {formError}
        </div>
      )}

      {/* Logo Perusahaan (Upload Gambar) */}
      <div className="space-y-2">
        <span className="block text-xs font-semibold text-[#2E2E35]">
          Logo Perusahaan (Opsional)
        </span>
        <div className="flex flex-wrap items-center gap-4">
          <div className="relative flex h-12 w-12 flex-shrink-0 items-center justify-center overflow-hidden rounded-lg border border-zinc-200 bg-white">
            {hasValidLogo ? (
              <Image
                src={imageUrl}
                alt={company || 'Logo perusahaan'}
                fill
                className="object-cover"
                sizes="48px"
                unoptimized
                onError={() => setFailedLogoUrl(imageUrl)}
              />
            ) : (
              <Building2 className="h-5 w-5 text-zinc-400" aria-hidden="true" />
            )}
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <AdminFileUpload
              variant="button"
              buttonLabel={imageUrl ? 'Ganti Logo' : 'Unggah Logo'}
              accept="image/*"
              multiple={false}
              maxFiles={1}
              maxSize={5}
              folder="experience"
              onUpload={(urls) => {
                if (urls[0]) {
                  setImageUrl(urls[0]);
                  setFailedLogoUrl(null);
                }
              }}
            />

            {imageUrl && (
              <button
                type="button"
                onClick={() => {
                  setImageUrl('');
                  setFailedLogoUrl(null);
                }}
                className="inline-flex h-8 min-h-0 min-w-0 cursor-pointer items-center gap-1 border-0 bg-transparent px-0.5 text-xs font-semibold text-[#0D0D10] transition-colors hover:text-red-600 focus-visible:underline"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Hapus Logo</span>
              </button>
            )}

            <button
              type="button"
              aria-expanded={showManualUrl}
              onClick={() => setShowManualUrl((prev) => !prev)}
              className="inline-flex h-8 min-h-0 min-w-0 cursor-pointer items-center gap-1 border-0 bg-transparent px-0.5 text-xs font-medium text-[#64646E] transition-colors hover:text-[#1E45FB] focus-visible:underline"
            >
              <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Tautan URL manual</span>
              <ChevronDown
                className={`h-3 w-3 transition-transform ${showManualUrl ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </button>
          </div>
        </div>

        {showManualUrl && (
          <div className="max-w-md pt-1">
            <label htmlFor="exp-image-url" className="sr-only">
              Tautan URL Logo Perusahaan
            </label>
            <input
              id="exp-image-url"
              type="text"
              value={imageUrl}
              onChange={(e) => {
                setImageUrl(e.target.value);
                setFailedLogoUrl(null);
              }}
              placeholder="https://contoh.com/logo-perusahaan.png"
              className={inputClass}
            />
          </div>
        )}
      </div>

      {/* Informasi Utama */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="space-y-1">
          <label htmlFor="exp-position" className="block text-xs font-semibold text-[#2E2E35]">
            Posisi / Jabatan <span className="text-red-600">*</span>
          </label>
          <input
            id="exp-position"
            type="text"
            value={position}
            onChange={(e) => setPosition(e.target.value)}
            placeholder="Contoh: Senior Visual Designer"
            className={inputClass}
            required
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="exp-company" className="block text-xs font-semibold text-[#2E2E35]">
            Perusahaan / Instansi <span className="text-red-600">*</span>
          </label>
          <input
            id="exp-company"
            type="text"
            value={company}
            onChange={(e) => setCompany(e.target.value)}
            placeholder="Contoh: Studio Kreatif Nusantara"
            className={inputClass}
            required
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="exp-year" className="block text-xs font-semibold text-[#2E2E35]">
            Periode Tahun
          </label>
          <input
            id="exp-year"
            type="text"
            value={year}
            onChange={(e) => setYear(e.target.value)}
            placeholder="Contoh: 2022 – Sekarang"
            className={inputClass}
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="exp-duration" className="block text-xs font-semibold text-[#2E2E35]">
            Durasi
          </label>
          <input
            id="exp-duration"
            type="text"
            value={duration}
            onChange={(e) => setDuration(e.target.value)}
            placeholder="Contoh: 2 tahun 4 bulan"
            className={inputClass}
          />
        </div>
      </div>

      {/* Daftar Poin Pencapaian / Tanggung Jawab (Interaktif) */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="block text-xs font-semibold text-[#2E2E35]">
              Pencapaian &amp; Tanggung Jawab
            </span>
            <span className="block text-xs text-[#64646E]">
              Tekan Enter untuk langsung menambah poin baru. Tanda koma bebas dipakai di dalam
              kalimat.
            </span>
          </div>
          <button
            type="button"
            onClick={() => handleAddBullet()}
            className="inline-flex h-8 min-h-0 min-w-0 cursor-pointer items-center gap-1 border-0 bg-transparent px-0.5 text-xs font-semibold text-[#0D0D10] transition-colors hover:text-[#1E45FB] focus-visible:underline"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Tambah Poin</span>
          </button>
        </div>

        <div className="space-y-2">
          {bullets.map((bullet, index) => (
            <div key={index} className="flex items-center gap-2">
              <span className="w-4 flex-shrink-0 text-center font-mono text-xs text-[#64646E]">
                •
              </span>
              <input
                ref={(el) => {
                  bulletInputRefs.current[index] = el;
                }}
                type="text"
                aria-label={`Poin pencapaian ${index + 1}`}
                value={bullet}
                onChange={(e) => handleBulletChange(index, e.target.value)}
                onKeyDown={(e) => handleBulletKeyDown(e, index)}
                placeholder={
                  index === 0
                    ? 'Contoh: Memimpin redesain sistem identitas visual untuk 12 klien korporat'
                    : 'Tulis poin pencapaian berikutnya...'
                }
                className={inputClass}
              />
              <button
                type="button"
                onClick={() => handleRemoveBullet(index)}
                aria-label={`Hapus poin ${index + 1}`}
                title="Hapus poin"
                className="inline-flex h-9 w-8 min-h-0 min-w-0 flex-shrink-0 cursor-pointer items-center justify-center border-0 bg-transparent text-[#0D0D10] transition-colors hover:text-red-600 focus-visible:underline"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Baris Bawah: Toggle Publik/Draf + Aksi Simpan */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-zinc-200 pt-4">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            role="switch"
            aria-checked={isActive}
            aria-label="Tampilkan pengalaman ini di CV publik"
            onClick={() => setIsActive((prev) => !prev)}
            className={`relative inline-flex h-5 w-9 min-h-0 min-w-0 flex-shrink-0 cursor-pointer items-center rounded-full border-0 p-0.5 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB] ${
              isActive ? 'bg-emerald-600' : 'bg-zinc-300'
            }`}
          >
            <span
              aria-hidden="true"
              className={`block h-4 w-4 rounded-full bg-white transition-transform ${
                isActive ? 'translate-x-4' : 'translate-x-0'
              }`}
            />
          </button>
          <span className="text-xs font-semibold text-[#0D0D10]">
            {isActive ? 'Publik — tampil di CV' : 'Draf — disembunyikan'}
          </span>
        </div>

        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => void handleRequestCancel()}
            disabled={isSaving}
            className="inline-flex h-9 min-h-0 min-w-0 cursor-pointer items-center border-0 bg-transparent px-1 text-xs font-semibold text-[#0D0D10] transition-colors hover:text-red-600 disabled:opacity-50 focus-visible:underline"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={isSaving}
            className="inline-flex h-9 min-h-0 min-w-[140px] cursor-pointer items-center justify-center gap-1.5 rounded-md bg-[#1E45FB] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#1637D8] disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB]"
          >
            {isSaving ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                <span>Menyimpan...</span>
              </>
            ) : (
              <span>{work?.id ? 'Simpan Perubahan' : 'Simpan Pengalaman'}</span>
            )}
          </button>
        </div>
      </div>
    </form>
  );
}
