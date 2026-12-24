'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { useAdminAuth } from '@/hooks/useAdminAuth';
import { getWritableCsrfToken } from '@/lib/security/client-csrf';
import SaveActionBar, { useSaveBar, type SaveResult } from '@/components/admin/SaveActionBar';
import { extractApiErrorMessage, formatSaveError } from '@/lib/admin/saveFeedback';
import {
  ADMIN_DATA_GC_TIME,
  ADMIN_DATA_STALE_TIME,
  ADMIN_QUERY_KEYS,
  fetchAdminAboutPhilosophy,
} from '@/app/workspace/lib/adminQueries';
import type {
  WorkflowStep,
  DesignPhilosophy as DesignPhilosophyData,
} from '@/types/about';
import { DEFAULT_WORKFLOW_STEPS } from '@/constants/designPhilosophy';

export default function DesignPhilosophyForm() {
  const queryClient = useQueryClient();
  const [formData, setFormData] = useState<DesignPhilosophyData | null>(null);
  const [savedSnapshot, setSavedSnapshot] = useState<DesignPhilosophyData | null>(null);
  const saveBar = useSaveBar();
  const { csrfToken } = useAdminAuth();

  const philosophyQuery = useQuery({
    queryKey: ADMIN_QUERY_KEYS.aboutPhilosophy,
    queryFn: fetchAdminAboutPhilosophy,
    staleTime: ADMIN_DATA_STALE_TIME,
    gcTime: ADMIN_DATA_GC_TIME,
  });

  const [prevPhilosophyData, setPrevPhilosophyData] = useState<unknown>(undefined);
  if (philosophyQuery.data && philosophyQuery.data !== prevPhilosophyData) {
    setPrevPhilosophyData(philosophyQuery.data);
    const data = philosophyQuery.data as Partial<DesignPhilosophyData>;
    const normalized: DesignPhilosophyData = {
      enabled: data.enabled !== false,
      heading: data.heading || 'Cara Kerja',
      subheading: data.subheading || 'Tahapan proses pengerjaan dari awal sampai selesai',
      workflowSteps:
        data.workflowSteps && Array.isArray(data.workflowSteps) && data.workflowSteps.length > 0
          ? data.workflowSteps
          : DEFAULT_WORKFLOW_STEPS,
    };
    setSavedSnapshot(normalized);
    if (!saveBar.isDirty) {
      setFormData(normalized);
    }
  }

  const handleFieldChange = (field: 'heading' | 'subheading', value: string) => {
    if (!formData) return;
    setFormData({ ...formData, [field]: value });
    saveBar.markDirty();
  };

  const handleToggleEnabled = () => {
    if (!formData) return;
    setFormData({ ...formData, enabled: formData.enabled === false });
    saveBar.markDirty();
  };

  const handleStepChange = (index: number, field: 'title' | 'description', value: string) => {
    if (!formData || !formData.workflowSteps || !formData.workflowSteps[index]) return;
    const nextSteps: WorkflowStep[] = [...formData.workflowSteps];
    nextSteps[index] = { ...nextSteps[index], [field]: value };
    setFormData({ ...formData, workflowSteps: nextSteps });
    saveBar.markDirty();
  };

  const persistPhilosophy = async () => {
    if (!formData) return;
    if (!formData.heading.trim() || !formData.subheading.trim()) {
      await saveBar.runSave(async () => ({
        ok: false,
        error: 'Judul Bagian dan Subjudul Singkat wajib diisi.',
      }));
      return;
    }
    const invalidStepIdx = formData.workflowSteps.findIndex(
      (s) => !s?.title?.trim() || !s?.description?.trim()
    );
    if (invalidStepIdx >= 0) {
      await saveBar.runSave(async () => ({
        ok: false,
        error: `Langkah #${invalidStepIdx + 1}: judul dan deskripsi singkat wajib diisi.`,
      }));
      return;
    }

    const cleanPayload: DesignPhilosophyData = {
      ...formData,
      heading: formData.heading.trim(),
      subheading: formData.subheading.trim(),
      workflowSteps: formData.workflowSteps.map((s) => ({
        ...s,
        title: s.title.trim(),
        description: s.description.trim(),
      })),
    };

    const res = await saveBar.runSave(async (): Promise<SaveResult> => {
      try {
        const response = await fetch('/api/about/philosophy', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-csrf-token': getWritableCsrfToken(csrfToken),
          },
          credentials: 'include',
          body: JSON.stringify(cleanPayload),
        });

        if (response.ok) {
          queryClient.setQueryData(ADMIN_QUERY_KEYS.aboutPhilosophy, cleanPayload);
          void queryClient.invalidateQueries({ queryKey: ADMIN_QUERY_KEYS.about });
          return { ok: true, status: response.status };
        }
        return {
          ok: false,
          status: response.status,
          error: await extractApiErrorMessage(response),
        };
      } catch (err) {
        return { ok: false, error: formatSaveError(err) };
      }
    });
    if (res.ok) {
      setFormData(cleanPayload);
      setSavedSnapshot(cleanPayload);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await persistPhilosophy();
  };

  const handleDiscard = () => {
    if (savedSnapshot) setFormData(savedSnapshot);
    saveBar.clearDirty();
  };

  if (philosophyQuery.isLoading) {
    return (
      <div className="flex items-center justify-center py-12 text-[#64646E]">
        <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
      </div>
    );
  }

  if (philosophyQuery.error || !formData) {
    return (
      <div
        role="alert"
        className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700"
      >
        <span>Gagal memuat data Cara Kerja. Periksa koneksi lalu coba lagi.</span>
        <button
          type="button"
          onClick={() => void philosophyQuery.refetch()}
          className="cursor-pointer border-0 bg-transparent font-semibold text-red-700 underline"
        >
          Coba Lagi
        </button>
      </div>
    );
  }

  const isEnabled = formData.enabled !== false;
  const inputClass =
    'h-9 w-full rounded-md border border-zinc-300 bg-white px-3 text-xs font-medium text-[#0D0D10] placeholder:text-[#64646E] transition-colors hover:border-[#0D0D10] focus:border-[#1E45FB] focus:outline-none';

  return (
    <form onSubmit={(event) => void handleSubmit(event)} className="space-y-8">
      {/* Baris Kontrol: Toggle Tampil + Simpan */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-y border-zinc-200 py-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            role="switch"
            aria-checked={isEnabled}
            aria-label="Tampilkan bagian Cara Kerja di halaman About"
            onClick={handleToggleEnabled}
            className={`relative inline-flex h-5 w-9 min-h-0 min-w-0 flex-shrink-0 cursor-pointer items-center rounded-full border-0 p-0.5 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB] ${
              isEnabled ? 'bg-[#1E45FB]' : 'bg-zinc-300'
            }`}
          >
            <span
              aria-hidden="true"
              className={`block h-4 w-4 rounded-full bg-white transition-transform ${
                isEnabled ? 'translate-x-4' : 'translate-x-0'
              }`}
            />
          </button>
          <div>
            <span className="block text-xs font-bold text-[#0D0D10]">
              Tampilkan di halaman About
            </span>
            <span className="block text-xs text-[#64646E]">
              {isEnabled
                ? 'Aktif — pengunjung dapat melihat tahapan cara kerjamu.'
                : 'Disembunyikan — tab Cara Kerja tidak tampil di situs publik.'}
            </span>
          </div>
        </div>
      </div>

      {/* Isi Form (sedikit redup saat disembunyikan, tetap bisa diedit) */}
      <div className={`space-y-8 transition-opacity ${isEnabled ? 'opacity-100' : 'opacity-55'}`}>
        {/* Judul & Subjudul */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor="philosophy-heading"
              className="block text-xs font-semibold text-[#2E2E35]"
            >
              Judul Bagian
            </label>
            <input
              id="philosophy-heading"
              type="text"
              maxLength={200}
              value={formData.heading}
              onChange={(e) => handleFieldChange('heading', e.target.value)}
              placeholder="Contoh: Cara Kerja"
              className={inputClass}
            />
          </div>
          <div className="space-y-1.5">
            <label
              htmlFor="philosophy-subheading"
              className="block text-xs font-semibold text-[#2E2E35]"
            >
              Subjudul Singkat
            </label>
            <input
              id="philosophy-subheading"
              type="text"
              maxLength={1000}
              value={formData.subheading}
              onChange={(e) => handleFieldChange('subheading', e.target.value)}
              placeholder="Contoh: Tahapan pengerjaan dari diskusi hingga hasil akhir"
              className={inputClass}
            />
          </div>
        </div>

        {/* 5 Langkah Sederhana — Judul + Deskripsi Singkat */}
        <div className="space-y-3 border-t border-zinc-200 pt-6">
          <div>
            <h3 className="text-xs font-bold text-[#0D0D10]">
              Tahapan Proses ({formData.workflowSteps.length} Langkah)
            </h3>
            <p className="mt-0.5 text-xs text-[#64646E]">
              Cukup isi nama langkah dan penjelasan singkatnya. Warna dan ikon diagram diatur
              otomatis oleh template.
            </p>
          </div>

          <div className="divide-y divide-zinc-200 border-y border-zinc-200">
            {formData.workflowSteps.map((step, index) => {
              if (!step) return null;
              const stepNumber = step.number || String(index + 1).padStart(2, '0');

              return (
                <div
                  key={step.id || `step-${index}`}
                  className="grid grid-cols-1 gap-3 py-4 sm:grid-cols-[40px_1fr]"
                >
                  <span className="pt-2 font-mono text-xs font-bold text-[#64646E]">
                    {stepNumber}
                  </span>

                  <div className="space-y-2.5">
                    <div className="space-y-1">
                      <label
                        htmlFor={`step-title-${index}`}
                        className="block text-xs font-semibold text-[#2E2E35]"
                      >
                        Judul Langkah {stepNumber}
                      </label>
                      <input
                        id={`step-title-${index}`}
                        aria-label={`Judul langkah ${stepNumber}`}
                        type="text"
                        maxLength={200}
                        value={step.title || ''}
                        onChange={(e) => handleStepChange(index, 'title', e.target.value)}
                        placeholder="Contoh: Riset & Pemahaman"
                        className={inputClass}
                      />
                    </div>

                    <div className="space-y-1">
                      <label
                        htmlFor={`step-desc-${index}`}
                        className="block text-xs font-semibold text-[#2E2E35]"
                      >
                        Deskripsi Singkat
                      </label>
                      <textarea
                        id={`step-desc-${index}`}
                        aria-label={`Deskripsi singkat langkah ${stepNumber}`}
                        maxLength={1000}
                        value={step.description || ''}
                        onChange={(e) => handleStepChange(index, 'description', e.target.value)}
                        rows={2}
                        placeholder="Jelaskan secara singkat apa yang kamu kerjakan di tahap ini..."
                        className="w-full resize-y rounded-md border border-zinc-300 bg-white px-3 py-2 text-xs leading-relaxed text-[#0D0D10] placeholder:text-[#64646E] transition-colors hover:border-[#0D0D10] focus:border-[#1E45FB] focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <SaveActionBar
        status={saveBar.status}
        errorMessage={saveBar.errorMessage}
        dirtyLabel="Perubahan Cara Kerja belum disimpan"
        savingLabel="Menyimpan Cara Kerja…"
        savedLabel="Cara Kerja tersimpan"
        onSave={() => void persistPhilosophy()}
        onDiscard={handleDiscard}
        onDismissError={saveBar.dismissError}
      />
    </form>
  );
}
