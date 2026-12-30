'use client';

import React, { useCallback, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useConfirm } from '@/components/admin/ConfirmDialog';
import SaveActionBar, { useSaveBar, type SaveResult } from '@/components/admin/SaveActionBar';

interface SkillItem {
  text?: string;
  description?: string;
  isDraft?: boolean;
}

interface SoftSkillsData {
  items?: SkillItem[];
  texts?: string[];
  descriptions?: string[];
}

interface SoftSkillsSubmitData {
  items: Array<{ text: string; description: string; isDraft: boolean }>;
  texts: string[];
  descriptions: string[];
}

interface SoftSkillsSectionFormProps {
  data: SoftSkillsData;
  onUpdate: (data: SoftSkillsSubmitData) => Promise<SaveResult | boolean | void> | void;
}

type NormalizedSoftSkill = { uid: string; text: string; description: string; isDraft: boolean };

function createSkillUid(index: number) {
  return `soft-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 7)}`;
}

function normalizeSoftSkills(data: SoftSkillsData): NormalizedSoftSkill[] {
  if (data?.items && Array.isArray(data.items)) {
    return data.items.map((item, idx) => ({
      uid: `soft-init-${idx}`,
      text: item.text || '',
      description: item.description || '',
      isDraft: Boolean(item.isDraft),
    }));
  }

  const texts = data?.texts || [];
  const descriptions = data?.descriptions || [];
  const maxLength = Math.max(texts.length, descriptions.length);
  const items: NormalizedSoftSkill[] = [];

  for (let i = 0; i < maxLength; i++) {
    items.push({
      uid: `soft-legacy-${i}`,
      text: texts[i] || '',
      description: descriptions[i] || '',
      isDraft: false,
    });
  }

  return items;
}

function buildPayload(list: NormalizedSoftSkill[]): Array<{ text: string; description: string; isDraft: boolean }> {
  return list
    .map((item) => ({
      text: item.text.trim(),
      description: item.description.trim(),
      isDraft: item.isDraft,
    }))
    .filter((item) => item.text || item.description);
}

