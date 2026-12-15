import type { RefObject } from 'react';
import { useMemo } from 'react';
import { motion } from 'motion/react';
import { ArrowLeft } from 'lucide-react';
import type { Project } from '@/types/projects';
import type { Label } from '@/types/labels';
import type { ProjectFormData } from '@/hooks/useProjectForm';
import type { Comment } from '@/lib/magic';
import type { AIResponse } from '../ProjectAIHelper';
import ProjectBasicInfo from '../ProjectBasicInfo';
import ProjectGalleryManager from '../ProjectGalleryManager';
import ProjectNarrative from '../ProjectNarrative';
import { PROJECT_FORM_TABS } from '../projectFormConstants';
import type {
  ProjectCreationMode,
  ProjectFormTabId,
  ProjectFormUpdateField,
} from '../types';
import { ProjectCreationModeChooser } from './ProjectCreationModeChooser';
import { AICollapsiblePanel, AIInitialPanel } from './ProjectAIAssistantBlocks';
import { ProjectTabNav } from './ProjectTabNav';

interface ProjectEditorPanelProps {
  project?: Project;
  allProjects: Project[];
  labels: Label[];
  formData: ProjectFormData;
  errors: Record<string, string>;
  pendingCoverFile: File | null;
  activeProjectSlug: string;
  filledContentFieldCount: number;
  totalCommentCount: number;
  activeTab: ProjectFormTabId;
  setActiveTab: (tab: ProjectFormTabId) => void;
  creationMode: ProjectCreationMode;
  setCreationMode: (mode: ProjectCreationMode) => void;
  hasGeneratedContent: boolean;
  setHasGeneratedContent: (hasGenerated: boolean) => void;
  isAIHelperExpanded: boolean;
  setIsAIHelperExpanded: (isExpanded: boolean) => void;
  showViralStats: boolean;
  setShowViralStats: (show: boolean) => void;
  descriptionRef: RefObject<HTMLTextAreaElement | null>;
  updateField: ProjectFormUpdateField;
  setFieldError: (field: string, msg: string | null) => void;
  onContentGenerated: (data: AIResponse, options?: { revealEditor?: boolean }) => void;
  onViralGenerated: (
    likes: number,
    shares: number,
    commentsCount: number,
    generatedComments?: Comment[],
    options?: { revealEditor?: boolean }
  ) => void;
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
}

