'use client';

import React, { Suspense } from 'react';
import dynamic from 'next/dynamic';
import AdminLoading from '@/components/admin/AdminLoading';
import { ADMIN_ZONES, OWNER_DEPLOYMENT } from './registry';
import { filterZonesByTemplate, getTemplateScopeLabel } from './templateScope';
import { useActiveTemplate } from './useActiveTemplate';
import type { AdminDesktopActions } from './types';

// ─── Lazy-loaded CRUD client components ───
// Each component is the actual CRUD panel rendered inside an admin window.
// They are lazy-loaded so opening a folder doesn't pull in all CRUD bundles.

const ProjectsPanel = dynamic(() => import('@/app/admin/projects/AdminProjectsClient'), {
  ssr: false,
  loading: () => <AdminLoading size="page" />,
});

const ProfilePanel = dynamic(() => import('./panels/ProfilePanel'), {
  ssr: false,
  loading: () => <AdminLoading size="page" />,
});

const ExperiencePanel = dynamic(
  () => import('@/app/admin/content/experience/AdminExperienceClient'),
  { ssr: false, loading: () => <AdminLoading size="page" /> }
);

const SkillsPanel = dynamic(() => import('./panels/SkillsPanel'), {
  ssr: false,
  loading: () => <AdminLoading size="page" />,
});

const ArchivePanel = dynamic(() => import('./panels/ArchivePanel'), {
  ssr: false,
  loading: () => <AdminLoading size="page" />,
});

const LabelsPanel = dynamic(() => import('./panels/LabelsPanel'), {
  ssr: false,
  loading: () => <AdminLoading size="page" />,
});

const ExplorerPanel = dynamic(() => import('@/app/admin/projects/explorer/AdminExplorerClient'), {
  ssr: false,
  loading: () => <AdminLoading size="page" />,
});

const EventPagesPanel = dynamic(
  () => import('@/app/admin/projects/event-pages/AdminEventPagesClient'),
  { ssr: false, loading: () => <AdminLoading size="page" /> }
);

const AppearancePanel = dynamic(() => import('./panels/AppearancePanel'), {
  ssr: false,
  loading: () => <AdminLoading size="page" />,
});

const DockPanel = dynamic(() => import('./panels/DockPanel'), {
  ssr: false,
  loading: () => <AdminLoading size="page" />,
});

const WidgetsPanel = dynamic(() => import('./panels/WidgetsPanel'), {
  ssr: false,
  loading: () => <AdminLoading size="page" />,
});

const LoaderPanel = dynamic(() => import('./panels/LoaderPanel'), {
  ssr: false,
  loading: () => <AdminLoading size="page" />,
});

const AnalyticsPanel = dynamic(() => import('./panels/AnalyticsPanel'), {
  ssr: false,
  loading: () => <AdminLoading size="page" />,
});

const NotificationsPanel = dynamic(() => import('./panels/NotificationsPanel'), {
  ssr: false,
  loading: () => <AdminLoading size="page" />,
});

const FeedbackPanel = dynamic(
  () => import('@/app/admin/communications/feedback/AdminFeedbackClient'),
  { ssr: false, loading: () => <AdminLoading size="page" /> }
);

const ContactsPanel = dynamic(
  () => import('@/app/admin/communications/contacts/AdminContactClient'),
  { ssr: false, loading: () => <AdminLoading size="page" /> }
);

const ActivityLogPanel = dynamic(
  () => import('./panels/ActivityLogPanel'),
  { ssr: false, loading: () => <AdminLoading size="page" /> }
);

const BackupPanel = dynamic(() => import('./panels/BackupPanel'), {
  ssr: false,
  loading: () => <AdminLoading size="page" />,
});

const HargaPanel = dynamic(() => import('./panels/HargaPanel'), {
  ssr: false,
  loading: () => <AdminLoading size="page" />,
});

const PaymentConfigPanel = dynamic(() => import('./panels/PaymentConfigPanel'), {
  ssr: false,
  loading: () => <AdminLoading size="page" />,
});

const OrdersPanel = dynamic(() => import('./panels/OrdersPanel'), {
  ssr: false,
  loading: () => <AdminLoading size="page" />,
});

const CouponsPanel = dynamic(() => import('./panels/CouponsPanel'), {
  ssr: false,
  loading: () => <AdminLoading size="page" />,
});

