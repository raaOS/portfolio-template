'use client';

import React, { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { ChevronDown, Link2, Loader2, Plus, Search, Trash2, Wrench, X } from 'lucide-react';
import { HardSkill, HardSkillLevel } from '@/types/hardSkill';
import AdminFileUpload from '@/app/workspace/components/AdminFileUpload';
import { useConfirm } from '@/components/admin/ConfirmDialog';

interface SkillEditorProps {
  editForm: HardSkill;
  isAdding: boolean;
  isSearchingIcon: boolean;
  onClose: () => void;
  onSave: (skill: HardSkill) => Promise<void> | void;
  onAutoIcon: () => void;
  onDirtyChange?: (dirty: boolean) => void;
  setEditForm: React.Dispatch<React.SetStateAction<HardSkill | null>>;
}

const LEVEL_OPTIONS: Array<{ value: HardSkillLevel; label: string }> = [
  { value: 'Beginner', label: 'Pemula' },
  { value: 'Intermediate', label: 'Menengah' },
  { value: 'Advanced', label: 'Mahir' },
  { value: 'Expert', label: 'Ahli' },
];

export default function SkillEditor({
  editForm,
  isAdding,
  isSearchingIcon,
  onClose,
  onSave,
  onAutoIcon,
  onDirtyChange,
  setEditForm,
}: SkillEditorProps) {
  const { confirm } = useConfirm();
  const [failedIconUrl, setFailedIconUrl] = useState<string | null>(null);
  const [showManualUrl, setShowManualUrl] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const detailRefs = useRef<Array<HTMLInputElement | null>>([]);

  const [initialSnapshot] = useState(() =>
    JSON.stringify({
      name: editForm.name,
      level: editForm.level,
      iconUrl: editForm.iconUrl,
      isActive: editForm.isActive !== false,
      details: editForm.details && editForm.details.length > 0 ? editForm.details : [''],
    })
  );

  const isDirty =
    JSON.stringify({
      name: editForm.name,
      level: editForm.level,
      iconUrl: editForm.iconUrl,
      isActive: editForm.isActive !== false,
      details: editForm.details && editForm.details.length > 0 ? editForm.details : [''],
    }) !== initialSnapshot;

  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  useEffect(() => {
    return () => onDirtyChange?.(false);
  }, [onDirtyChange]);

  const handleRequestClose = async () => {
    if (isDirty) {
      const ok = await confirm({
        title: 'Buang perubahan?',
        message: 'Perubahan pada keahlian teknis ini belum disimpan dan akan hilang.',
        confirmText: 'Buang',
        cancelText: 'Lanjut Edit',
        tone: 'danger',
      });
      if (!ok) return;
    }
    onClose();
  };

  const details = editForm.details && editForm.details.length > 0 ? editForm.details : [''];
  const isPublic = editForm.isActive !== false;
  const hasValidIcon =
    Boolean(editForm.iconUrl?.trim()) &&
    editForm.iconUrl !== 'No Icon' &&
    failedIconUrl !== editForm.iconUrl;

  const updateDetail = (index: number, value: string) => {
    const next = [...details];
    next[index] = value;
    setEditForm({ ...editForm, details: next });
  };

  const addDetail = (afterIndex?: number) => {
    const insertAt = afterIndex !== undefined ? afterIndex + 1 : details.length;
    const next = [...details.slice(0, insertAt), '', ...details.slice(insertAt)];
    setEditForm({ ...editForm, details: next });
    window.requestAnimationFrame(() => {
      detailRefs.current[insertAt]?.focus();
    });
  };

  const removeDetail = (index: number) => {
    if (details.length <= 1) {
      setEditForm({ ...editForm, details: [''] });
      return;
    }
    const next = details.filter((_, i) => i !== index);
    setEditForm({ ...editForm, details: next });
    window.requestAnimationFrame(() => {
      detailRefs.current[Math.max(0, index - 1)]?.focus();
    });
  };

  const handleDetailKeyDown = (e: React.KeyboardEvent<HTMLInputElement>, index: number) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      addDetail(index);
    } else if (e.key === 'Backspace' && details[index] === '' && details.length > 1) {
      e.preventDefault();
      removeDetail(index);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    if (!editForm.name.trim()) {
      setFormError('Nama keahlian atau alat wajib diisi.');
      return;
    }
    setFormError(null);
    setIsSaving(true);
    try {
      await onSave({
        ...editForm,
        name: editForm.name.trim(),
        iconUrl: editForm.iconUrl?.trim() || '',
        details: details.map((d) => d.trim()).filter(Boolean),
      });
    } finally {
      setIsSaving(false);
    }
  };

  const inputClass =
    'h-9 w-full rounded-md border border-zinc-300 bg-white px-3 text-xs font-medium text-[#0D0D10] placeholder:text-[#64646E] transition-colors hover:border-[#0D0D10] focus:border-[#1E45FB] focus:outline-none';

  return (
    <form
      onSubmit={(event) => void handleSubmit(event)}
      className="space-y-5 border-y border-zinc-200 bg-[#F8F8F6]/70 px-4 py-5 md:px-5"
    >
      <div className="flex items-center justify-between gap-3">
        <div>
          <h4 className="text-sm font-bold text-[#0D0D10]">
            {isAdding ? 'Tambah Keahlian Teknis' : 'Edit Keahlian Teknis'}
          </h4>
          <p
            className="sr-only"
            title="Tampil di bagian Technical Stack pada tab Skillset portofoliomu."
          >
            Tampil di bagian Technical Stack pada tab Skillset portofoliomu.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleRequestClose()}
          aria-label="Tutup editor keahlian"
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

      {/* Nama + Level */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="space-y-1">
          <label htmlFor="hard-skill-name" className="block text-xs font-semibold text-[#2E2E35]">
            Nama Keahlian / Alat <span className="text-red-600">*</span>
          </label>
          <input
            id="hard-skill-name"
            type="text"
            value={editForm.name}
            onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
            placeholder="Contoh: Adobe Photoshop, Figma, Blender"
            className={inputClass}
            required
          />
        </div>

        <div className="space-y-1">
          <span className="block text-xs font-semibold text-[#2E2E35]">Tingkat Penguasaan</span>
          <div className="flex h-9 flex-wrap items-center gap-4" role="radiogroup" aria-label="Tingkat penguasaan">
            {LEVEL_OPTIONS.map((opt) => {
              const active = editForm.level === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setEditForm({ ...editForm, level: opt.value })}
                  className={`inline-flex h-7 min-h-0 min-w-0 cursor-pointer items-center border-0 bg-transparent px-0.5 text-xs transition-colors focus-visible:underline ${active
                      ? 'font-bold text-[#1E45FB]'
                      : 'font-semibold text-[#0D0D10] hover:text-[#1E45FB]'
                    }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Ikon Alat (Cari Otomatis / Unggah / URL Manual) */}
      <div className="space-y-2">
        <span className="block text-xs font-semibold text-[#2E2E35]">Ikon Alat (Opsional)</span>
        <div className="flex flex-wrap items-center gap-4">
          <div className="relative flex h-11 w-11 flex-shrink-0 items-center justify-center overflow-hidden rounded-lg border border-zinc-200 bg-white p-1.5">
            {hasValidIcon ? (
              <Image
                src={editForm.iconUrl}
                alt={editForm.name || 'Ikon keahlian'}
                width={32}
                height={32}
                className="h-full w-full object-contain"
                unoptimized
                onError={() => setFailedIconUrl(editForm.iconUrl)}
              />
            ) : (
              <Wrench className="h-4 w-4 text-zinc-400" aria-hidden="true" />
            )}
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={onAutoIcon}
              disabled={isSearchingIcon || !editForm.name.trim()}
              className="inline-flex h-8 min-h-0 min-w-0 cursor-pointer items-center gap-1.5 border-0 bg-transparent px-0.5 text-xs font-semibold text-[#0D0D10] transition-colors hover:text-[#1E45FB] disabled:cursor-not-allowed disabled:opacity-45 focus-visible:underline"
            >
              {isSearchingIcon ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Search className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{isSearchingIcon ? 'Mencari ikon...' : 'Cari Ikon Otomatis'}</span>
            </button>

            <AdminFileUpload
              variant="button"
              buttonLabel="Unggah Ikon"
              accept="image/*"
              multiple={false}
              maxFiles={1}
              maxSize={2}
              folder="skills"
              onUpload={(urls) => {
                if (urls[0]) {
                  setEditForm({ ...editForm, iconUrl: urls[0] });
                  setFailedIconUrl(null);
                }
              }}
            />

            {editForm.iconUrl && (
              <button
                type="button"
                onClick={() => {
                  setEditForm({ ...editForm, iconUrl: '' });
                  setFailedIconUrl(null);
                }}
                className="inline-flex h-8 min-h-0 min-w-0 cursor-pointer items-center gap-1 border-0 bg-transparent px-0.5 text-xs font-semibold text-[#0D0D10] transition-colors hover:text-red-600 focus-visible:underline"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Hapus Ikon</span>
              </button>
            )}

            <button
              type="button"
              aria-expanded={showManualUrl}
              onClick={() => setShowManualUrl((prev) => !prev)}
              className="inline-flex h-8 min-h-0 min-w-0 cursor-pointer items-center gap-1 border-0 bg-transparent px-0.5 text-xs font-medium text-[#64646E] transition-colors hover:text-[#1E45FB] focus-visible:underline"
            >
              <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>URL manual</span>
              <ChevronDown
                className={`h-3 w-3 transition-transform ${showManualUrl ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </button>
          </div>
        </div>

        {showManualUrl && (
          <div className="max-w-md pt-1">
            <label htmlFor="hard-skill-icon-url" className="sr-only">
              URL Ikon Keahlian
            </label>
            <input
              id="hard-skill-icon-url"
              type="text"
              value={editForm.iconUrl}
              onChange={(e) => {
                setEditForm({ ...editForm, iconUrl: e.target.value });
                setFailedIconUrl(null);
              }}
              placeholder="https://cdn.simpleicons.org/..."
              className={inputClass}
            />
          </div>
        )}
      </div>

      {/* Daftar Poin Kemampuan Interaktif */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="block text-xs font-semibold text-[#2E2E35]">
              Poin Kemampuan Spesifik
            </span>
            <span className="block text-xs text-[#64646E]">
              Tekan Enter untuk menambah poin baru.
            </span>
          </div>
          <button
            type="button"
            onClick={() => addDetail()}
            className="inline-flex h-7 min-h-0 min-w-0 cursor-pointer items-center gap-1 border-0 bg-transparent px-0.5 text-xs font-semibold text-[#0D0D10] transition-colors hover:text-[#1E45FB] focus-visible:underline"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Tambah Poin</span>
          </button>
        </div>

        <div className="space-y-2">
          {details.map((detail, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <span className="w-4 flex-shrink-0 text-center font-mono text-xs text-[#64646E]">
                •
              </span>
              <input
                ref={(el) => {
                  detailRefs.current[idx] = el;
                }}
                type="text"
                aria-label={`Poin kemampuan ${idx + 1}`}
                value={detail}
                onChange={(e) => updateDetail(idx, e.target.value)}
                onKeyDown={(e) => handleDetailKeyDown(e, idx)}
                placeholder={
                  idx === 0
                    ? 'Contoh: Retouching foto produk & manipulasi komposit'
                    : 'Tulis poin kemampuan berikutnya...'
                }
                className={inputClass}
              />
              <button
                type="button"
                onClick={() => removeDetail(idx)}
                aria-label={`Hapus poin ${idx + 1}`}
                title="Hapus poin"
                className="inline-flex h-9 w-8 min-h-0 min-w-0 flex-shrink-0 cursor-pointer items-center justify-center border-0 bg-transparent text-[#0D0D10] transition-colors hover:text-red-600 focus-visible:underline"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Footer: Toggle Publik/Draf + Aksi Simpan */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-zinc-200 pt-4">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            role="switch"
            aria-checked={isPublic}
            aria-label="Tampilkan keahlian ini di situs publik"
            onClick={() => setEditForm({ ...editForm, isActive: !isPublic })}
            className={`relative inline-flex h-5 w-9 min-h-0 min-w-0 flex-shrink-0 cursor-pointer items-center rounded-full border-0 p-0.5 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB] ${isPublic ? 'bg-emerald-600' : 'bg-zinc-300'
              }`}
          >
            <span
              aria-hidden="true"
              className={`block h-4 w-4 rounded-full bg-white transition-transform ${isPublic ? 'translate-x-4' : 'translate-x-0'
                }`}
            />
          </button>
          <span className="text-xs font-semibold text-[#0D0D10]">
            {isPublic ? 'Publik — tampil di Skillset' : 'Draf — disembunyikan'}
          </span>
        </div>

        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => void handleRequestClose()}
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
              <span>{isAdding ? 'Simpan Keahlian' : 'Simpan Perubahan'}</span>
            )}
          </button>
        </div>
      </div>
    </form>
  );
}
