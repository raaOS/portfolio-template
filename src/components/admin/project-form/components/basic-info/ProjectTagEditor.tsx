import { useMemo, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { ProjectFormData } from '@/hooks/useProjectForm';
import type { ProjectBasicInfoUpdateField } from './types';

interface ProjectTagEditorProps {
  formData: ProjectFormData;
  updateField: ProjectBasicInfoUpdateField;
}

export default function ProjectTagEditor({ formData, updateField }: ProjectTagEditorProps) {
  const [newTagValue, setNewTagValue] = useState('');

  const currentTagsList = useMemo(() => {
    return formData.tags
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
  }, [formData.tags]);

  const handleRemoveTag = (tagToRemove: string) => {
    const remaining = currentTagsList.filter(
      (tag) => tag.toLowerCase() !== tagToRemove.toLowerCase()
    );
    updateField('tags', remaining.join(', '));
  };

  const commitNewTag = (raw: string) => {
    const incoming = raw
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
    if (incoming.length === 0) return;

    const existingLower = new Set(currentTagsList.map((tag) => tag.toLowerCase()));
    const next = [...currentTagsList];
    for (const item of incoming) {
      if (!existingLower.has(item.toLowerCase())) {
        existingLower.add(item.toLowerCase());
        next.push(item);
      }
    }
    updateField('tags', next.join(', '));
    setNewTagValue('');
  };

  return (
    <section className="space-y-2.5 border-t border-zinc-200 pt-5" aria-label="Tag dan kategori">
      <label htmlFor="showcase-tag-input" className="block text-xs font-bold text-[#0D0D10]">
        Tag & Kategori
      </label>

      {currentTagsList.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5">
          {currentTagsList.map((tag) => (
            <span
              key={tag}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#0D0D10]"
            >
              <span>#{tag}</span>
              <button
                type="button"
                onClick={() => handleRemoveTag(tag)}
                aria-label={`Hapus tag ${tag}`}
                title={`Hapus tag ${tag}`}
                className="flex h-5 w-5 min-h-0 min-w-0 cursor-pointer items-center justify-center border-0 bg-transparent text-[#0D0D10]/55 transition-colors hover:text-red-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#1E45FB]"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </span>
          ))}
        </div>
      )}

      <div className="flex items-center gap-3">
        <input
          id="showcase-tag-input"
          type="text"
          value={newTagValue}
          onChange={(e) => setNewTagValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ',') {
              e.preventDefault();
              commitNewTag(newTagValue);
            }
          }}
          placeholder="Ketik tag lalu tekan Enter (contoh: branding, ui/ux)"
          className="h-9 min-w-0 flex-1 rounded-md border border-zinc-300 bg-white px-3 text-xs font-medium text-[#0D0D10] placeholder:text-[#64646E] transition-colors hover:border-[#0D0D10] focus:border-[#1E45FB] focus:outline-none"
        />
        <button
          type="button"
          onClick={() => commitNewTag(newTagValue)}
          disabled={!newTagValue.trim()}
          className="inline-flex h-9 min-h-0 min-w-0 flex-shrink-0 cursor-pointer items-center gap-1 border-0 bg-transparent px-1 text-xs font-semibold text-[#0D0D10] transition-colors hover:text-[#1E45FB] disabled:cursor-not-allowed disabled:text-zinc-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB]"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Tambah</span>
        </button>
      </div>
    </section>
  );
}
