// Overlay komentar di `ProjectMediaStage`.
// JSX dipindah apa adanya dari `ProjectMediaStage.tsx`.

import { AnimatePresence, motion } from 'motion/react';
import { MessageSquare } from 'lucide-react';
import type { Comment } from '@/lib/magic';
import { ProjectComments } from '@/components/projects/project-detail/components';
import type { SetComments } from '../types';

interface CommentsOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  totalCommentCount: number;
  activeProjectSlug: string;
  comments: Comment[];
  setComments: SetComments;
  allowComments?: boolean;
}

export function CommentsOverlay({
  isOpen,
  onClose,
  totalCommentCount,
  activeProjectSlug,
  comments,
  setComments,
  allowComments,
}: CommentsOverlayProps) {
  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ y: '100%' }}
          animate={{ y: 0 }}
          exit={{ y: '100%' }}
          transition={{ type: 'spring', stiffness: 300, damping: 28 }}
          className="absolute inset-0 z-30 flex flex-col rounded-xl bg-white/95 p-4 backdrop-blur-xl dark:bg-slate-950/95"
        >
          <div className="dark:border-slate-850 flex flex-shrink-0 items-center justify-between border-b border-slate-100 pb-2">
            <div className="flex items-center gap-2">
              <MessageSquare size={14} className="text-indigo-500" />
              <span className="text-slate-750 text-xs font-semibold dark:text-slate-200">
                Ulasan ({totalCommentCount})
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="text-slate-450 dark:hover:bg-slate-850 dark:hover:text-slate-250 flex h-7 w-7 items-center justify-center rounded-lg transition-colors hover:bg-slate-100 hover:text-slate-700"
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M18 6 6 18" />
                <path d="m6 6 12 12" />
              </svg>
            </button>
          </div>
          <div className="flex-1 select-text overflow-y-auto pr-1 pt-2">
            {activeProjectSlug ? (
              <ProjectComments
                slug={activeProjectSlug}
                comments={comments}
                setComments={setComments}
                allowComments={allowComments}
                withDivider={false}
                isVisible={true}
                animated={false}
                isAdmin={true}
              />
            ) : (
              <div className="flex flex-col items-center justify-center py-12 text-center text-slate-400">
                <p className="font-mono text-[10px] leading-relaxed">
                  Isi Judul Proyek terlebih dahulu untuk menguji modul komentar.
                </p>
              </div>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
