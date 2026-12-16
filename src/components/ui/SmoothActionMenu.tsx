'use client';

import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from 'motion/react';

export interface SmoothActionMenuItem {
  id: string;
  label: string;
  icon?: ReactNode;
  disabled?: boolean;
  onSelect: () => void;
}

interface SmoothActionMenuProps {
  triggerLabel?: string;
  ariaLabel: string;
  title?: string;
  icon?: ReactNode;
  items: readonly SmoothActionMenuItem[];
  align?: 'left' | 'right';
  triggerClassName?: string;
}

/**
 * Menu popover aksi beranimasi halus (menggantikan `<details>` kaku) dengan:
 * - Animasi buka & tutup halus (`AnimatePresence`)
 * - Indikator sorotan `#CDF22B` yang meluncur mulus saat kursor/panah berpindah antar-item.
 */
export default function SmoothActionMenu({
  triggerLabel,
  ariaLabel,
  title,
  icon,
  items,
  align = 'right',
  triggerClassName = '',
}: SmoothActionMenuProps) {
  const prefersReducedMotion = useReducedMotion();
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const firstEnabledIndex = () => {
    const idx = items.findIndex((item) => !item.disabled);
    return idx >= 0 ? idx : 0;
  };

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={ariaLabel}
        title={title}
        onClick={() => {
          if (open) {
            setOpen(false);
          } else {
            setActiveIndex(firstEnabledIndex());
            setOpen(true);
          }
        }}
        className={triggerClassName}
      >
        {icon}
        {triggerLabel ? <span>{triggerLabel}</span> : null}
      </button>

      <AnimatePresence>
        {open ? (
          <motion.div
            id={menuId}
            role="menu"
            aria-label={ariaLabel}
            initial={
              prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.98 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={
              prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.985 }
            }
            transition={{
              duration: prefersReducedMotion ? 0 : 0.16,
              ease: [0.22, 1, 0.36, 1],
            }}
            style={{ transformOrigin: align === 'right' ? 'top right' : 'top left' }}
            className={`absolute top-full z-40 mt-1.5 w-52 rounded-lg border-[1.5px] border-[#0D0D10] bg-white p-1 ${
              align === 'right' ? 'right-0' : 'left-0'
            }`}
          >
            <LayoutGroup id={`${menuId}-group`}>
              {items.map((item, idx) => {
                const isActive = idx === activeIndex && !item.disabled;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="menuitem"
                    disabled={item.disabled}
                    onMouseEnter={() => {
                      if (!item.disabled) setActiveIndex(idx);
                    }}
                    onClick={() => {
                      if (item.disabled) return;
                      setOpen(false);
                      item.onSelect();
                    }}
                    className={`relative flex min-h-0 min-w-0 w-full items-center gap-2 rounded-[6px] px-2.5 py-1.5 text-left text-[12px] transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                      isActive ? 'font-semibold text-[#0D0D10]' : 'font-medium text-[#2E2E35]'
                    }`}
                  >
                    {isActive ? (
                      <motion.span
                        layoutId={`${menuId}-pill`}
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 rounded-[6px] border border-[#0D0D10] bg-[#CDF22B]"
                        transition={
                          prefersReducedMotion
                            ? { duration: 0 }
                            : { type: 'spring', stiffness: 520, damping: 38, mass: 0.55 }
                        }
                      />
                    ) : null}
                    {item.icon ? <span className="relative z-10 shrink-0">{item.icon}</span> : null}
                    <span className="relative z-10 truncate">{item.label}</span>
                  </button>
                );
              })}
            </LayoutGroup>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
