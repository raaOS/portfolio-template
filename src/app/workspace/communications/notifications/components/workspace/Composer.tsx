'use client';

import { useEffect, useRef, type KeyboardEvent } from 'react';
import { ArrowLeftRight, ArrowUp, Plus } from 'lucide-react';

export type ComposerSide = 'me' | 'other';

interface ComposerProps {
  value: string;
  onChange: (value: string) => void;
  side: ComposerSide;
  onToggleSide: () => void;
  onSend: () => void;
  onOpenAdd: () => void;
  isMobile: boolean;
  disabled?: boolean;
}

/**
 * Composer satu tangan ala WhatsApp: `[+] [Saya ⇄ Kontak] [textarea] [↑]`.
 * Sisi pengirim menempel setelah kirim; warna tombol mengikuti warna bubble.
 */
export default function Composer({
  value,
  onChange,
  side,
  onToggleSide,
  onSend,
  onOpenAdd,
  isMobile,
  disabled = false,
}: ComposerProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const canSend = value.trim().length > 0 && !disabled;

  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    textarea.style.height = 'auto';
    const nextHeight = Math.min(120, Math.max(44, textarea.scrollHeight));
    textarea.style.height = `${nextHeight}px`;
  }, [value]);

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !isMobile) {
      event.preventDefault();
      if (canSend) onSend();
    }
  };

  return (
    <div className="wsw-composer-wrap">
      <div className="wsw-composer">
        <button
          type="button"
          className="wsw-composer-btn"
          aria-label="Tambah gambar, link project, atau generate dengan AI"
          title="Tambah konten"
          onClick={onOpenAdd}
          disabled={disabled}
        >
          <Plus size={22} aria-hidden="true" />
        </button>

        <button
          type="button"
          className="wsw-side-toggle"
          data-side={side}
          onClick={onToggleSide}
          aria-label={`Pesan berikutnya dikirim sebagai ${side === 'me' ? 'Saya' : 'Kontak'}. Ketuk untuk mengganti pengirim.`}
          title={`Pengirim: ${side === 'me' ? 'Saya' : 'Kontak'} (ketuk untuk ganti)`}
        >
          <span aria-hidden="true" className="wsw-side-toggle-text">
            {side === 'me' ? 'Saya' : 'Kontak'}
          </span>
          <ArrowLeftRight size={13} aria-hidden="true" />
        </button>

        <textarea
          ref={textareaRef}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={handleKeyDown}
          rows={1}
          maxLength={5000}
          disabled={disabled}
          placeholder={side === 'me' ? 'Tulis pesan sebagai Saya…' : 'Tulis balasan kontak…'}
          aria-label="Tulis pesan"
          className="wsw-composer-input"
        />

        <button
          type="button"
          className="wsw-send"
          disabled={!canSend}
          onClick={onSend}
          aria-label="Kirim pesan"
          title="Kirim pesan"
        >
          <ArrowUp size={20} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
