'use client';

import React, { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useVisualViewport, visualViewportStyle } from './useVisualViewport';

export type OverlayAlign = 'sheet' | 'center' | 'info' | 'preview';

interface WorkspaceOverlayProps {
  open: boolean;
  onClose: () => void;
  align: OverlayAlign;
  ariaLabel?: string;
  ariaLabelledBy?: string;
  panelClassName?: string;
  dismissOnBackdrop?: boolean;
  children: ReactNode;
}

const FOCUSABLE_SELECTOR = [
  'button:not([disabled])',
  '[href]',
  'input:not([disabled])',
  'textarea:not([disabled])',
  'select:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

/**
 * Overlay portal workspace: full-screen sheet di ponsel, dialog / drawer di
 * desktop. Dirender ke `document.body` agar tidak terpotong `overflow:hidden`
 * milik panel shell maupun builder. Escape + focus trap + focus restore.
 */
export default function WorkspaceOverlay({
  open,
  onClose,
  align,
  ariaLabel,
  ariaLabelledBy,
  panelClassName,
  dismissOnBackdrop = true,
  children,
}: WorkspaceOverlayProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  const viewportBox = useVisualViewport(open);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (document.querySelector('dialog[open]')) return;
        event.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab') return;
      const panel = panelRef.current;
      if (!panel) return;
      const focusables = Array.from(
        panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
      ).filter((element) => element.offsetParent !== null || element === document.activeElement);
      if (focusables.length === 0) {
        event.preventDefault();
        panel.focus({ preventScroll: true });
        return;
      }
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;
      if (event.shiftKey) {
        if (active === first || !panel.contains(active)) {
          event.preventDefault();
          last.focus();
        }
      } else if (active === last || !panel.contains(active)) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown, true);
    const focusTimer = window.setTimeout(() => {
      const panel = panelRef.current;
      if (!panel) return;
      if (!panel.contains(document.activeElement)) {
        panel.focus({ preventScroll: true });
      }
    }, 0);

    return () => {
      document.removeEventListener('keydown', handleKeyDown, true);
      window.clearTimeout(focusTimer);
      if (previouslyFocused && previouslyFocused.isConnected) {
        previouslyFocused.focus({ preventScroll: true });
      }
    };
  }, [open]);

  if (!open || typeof document === 'undefined') return null;

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (dismissOnBackdrop && event.target === event.currentTarget) {
      onCloseRef.current();
    }
  };

  return createPortal(
    <div
      className={`wsw-portal wsw-overlay wsw-overlay-${align}`}
      style={visualViewportStyle(viewportBox)}
      onPointerDown={handlePointerDown}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={ariaLabelledBy ? undefined : ariaLabel}
        aria-labelledby={ariaLabelledBy}
        tabIndex={-1}
        className={`wsw-panel ${panelClassName ?? ''}`}
      >
        {children}
      </div>
    </div>,
    document.body
  );
}
