'use client';

import React, { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ExternalLink,
  Loader2,
  Lock,
  PanelLeftClose,
  PanelLeftOpen,
  X,
} from 'lucide-react';
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from 'motion/react';
import type { AdminApp, AdminNavGroup, AdminZone } from './types';
import { OWNER_DEPLOYMENT } from './registry';
import {
  OWNER_SYSTEM_VIEW,
  TEMPLATE_KEYS,
  WORKSPACE_VIEW_NAMES,
  isTemplateKey,
  type ActiveTemplateKey,
  type WorkspaceViewKey,
} from './templateScope';
import { useActiveTemplate, type SiteTemplateUpsell } from './useActiveTemplate';
import { useAdminAuth } from '@/hooks/useAdminAuth';
import { useConfirm } from '@/components/admin/ConfirmDialog';
import { useOptionalWorkspaceNavigationGuard } from '@/components/admin/WorkspaceNavigationGuard';
import { useToast } from '@/contexts/ToastContext';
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

function buildUpsellHref(templateKey: ActiveTemplateKey, upsell: SiteTemplateUpsell): string {
  if (upsell.whatsappNumber) {
    const label = WORKSPACE_VIEW_NAMES[templateKey];
    const message = `Halo, saya ingin membeli gaya template ${label} untuk website portofolio saya.`;
    return `https://wa.me/${upsell.whatsappNumber}?text=${encodeURIComponent(message)}`;
  }
  return `${upsell.pricingUrl}?highlight=${encodeURIComponent(templateKey)}`;
}

interface TemplateDropdownProps {
  viewTemplate: WorkspaceViewKey;
  activeTemplate: ActiveTemplateKey | null;
  ownedTemplates: ActiveTemplateKey[];
  lockedTemplates: ActiveTemplateKey[];
  upsell: SiteTemplateUpsell;
  onSelect: (key: WorkspaceViewKey) => void;
}

