import React, { useRef, useEffect } from 'react';
import {
  AdminNoteToolbar,
  DEFAULT_NOTE_THEME,
  type NoteSurfaceTheme,
} from './AdminNoteToolbar';
import { sanitize } from '@/lib/security/sanitization';

interface AdminNoteEditorProps {
  value: string;
  onChange: (value: string) => void;
  fontSize: number;
  onFontSizeChange: (newSize: number) => void;
  theme?: NoteSurfaceTheme;
}

export const AdminNoteEditor = ({
  value,
  onChange,
  fontSize,
  onFontSizeChange,
  theme = DEFAULT_NOTE_THEME,
}: AdminNoteEditorProps) => {
  const editorRef = useRef<HTMLDivElement>(null);
  const innerContentRef = useRef(value);
  const isFocusedRef = useRef(false);

  // Sync hanya ketika nilai berubah dari luar saat editor tidak sedang diketik (cegah kursor loncat),
  // kecuali bila isi DOM saat ini memang berbeda akibat Discard/Reset di Safari/touch.
  useEffect(() => {
    if (!editorRef.current) return;
    const sanitizedValue = sanitize.richText(value || '');
    const currentDOM = editorRef.current.innerHTML;
    if (isFocusedRef.current && sanitize.richText(innerContentRef.current) === sanitizedValue) {
      return;
    }
    if (currentDOM !== sanitizedValue) {
      editorRef.current.innerHTML = sanitizedValue;
      innerContentRef.current = sanitizedValue;
    }
  }, [value]);

  interface EditorElement {
    currentTarget: HTMLDivElement;
  }

  const handleContentChange = (e: React.FormEvent<HTMLDivElement> | EditorElement) => {
    const newHtml = e.currentTarget.innerHTML;
    innerContentRef.current = newHtml;
    onChange(sanitize.richText(newHtml));
  };

  const handleBlur = () => {
    isFocusedRef.current = false;
    const sanitizedValue = sanitize.richText(innerContentRef.current);
    innerContentRef.current = sanitizedValue;
    if (editorRef.current && editorRef.current.innerHTML !== sanitizedValue) {
      editorRef.current.innerHTML = sanitizedValue;
    }
    if (sanitizedValue !== sanitize.richText(value || '')) {
      onChange(sanitizedValue);
    }
  };

  const execFormat = (command: string, val?: string) => {
    if (editorRef.current) {
      editorRef.current.focus();
      document.execCommand(command, false, val);
      const sanitizedHtml = sanitize.richText(editorRef.current.innerHTML);
      innerContentRef.current = sanitizedHtml;
      onChange(sanitizedHtml);
    }
  };

  const insertChecklist = () => {
    const html =
      '<div data-note-checklist="true"><input type="checkbox" disabled data-note-checklist-item="true" /><span data-note-checklist-label="true">&nbsp;</span></div>';
    execFormat('insertHTML', html);
  };

  return (
    <div className="flex flex-1 flex-col gap-3">
      <AdminNoteToolbar
        onFormat={execFormat}
        onInsertChecklist={insertChecklist}
        fontSize={fontSize}
        onFontSizeChange={onFontSizeChange}
        theme={theme}
      />

      <div
        ref={editorRef}
        role="textbox"
        aria-multiline="true"
        aria-label="Isi catatan tempel"
        contentEditable={true}
        onFocus={() => {
          isFocusedRef.current = true;
        }}
        onInput={handleContentChange}
        onBlur={handleBlur}
        onPaste={(event) => {
          event.preventDefault();
          const text = event.clipboardData.getData('text/plain');
          document.execCommand('insertText', false, text);
        }}
        className="max-h-[380px] min-h-[160px] w-full flex-1 overflow-y-auto whitespace-pre-wrap rounded-md px-1 py-1 leading-snug focus-visible:outline focus-visible:outline-1 focus-visible:outline-current/40"
        style={{
          color: theme.ink,
          fontFamily: 'var(--font-handwritten, "Comic Sans MS", "Chalkboard SE", cursive)',
          fontSize: `${fontSize}px`,
        }}
      />
    </div>
  );
};
