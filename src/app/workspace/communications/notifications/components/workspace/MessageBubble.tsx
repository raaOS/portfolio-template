'use client';

import { CheckCheck, Pencil, Trash2 } from 'lucide-react';
import type { ChatHistoryMessage } from '@/types/testimonial';
import type { Project } from '@/types/projects';
import { findProject } from './types';
import MediaPreview from './MediaPreview';

interface MessageBubbleProps {
  message: ChatHistoryMessage;
  projects: Project[];
  interactive?: boolean;
  onEdit?: () => void;
  onDelete?: () => void;
}

function bubbleSummary(message: ChatHistoryMessage): string {
  const text = (message.text || '').trim();
  if (text) return text;
  if (message.type === 'image') return 'Gambar';
  if (message.type === 'project') return 'Link project';
  return 'Pesan kosong';
}

export default function MessageBubble({
  message,
  projects,
  interactive = false,
  onEdit,
  onDelete,
}: MessageBubbleProps) {
  const isMe = message.isMe === true;
  const project = message.type === 'project' ? findProject(projects, message.projectId) : null;
  const hasImage = message.type === 'image' && Boolean(message.imageSrc);
  const hasProject = message.type === 'project';
  const text = message.text || '';

  const content = (
    <>
      {hasImage ? (
        <span className="wsw-bubble-media">
          <MediaPreview
            src={message.imageSrc}
            alt={text.trim() || 'Gambar dalam percakapan'}
            fallbackLabel="Gambar tidak tersedia"
          />
        </span>
      ) : null}

      {hasProject ? (
        <span className="wsw-project-card">
          {project ? (
            <>
              <span className="wsw-project-cover">
                <MediaPreview
                  src={project.cover}
                  alt={`Cover project ${project.title}`}
                  fallbackLabel="Cover project tidak tersedia"
                  fallbackIcon="project"
                />
              </span>
              <span className="wsw-project-meta">
                <span className="wsw-project-title">{project.title}</span>
                {project.client ? (
                  <span className="wsw-project-client">{project.client}</span>
                ) : null}
              </span>
            </>
          ) : (
            <span className="wsw-project-missing">Project belum dipilih</span>
          )}
        </span>
      ) : null}

      {text.trim() ? <span className="wsw-bubble-text">{text}</span> : null}

      <span className="wsw-bubble-foot">
        <time>{message.time || '--:--'}</time>
        {isMe ? (
          <span className="wsw-checks" aria-label="Terkirim">
            <CheckCheck size={15} strokeWidth={1.75} aria-hidden="true" />
          </span>
        ) : null}
      </span>
    </>
  );

  if (!interactive) {
    return (
      <div className="wsw-msg-row" data-me={isMe}>
        <div className="wsw-bubble-wrap">
          <span className="wsw-bubble" data-me={isMe}>
            {content}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="wsw-msg-row" data-me={isMe}>
      <div className="wsw-bubble-wrap">
        <button
          type="button"
          className="wsw-bubble"
          data-me={isMe}
          aria-label={`Edit pesan ${isMe ? 'Saya' : 'kontak'}: ${bubbleSummary(message)}`}
          onClick={onEdit}
          onContextMenu={(event) => {
            event.preventDefault();
            onEdit?.();
          }}
        >
          {content}
        </button>
        <span className="wsw-bubble-actions">
          <button
            type="button"
            className="wsw-bubble-action"
            aria-label="Edit pesan"
            title="Edit pesan"
            onClick={onEdit}
          >
            <Pencil size={13} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="wsw-bubble-action"
            data-danger="true"
            aria-label="Hapus pesan"
            title="Hapus pesan"
            onClick={(event) => {
              event.stopPropagation();
              onDelete?.();
            }}
          >
            <Trash2 size={13} aria-hidden="true" />
          </button>
        </span>
      </div>
    </div>
  );
}
