'use client';

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from 'motion/react';

export interface SmoothSelectOption<T extends string = string> {
  value: T;
  label: string;
  disabled?: boolean;
}

export interface SmoothSelectProps<T extends string = string> {
  options: readonly SmoothSelectOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Label visual di atas tombol (opsional bila sudah ada label luar atau memakai ariaLabel). */
  label?: string;
  /** Label aksesibilitas bila `label` tidak diisi. */
  ariaLabel?: string;
  id?: string;
  hint?: string;
  placeholder?: string;
  disabled?: boolean;
  size?: 'xs' | 'sm' | 'md';
  menuAlign?: 'left' | 'right';
  minMenuWidth?: number;
  className?: string;
  triggerClassName?: string;
}

const SIZE_CLASSES: Record<'xs' | 'sm' | 'md', string> = {
  xs: 'h-7 px-2 text-[11px] rounded-md',
  sm: 'h-8 px-2.5 text-[12px] rounded-md',
  md: 'h-10 px-3 text-[13px] rounded-lg',
};

const OPTION_SIZE_CLASSES: Record<'xs' | 'sm' | 'md', string> = {
  xs: 'px-2 py-1 text-[11px]',
  sm: 'px-2.5 py-1.5 text-[12px]',
  md: 'px-3 py-2 text-[13px]',
};

/**
 * Dropdown Select Minimal Brutalism dengan:
 * 1. Animasi buka & tutup halus (`AnimatePresence` GPU opacity + translateY + scale, auto-flip atas/bawah).
 * 2. Indikator pil (`#CDF22B` + border `#0D0D10`) yang meluncur mulus (`layoutId` spring) saat
 *    kursor atau keyboard berpindah dari satu pilihan ke pilihan lain.
 * 3. Aksesibilitas penuh WAI-ARIA Combobox (`ArrowUp/Down`, `Home/End`, `Enter/Space`, `Escape`).
 */
