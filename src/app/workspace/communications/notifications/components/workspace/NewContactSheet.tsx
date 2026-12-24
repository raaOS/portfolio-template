'use client';

import { useId, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import WorkspaceOverlay from './Overlay';

interface NewContactSheetProps {
  open: boolean;
  onClose: () => void;
  onCreate: (name: string) => void;
}

/**
 * Bottom sheet pendek untuk membuat kontak baru: cukup Nama → "Mulai Chat".
 * Detail lain (kutipan, status, project) diisi lewat Info kontak.
 */
export default function NewContactSheet({ open, onClose, onCreate }: NewContactSheetProps) {
  if (!open) return null;
  return <NewContactSheetContent onClose={onClose} onCreate={onCreate} />;
}

function NewContactSheetContent({
  onClose,
  onCreate,
}: Pick<NewContactSheetProps, 'onClose' | 'onCreate'>) {
  const titleId = useId();
  const nameId = useId();
  const [name, setName] = useState('');

  const trimmed = name.trim();

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!trimmed) return;
    onCreate(trimmed.slice(0, 120));
  };

  return (
    <WorkspaceOverlay
      open
      onClose={onClose}
      align="sheet"
      ariaLabelledBy={titleId}
      panelClassName="wsw-new-panel"
    >
      <header className="wsw-sheet-head">
        <h2 id={titleId} className="wsw-sheet-title">
          Kontak baru
        </h2>
        <button
          type="button"
          className="wsw-sheet-close"
          aria-label="Tutup kontak baru"
          onClick={onClose}
        >
          <X size={18} aria-hidden="true" />
        </button>
      </header>

      <form className="wsw-new-form" onSubmit={handleSubmit}>
        <div className="wsw-sheet-body">
          <div className="wsw-field">
            <label className="wsw-label" htmlFor={nameId}>
              Nama Kontak
            </label>
            <input
              id={nameId}
              type="text"
              className="wsw-input"
              value={name}
              maxLength={120}
              autoComplete="off"
              autoFocus
              placeholder="Contoh: Budi Santoso"
              onChange={(event) => setName(event.target.value)}
            />
            <p className="wsw-hint">
              Setelah masuk ke chat, lengkapi kutipan, status, dan project lewat Info kontak.
            </p>
          </div>
        </div>

        <div className="wsw-sheet-foot">
          <button
            type="submit"
            className="wsw-btn wsw-btn-primary wsw-btn-block"
            disabled={!trimmed}
          >
            Mulai Chat
          </button>
        </div>
      </form>
    </WorkspaceOverlay>
  );
}