const HeroVideosPanel = dynamic(() => import('./panels/HeroVideosPanel'), {
  ssr: false,
  loading: () => <AdminLoading size="page" />,
});

const PetaBisnisPanel = dynamic(() => import('./panels/PetaBisnisPanel'), {
  ssr: false,
  loading: () => <AdminLoading size="page" />,
});

const PetaFiturPanel = dynamic(() => import('./panels/PetaFiturPanel'), {
  ssr: false,
  loading: () => <AdminLoading size="page" />,
});

const MagazineEditorPanel = dynamic(() => import('./panels/MagazineEditorPanel'), {
  ssr: false,
  loading: () => <AdminLoading size="page" />,
});

const CanvasEditorPanel = dynamic(() => import('./panels/CanvasEditorPanel'), {
  ssr: false,
  loading: () => <AdminLoading size="page" />,
});

/**
 * Map dari appId ke panel yang dirender di dalam window desktop admin.
 * Di-export untuk guard test coverage (registry vs PANEL_MAP) — app yang
 * terdaftar di ADMIN_ZONES tapi tiada di sini akan tampil "Panel belum
 * tersedia" (kasus `harga` v1.3.29 & `heroVideos` v1.3.49).
 */
export const PANEL_MAP: Record<string, React.ComponentType> = {
  projects: ProjectsPanel,
  profile: ProfilePanel,
  experience: ExperiencePanel,
  skills: SkillsPanel,
  archive: ArchivePanel,
  labels: LabelsPanel,
  explorer: ExplorerPanel,
  eventPages: EventPagesPanel,
  appearance: AppearancePanel,
  dock: DockPanel,
  widgets: WidgetsPanel,
  loader: LoaderPanel,
  analytics: AnalyticsPanel,
  notifications: NotificationsPanel,
  feedback: FeedbackPanel,
  contacts: ContactsPanel,
  activityLog: ActivityLogPanel,
  backup: BackupPanel,
  harga: HargaPanel,
  payment: PaymentConfigPanel,
  orders: OrdersPanel,
  coupons: CouponsPanel,
  heroVideos: HeroVideosPanel,
  petaBisnis: PetaBisnisPanel,
  petaFitur: PetaFiturPanel,
  magazine: MagazineEditorPanel,
  canvas: CanvasEditorPanel,
};

interface WindowContentRendererProps {
  appId: string;
  actions: AdminDesktopActions;
}

export default function WindowContentRenderer({
  appId,
  actions,
}: WindowContentRendererProps) {
  const { activeTemplate } = useActiveTemplate();

  if (appId.startsWith('folder-')) {
    const zoneId = appId.replace('folder-', '');
    // Zona disaring runtime per template aktif (sinkron dengan ubin desktop)
    const zone = filterZonesByTemplate(ADMIN_ZONES, activeTemplate, OWNER_DEPLOYMENT).find(
      (z) => z.id === zoneId
    );
    if (!zone) {
      return (
        <div className="flex h-full items-center justify-center text-gray-400">
          Folder &quot;{zoneId}&quot; tidak ditemukan
        </div>
      );
    }

    return (
      <div className="admin-folder-grid h-full overflow-y-auto items-start">
        {zone.apps.map((app) => (
          <button
            key={app.id}
            className="admin-folder-app"
            onClick={() => {
              actions.openApp(zone.id, app.id);
            }}
          >
            <div className={`admin-folder-app-icon ${app.iconBg}`}>
              <app.icon className={`h-7 w-7 ${app.iconColor}`} />
            </div>
            <span className="admin-folder-app-label">{app.label}</span>
            {/* Badge cakupan template: "mana punya" terlihat sekali lirik */}
            {app.templateScope && (
              <span
                className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[8px] font-semibold uppercase tracking-wide text-slate-500 dark:bg-slate-800 dark:text-slate-400"
                title="Template yang menampilkan konten app ini"
              >
                {getTemplateScopeLabel(app.templateScope)}
              </span>
            )}
          </button>
        ))}
      </div>
    );
  }

  const Panel = PANEL_MAP[appId];

  if (!Panel) {
    return (
      <div className="flex h-full items-center justify-center text-gray-400">
        Panel &quot;{appId}&quot; belum tersedia
      </div>
    );
  }

  return (
    <Suspense fallback={<AdminLoading size="page" />}>
      <div className="admin-window-panel-scroll" data-lenis-prevent>
        <Panel />
      </div>
    </Suspense>
  );
}
