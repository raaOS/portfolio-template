'use client';

import { useId, useState } from 'react';
import { FolderKanban, MessageSquareQuote, MessageSquareText, Quote, X } from 'lucide-react';
import type { Project } from '@/types/projects';
import type { DraftTestimonial } from './types';
import { avatarStyleForName, findProject, initialsForName } from './types';
import WorkspaceOverlay from './Overlay';
import MessageBubble from './MessageBubble';

type PreviewTab = 'whatsapp' | 'quote';

interface PreviewOverlayProps {
  open: boolean;
  draft: DraftTestimonial | null;
  projects: Project[];
  onClose: () => void;
}

/**
 * Pratinjau Penuh: simulasi gelembung WhatsApp dan kartu Kutipan Testimoni,
 * keduanya diturunkan dari draf yang sama (belum tentu tersimpan).
 */
export default function PreviewOverlay(props: PreviewOverlayProps) {
  if (!props.open || !props.draft) return null;
  return <PreviewOverlayContent {...props} draft={props.draft} />;
}

function PreviewOverlayContent({
  draft,
  projects,
  onClose,
}: PreviewOverlayProps & { draft: DraftTestimonial }) {
  const baseId = useId();
  const titleId = `${baseId}-preview-title`;
  const [tab, setTab] = useState<PreviewTab>('whatsapp');

  const displayName = draft.name.trim() || 'Kontak';
  const project = findProject(projects, draft.projectId);
  const quoteText = draft.notificationText.trim();
  const messages = draft.messages;

  return (
    <WorkspaceOverlay
      open
      onClose={onClose}
      align="preview"
      ariaLabelledBy={titleId}
      panelClassName="wsw-preview-panel"
    >
      <div className="wsw-preview">
        <header className="wsw-preview-head">
          <div className="wsw-preview-head-row">
            <h2 id={titleId} className="wsw-preview-title">
              Pratinjau Tampilan Publik
            </h2>
            <button
              type="button"
              className="wsw-sheet-close"
              aria-label="Tutup pratinjau"
              onClick={onClose}
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>

          <div
            className="wsw-seg"
            data-variant="tabs"
            role="group"
            aria-label="Pilih mode pratinjau"
          >
            <button
              type="button"
              className="wsw-seg-btn"
              aria-pressed={tab === 'whatsapp'}
              onClick={() => setTab('whatsapp')}
            >
              <MessageSquareText size={15} aria-hidden="true" />
              WhatsApp
            </button>
            <button
              type="button"
              className="wsw-seg-btn"
              aria-pressed={tab === 'quote'}
              onClick={() => setTab('quote')}
            >
              <MessageSquareQuote size={15} aria-hidden="true" />
              Kutipan
            </button>
          </div>
        </header>

        <div className="wsw-preview-body">
          {tab === 'whatsapp' ? (
            <>
              <div className="wsw-wa-stage">
                <div className="wsw-wa-stage-head">
                  <span
                    className="wsw-avatar"
                    style={avatarStyleForName(displayName)}
                    aria-hidden="true"
                  >
                    {initialsForName(displayName)}
                  </span>
                  <span>
                    <span className="wsw-wa-stage-name">{displayName}</span>
                    <span className="wsw-wa-stage-sub">Pratinjau percakapan</span>
                  </span>
                </div>
                <div className="wsw-wa-stage-scroll">
                  {messages.length > 0 ? (
                    <div className="wsw-chat-scroll-inner">
                      {messages.map((message) => (
                        <MessageBubble
                          key={message.id}
                          message={message}
                          projects={projects}
                          interactive={false}
                        />
                      ))}
                    </div>
                  ) : (
                    <p className="wsw-wa-stage-empty">
                      Belum ada pesan di percakapan ini. Tambahkan lewat kolom tulis di chat.
                    </p>
                  )}
                </div>
              </div>
              <p className="wsw-preview-note">
                Beginilah gelembung chat tampil untuk pengunjung situs.
                {!draft.isActive ? ' Kontak masih berstatus draf.' : ''}
              </p>
            </>
          ) : quoteText ? (
            <>
              <div className="wsw-quote-wrap">
                <div className="wsw-quote-card">
                  <span className="wsw-quote-mark" aria-hidden="true">
                    <Quote size={18} />
                  </span>
                  <p className="wsw-quote-text">“{quoteText}”</p>
                  <div className="wsw-quote-foot">
                    <span
                      className="wsw-avatar"
                      style={avatarStyleForName(displayName)}
                      aria-hidden="true"
                    >
                      {initialsForName(displayName)}
                    </span>
                    <span className="wsw-quote-meta">
                      <span className="wsw-quote-name">{displayName}</span>
                      {project ? (
                        <span className="wsw-quote-project">
                          <FolderKanban size={12} aria-hidden="true" />
                          {project.title}
                        </span>
                      ) : null}
                    </span>
                  </div>
                </div>
              </div>
              <p className="wsw-preview-note">
                Kutipan ini tampil di kartu testimoni situs publik.
                {!draft.isActive ? ' Kontak masih berstatus draf.' : ''}
              </p>
            </>
          ) : (
            <div className="wsw-quote-empty">
              <Quote size={26} aria-hidden="true" />
              <p className="wsw-quote-empty-title">Kutipan testimoni masih kosong</p>
              <p className="wsw-quote-empty-desc">
                Isi kolom Kutipan Testimoni di Info kontak agar kartu ini punya teks untuk
                ditampilkan.
              </p>
            </div>
          )}
        </div>

        <footer className="wsw-preview-foot">
          <button type="button" className="wsw-btn wsw-btn-primary wsw-btn-lg" onClick={onClose}>
            Tutup
          </button>
        </footer>
      </div>
    </WorkspaceOverlay>
  );
}