export default function SmoothSelect<T extends string = string>({
  options,
  value,
  onChange,
  label,
  ariaLabel,
  id,
  hint,
  placeholder = 'Pilih...',
  disabled = false,
  size = 'sm',
  menuAlign = 'left',
  minMenuWidth,
  className = '',
  triggerClassName = '',
}: SmoothSelectProps<T>) {
  const prefersReducedMotion = useReducedMotion();
  const [open, setOpen] = useState(false);
  const [placement, setPlacement] = useState<'bottom' | 'top'>('bottom');
  const [activeIndex, setActiveIndex] = useState(0);

  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const generatedId = useId();
  const labelId = `${generatedId}-label`;
  const listboxId = `${generatedId}-listbox`;

  const selectedIndex = options.findIndex((option) => option.value === value);
  const selected = selectedIndex >= 0 ? options[selectedIndex] : undefined;

  const computePlacement = useCallback((): 'bottom' | 'top' => {
    const el = triggerRef.current;
    if (!el || typeof window === 'undefined') return 'bottom';
    const rect = el.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    if (spaceBelow < 220 && spaceAbove > spaceBelow) {
      return 'top';
    }
    return 'bottom';
  }, []);

  const openMenu = useCallback(() => {
    if (disabled || options.length === 0) return;
    setPlacement(computePlacement());
    const startIdx = selectedIndex >= 0 ? selectedIndex : 0;
    setActiveIndex(startIdx);
    setOpen(true);
  }, [computePlacement, disabled, options.length, selectedIndex]);

  const closeMenu = useCallback(() => {
    setOpen(false);
  }, []);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        closeMenu();
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [open, closeMenu]);

  useEffect(() => {
    if (!open) return;
    const activeEl = optionRefs.current[activeIndex];
    if (activeEl && typeof activeEl.scrollIntoView === 'function') {
      activeEl.scrollIntoView({ block: 'nearest' });
    }
  }, [activeIndex, open]);

  const commit = (next: T) => {
    onChange(next);
    closeMenu();
    triggerRef.current?.focus();
  };

  const moveActive = (delta: 1 | -1) => {
    if (options.length === 0) return;
    setActiveIndex((prev) => {
      let next = prev;
      for (let step = 0; step < options.length; step += 1) {
        next = (next + delta + options.length) % options.length;
        if (!options[next]?.disabled) return next;
      }
      return prev;
    });
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (disabled) return;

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
        event.stopPropagation();
        closeMenu();
        triggerRef.current?.focus();
        break;
      case 'Tab':
        closeMenu();
        break;
      case 'ArrowDown':
        event.preventDefault();
        moveActive(1);
        break;
      case 'ArrowUp':
        event.preventDefault();
        moveActive(-1);
        break;
      case 'Home':
        event.preventDefault();
        setActiveIndex(0);
        break;
      case 'End':
        event.preventDefault();
        setActiveIndex(Math.max(0, options.length - 1));
        break;
      case 'Enter':
      case ' ': {
        event.preventDefault();
        const option = options[activeIndex];
        if (option && !option.disabled) commit(option.value);
        break;
      }
      default:
        break;
    }
  };

  const yOffset = placement === 'top' ? 6 : -6;

  return (
    <div className={className}>
      {label ? (
        <span id={labelId} className="mb-1 block font-medium text-[#2E2E35]">
          {label}
        </span>
      ) : null}

      <div ref={rootRef} className="relative" onKeyDown={handleKeyDown}>
        <button
          id={id}
          ref={triggerRef}
          type="button"
          role="combobox"
          disabled={disabled}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={listboxId}
          aria-labelledby={label ? labelId : undefined}
          aria-label={!label ? ariaLabel || label : undefined}
          aria-activedescendant={open && options[activeIndex] ? `${listboxId}-${activeIndex}` : undefined}
          onClick={() => (open ? closeMenu() : openMenu())}
          className={`flex min-h-0 min-w-0 w-full items-center justify-between gap-2 border bg-white text-left font-medium outline-none transition-colors duration-150 focus-visible:border-[#1E45FB] focus-visible:ring-2 focus-visible:ring-[#1E45FB]/20 disabled:cursor-not-allowed disabled:bg-[#F8F8F6] disabled:opacity-55 ${
            open
              ? 'border-[#0D0D10] text-[#0D0D10]'
              : 'border-black/15 text-[#0D0D10] hover:border-[#0D0D10]'
          } ${SIZE_CLASSES[size]} ${triggerClassName}`}
        >
          <span className={`truncate ${selected ? 'text-[#0D0D10]' : 'text-[#64646E]'}`}>
            {selected ? selected.label : placeholder}
          </span>
          <ChevronDown
            aria-hidden="true"
            className={`h-3.5 w-3.5 shrink-0 text-[#64646E] transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              open ? 'rotate-180 text-[#0D0D10]' : ''
            }`}
          />
        </button>

        <AnimatePresence>
          {open ? (
            <motion.ul
              id={listboxId}
              role="listbox"
              aria-labelledby={label ? labelId : undefined}
              aria-label={!label ? ariaLabel || placeholder : undefined}
              initial={
                prefersReducedMotion
                  ? { opacity: 0 }
                  : { opacity: 0, y: yOffset, scale: 0.98 }
              }
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={
                prefersReducedMotion
                  ? { opacity: 0 }
                  : { opacity: 0, y: yOffset * 0.75, scale: 0.985 }
              }
              transition={{
                duration: prefersReducedMotion ? 0 : 0.17,
                ease: [0.22, 1, 0.36, 1],
              }}
              style={{
                minWidth: minMenuWidth ? `${minMenuWidth}px` : '100%',
                transformOrigin: placement === 'top' ? 'bottom' : 'top',
              }}
              className={`magazine-panel-scroll absolute z-50 max-h-60 overflow-y-auto rounded-lg border-[1.5px] border-[#0D0D10] bg-white p-1 ${
                placement === 'top' ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
              } ${menuAlign === 'right' ? 'right-0' : 'left-0 right-0'}`}
            >
              <LayoutGroup id={`${listboxId}-group`}>
                {options.map((option, index) => {
                  const isSelected = option.value === value;
                  const isActive = index === activeIndex;

                  return (
                    <li key={`${option.value}-${index}`} role="presentation" className="relative">
                      <button
                        id={`${listboxId}-${index}`}
                        ref={(el) => {
                          optionRefs.current[index] = el;
                        }}
                        type="button"
                        role="option"
                        disabled={option.disabled}
                        aria-selected={isSelected}
                        tabIndex={-1}
                        onMouseEnter={() => {
                          if (!option.disabled) setActiveIndex(index);
                        }}
                        onClick={() => {
                          if (!option.disabled) commit(option.value);
                        }}
                        className={`relative flex min-h-0 min-w-0 w-full items-center justify-between gap-2 rounded-[6px] text-left transition-colors duration-100 disabled:cursor-not-allowed disabled:opacity-40 ${OPTION_SIZE_CLASSES[size]} ${
                          isActive || isSelected
                            ? 'font-semibold text-[#0D0D10]'
                            : 'font-normal text-[#2E2E35]'
                        }`}
                      >
                        {isActive ? (
                          <motion.span
                            layoutId={`${listboxId}-pill`}
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0 rounded-[6px] border border-[#0D0D10] bg-[#CDF22B]"
                            transition={
                              prefersReducedMotion
                                ? { duration: 0 }
                                : { type: 'spring', stiffness: 520, damping: 38, mass: 0.55 }
                            }
                          />
                        ) : null}

                        <span className="relative z-10 truncate">{option.label}</span>

                        {isSelected ? (
                          <Check
                            aria-hidden="true"
                            className="relative z-10 h-3.5 w-3.5 shrink-0 stroke-[2.4] text-[#0D0D10]"
                          />
                        ) : null}
                      </button>
                    </li>
                  );
                })}
              </LayoutGroup>
            </motion.ul>
          ) : null}
        </AnimatePresence>
      </div>

      {hint ? (
        <p className="mt-1 text-[11px] leading-relaxed text-[#64646E]">{hint}</p>
      ) : null}
    </div>
  );
}