export default function ProjectEditorPanel({
  project,
  allProjects,
  labels,
  formData,
  errors,
  pendingCoverFile,
  activeProjectSlug,
  filledContentFieldCount,
  totalCommentCount,
  activeTab,
  setActiveTab,
  creationMode,
  setCreationMode,
  hasGeneratedContent,
  setHasGeneratedContent,
  isAIHelperExpanded,
  setIsAIHelperExpanded,
  showViralStats,
  setShowViralStats,
  descriptionRef,
  updateField,
  setFieldError,
  onContentGenerated,
  onViralGenerated,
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
}: ProjectEditorPanelProps) {
  const galleryItemCount = useMemo(() => {
    const singleItems = formData.galleryItems.filter((item) => item.isActive !== false).length;
    const groupedItems = formData.galleryGroups.reduce(
      (total, group) => total + group.items.filter((item) => item.isActive !== false).length,
      0
    );

    return singleItems + groupedItems;
  }, [formData.galleryGroups, formData.galleryItems]);

  const activeTabIndex = Math.max(
    0,
    PROJECT_FORM_TABS.findIndex((tab) => tab.id === activeTab)
  );

  const aiBlockProps = {
    cover: formData.cover,
    pendingFile: pendingCoverFile,
    slug: activeProjectSlug,
    projectId: project?.id,
    filledContentFieldCount,
    totalCommentCount,
    projectTitle: formData.title,
    projectDescription: formData.description,
    onContentGenerated,
    onViralGenerated,
    onCoverMissing: () =>
      setFieldError('cover', 'Wajib unggah Cover Media sebelum menggunakan AI Assistant!'),
  };

  return (
    <div className="mx-auto flex w-full max-w-[460px] flex-col space-y-6 sm:max-w-[520px] lg:col-span-6">
      {creationMode === 'undecided' ? (
        <ProjectCreationModeChooser
          onManual={() => {
            setCreationMode('manual');
            setHasGeneratedContent(true);
          }}
          onAuto={() => {
            setCreationMode('auto');
          }}
        />
      ) : (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full space-y-6"
        >
          <div className="mb-4 flex">
            <button
              type="button"
              onClick={() => {
                setCreationMode('undecided');
                setHasGeneratedContent(false);
              }}
              className="group flex items-center gap-1.5 rounded-full bg-slate-100/50 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500 transition-all hover:bg-slate-200 hover:text-slate-800 dark:bg-slate-900/50 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" />
              Pilih Metode Lain
            </button>
          </div>

          {creationMode === 'auto' && !hasGeneratedContent && (
            <AIInitialPanel {...aiBlockProps} />
          )}

          {(creationMode === 'manual' || hasGeneratedContent) && (
            <div className="space-y-6">
              {creationMode === 'auto' && (
                <AICollapsiblePanel
                  {...aiBlockProps}
                  expanded={isAIHelperExpanded}
                  onToggleExpanded={() => setIsAIHelperExpanded(!isAIHelperExpanded)}
                />
              )}

              <div className="space-y-1">
                <input
                  type="text"
                  value={formData.title}
                  onChange={(event) => updateField('title', event.target.value)}
                  className="dark:placeholder-slate-650 w-full border-none bg-transparent p-0 text-2xl font-extrabold tracking-tight text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-0 dark:text-slate-100"
                  placeholder="Judul Proyek..."
                />
                {errors.title && (
                  <p className="mt-1 text-[10px] font-medium text-red-500">{errors.title}</p>
                )}
              </div>

              <div className="min-h-0 flex-1 overflow-hidden rounded-[22px] border-2 border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
                <ProjectTabNav
                  activeTab={activeTab}
                  activeTabIndex={activeTabIndex}
                  onTabChange={setActiveTab}
                  errors={errors}
                  galleryItemCount={galleryItemCount}
                />

                <div className="min-h-0 flex-1 overflow-y-auto bg-white px-5 py-5 dark:bg-slate-950">
                  {activeTab === 'ringkasan' && (
                    <div className="space-y-6">
                      <div className="space-y-1">
                        <label className="block font-mono text-[9px] font-bold uppercase tracking-wider text-slate-400">
                          Deskripsi Singkat
                        </label>
                        <textarea
                          ref={descriptionRef}
                          value={formData.description || ''}
                          onChange={(event) => updateField('description', event.target.value)}
                          className="dark:placeholder-slate-650 min-h-[95px] w-full resize-none overflow-hidden rounded-md border border-slate-200 bg-white px-3 py-2 text-xs leading-relaxed text-slate-800 placeholder-slate-400 transition-all hover:border-slate-300 focus:border-slate-800 focus:outline-none focus:ring-0 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-slate-700 dark:focus:border-slate-300"
                          placeholder="Deskripsi ringkas proyek..."
                        />
                        {errors.description && (
                          <p className="text-[10px] font-medium text-red-500">
                            {errors.description}
                          </p>
                        )}
                      </div>

                      <ProjectBasicInfo
                        formData={formData}
                        errors={errors}
                        updateField={updateField}
                        allProjects={allProjects}
                        labels={labels}
                        mode="metadata"
                      />

                      <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-slate-400">
                            Statistik & Viralitas
                          </span>
                          <button
                            type="button"
                            onClick={() => setShowViralStats(!showViralStats)}
                            className="hover:text-slate-855 dark:text-slate-450 text-[10px] font-semibold text-slate-500 transition-colors dark:hover:text-slate-200"
                          >
                            {showViralStats ? 'Sembunyikan Opsi' : 'Tampilkan Opsi'}
                          </button>
                        </div>

                        {showViralStats && (
                          <div className="mt-4">
                            <ProjectBasicInfo
                              formData={formData}
                              errors={errors}
                              updateField={updateField}
                              allProjects={allProjects}
                              labels={labels}
                              mode="telemetry"
                              showViralStats={showViralStats}
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {activeTab === 'proses' && (
                    <div className="w-full">
                      <ProjectNarrative
                        formData={formData}
                        updateField={updateField}
                        errors={errors}
                      />
                    </div>
                  )}

                  {activeTab === 'galeri' && (
                    <div className="space-y-3">
                      <h3 className="font-mono text-[10px] font-bold uppercase tracking-widest text-slate-400">
                        Gallery Items
                      </h3>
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
                      />
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </motion.div>
      )}
    </div>
  );
}
