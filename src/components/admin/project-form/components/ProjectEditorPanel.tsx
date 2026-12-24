import type { RefObject } from 'react';
import { useMemo } from 'react';
import type { Project } from '@/types/projects';
import type { Label } from '@/types/labels';
import type { ProjectFormData } from '@/hooks/useProjectForm';
import ProjectBasicInfo from '../ProjectBasicInfo';
import ProjectGalleryManager from '../ProjectGalleryManager';
import ProjectNarrative from '../ProjectNarrative';
import { PROJECT_FORM_TABS, PROJECT_TYPE_OPTIONS } from '../projectFormConstants';
import { hasProjectFormTabErrors } from '../projectFormUtils';
import type { ProjectFormTabId, ProjectFormUpdateField } from '../types';

interface ProjectEditorPanelProps {
  allProjects: Project[];
  labels: Label[];
  formData: ProjectFormData;
  errors: Record<string, string>;
  activeTab: ProjectFormTabId;
  setActiveTab: (tab: ProjectFormTabId) => void;
  descriptionRef: RefObject<HTMLTextAreaElement | null>;
  updateField: ProjectFormUpdateField;
  addGalleryItem: (url: string) => boolean;
  removeGalleryItem: (index: number) => void;
  toggleGalleryItem: (index: number) => void;
  addGalleryGroup: (name: string) => void;
  removeGalleryGroup: (groupId: string) => void;
  addGalleryItemToGroup: (groupId: string, url: string) => boolean;
  removeGalleryItemFromGroup: (groupId: string, itemIndex: number) => void;
  toggleGalleryItemInGroup: (groupId: string, itemIndex: number) => void;
  updateGroupName: (groupId: string, name: string) => void;
  onNewUpload: (url: string) => void;
  onGalleryUploadingChange?: (isUploading: boolean) => void;
}

