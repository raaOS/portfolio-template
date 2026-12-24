'use client';

import { useId, useState } from 'react';
import { Trash2, X } from 'lucide-react';
import type { ChatHistoryMessage } from '@/types/testimonial';
import type { Project } from '@/types/projects';
import WorkspaceOverlay from './Overlay';
import MediaPreview from './MediaPreview';

interface BubbleEditSheetProps {
  open: boolean;
  message: ChatHistoryMessage | null;
  projects: Project[];
  onClose: () => void;
  onSave: (updated: ChatHistoryMessage) => void;
  onRemove: (message: ChatHistoryMessage) => Promise<boolean>;
}

function senderName(isMe: boolean): string {
  return isMe ? 'Saya' : 'Kontak';
}

/**
 * Bottom sheet edit gelembung: dibuka dengan mengetuk gelembung (atau aksi
 * pensil di desktop). Berisi teks, sisi pengirim, project (bila tipe project),
 * Simpan, dan Hapus.
 */
export default function BubbleEditSheet(props: BubbleEditSheetProps) {
  if (!props.open || !props.message) return null;
  return <BubbleEditSheetContent {...props} message={props.message} />;
}

function BubbleEditSheetContent({
  message,
  projects,
  onClose,
  onSave,
  onRemove,
}: BubbleEditSheetProps & { message: ChatHistoryMessage }) {
  const titleId = useId();
  const [text, setText] = useState(message.text || '');
  const [isMe, setIsMe] = useState(message.isMe === true);
  const [projectId, setProjectId] = useState(message.projectId || '');
  const [isRemoving, setIsRemoving] = useState(false);

  const type = message.type || 'text';
  const hasImage = type === 'image' && Boolean(message.imageSrc);
  const hasProject = type === 'project';

  const handleSave = () => {
    const updated: ChatHistoryMessage = {
      ...message,
      type,
      text,
      isMe,
    };
    if (hasProject) updated.projectId = projectId.trim();
    onSave(updated);
    onClose();
  };

  const handleRemove = async () => {
    if (isRemoving) return;
    setIsRemoving(true);
    try {
      const removed = await onRemove(message);
      if (removed) onClose();
    } finally {
      setIsRemoving(false);
    }
  };

  return (
    <WorkspaceOverlay
      open
      onClose={onClose}
      align="sheet"
      ariaLabelledBy={titleId}
      panelClassName="wsw-edit-panel"
    >
      <header className="wsw-sheet-head">
        <div>
          <h2 id={titleId} className="wsw-sheet-title">
            Edit pesan
          </h2>
        </div>
        <button
          type="button"
          className="wsw-sheet-close"
          aria-label="Tutup edit pesan"
          onClick={onClose}
        >
          <X size={18} aria-hidden="true" />
        </button>
      </header>

      <div className="wsw-sheet-body">
        <div className="wsw-form">
          <div className="wsw-field">
            <label className="wsw-label" htmlFor="wsw-edit-side-toggle-label">
              Pengirim
            </label>
            <div
              className="wsw-seg"
              role="group"
              aria-labelledby="wsw-edit-side-toggle-label"
            >
              <button
                type="button"
                className="wsw-seg-btn"
                data-side="other"
                aria-pressed={!isMe}
                onClick={() => setIsMe(false)}
              >
                Kontak
              </button>
              <button
                type="button"
                className="wsw-seg-btn"
                data-side="me"
                aria-pressed={isMe}
                onClick={() => setIsMe(true)}
              >
                Saya
              </button>
            </div>
          </div>

          {hasImage ? (
            <div className="wsw-field">
              <span className="wsw-label">Gambar terlampir</span>
              <div className="wsw-edit-image">
                <MediaPreview
                  src={message.imageSrc}
                  alt={text.trim() || 'Gambar dalam percakapan'}
                  fallbackLabel="Gambar tidak tersedia"
                />
              </div>
            </div>
          ) : null}

          {hasProject ? (
            <div className="wsw-field">
              <label className="wsw-label" htmlFor="wsw-edit-project">
                Link project
              </label>
              <select
                id="wsw-edit-project"
                className="wsw-select"
                value={projectId}
                onChange={(event) => setProjectId(event.target.value)}
              >
                <option value="">Tanpa project</option>
                {projects.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.title}
                    {project.client ? ` — ${project.client}` : ''}
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          <div className="wsw-field">
            <label className="wsw-label" htmlFor="wsw-edit-text">
              Teks pesan
            </label>
            <textarea
              id="wsw-edit-text"
              className="wsw-textarea"
              value={text}
              rows={4}
              maxLength={5000}
              placeholder="Tulis isi pesan…"
              onChange={(event) => setText(event.target.value)}
              autoFocus
            />
            <p className="wsw-hint">Pesan akan tampil dari {senderName(isMe)}.</p>
          </div>
        </div>
      </div>

      <footer className="wsw-sheet-foot">
        <div className="wsw-edit-actions">
          <button
            type="button"
            className="wsw-btn-danger"
            onClick={handleRemove}
            disabled={isRemoving}
          >
            <Trash2 size={15} aria-hidden="true" />
            {isRemoving ? 'Menghapus…' : 'Hapus'}
          </button>
          <button type="button" className="wsw-btn wsw-btn-primary" onClick={handleSave}>
            Simpan pesan
          </button>
        </div>
      </footer>
    </WorkspaceOverlay>
  );
}
