'use client';

import React, { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Check, ChevronDown, PanelLeftClose, PanelLeftOpen, X } from 'lucide-react';
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from 'motion/react';
import type { AdminApp, AdminZone } from './types';
import { OWNER_DEPLOYMENT } from './registry';
import {
  OWNER_SYSTEM_VIEW,
  TEMPLATE_KEYS,
  WORKSPACE_VIEW_NAMES,
  type ActiveTemplateKey,
  type WorkspaceViewKey,
} from './templateScope';
import { useActiveTemplate } from './useActiveTemplate';
import AdminMenuBar from './AdminMenuBar';
import WindowContentRenderer from './WindowContentRenderer';
import AdminLoading from '@/components/admin/AdminLoading';
import './admin-desktop.css';

interface AdminDesktopShellProps {
  zones: AdminZone[];
  activeAppId: string | null;
  activeZone: AdminZone | null;
  activeApp: AdminApp | null;
  isTemplateLoaded: boolean;
  onSelectApp: (appId: string) => void;
  onLogout: () => Promise<void>;
}

const SIDEBAR_STORAGE_KEY = 'workspace:sidebar-collapsed';
const sidebarListeners = new Set<() => void>();

function readSidebarCollapsed(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

function subscribeSidebar(listener: () => void) {
  sidebarListeners.add(listener);
  return () => {
    sidebarListeners.delete(listener);
  };
}

function writeSidebarCollapsed(collapsed: boolean) {
  try {
    window.localStorage.setItem(SIDEBAR_STORAGE_KEY, collapsed ? 'true' : 'false');
  } catch {
    // Abaikan jika storage diblokir (mode privat).
  }
  sidebarListeners.forEach((listener) => listener());
}

interface TemplateDropdownProps {
  viewTemplate: WorkspaceViewKey;
  activeTemplate: ActiveTemplateKey | null;
  onSelect: (key: WorkspaceViewKey) => void;
}

function TemplateDropdown({ viewTemplate, activeTemplate, onSelect }: TemplateDropdownProps) {
  const [open, setOpen] = useState(false);
  const [hoveredKey, setHoveredKey] = useState<WorkspaceViewKey>(viewTemplate);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    if (!open) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const handleSelect = (key: WorkspaceViewKey) => {
    onSelect(key);
    setOpen(false);
    triggerRef.current?.focus();
  };

  return (
    <div ref={containerRef} className="ws-dropdown">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => {
          setOpen((prev) => {
            if (!prev) setHoveredKey(viewTemplate);
            return !prev;
          });
        }}
        className={`ws-dropdown-trigger ${open ? 'ws-dropdown-trigger-open' : ''}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Pilih workspace, saat ini ${WORKSPACE_VIEW_NAMES[viewTemplate]}`}
      >
        <span className="ws-dropdown-value">{WORKSPACE_VIEW_NAMES[viewTemplate]}</span>
        <ChevronDown
          className={`ws-dropdown-chevron ${open ? 'ws-dropdown-chevron-open' : ''}`}
          aria-hidden="true"
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="listbox"
            aria-label="Daftar template dan sistem owner"
            className="ws-dropdown-menu"
            initial={prefersReducedMotion ? false : { opacity: 0, y: -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.16, ease: [0.22, 1, 0.36, 1] }}
          >
            <LayoutGroup id="ws-template-dropdown">
              {TEMPLATE_KEYS.map((key) => {
                const isSelected = key === viewTemplate;
                const isHovered = key === hoveredKey;
                const isLive = key === activeTemplate;
                return (
                  <button
                    key={key}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onMouseEnter={() => setHoveredKey(key)}
                    onClick={() => handleSelect(key)}
                    className={`ws-dropdown-option ${isSelected || isHovered ? 'ws-dropdown-option-selected' : ''}`}
                  >
                    {isHovered && (
                      <motion.span
                        layoutId="ws-template-dropdown-pill"
                        aria-hidden="true"
                        className="ws-dropdown-pill"
                        transition={
                          prefersReducedMotion
                            ? { duration: 0 }
                            : { type: 'spring', stiffness: 520, damping: 38, mass: 0.55 }
                        }
                      />
                    )}
                    <span className="ws-dropdown-option-label">{WORKSPACE_VIEW_NAMES[key]}</span>
                    <span className="ws-dropdown-option-meta">
                      {isLive && <span className="ws-dropdown-badge">Aktif</span>}
                      {isSelected && <Check className="h-3.5 w-3.5 text-zinc-900" aria-hidden="true" />}
                    </span>
                  </button>
                );
              })}

              <div className="ws-dropdown-divider" role="separator" />

              <button
                type="button"
                role="option"
                aria-selected={viewTemplate === OWNER_SYSTEM_VIEW}
                onMouseEnter={() => setHoveredKey(OWNER_SYSTEM_VIEW)}
                onClick={() => handleSelect(OWNER_SYSTEM_VIEW)}
                className={`ws-dropdown-option ${
                  viewTemplate === OWNER_SYSTEM_VIEW || hoveredKey === OWNER_SYSTEM_VIEW
                    ? 'ws-dropdown-option-selected'
                    : ''
                }`}
              >
                {hoveredKey === OWNER_SYSTEM_VIEW && (
                  <motion.span
                    layoutId="ws-template-dropdown-pill"
                    aria-hidden="true"
                    className="ws-dropdown-pill"
                    transition={
                      prefersReducedMotion
                        ? { duration: 0 }
                        : { type: 'spring', stiffness: 520, damping: 38, mass: 0.55 }
                    }
                  />
                )}
                <span className="ws-dropdown-option-label">
                  {WORKSPACE_VIEW_NAMES[OWNER_SYSTEM_VIEW]}
                </span>
                <span className="ws-dropdown-option-meta">
                  {viewTemplate === OWNER_SYSTEM_VIEW && (
                    <Check className="h-3.5 w-3.5 text-zinc-900" aria-hidden="true" />
                  )}
                </span>
              </button>
            </LayoutGroup>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function AdminDesktopShell({
  zones,
  activeAppId,
  activeZone,
  activeApp,
  isTemplateLoaded,
  onSelectApp,
  onLogout,
}: AdminDesktopShellProps) {
  const collapsed = useSyncExternalStore(subscribeSidebar, readSidebarCollapsed, () => false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const { activeTemplate, viewTemplate, setViewTemplate } = useActiveTemplate();
  const prefersReducedMotion = useReducedMotion();

  const toggleCollapsed = useCallback(() => {
    writeSidebarCollapsed(!collapsed);
  }, [collapsed]);

  // Tutup drawer mobile saat tekan Escape.
  useEffect(() => {
    if (!mobileNavOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileNavOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileNavOpen]);

  const handleSelectApp = useCallback(
    (appId: string) => {
      onSelectApp(appId);
      setMobileNavOpen(false);
    },
    [onSelectApp]
  );

  const isCompact = collapsed && !mobileNavOpen;
  const templateLabel = viewTemplate ? WORKSPACE_VIEW_NAMES[viewTemplate] : null;

  return (
    <div className="ws-shell">
      {/* Backdrop drawer mobile — tetap terpasang agar animasi tutup fade-out halus */}
      <button
        type="button"
        className={`ws-backdrop ${mobileNavOpen ? 'ws-backdrop-open' : ''}`}
        aria-label="Tutup menu navigasi"
        aria-hidden={!mobileNavOpen}
        tabIndex={mobileNavOpen ? 0 : -1}
        onClick={() => setMobileNavOpen(false)}
      />

      {/* Sidebar kiri — Swiss Editorial, animasi smooth collapse/expand */}
      <aside
        className={`ws-sidebar ${isCompact ? 'ws-sidebar-collapsed' : ''} ${
          mobileNavOpen ? 'ws-sidebar-mobile-open' : ''
        }`}
        aria-label="Navigasi Workspace"
      >
        <div className="ws-sidebar-header">
          <span className="ws-brand" aria-hidden={isCompact}>
            Workspace
          </span>
          <button
            type="button"
            onClick={toggleCollapsed}
            className="ws-icon-btn ws-collapse-desktop"
            title={collapsed ? 'Perluas sidebar' : 'Ciutkan sidebar'}
            aria-label={collapsed ? 'Perluas sidebar' : 'Ciutkan sidebar'}
            aria-expanded={!collapsed}
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
            ) : (
              <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            className="ws-icon-btn ws-close-mobile"
            aria-label="Tutup menu navigasi"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Pemilih konteks template — halus menyusut saat sidebar diciutkan */}
        {viewTemplate && (
          <div className={`ws-context-block ${isCompact ? 'ws-context-block-hidden' : ''}`}>
            <div className="ws-context-field">
              <span className="ws-context-label">Template</span>
              {OWNER_DEPLOYMENT ? (
                <TemplateDropdown
                  viewTemplate={viewTemplate}
                  activeTemplate={activeTemplate}
                  onSelect={setViewTemplate}
                />
              ) : (
                <span className="ws-context-static">{WORKSPACE_VIEW_NAMES[viewTemplate]}</span>
              )}
            </div>
          </div>
        )}

        <LayoutGroup id="ws-sidebar-nav">
          <nav className="ws-nav" aria-label="Daftar modul Workspace">
            {zones.map((zone, zoneIndex) => (
              <div key={zone.id} className="ws-nav-group">
                {zoneIndex > 0 && <div className="ws-nav-divider" aria-hidden="true" />}
                <div className="ws-nav-group-label" aria-hidden={isCompact}>
                  {zone.label}
                </div>
                <ul className="ws-nav-list">
                  {zone.apps.map((app) => {
                    const Icon = app.icon;
                    const isActive = app.id === activeAppId;
                    return (
                      <li key={app.id}>
                        <button
                          type="button"
                          onClick={() => handleSelectApp(app.id)}
                          className={`ws-nav-item ${isActive ? 'ws-nav-item-active' : ''}`}
                          title={isCompact ? `${app.label} — ${zone.label}` : undefined}
                          aria-label={isCompact ? app.label : undefined}
                          aria-current={isActive ? 'page' : undefined}
                        >
                          {isActive && (
                            <motion.span
                              layoutId="ws-nav-active-pill"
                              className="ws-nav-active-pill"
                              aria-hidden="true"
                              transition={
                                prefersReducedMotion
                                  ? { duration: 0 }
                                  : { type: 'spring', stiffness: 460, damping: 36, mass: 0.7 }
                              }
                            />
                          )}
                          <Icon className="ws-nav-icon" aria-hidden="true" />
                          <span className="ws-nav-text" aria-hidden={isCompact}>
                            {app.label}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </nav>
        </LayoutGroup>
      </aside>

      {/* Area kerja utama */}
      <div className="ws-content-col">
        <AdminMenuBar
          onLogout={onLogout}
          activeZoneLabel={activeZone?.label ?? null}
          activeAppLabel={activeApp?.label ?? null}
          templateLabel={collapsed ? templateLabel : null}
          onOpenMobileNav={() => setMobileNavOpen(true)}
        />

        <main id="workspace-main" className="ws-main">
          {!isTemplateLoaded ? (
            <div className="flex h-full items-center justify-center">
              <AdminLoading size="page" />
            </div>
          ) : activeAppId ? (
            <WindowContentRenderer appId={activeAppId} />
          ) : (
            <div className="flex h-full items-center justify-center px-6 text-sm text-zinc-500">
              Tidak ada modul tersedia untuk template ini.
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
