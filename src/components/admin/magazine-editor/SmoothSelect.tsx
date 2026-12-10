'use client';

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

export interface SmoothSelectOption<T extends string> {
  value: T;
  label: string;
}

interface SmoothSelectProps<T extends string> {
  label: string;
  value: T;
  options: readonly SmoothSelectOption<T>[];
  onChange: (value: T) => void;
  hint?: string;
}

/**
 * Select dengan menu yang dianimasikan (buka/tutup halus), menggantikan
 * dropdown native yang tidak bisa diberi transisi.
 */
export default function SmoothSelect<T extends string>({
  label,
  value,
  options,
  onChange,
  hint,
}: SmoothSelectProps<T>) {
  const [open, setOpen] = useState(false);
  const [rendered, setRendered] = useState(false);
  const [shown, setShown] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const frameRef = useRef<number | null>(null);
  const timeoutRef = useRef<number | null>(null);
  const labelId = useId();
  const listboxId = useId();

  const selected = options.find((option) => option.value === value) ?? options[0];

  const clearPending = useCallback(() => {
    if (frameRef.current !== null) {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    }
    if (timeoutRef.current !== null) {
      window.clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
      if (timeoutRef.current !== null) window.clearTimeout(timeoutRef.current);
    };
  }, []);

  const openMenu = useCallback(() => {
    clearPending();
    setActiveIndex(
      Math.max(
        0,
        options.findIndex((option) => option.value === value)
      )
    );
    setOpen(true);
    setRendered(true);
    frameRef.current = requestAnimationFrame(() => {
      frameRef.current = null;
      setShown(true);
    });
  }, [clearPending, options, value]);

  const closeMenu = useCallback(() => {
    clearPending();
    setOpen(false);
    setShown(false);
    timeoutRef.current = window.setTimeout(() => {
      timeoutRef.current = null;
      setRendered(false);
    }, 200);
  }, [clearPending]);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) closeMenu();
    };
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [open, closeMenu]);

  const commit = (next: T) => {
    onChange(next);
    closeMenu();
    triggerRef.current?.focus();
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (!open) {
      if (
        event.key === 'ArrowDown' ||
        event.key === 'ArrowUp' ||
        event.key === 'Enter' ||
        event.key === ' '
      ) {
        event.preventDefault();
        openMenu();
      }
      return;
    }

    switch (event.key) {
      case 'Escape':
        event.preventDefault();
        closeMenu();
        triggerRef.current?.focus();
        break;
      case 'Tab':
        closeMenu();
        break;
      case 'ArrowDown':
        event.preventDefault();
        setActiveIndex((index) => (index + 1) % options.length);
        break;
      case 'ArrowUp':
        event.preventDefault();
        setActiveIndex((index) => (index - 1 + options.length) % options.length);
        break;
      case 'Home':
        event.preventDefault();
        setActiveIndex(0);
        break;
      case 'End':
        event.preventDefault();
        setActiveIndex(options.length - 1);
        break;
      case 'Enter':
      case ' ': {
        event.preventDefault();
        const option = options[activeIndex];
        if (option) commit(option.value);
        break;
      }
      default:
        break;
    }
  };

  return (
    <div className="mt-1">
      <span id={labelId} className="font-medium text-[#424245]">
        {label}
      </span>

      <div ref={rootRef} className="relative mt-1" onKeyDown={handleKeyDown}>
        <button
          ref={triggerRef}
          type="button"
          role="combobox"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={listboxId}
          aria-labelledby={labelId}
          aria-activedescendant={open ? `${listboxId}-${activeIndex}` : undefined}
          onClick={() => (open ? closeMenu() : openMenu())}
          className="flex h-8 w-full items-center justify-between gap-2 rounded-md border border-black/10 bg-white px-2.5 text-left text-[12px] text-[#1d1d1f] outline-none transition-colors hover:border-black/20 focus:border-[#0071e3] focus:ring-2 focus:ring-[#0071e3]/20"
        >
          <span className="truncate">{selected?.label ?? ''}</span>
          <ChevronDown
            className={`h-3.5 w-3.5 shrink-0 text-[#86868b] transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              open ? 'rotate-180' : ''
            }`}
          />
        </button>

        {rendered ? (
          <ul
            id={listboxId}
            role="listbox"
            aria-labelledby={labelId}
            aria-hidden={!open}
            className={`absolute left-0 right-0 top-full z-30 mt-1 max-h-60 overflow-y-auto rounded-lg border border-black/10 bg-white p-1 shadow-[0_12px_32px_rgba(0,0,0,0.14)] transition-[opacity,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              shown ? 'translate-y-0 scale-100 opacity-100' : '-translate-y-1 scale-[0.98] opacity-0'
            }`}
          >
            {options.map((option, index) => {
              const isSelected = option.value === value;
              const isActive = index === activeIndex;
              return (
                <li key={option.value || 'none'} role="presentation">
                  <button
                    id={`${listboxId}-${index}`}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    tabIndex={-1}
                    onMouseEnter={() => setActiveIndex(index)}
                    onClick={() => commit(option.value)}
                    className={`flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left text-[12px] transition-colors ${
                      isActive ? 'bg-[#0071e3] text-white' : 'text-[#1d1d1f]'
                    }`}
                  >
                    <span className="truncate">{option.label}</span>
                    {isSelected ? (
                      <Check
                        className={`h-3.5 w-3.5 shrink-0 ${
                          isActive ? 'text-white' : 'text-[#0071e3]'
                        }`}
                      />
                    ) : null}
                  </button>
                </li>
              );
            })}
          </ul>
        ) : null}
      </div>

      {hint ? (
        <p className="mt-1 text-[11px] leading-relaxed text-[#86868b]">{hint}</p>
      ) : null}
    </div>
  );
}
