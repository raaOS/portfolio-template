'use client';

import { useEffect, useId, useRef, useState } from 'react';
import {
  ChevronLeft,
  Copy,
  Eye,
  Loader2,
  MoreHorizontal,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import type { ChatHistoryMessage } from '@/types/testimonial';
import type { Project } from '@/types/projects';
import type { SaveBarStatus } from '@/lib/admin/saveFeedback';
import SmoothActionMenu from '@/components/ui/SmoothActionMenu';
import MessageBubble from './MessageBubble';
import Composer, { type ComposerSide } from './Composer';
import WorkspaceOverlay from './Overlay';
import AddSheet from './AddSheet';
import BubbleEditSheet from './BubbleEditSheet';
import {
  avatarStyleForName,
  createMessageId,
  formatMessageTime,
  initialsForName,
  type DraftTestimonial,
} from './types';

interface ChatPaneProps {
  draft: DraftTestimonial | null;
  projects: Project[];
  isMobile: boolean;
  status: SaveBarStatus;
  errorMessage: string | null;
  validationError: string | null;
  isAiGenerating: boolean;
  onDraftChange: (updater: (draft: DraftTestimonial) => DraftTestimonial) => void;
  onSave: () => void;
  onBack: () => void;
  onOpenInfo: () => void;
  onPreview: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onGenerateAI: (topic: string, count: number) => Promise<boolean>;
  onRemoveMessage: (message: ChatHistoryMessage) => Promise<boolean>;
}

export default function ChatPane({
  draft,
  projects,
  isMobile,
  status,
  errorMessage,
  validationError,
  isAiGenerating,
  onDraftChange,
  onSave,
  onBack,
  onOpenInfo,
  onPreview,
  onDuplicate,
  onDelete,
  onGenerateAI,
  onRemoveMessage,
}: ChatPaneProps) {
  const actionTitleId = useId();
  const [text, setText] = useState('');
  const [side, setSide] = useState<ComposerSide>('me');
  const [addOpen, setAddOpen] = useState(false);
  const [editMessageId, setEditMessageId] = useState<number | null>(null);
  const [actionsOpen, setActionsOpen] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const messages = draft?.messages ?? [];
  const messagesKey = draft?.messages; // identity berubah saat daftar pesan berubah / kontak berganti

  useEffect(() => {
    const node = scrollRef.current;
    if (!node) return;
    const frame = window.requestAnimationFrame(() => {
      node.scrollTop = node.scrollHeight;
    });
    return () => window.cancelAnimationFrame(frame);
  }, [messagesKey]);

  if (!draft) {
    return (
      <div className="wsw-chat-empty">
        <span className="wsw-chat-empty-icon" aria-hidden="true">
          <MoreHorizontal size={22} />
        </span>
        <p className="wsw-chat-empty-title">Pilih kontak untuk mulai mengobrol</p>
        <p className="wsw-chat-empty-desc">
          Atau tambahkan kontak baru dari daftar di sebelah kiri untuk menyusun testimoni baru.
        </p>
      </div>
    );
  }

  const displayName = draft.name.trim() || 'Kontak baru';
  const editingMessage =
    editMessageId === null
      ? null
      : messages.find((message) => message.id === editMessageId) || null;
  const showBar = Boolean(validationError) || status !== 'idle';
  const barStatus = validationError ? 'error' : status;

  const addMessage = (partial: Omit<ChatHistoryMessage, 'id' | 'time'>) => {
    const newMessage: ChatHistoryMessage = {
      ...partial,
      id: createMessageId(),
      time: formatMessageTime(),
    };
    onDraftChange((previous) => ({
      ...previous,
      messages: [...previous.messages, newMessage],
    }));
  };

  const handleSend = () => {
    const clean = text.trim();
    if (!clean) return;
    addMessage({ text: clean, isMe: side === 'me', type: 'text' });
    setText('');
  };

  const handleAddImage = (url: string) => {
    addMessage({ text: '', isMe: side === 'me', type: 'image', imageSrc: url });
  };

  const handleAddProject = (projectId: string, caption: string) => {
    addMessage({
      text: caption || 'Ini hasil projectnya',
      isMe: side === 'me',
      type: 'project',
      projectId,
    });
  };

  const handleUpdateMessage = (updated: ChatHistoryMessage) => {
    onDraftChange((previous) => ({
      ...previous,
      messages: previous.messages.map((message) =>
        message.id === updated.id ? updated : message
      ),
    }));
  };

  const actionItems = [
    {
      id: 'preview',
      label: 'Pratinjau',
      icon: <Eye size={15} aria-hidden="true" />,
      onSelect: onPreview,
    },
    {
      id: 'duplicate',
      label: 'Duplikat',
      icon: <Copy size={15} aria-hidden="true" />,
      onSelect: onDuplicate,
    },
    {
      id: 'delete',
      label: 'Hapus',
      icon: <Trash2 size={15} aria-hidden="true" />,
      onSelect: onDelete,
    },
  ];

  let barText = 'Perubahan belum disimpan';
  if (validationError) {
    barText = validationError;
  } else if (status === 'saving') {
    barText = 'Menyimpan perubahan…';
  } else if (status === 'saved') {
    barText = 'Perubahan tersimpan.';
  } else if (status === 'error') {
    barText = errorMessage || 'Gagal menyimpan perubahan. Coba lagi.';
  }

  return (
    <div className="wsw-chat">
      <header className="wsw-chat-head">
        {isMobile ? (
          <button
            type="button"
            className="wsw-icon-btn"
            aria-label="Kembali ke daftar kontak"
            onClick={onBack}
          >
            <ChevronLeft size={21} aria-hidden="true" />
          </button>
        ) : null}

        <button
          type="button"
          className="wsw-chat-identity"
          aria-label={`Buka info kontak ${displayName}`}
          title="Info kontak"
          onClick={onOpenInfo}
        >
          <span
            className="wsw-avatar"
            style={avatarStyleForName(displayName)}
            aria-hidden="true"
          >
            {initialsForName(displayName)}
          </span>
          <span className="wsw-chat-id-text">
            <span className="wsw-chat-name">{displayName}</span>
            <span className="wsw-chat-sub">
              {draft.isActive ? 'Aktif' : 'Draf'} · Ketuk untuk info
            </span>
          </span>
        </button>

        <div className="wsw-chat-head-actions">
          {isMobile ? (
            <button
              type="button"
              className="wsw-icon-btn"
              aria-label="Aksi kontak"
              aria-haspopup="dialog"
              onClick={() => setActionsOpen(true)}
            >
              <MoreHorizontal size={20} aria-hidden="true" />
            </button>
          ) : (
            <SmoothActionMenu
              ariaLabel="Aksi kontak"
              title="Aksi kontak"
              icon={<MoreHorizontal size={18} aria-hidden="true" />}
              items={actionItems}
              align="right"
              triggerClassName="wsw-icon-btn"
            />
          )}
        </div>
      </header>

      <div ref={scrollRef} className="wsw-chat-scroll" tabIndex={-1}>
        <div className="wsw-chat-scroll-inner">
          {messages.length === 0 ? (
            <p className="wsw-chat-empty-thread">
              Belum ada pesan. Pilih pengirim di kolom bawah lalu ketuk ↑ untuk mengirim pesan
              pertama, atau tekan + untuk menambah gambar, link project, atau generate AI.
            </p>
          ) : (
            messages.map((message) => (
              <MessageBubble
                key={message.id}
                message={message}
                projects={projects}
                interactive
                onEdit={() => setEditMessageId(message.id)}
                onDelete={() => {
                  void onRemoveMessage(message);
                }}
              />
            ))
          )}
        </div>
      </div>

      {showBar ? (
        <div
          className="wsw-dirty-bar"
          data-status={barStatus}
          role="status"
          aria-live="polite"
        >
          <div className="wsw-dirty-info">
            <span className="wsw-dirty-dot" aria-hidden="true" />
            <span className="wsw-dirty-text">{barText}</span>
            {validationError ? (
              <span className="wsw-dirty-message">Buka Info kontak untuk melengkapi.</span>
            ) : null}
          </div>
          {status === 'saved' && !validationError ? null : status === 'saving' ? (
            <button type="button" className="wsw-dirty-save" disabled>
              <Loader2 size={14} className="wsw-spin" aria-hidden="true" />
              Menyimpan…
            </button>
          ) : status === 'error' && !validationError ? (
            <button type="button" className="wsw-dirty-save" onClick={onSave}>
              Coba Lagi
            </button>
          ) : (
            <button type="button" className="wsw-dirty-save" onClick={onSave}>
              <Save size={14} aria-hidden="true" />
              Simpan
            </button>
          )}
        </div>
      ) : null}

      <Composer
        value={text}
        onChange={setText}
        side={side}
        onToggleSide={() => setSide((previous) => (previous === 'me' ? 'other' : 'me'))}
        onSend={handleSend}
        onOpenAdd={() => setAddOpen(true)}
        isMobile={isMobile}
      />

      <AddSheet
        open={addOpen}
        onClose={() => setAddOpen(false)}
        projects={projects}
        defaultProjectId={draft.projectId}
        isAiGenerating={isAiGenerating}
        onAddImage={handleAddImage}
        onAddProject={handleAddProject}
        onGenerateAI={onGenerateAI}
      />

      <BubbleEditSheet
        open={Boolean(editingMessage)}
        message={editingMessage}
        projects={projects}
        onClose={() => setEditMessageId(null)}
        onSave={handleUpdateMessage}
        onRemove={onRemoveMessage}
      />

      <WorkspaceOverlay
        open={actionsOpen}
        onClose={() => setActionsOpen(false)}
        align="sheet"
        ariaLabelledBy={actionTitleId}
        panelClassName="wsw-actions-panel"
      >
        <header className="wsw-sheet-head">
          <h2 id={actionTitleId} className="wsw-sheet-title">
            Aksi kontak
          </h2>
          <button
            type="button"
            className="wsw-sheet-close"
            aria-label="Tutup aksi kontak"
            onClick={() => setActionsOpen(false)}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </header>
        <div className="wsw-sheet-body wsw-sheet-body-flush">
          <div className="wsw-action-list">
            <button
              type="button"
              className="wsw-action-item"
              onClick={() => {
                setActionsOpen(false);
                onPreview();
              }}
            >
              <Eye aria-hidden="true" />
              <span className="wsw-action-item-text">
                <span className="wsw-action-item-title">Pratinjau</span>
                <span className="wsw-action-item-desc">
                  Lihat tampilan WhatsApp dan kutipan publik.
                </span>
              </span>
            </button>
            <button
              type="button"
              className="wsw-action-item"
              onClick={() => {
                setActionsOpen(false);
                onDuplicate();
              }}
            >
              <Copy aria-hidden="true" />
              <span className="wsw-action-item-text">
                <span className="wsw-action-item-title">Duplikat</span>
                <span className="wsw-action-item-desc">
                  Salin kontak dan percakapan sebagai draf baru.
                </span>
              </span>
            </button>
            <div className="wsw-action-sep" aria-hidden="true" />
            <button
              type="button"
              className="wsw-action-item"
              data-danger="true"
              onClick={() => {
                setActionsOpen(false);
                onDelete();
              }}
            >
              <Trash2 aria-hidden="true" />
              <span className="wsw-action-item-text">
                <span className="wsw-action-item-title">Hapus</span>
                <span className="wsw-action-item-desc">
                  Hapus kontak beserta riwayat chat dan kutipannya.
                </span>
              </span>
            </button>
          </div>
        </div>
      </WorkspaceOverlay>
    </div>
  );
}
