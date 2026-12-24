'use client';

import './components/workspace/workspace.css';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MessageSquare } from 'lucide-react';
import AdminLoading from '@/components/admin/AdminLoading';
import { useConfirm } from '@/components/admin/ConfirmDialog';
import { useSaveBar } from '@/components/admin/SaveActionBar';
import { useToast } from '@/contexts/ToastContext';
import { useAdminAuth } from '@/hooks/useAdminAuth';
import { getWritableCsrfToken } from '@/lib/security/client-csrf';
import { extractStoragePath } from '@/lib/urlResolver';
import { useAdminTestimonial } from '@/app/workspace/hooks/useAdminTestimonial';
import type { ChatHistoryMessage, Testimonial } from '@/types/testimonial';
import ContactList, { type ContactFilter } from './components/workspace/ContactList';
import ChatPane from './components/workspace/ChatPane';
import InfoSheet from './components/workspace/InfoSheet';
import NewContactSheet from './components/workspace/NewContactSheet';
import PreviewOverlay from './components/workspace/PreviewOverlay';
import { useIsMobile } from './components/workspace/useIsMobile';
import { useVisualViewport } from './components/workspace/useVisualViewport';
import {
  cloneDraft,
  createEmptyDraft,
  createMessageId,
  draftFromTestimonial,
  draftsEqual,
  formatMessageTime,
  hasDraftContent,
  normalizeDraftForSave,
  normalizeMessage,
  validateDraftForSave,
  type DraftTestimonial,
} from './components/workspace/types';

type Selection = { kind: 'existing'; id: string } | { kind: 'new' } | null;

interface AiMessagePayload {
  text?: string;
  isMe?: boolean;
  time?: string;
  type?: ChatHistoryMessage['type'];
}

const DUPLICATE_SUFFIX = ' (Salinan)';