export default function ProjectEditorPanel({
  allProjects,
  labels,
  formData,
  errors,
  activeTab,
  setActiveTab,
  descriptionRef,
  updateField,
  addGalleryItem,
  removeGalleryItem,
  toggleGalleryItem,
  addGalleryGroup,
  removeGalleryGroup,
  addGalleryItemToGroup,
  removeGalleryItemFromGroup,
  toggleGalleryItemInGroup,
  updateGroupName,
  onNewUpload,
  onGalleryUploadingChange,
}: ProjectEditorPanelProps) {
  const galleryItemCount = useMemo(() => {
    const singleItems = formData.galleryItems.filter((item) => item.isActive !== false).length;
    const groupedItems = formData.galleryGroups.reduce(
      (total, group) => total + group.items.filter((item) => item.isActive !== false).length,
      0
    );

    return singleItems + groupedItems;
  }, [formData.galleryGroups, formData.galleryItems]);

  return (
    <div className="flex min-w-0 flex-col space-y-5 lg:col-span-7">
      {/* Input Judul Utama */}
      <div className="space-y-1.5">
        <label htmlFor="showcase-title" className="block text-xs font-bold text-[#0D0D10]">
          Judul Showcase <span className="text-red-700">*</span>
        </label>
        <input
          id="showcase-title"
          type="text"
          value={formData.title}
          onChange={(event) => updateField('title', event.target.value)}
          placeholder="Contoh: Redesign Aplikasi Perbankan Digital"
          className={`h-11 w-full rounded-md border bg-white px-3.5 text-base font-bold tracking-tight text-[#0D0D10] placeholder:font-normal placeholder:text-[#64646E] transition-colors focus:outline-none ${
            errors.title
              ? 'border-red-600 bg-red-50/40'
              : 'border-zinc-300 hover:border-[#0D0D10] focus:border-[#1E45FB]'
          }`}
        />
        {errors.title && <p className="text-xs font-semibold text-red-700">{errors.title}</p>}
      </div>

      {/* Tab 1 Tingkat — borderless underline minimal */}
      <div className="flex min-h-0 flex-1 flex-col">
        <div
          role="tablist"
          aria-label="Bagian editor showcase"
          className="flex items-center gap-6 border-b border-zinc-200"
        >
          {PROJECT_FORM_TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            const hasError = hasProjectFormTabErrors(errors, tab.id);
            const Icon = tab.Icon;
            const showGalleryCount = tab.id === 'galeri' && galleryItemCount > 0;

            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                id={`showcase-tab-${tab.id}`}
                aria-selected={isActive}
                aria-controls={`showcase-panel-${tab.id}`}
                onClick={() => setActiveTab(tab.id)}
                className={`relative flex h-10 min-h-0 min-w-0 cursor-pointer items-center gap-1.5 border-0 bg-transparent px-0.5 text-xs transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB] ${
                  isActive
                    ? 'font-bold text-[#1E45FB]'
                    : 'font-semibold text-[#0D0D10] hover:text-[#1E45FB]'
                }`}
              >
                <Icon className="h-3.5 w-3.5 flex-shrink-0" aria-hidden="true" />
                <span className="truncate">{tab.label}</span>
                {showGalleryCount && (
                  <span className="font-mono text-[11px] opacity-70">{galleryItemCount}</span>
                )}
                {hasError && (
                  <span
                    className="h-2 w-2 flex-shrink-0 rounded-full bg-red-600"
                    aria-label="Ada kolom yang perlu diperbaiki"
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Isi Panel Aktif */}
        <div
          id={`showcase-panel-${activeTab}`}
          role="tabpanel"
          aria-labelledby={`showcase-tab-${activeTab}`}
          className="mt-5 min-h-0 flex-1"
        >
          {activeTab === 'ringkasan' && (
            <div className="space-y-6">
              {/* Tipe Showcase — borderless clean radio choices */}
              <fieldset className="space-y-2">
                <legend className="text-xs font-bold text-[#0D0D10]">Tipe Showcase</legend>
                <div className="flex flex-wrap items-start gap-6">
                  {PROJECT_TYPE_OPTIONS.map((option) => {
                    const isSelected = (formData.type || 'commercial') === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => updateField('type', option.value)}
                        className={`flex min-h-0 min-w-0 cursor-pointer flex-col items-start border-0 bg-transparent pb-1 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB] ${
                          isSelected
                            ? 'text-[#1E45FB]'
                            : 'text-[#0D0D10] hover:text-[#1E45FB]'
                        }`}
                      >
                        <span className="text-xs font-bold">{option.label}</span>
                        <span className="mt-0.5 text-[11px] font-normal text-[#64646E]">
                          {option.hint}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              {/* Deskripsi Singkat */}
              <div className="space-y-1.5">
                <label
                  htmlFor="showcase-description"
                  className="block text-xs font-bold text-[#0D0D10]"
                >
                  Deskripsi Singkat <span className="text-red-700">*</span>
                </label>
                <textarea
                  id="showcase-description"
                  ref={descriptionRef}
                  value={formData.description || ''}
                  onChange={(event) => updateField('description', event.target.value)}
                  rows={3}
                  placeholder="Jelaskan secara singkat apa yang kamu buat dan peranmu..."
                  className={`min-h-[88px] w-full resize-none overflow-hidden rounded-md border bg-white px-3 py-2.5 text-xs leading-relaxed text-[#0D0D10] placeholder:text-[#64646E] transition-colors focus:outline-none ${
                    errors.description
                      ? 'border-red-600 bg-red-50/40'
                      : 'border-zinc-300 hover:border-[#0D0D10] focus:border-[#1E45FB]'
                  }`}
                />
                {errors.description && (
                  <p className="text-xs font-semibold text-red-700">{errors.description}</p>
                )}
              </div>

              <ProjectBasicInfo
                formData={formData}
                errors={errors}
                updateField={updateField}
                allProjects={allProjects}
                labels={labels}
              />
            </div>
          )}

          {activeTab === 'proses' && (
            <ProjectNarrative formData={formData} updateField={updateField} errors={errors} />
          )}

          {/* Tetap mounted agar unggahan batch galeri tidak terputus saat pindah sub-tab */}
          <div className={activeTab === 'galeri' ? 'block' : 'hidden'}>
            {errors.galleryGroups && (
              <p role="alert" className="mb-3 text-xs font-semibold text-red-600">
                {errors.galleryGroups}
              </p>
            )}
            <ProjectGalleryManager
              formData={formData}
              addGalleryItem={addGalleryItem}
              removeGalleryItem={removeGalleryItem}
              toggleGalleryItem={toggleGalleryItem}
              addGalleryGroup={addGalleryGroup}
              removeGalleryGroup={removeGalleryGroup}
              addGalleryItemToGroup={addGalleryItemToGroup}
              removeGalleryItemFromGroup={removeGalleryItemFromGroup}
              toggleGalleryItemInGroup={toggleGalleryItemInGroup}
              updateGroupName={updateGroupName}
              onNewUpload={onNewUpload}
              onUploadingChange={onGalleryUploadingChange}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