export default function SoftSkillsSectionForm({ data, onUpdate }: SoftSkillsSectionFormProps) {
  const { confirm } = useConfirm();
  const [items, setItems] = useState<NormalizedSoftSkill[]>(() => normalizeSoftSkills(data));
  const [savedSnapshot, setSavedSnapshot] = useState<NormalizedSoftSkill[]>(() =>
    normalizeSoftSkills(data)
  );
  const saveBar = useSaveBar();

  const [prevData, setPrevData] = useState(data);
  if (data && data !== prevData) {
    setPrevData(data);
    const normalized = normalizeSoftSkills(data);
    setSavedSnapshot(normalized);
    if (!saveBar.isDirty) {
      setItems(normalized);
    }
  }

  const handleSave = useCallback(async () => {
    const payload = buildPayload(items);
    const partialIndex = payload.findIndex((item) => !item.text || !item.description);
    if (partialIndex >= 0) {
      await saveBar.runSave(async () => ({
        ok: false,
        error: `Soft Skill #${partialIndex + 1} belum lengkap: judul dan deskripsi wajib diisi berpasangan.`,
      }));
      return;
    }
    const publicItems = payload.filter((item) => !item.isDraft);
    const res = await saveBar.runSave(async () =>
      onUpdate({
        items: payload,
        texts: publicItems.map((item) => item.text),
        descriptions: publicItems.map((item) => item.description),
      })
    );
    if (res.ok) {
      const synced = payload.map((item, idx) => ({ ...item, uid: items[idx]?.uid || createSkillUid(idx) }));
      setItems(synced);
      setSavedSnapshot(synced);
    }
  }, [items, onUpdate, saveBar]);

  const handleDiscard = useCallback(() => {
    setItems(savedSnapshot);
    saveBar.clearDirty();
  }, [saveBar, savedSnapshot]);

  const handleItemChange = (index: number, field: 'text' | 'description', value: string) => {
    setItems((prev) => prev.map((item, i) => (i === index ? { ...item, [field]: value } : item)));
    saveBar.markDirty();
  };

  const toggleDraft = (index: number) => {
    setItems((prev) =>
      prev.map((item, i) => (i === index ? { ...item, isDraft: !item.isDraft } : item))
    );
    saveBar.markDirty();
  };

  const handleAddItem = () => {
    setItems((prev) => [...prev, { uid: createSkillUid(prev.length), text: '', description: '', isDraft: false }]);
    saveBar.markDirty();
  };

  const handleRemoveItem = async (index: number) => {
    const target = items[index];
    if (target && (target.text.trim() || target.description.trim())) {
      const ok = await confirm({
        title: 'Hapus soft skill?',
        message: target.text.trim()
          ? `"${target.text.trim()}" akan dihapus setelah kamu klik Simpan Perubahan.`
          : 'Soft skill ini akan dihapus setelah kamu klik Simpan Perubahan.',
        confirmText: 'Hapus',
        cancelText: 'Batal',
        tone: 'danger',
      });
      if (!ok) return;
    }
    setItems((prev) => prev.filter((_, i) => i !== index));
    saveBar.markDirty();
  };

  const publicCount = items.filter((item) => !item.isDraft).length;
  const inputClass =
    'h-9 w-full rounded-md border border-zinc-300 bg-white px-3 text-xs font-medium text-[#0D0D10] placeholder:text-[#64646E] transition-colors hover:border-[#0D0D10] focus:border-[#1E45FB] focus:outline-none';

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
            <h3 className="text-sm font-bold text-[#0D0D10]">
              Keahlian Interpersonal (Soft Skills)
            </h3>
            <span className="font-mono text-xs text-[#64646E]">
              {items.length} total · {publicCount} publik
            </span>
          </div>
          <p
            className="sr-only"
            title="Cara kerja, komunikasi, atau kepemimpinan — klik Simpan Perubahan setelah selesai mengubah."
          >
            Cara kerja, komunikasi, atau kepemimpinan — klik Simpan Perubahan setelah selesai
            mengubah.
          </p>
        </div>

        <button
          type="button"
          onClick={handleAddItem}
          className="inline-flex h-8 min-h-0 min-w-0 cursor-pointer items-center gap-1 border-0 bg-transparent px-0.5 text-xs font-semibold text-[#0D0D10] transition-colors hover:text-[#1E45FB] focus-visible:underline"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Tambah Soft Skill</span>
        </button>
      </div>

      {items.length > 0 ? (
        <div className="divide-y divide-zinc-200 border-y border-zinc-200">
          {items.map((item, index) => {
            const isPublic = !item.isDraft;
            return (
              <div
                key={item.uid}
                className={`space-y-3 py-4 transition-opacity ${isPublic ? 'opacity-100' : 'opacity-60'}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="font-mono text-xs font-semibold text-[#64646E]">
                    {String(index + 1).padStart(2, '0')}
                  </span>

                  <div className="flex items-center gap-3.5">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={isPublic}
                        aria-label={`Ubah status soft skill ${index + 1} ke ${isPublic ? 'Draf' : 'Publik'}`}
                        onClick={() => toggleDraft(index)}
                        className={`relative inline-flex h-5 w-9 min-h-0 min-w-0 flex-shrink-0 cursor-pointer items-center rounded-full border-0 p-0.5 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB] ${
                          isPublic ? 'bg-emerald-600' : 'bg-zinc-300'
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className={`block h-4 w-4 rounded-full bg-white transition-transform ${
                            isPublic ? 'translate-x-4' : 'translate-x-0'
                          }`}
                        />
                      </button>
                      <span
                        className={`w-10 text-xs font-semibold ${
                          isPublic ? 'text-emerald-700' : 'text-[#64646E]'
                        }`}
                      >
                        {isPublic ? 'Publik' : 'Draf'}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => void handleRemoveItem(index)}
                      aria-label={`Hapus soft skill ${index + 1}`}
                      title="Hapus"
                      className="inline-flex h-7 w-7 min-h-0 min-w-0 cursor-pointer items-center justify-center border-0 bg-transparent text-[#0D0D10] transition-colors hover:text-red-600 focus-visible:underline"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 md:grid-cols-[240px_1fr]">
                  <div>
                    <label htmlFor={`soft-skill-title-${index}`} className="sr-only">
                      Judul keahlian interpersonal {index + 1}
                    </label>
                    <input
                      id={`soft-skill-title-${index}`}
                      aria-label={`Judul keahlian interpersonal ${index + 1}`}
                      type="text"
                      maxLength={200}
                      value={item.text}
                      onChange={(e) => handleItemChange(index, 'text', e.target.value)}
                      placeholder="Contoh: Komunikasi Klien"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor={`soft-skill-desc-${index}`} className="sr-only">
                      Deskripsi keahlian interpersonal {index + 1}
                    </label>
                    <input
                      id={`soft-skill-desc-${index}`}
                      aria-label={`Deskripsi keahlian interpersonal ${index + 1}`}
                      type="text"
                      maxLength={1000}
                      value={item.description}
                      onChange={(e) => handleItemChange(index, 'description', e.target.value)}
                      placeholder="Penjelasan singkat bagaimana kamu menerapkannya..."
                      className={inputClass}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="border-y border-zinc-200 py-8 text-center">
          <p className="text-xs text-[#64646E]">
            Belum ada keahlian interpersonal. Klik <strong>+ Tambah Soft Skill</strong> untuk mulai
            menambahkan.
          </p>
        </div>
      )}

      <SaveActionBar
        sticky={false}
        status={saveBar.status}
        errorMessage={saveBar.errorMessage}
        dirtyLabel="Perubahan Soft Skills belum disimpan"
        savingLabel="Menyimpan Soft Skills…"
        savedLabel="Soft Skills tersimpan"
        onSave={() => void handleSave()}
        onDiscard={handleDiscard}
        onDismissError={saveBar.dismissError}
      />
    </section>
  );
}