export default function AdminTestimonialClient() {
  const { csrfToken, isAdmin, isLoading: authLoading } = useAdminAuth();
  const {
    testimonials,
    projects,
    loading,
    error,
    isAiGenerating,
    generateAITestimonial,
    createTestimonial,
    updateTestimonial,
    deleteTestimonial,
    refresh,
  } = useAdminTestimonial(csrfToken);

  const {
    status,
    errorMessage,
    markDirty,
    clearDirty,
    dismissToIdle,
    runSave,
  } = useSaveBar({ autoClearSavedMs: 2400 });
  const { confirm } = useConfirm();
  const { showError, showInfo } = useToast();
  const { isMobile, ready: isMobileReady } = useIsMobile();
  const viewportBox = useVisualViewport(isMobile);

  const rootRef = useRef<HTMLDivElement>(null);
  const draftRef = useRef<DraftTestimonial | null>(null);
  const hasAutoSelectedRef = useRef(false);

  const [selection, setSelection] = useState<Selection>(null);
  const [baseline, setBaseline] = useState<DraftTestimonial | null>(null);
  const [draft, setDraft] = useState<DraftTestimonial | null>(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<ContactFilter>('all');
  const [mobileChatOpen, setMobileChatOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [newContactOpen, setNewContactOpen] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const isNewSelection = selection?.kind === 'new';
  const selectedId = selection?.kind === 'existing' ? selection.id : null;

  const draftDirty = useMemo(() => {
    if (!draft) return false;
    if (isNewSelection) return hasDraftContent(draft);
    if (!baseline) return false;
    return !draftsEqual(normalizeDraftForSave(draft), baseline);
  }, [draft, baseline, isNewSelection]);

  useEffect(() => {
    draftRef.current = draft;
  }, [draft]);

  // Selaraskan status SaveBar dengan perubahan draf nyata. Status `saved`
  // dibiarkan tampil sebentar oleh hook (auto-clear), tidak langsung ditutup.
  useEffect(() => {
    if (draftDirty) {
      if (status === 'idle' || status === 'saved') markDirty();
      return;
    }
    if (status === 'dirty' || status === 'error') clearDirty();
  }, [draftDirty, status, markDirty, clearDirty]);

  // Koreksi tinggi ponsel: shell punya AdminMenuBar 44px di atas panel,
  // jadi tinggi yang benar = batas bawah visualViewport − top root.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    if (!isMobile || viewportBox.height === null) {
      root.style.removeProperty('height');
      return;
    }
    const rootTop = root.getBoundingClientRect().top;
    const visibleBottom = viewportBox.offsetTop + viewportBox.height;
    const nextHeight = Math.max(240, Math.round(visibleBottom - rootTop));
    root.style.height = `${nextHeight}px`;
  }, [isMobile, viewportBox.height, viewportBox.offsetTop]);

  const loadTestimonial = useCallback(
    (testimonial: Testimonial) => {
      const nextDraft = draftFromTestimonial(testimonial);
      setSelection({ kind: 'existing', id: testimonial.id });
      setDraft(nextDraft);
      setBaseline(normalizeDraftForSave(nextDraft));
      setValidationError(null);
      setMobileChatOpen(true);
      dismissToIdle();
    },
    [dismissToIdle]
  );

  const closeEditor = useCallback(() => {
    setSelection(null);
    setDraft(null);
    setBaseline(null);
    setValidationError(null);
    setMobileChatOpen(false);
    setInfoOpen(false);
    setPreviewOpen(false);
    dismissToIdle();
  }, [dismissToIdle]);

  const confirmDiscard = useCallback(async (): Promise<boolean> => {
    if (!draftDirty) return true;
    return confirm({
      title: 'Buang perubahan yang belum disimpan?',
      message:
        status === 'saving'
          ? 'Perubahan sedang disimpan. Berpindah sekarang bisa menghentikan proses dan membuat isi kontak tidak lengkap.'
          : 'Perubahan pada kontak ini akan hilang dan kembali ke versi terakhir yang tersimpan.',
      confirmText: 'Buang Perubahan',
      cancelText: 'Tetap di sini',
      tone: 'danger',
    });
  }, [confirm, draftDirty, status]);

  // Desktop: pilih kontak pertama otomatis. Ponsel sengaja tetap di daftar.
  useEffect(() => {
    if (!isMobileReady || loading || hasAutoSelectedRef.current) return;
    if (isMobile) {
      hasAutoSelectedRef.current = true;
      return;
    }
    if (selection !== null || testimonials.length === 0) return;
    const first = testimonials[0];
    const timer = window.setTimeout(() => {
      hasAutoSelectedRef.current = true;
      loadTestimonial(first);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [isMobileReady, isMobile, loading, selection, testimonials, loadTestimonial]);

  const handleSelect = useCallback(
    async (testimonial: Testimonial) => {
      if (selectedId === testimonial.id) {
        setMobileChatOpen(true);
        return;
      }
      if (!(await confirmDiscard())) return;
      loadTestimonial(testimonial);
    },
    [confirmDiscard, loadTestimonial, selectedId]
  );

  const handleSelectDraft = useCallback(() => {
    setMobileChatOpen(true);
  }, []);

  const handleOpenNewContact = useCallback(() => {
    setNewContactOpen(true);
  }, []);

  const handleCreateDraft = useCallback(
    async (name: string) => {
      if (!(await confirmDiscard())) return;
      const nextDraft = { ...createEmptyDraft(), name };
      setSelection({ kind: 'new' });
      setDraft(nextDraft);
      setBaseline(null);
      setValidationError(null);
      setMobileChatOpen(true);
      setNewContactOpen(false);
      dismissToIdle();
    },
    [confirmDiscard, dismissToIdle]
  );

  const handleBack = useCallback(async () => {
    if (!(await confirmDiscard())) return;
    closeEditor();
  }, [closeEditor, confirmDiscard]);

  const handleDraftChange = useCallback(
    (updater: (previous: DraftTestimonial) => DraftTestimonial) => {
      setDraft((previous) => (previous ? updater(previous) : previous));
      setValidationError(null);
    },
    []
  );

  const handleGenerateAI = useCallback(
    async (topic: string, count: number): Promise<boolean> => {
      const current = draftRef.current;
      if (!current) return false;
      const data = await generateAITestimonial(topic, count);
      if (!data) return false;

      const generatedMessages: ChatHistoryMessage[] = Array.isArray(data.messages)
        ? (data.messages as AiMessagePayload[]).map((raw) =>
            normalizeMessage({
              id: createMessageId(),
              text: typeof raw.text === 'string' ? raw.text : '',
              isMe: raw.isMe === true,
              time:
                typeof raw.time === 'string' && raw.time.trim()
                  ? raw.time
                  : formatMessageTime(),
              type: raw.type || 'text',
            })
          )
        : [];

      if (generatedMessages.length === 0) {
        showError('AI tidak mengembalikan pesan. Coba topik lain.');
        return false;
      }

      setDraft((previous) => {
        if (!previous) return previous;
        return {
          ...previous,
          name: previous.name.trim() ? previous.name : data.name || previous.name,
          notificationText: previous.notificationText.trim()
            ? previous.notificationText
            : data.notificationText || previous.notificationText,
          messages: [...previous.messages, ...generatedMessages],
        };
      });
      setValidationError(null);
      return true;
    },
    [generateAITestimonial, showError]
  );

  const handleRemoveMessage = useCallback(
    async (message: ChatHistoryMessage): Promise<boolean> => {
      if (message.type === 'image' && message.imageSrc) {
        const storagePath = extractStoragePath(message.imageSrc);
        if (storagePath) {
          const ok = await confirm({
            title: 'Hapus pesan dan file gambar?',
            message:
              'File gambar asli akan dihapus permanen dari Storage dan pesan dikeluarkan dari percakapan. Tindakan ini tidak bisa dibatalkan.',
            confirmText: 'Hapus Permanen',
            cancelText: 'Batal',
            tone: 'danger',
          });
          if (!ok) return false;

          try {
            const response = await fetch(
              `/api/admin/upload?path=${encodeURIComponent(storagePath)}`,
              {
                method: 'DELETE',
                credentials: 'include',
                headers: {
                  'x-csrf-token': getWritableCsrfToken(csrfToken),
                },
              }
            );
            if (!response.ok) {
              showError('Gagal menghapus file gambar. Pesan belum dihapus.');
              return false;
            }
          } catch {
            showError('Gagal menghapus file gambar. Pesan belum dihapus.');
            return false;
          }
        }
      }

      setDraft((previous) =>
        previous
          ? {
              ...previous,
              messages: previous.messages.filter((item) => item.id !== message.id),
            }
          : previous
      );
      setValidationError(null);
      return true;
    },
    [confirm, csrfToken, showError]
  );

  const handleSave = useCallback(async () => {
    const current = draftRef.current;
    if (!current) return;
    const normalized = normalizeDraftForSave(current);
    const invalid = validateDraftForSave(normalized);
    if (invalid) {
      setValidationError(invalid);
      if (status === 'idle' || status === 'saved') markDirty();
      return;
    }
    setValidationError(null);

    if (selection?.kind === 'new') {
      await runSave(async () => {
        const created = await createTestimonial(normalized);
        if (!created) {
          return { ok: false, error: 'Gagal menyimpan kontak baru. Coba lagi.' };
        }
        const createdDraft = draftFromTestimonial(created);
        const createdBaseline = normalizeDraftForSave(createdDraft);
        setSelection({ kind: 'existing', id: created.id });
        setBaseline(createdBaseline);
        setDraft((previous) => {
          if (!previous) return createdDraft;
          return draftsEqual(normalizeDraftForSave(previous), normalized)
            ? createdDraft
            : previous;
        });
        setMobileChatOpen(true);
        return true;
      });
      return;
    }

    if (selection?.kind === 'existing') {
      const id = selection.id;
      await runSave(async () => {
        const saved = await updateTestimonial(id, normalized);
        if (!saved) {
          return { ok: false, error: 'Gagal menyimpan perubahan. Coba lagi.' };
        }
        setBaseline(normalized);
        return true;
      });
    }
  }, [createTestimonial, markDirty, runSave, selection, status, updateTestimonial]);

  const handleDeleteCurrent = useCallback(async () => {
    if (!selection) return;

    if (selection.kind === 'new') {
      const ok = await confirm({
        title: 'Buang draf kontak?',
        message: 'Draf kontak baru yang belum disimpan akan hilang dari daftar.',
        confirmText: 'Buang Draf',
        cancelText: 'Batal',
        tone: 'danger',
      });
      if (!ok) return;
      closeEditor();
      return;
    }

    const next = testimonials.find((item) => item.id !== selection.id) || null;
    const deleted = await deleteTestimonial(selection.id);
    if (!deleted) return;

    setInfoOpen(false);
    setPreviewOpen(false);
    setSelection(null);
    setDraft(null);
    setBaseline(null);
    setValidationError(null);
    setMobileChatOpen(false);
    dismissToIdle();
    if (next && !isMobile) loadTestimonial(next);
  }, [
    closeEditor,
    confirm,
    deleteTestimonial,
    dismissToIdle,
    isMobile,
    loadTestimonial,
    selection,
    testimonials,
  ]);

  const handleDuplicate = useCallback(async () => {
    const current = draftRef.current;
    if (!current) return;

    if (draftDirty) {
      const ok = await confirm({
        title: 'Duplikat dari draf saat ini?',
        message:
          'Salinan dibuat dari isi yang tampil sekarang. Perubahan yang belum disimpan pada kontak asal tidak ikut tersimpan di sana.',
        confirmText: 'Buat Salinan',
        cancelText: 'Batal',
        tone: 'warning',
      });
      if (!ok) return;
    }

    const baseName = current.name.trim() || 'Kontak';
    const copyName = `${baseName.slice(0, Math.max(1, 120 - DUPLICATE_SUFFIX.length))}${DUPLICATE_SUFFIX}`;
    const nextDraft: DraftTestimonial = {
      ...cloneDraft(current),
      name: copyName,
    };
    setSelection({ kind: 'new' });
    setDraft(nextDraft);
    setBaseline(null);
    setValidationError(null);
    setMobileChatOpen(true);
    setInfoOpen(false);
    setPreviewOpen(false);
    dismissToIdle();
    showInfo('Salinan dibuat sebagai draf baru. Tekan Simpan untuk menyimpannya.');
  }, [confirm, dismissToIdle, draftDirty, showInfo]);

  const handleRetryLoad = useCallback(() => {
    void refresh();
  }, [refresh]);

  if (authLoading) {
    return (
      <div ref={rootRef} className="wsw-root">
        <div className="wsw-gate">
          <AdminLoading size="page" />
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div ref={rootRef} className="wsw-root">
        <div className="wsw-gate">
          <span className="wsw-gate-icon" aria-hidden="true">
            <MessageSquare size={22} />
          </span>
          <h2 className="wsw-gate-title">Akses terbatas</h2>
          <p className="wsw-gate-desc">
            Masuk ke Workspace terlebih dahulu untuk mengelola chat dan kutipan testimoni.
          </p>
          <a href="/workspace/login" className="wsw-btn wsw-btn-primary">
            Login sekarang
          </a>
        </div>
      </div>
    );
  }

  const listDraft = draft ?? createEmptyDraft();
  const chatOpen = isMobile ? mobileChatOpen && Boolean(draft) : Boolean(draft);

  return (
    <div
      ref={rootRef}
      className="wsw-root"
      data-mobile={isMobile ? 'true' : 'false'}
      data-chat-open={chatOpen ? 'true' : 'false'}
    >
      <ContactList
        testimonials={testimonials}
        selectedId={selectedId}
        isDraftNew={isNewSelection}
        draft={listDraft}
        draftDirty={draftDirty}
        search={search}
        onSearchChange={setSearch}
        filter={filter}
        onFilterChange={setFilter}
        loading={loading}
        error={error}
        onRetry={handleRetryLoad}
        onSelect={(testimonial) => {
          void handleSelect(testimonial);
        }}
        onSelectDraft={handleSelectDraft}
        onNew={handleOpenNewContact}
      />

      <ChatPane
        draft={draft}
        projects={projects}
        isMobile={isMobile}
        status={status}
        errorMessage={errorMessage}
        validationError={validationError}
        isAiGenerating={isAiGenerating}
        onDraftChange={handleDraftChange}
        onSave={() => {
          void handleSave();
        }}
        onBack={() => {
          void handleBack();
        }}
        onOpenInfo={() => setInfoOpen(true)}
        onPreview={() => setPreviewOpen(true)}
        onDuplicate={() => {
          void handleDuplicate();
        }}
        onDelete={() => {
          void handleDeleteCurrent();
        }}
        onGenerateAI={handleGenerateAI}
        onRemoveMessage={handleRemoveMessage}
      />

      <InfoSheet
        open={infoOpen && Boolean(draft)}
        draft={draft}
        isNew={isNewSelection}
        projects={projects}
        onClose={() => setInfoOpen(false)}
        onChange={handleDraftChange}
        onDelete={() => {
          void handleDeleteCurrent();
        }}
      />

      <PreviewOverlay
        open={previewOpen && Boolean(draft)}
        draft={draft}
        projects={projects}
        onClose={() => setPreviewOpen(false)}
      />

      <NewContactSheet
        open={newContactOpen}
        onClose={() => setNewContactOpen(false)}
        onCreate={(name) => {
          void handleCreateDraft(name);
        }}
      />
    </div>
  );
}
