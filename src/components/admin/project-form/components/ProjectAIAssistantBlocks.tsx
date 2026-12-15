// Blok asisten AI (mode auto) di `ProjectEditorPanel`.
// JSX dipindah apa adanya dari `ProjectEditorPanel.tsx`.

import { AnimatePresence, motion } from 'motion/react';
import { ChevronDown, ChevronUp, Info, Sparkles } from 'lucide-react';
import type { ProjectFormData } from '@/hooks/useProjectForm';
import type { Comment } from '@/lib/magic';
import ProjectAIHelper, { type AIResponse } from '../ProjectAIHelper';

type ProjectContentGeneratedHandler = (
  data: AIResponse,
  options?: { revealEditor?: boolean }
) => void;

type ProjectViralGeneratedHandler = (
  likes: number,
  shares: number,
  commentsCount: number,
  generatedComments?: Comment[],
  options?: { revealEditor?: boolean }
) => void;

interface AIBlockCommonProps {
  cover: ProjectFormData['cover'];
  pendingFile: File | null;
  slug: string;
  projectId?: string;
  filledContentFieldCount: number;
  totalCommentCount: number;
  projectTitle: ProjectFormData['title'];
  projectDescription: ProjectFormData['description'];
  onContentGenerated: ProjectContentGeneratedHandler;
  onViralGenerated: ProjectViralGeneratedHandler;
  onCoverMissing: () => void;
}

/** Panduan + dua kartu AI yang selalu terbuka (saat mode auto belum menghasilkan konten). */
export function AIInitialPanel({
  cover,
  pendingFile,
  slug,
  projectId,
  filledContentFieldCount,
  totalCommentCount,
  projectTitle,
  projectDescription,
  onContentGenerated,
  onViralGenerated,
  onCoverMissing,
}: AIBlockCommonProps) {
  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-indigo-100/30 bg-indigo-50/5 p-4 text-slate-600 dark:border-indigo-900/20 dark:bg-indigo-950/5">
        <h4 className="flex items-center gap-1.5 text-xs font-bold text-indigo-700 dark:text-indigo-400">
          <Info className="h-4 w-4 text-indigo-500" />
          Panduan Asisten AI
        </h4>
        <p className="mt-1 text-[10px] leading-relaxed text-slate-400 dark:text-slate-500">
          Unggah file cover proyek terlebih dahulu di kolom sebelah kiri. Asisten AI
          akan membaca media tersebut dan memformulasikan draf detail proyek secara otomatis.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4">
        <ProjectAIHelper
          cover={cover}
          pendingFile={pendingFile}
          slug={slug}
          projectId={projectId}
          mode="content"
          existingContentFieldCount={filledContentFieldCount}
          onGenerate={(data) => onContentGenerated(data, { revealEditor: true })}
          onGenerateViral={() => {}}
          onCoverMissing={onCoverMissing}
        />
        <ProjectAIHelper
          cover={cover}
          pendingFile={pendingFile}
          slug={slug}
          projectId={projectId}
          mode="viral"
          existingCommentCount={totalCommentCount}
          projectTitle={projectTitle}
          projectDescription={projectDescription}
          onGenerate={() => {}}
          onGenerateViral={(likes, shares, commentsCount, generatedComments) =>
            onViralGenerated(likes, shares, commentsCount, generatedComments, {
              revealEditor: true,
            })
          }
        />
      </div>
    </div>
  );
}

/** Panel AI yang bisa dilipat (setelah konten AI dihasilkan). */
export function AICollapsiblePanel({
  expanded,
  onToggleExpanded,
  ...common
}: AIBlockCommonProps & {
  expanded: boolean;
  onToggleExpanded: () => void;
}) {
  const {
    cover,
    pendingFile,
    slug,
    projectId,
    filledContentFieldCount,
    totalCommentCount,
    projectTitle,
    projectDescription,
    onContentGenerated,
    onViralGenerated,
    onCoverMissing,
  } = common;

  return (
    <div className="overflow-hidden rounded-2xl border border-indigo-100 bg-indigo-50/5 shadow-sm transition-all dark:border-indigo-950/40">
      <button
        type="button"
        onClick={onToggleExpanded}
        className="flex w-full items-center justify-between bg-indigo-50/20 px-4 py-3 text-left text-xs font-bold text-indigo-600 hover:bg-indigo-50/40 dark:bg-indigo-950/10 dark:text-indigo-400"
      >
        <span className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 animate-pulse text-indigo-500" />
          <span className="font-mono text-[10px] uppercase tracking-wider">
            AI Assistant
          </span>
        </span>
        <div className="flex items-center gap-1.5">
          <span className="font-mono text-[9px] text-slate-400 dark:text-slate-500">
            {expanded ? 'Sembunyikan' : 'Tampilkan Opsi'}
          </span>
          {expanded ? (
            <ChevronUp className="h-4 w-4 text-indigo-400" />
          ) : (
            <ChevronDown className="h-4 w-4 text-indigo-400" />
          )}
        </div>
      </button>

      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="space-y-4 border-t border-indigo-50/60 bg-white p-4 dark:border-indigo-950/40 dark:bg-slate-950"
          >
            <div className="grid grid-cols-1 gap-4">
              <ProjectAIHelper
                cover={cover}
                pendingFile={pendingFile}
                slug={slug}
                projectId={projectId}
                mode="content"
                existingContentFieldCount={filledContentFieldCount}
                onGenerate={(data) => onContentGenerated(data)}
                onGenerateViral={() => {}}
                onCoverMissing={onCoverMissing}
              />
              <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
                <ProjectAIHelper
                  cover={cover}
                  pendingFile={pendingFile}
                  slug={slug}
                  projectId={projectId}
                  mode="viral"
                  existingCommentCount={totalCommentCount}
                  projectTitle={projectTitle}
                  projectDescription={projectDescription}
                  onGenerate={() => {}}
                  onGenerateViral={(likes, shares, commentsCount, generatedComments) =>
                    onViralGenerated(likes, shares, commentsCount, generatedComments)
                  }
                />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