function TemplateDropdown({
  viewTemplate,
  activeTemplate,
  ownedTemplates,
  lockedTemplates,
  upsell,
  onSelect,
}: TemplateDropdownProps) {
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

  const selectableTemplates = OWNER_DEPLOYMENT ? TEMPLATE_KEYS : ownedTemplates;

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
        aria-label={`Pilih template, saat ini ${WORKSPACE_VIEW_NAMES[viewTemplate]}`}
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
            aria-label={OWNER_DEPLOYMENT ? 'Daftar template dan sistem owner' : 'Daftar template situs'}
            className="ws-dropdown-menu"
            initial={prefersReducedMotion ? false : { opacity: 0, y: -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.16, ease: [0.22, 1, 0.36, 1] }}
          >
            <LayoutGroup id="ws-template-dropdown">
              {selectableTemplates.map((key) => {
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

              {OWNER_DEPLOYMENT && (
                <>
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
                </>
              )}

              {!OWNER_DEPLOYMENT && lockedTemplates.length > 0 && (
                <>
                  <div className="ws-dropdown-divider" role="separator" />
                  <div className="ws-dropdown-section-label">Gaya lain tersedia</div>
                  {lockedTemplates.map((lockedKey) => (
                    <div key={lockedKey} className="ws-dropdown-locked">
                      <span className="ws-dropdown-locked-title">
                        <Lock className="h-3.5 w-3.5 shrink-0 text-zinc-500" aria-hidden="true" />
                        <span className="ws-dropdown-locked-name">
                          {WORKSPACE_VIEW_NAMES[lockedKey]}
                        </span>
                      </span>
                      <a
                        href={buildUpsellHref(lockedKey, upsell)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ws-dropdown-upsell-link"
                      >
                        Beli gaya ini
                      </a>
                    </div>
                  ))}
                </>
              )}
            </LayoutGroup>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

type NavRenderEntry =
  | { type: 'single'; app: AdminApp }
  | { type: 'group'; group: AdminNavGroup; apps: AdminApp[] };

function groupZoneApps(apps: AdminApp[]): NavRenderEntry[] {
  const entries: NavRenderEntry[] = [];
  for (const app of apps) {
    if (!app.navGroup) {
      entries.push({ type: 'single', app });
      continue;
    }
    const prev = entries[entries.length - 1];
    if (prev && prev.type === 'group' && prev.group.id === app.navGroup.id) {
      prev.apps.push(app);
    } else {
      entries.push({ type: 'group', group: app.navGroup, apps: [app] });
    }
  }
  return entries.map((entry) =>
    entry.type === 'group' && entry.apps.length === 1
      ? { type: 'single', app: entry.apps[0] }
      : entry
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
  const [openNavGroups, setOpenNavGroups] = useState<Record<string, boolean>>({});
  const toggleNavGroup = useCallback((groupId: string, currentlyOpen: boolean) => {
    setOpenNavGroups((prev) => ({ ...prev, [groupId]: !currentlyOpen }));
  }, []);
  const {
    activeTemplate,
    viewTemplate,
    ownedTemplates,
    lockedTemplates,
    upsell,
    setViewTemplate,
    activateTemplate,
    isActivating,
  } = useActiveTemplate();
  const { csrfToken, isAdmin, isLoading: authLoading } = useAdminAuth();
  const navGuard = useOptionalWorkspaceNavigationGuard();
  const { confirm } = useConfirm();
  const { showSuccess, showError } = useToast();
  const prefersReducedMotion = useReducedMotion();

  const confirmLeave = useCallback(async () => {
    if (!navGuard) return true;
    return navGuard.confirmLeave();
  }, [navGuard]);

  const handleSelectTemplate = useCallback(
    async (key: WorkspaceViewKey) => {
      if (key === viewTemplate) return;
      if (!(await confirmLeave())) return;
      setViewTemplate(key);
    },
    [confirmLeave, setViewTemplate, viewTemplate]
  );

  const showSwitchBanner =
    !OWNER_DEPLOYMENT &&
    isTemplateLoaded &&
    activeTemplate !== null &&
    viewTemplate !== null &&
    isTemplateKey(viewTemplate) &&
    viewTemplate !== activeTemplate &&
    ownedTemplates.includes(viewTemplate);

  const handleActivateSelected = useCallback(async () => {
    if (!viewTemplate || !isTemplateKey(viewTemplate)) return;
    const targetName = WORKSPACE_VIEW_NAMES[viewTemplate];
    const ok = await confirm({
      title: `Aktifkan ${targetName}?`,
      message:
        'Website publik akan langsung berganti ke tampilan ini. Semua karya, profil, dan data Anda tetap aman.',
      confirmText: 'Aktifkan Sekarang',
      cancelText: 'Batal',
    });
    if (!ok) return;

    const result = await activateTemplate(viewTemplate, csrfToken || '');
    if (result.ok) {
      showSuccess(`Tampilan website berhasil dialihkan ke ${targetName}.`);
    } else {
      showError(result.error || 'Gagal mengaktifkan template.');
    }
  }, [activateTemplate, confirm, csrfToken, showError, showSuccess, viewTemplate]);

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
      if (appId === activeAppId) {
        setMobileNavOpen(false);
        return;
      }
      void (async () => {
        if (!(await confirmLeave())) return;
        onSelectApp(appId);
        setMobileNavOpen(false);
      })();
    },
    [activeAppId, confirmLeave, onSelectApp]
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

        {/* Pemilih konteks template — owner & klien (terbatas pada template yang dimiliki + upsell terkunci) */}
        {viewTemplate && (
          <div className={`ws-context-block ${isCompact ? 'ws-context-block-hidden' : ''}`}>
            <div className="ws-context-field">
              <span className="ws-context-label">Template</span>
              <TemplateDropdown
                viewTemplate={viewTemplate}
                activeTemplate={activeTemplate}
                ownedTemplates={ownedTemplates}
                lockedTemplates={lockedTemplates}
                upsell={upsell}
                onSelect={(key) => void handleSelectTemplate(key)}
              />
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
                  {groupZoneApps(zone.apps).map((entry) => {
                    if (entry.type === 'single') {
                      const { app } = entry;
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
                    }

                    const { group, apps: groupApps } = entry;
                    const GroupIcon = group.icon;
                    const hasActiveChild = groupApps.some((a) => a.id === activeAppId);
                    const isOpen =
                      openNavGroups[group.id] !== undefined
                        ? openNavGroups[group.id]
                        : hasActiveChild;
                    const showParentHighlight = hasActiveChild && (isCompact || !isOpen);

                    return (
                      <li key={`group-${group.id}`}>
                        <button
                          type="button"
                          onClick={() => {
                            if (isCompact) {
                              writeSidebarCollapsed(false);
                              setOpenNavGroups((prev) => ({ ...prev, [group.id]: true }));
                            } else {
                              toggleNavGroup(group.id, isOpen);
                            }
                          }}
                          className={`ws-nav-item ws-nav-accordion-trigger ${
                            showParentHighlight
                              ? 'ws-nav-item-active'
                              : hasActiveChild
                                ? 'ws-nav-accordion-has-active'
                                : ''
                          }`}
                          title={isCompact ? `${group.label} — ${zone.label}` : undefined}
                          aria-label={isCompact ? group.label : undefined}
                          aria-expanded={isCompact ? undefined : isOpen}
                        >
                          {showParentHighlight && (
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
                          <GroupIcon className="ws-nav-icon" aria-hidden="true" />
                          <span className="ws-nav-text ws-nav-accordion-label" aria-hidden={isCompact}>
                            {group.label}
                          </span>
                          <ChevronDown
                            className={`ws-nav-accordion-chevron ${isOpen ? 'ws-nav-accordion-chevron-open' : ''}`}
                            aria-hidden="true"
                          />
                        </button>

                        {!isCompact && isOpen && (
                          <ul className="ws-nav-sublist" aria-label={`Submenu ${group.label}`}>
                            {groupApps.map((subApp) => {
                              const SubIcon = subApp.icon;
                              const isSubActive = subApp.id === activeAppId;
                              return (
                                <li key={subApp.id}>
                                  <button
                                    type="button"
                                    onClick={() => handleSelectApp(subApp.id)}
                                    className={`ws-nav-item ws-nav-subitem ${
                                      isSubActive ? 'ws-nav-item-active' : ''
                                    }`}
                                    aria-current={isSubActive ? 'page' : undefined}
                                  >
                                    {isSubActive && (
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
                                    <SubIcon className="ws-nav-icon ws-nav-subicon" aria-hidden="true" />
                                    <span className="ws-nav-text">{subApp.label}</span>
                                  </button>
                                </li>
                              );
                            })}
                          </ul>
                        )}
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
          onBeforeNavigate={confirmLeave}
          activeZoneLabel={activeZone?.label ?? null}
          activeAppLabel={
            activeApp
              ? activeApp.navGroup
                ? `${activeApp.navGroup.label} / ${activeApp.label}`
                : activeApp.label
              : null
          }
          templateLabel={collapsed ? templateLabel : null}
          onOpenMobileNav={() => setMobileNavOpen(true)}
        />

        {!authLoading && !isAdmin && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 border-b border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-800"
          >
            <div className="flex items-center gap-2 font-medium">
              <AlertTriangle className="h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
              <span>
                Sesi login kamu sudah berakhir. Jangan tutup tab ini jika masih ada isian yang belum disalin — login ulang di tab baru lalu lanjutkan.
              </span>
            </div>
            <a
              href="/workspace/login"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-red-700 underline underline-offset-2 hover:text-red-900"
            >
              <span>Login Ulang</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>
        )}

        {showSwitchBanner && viewTemplate && activeTemplate && (
          <div className="ws-switch-banner" role="region" aria-label="Status persiapan tampilan template">
            <p className="ws-switch-banner-text">
              Sedang menyiapkan <strong>{WORKSPACE_VIEW_NAMES[viewTemplate]}</strong> — Website
              publik saat ini masih menampilkan{' '}
              <strong>{WORKSPACE_VIEW_NAMES[activeTemplate]}</strong>.
            </p>
            <div className="ws-switch-banner-actions">
              <a
                href={`/preview/${viewTemplate}`}
                target="_blank"
                rel="noopener noreferrer"
                className="ws-switch-preview-btn"
              >
                Pratinjau
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
              <button
                type="button"
                onClick={handleActivateSelected}
                disabled={isActivating}
                className="ws-switch-activate-btn"
              >
                {isActivating && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                <span>{isActivating ? 'Mengaktifkan…' : 'Aktifkan di Website'}</span>
              </button>
            </div>
          </div>
        )}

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
