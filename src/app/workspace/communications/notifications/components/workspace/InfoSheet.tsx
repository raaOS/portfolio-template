'use client';

import { useId } from 'react';
import { Trash2, X } from 'lucide-react';
import type { Project } from '@/types/projects';
import type { DraftTestimonial } from './types';
import WorkspaceOverlay from './Overlay';

interface InfoSheetProps {
  open: boolean;
  draft: DraftTestimonial | null;
  isNew: boolean;
  projects: Project[];
  onClose: () => void;
  onChange: (updater: (draft: DraftTestimonial) => DraftTestimonial) => void;
  onDelete: () => void;
}

const QUOTE_MAX = 280;

/**
 * Info kontak: full-screen sheet di ponsel, drawer kanan di desktop.
 * Semua perubahan hanya mengubah draf sampai tombol Simpan ditekan.
 */
export default function InfoSheet({
  open,
  draft,
  isNew,
  projects,
  onClose,
  onChange,
  onDelete,
}: InfoSheetProps) {
  const baseId = useId();
  const titleId = `${baseId}-title`;
  const nameId = `${baseId}-name`;
  const quoteId = `${baseId}-quote`;
  const projectIdSelect = `${baseId}-project`;

  if (!draft) return null;

  const quoteLength = draft.notificationText.length;
  const hasOrphanProject =
    Boolean(draft.projectId) &&
    !projects.some(
      (project) => project.id === draft.projectId || project.slug === draft.projectId
    );

  return (
    <WorkspaceOverlay
      open={open}
      onClose={onClose}
      align="info"
      ariaLabelledBy={titleId}
      panelClassName="wsw-info-panel"
    >
      <header className="wsw-sheet-head">
        <h2 id={titleId} className="wsw-sheet-title">
          Info kontak
        </h2>
        <button
          type="button"
          className="wsw-sheet-close"
          aria-label="Tutup info kontak"
          onClick={onClose}
        >
          <X size={18} aria-hidden="true" />
        </button>
      </header>

      <div className="wsw-sheet-body">
        <div className="wsw-form">
          <div className="wsw-field">
            <label className="wsw-label" htmlFor={nameId}>
              Nama Kontak
            </label>
            <input
              id={nameId}
              type="text"
              className="wsw-input"
              value={draft.name}
              maxLength={120}
              autoComplete="off"
              placeholder="Contoh: Budi Santoso"
              onChange={(event) => {
                const nextName = event.target.value;
                onChange((previous) => ({ ...previous, name: nextName }));
              }}
            />
          </div>

          <div className="wsw-switch-row">
            <span className="wsw-switch-text">
              <span className="wsw-switch-title" id={`${baseId}-status`}>
                {draft.isActive ? 'Aktif tampil' : 'Disimpan sebagai draf'}
              </span>
              <span className="wsw-hint">
                {draft.isActive
                  ? 'Kontak tampil di bagian testimoni situs publik.'
                  : 'Kontak belum tampil di situs publik sampai diaktifkan.'}
              </span>
            </span>
            <button
              type="button"
              role="switch"
              className="wsw-switch"
              aria-checked={draft.isActive}
              aria-labelledby={`${baseId}-status`}
              onClick={() =>
                onChange((previous) => ({ ...previous, isActive: !previous.isActive }))
              }
            >
              <span className="wsw-switch-knob" aria-hidden="true" />
            </button>
          </div>

          <div className="wsw-field">
            <div className="wsw-field-head">
              <label className="wsw-label" htmlFor={quoteId}>
                Kutipan Testimoni
              </label>
              <span className="wsw-counter" data-warn={quoteLength >= QUOTE_MAX ? 'true' : 'false'}>
                {quoteLength}/{QUOTE_MAX}
              </span>
            </div>
            <textarea
              id={quoteId}
              className="wsw-textarea"
              value={draft.notificationText}
              rows={4}
              maxLength={QUOTE_MAX}
              placeholder="Tulis satu kalimat inti kepuasan klien…"
              onChange={(event) => {
                const nextQuote = event.target.value;
                onChange((previous) => ({ ...previous, notificationText: nextQuote }));
              }}
            />
            <p className="wsw-hint">
              Kutipan tampil di kartu testimoni. Teks ini terpisah dari gelembung chat.
            </p>
          </div>

          <div className="wsw-field">
            <label className="wsw-label" htmlFor={projectIdSelect}>
              Link Project (opsional)
            </label>
            <select
              id={projectIdSelect}
              className="wsw-select"
              value={draft.projectId || ''}
              onChange={(event) => {
                const nextProject = event.target.value;
                onChange((previous) => ({ ...previous, projectId: nextProject }));
              }}
            >
              <option value="">Tanpa project</option>
              {hasOrphanProject ? (
                <option value={draft.projectId}>Project tidak ditemukan</option>
              ) : null}
              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.title}
                  {project.client ? ` — ${project.client}` : ''}
                </option>
              ))}
            </select>
            <p className="wsw-hint">
              Project ini menjadi rujukan kartu di kartu testimoni dan dapat dipakai gelembung
              Link Project.
            </p>
          </div>

          <div className="wsw-info-danger">
            <button type="button" className="wsw-btn-danger" onClick={onDelete}>
              <Trash2 size={15} aria-hidden="true" />
              {isNew ? 'Buang draf kontak' : 'Hapus kontak'}
            </button>
            <p className="wsw-hint">
              {isNew
                ? 'Draf yang belum disimpan akan hilang dari daftar.'
                : 'Kontak, riwayat chat, dan kutipannya akan dihapus permanen dari database.'}
            </p>
          </div>
        </div>
      </div>
    </WorkspaceOverlay>
  );
}
