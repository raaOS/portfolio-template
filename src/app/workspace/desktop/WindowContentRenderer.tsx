'use client';

import React, { Suspense } from 'react';
import dynamic from 'next/dynamic';
import { motion, useReducedMotion } from 'motion/react';
import AdminLoading from '@/components/admin/AdminLoading';

// ─── Lazy-loaded CRUD client components ───
// Each component is the actual CRUD panel rendered inside an admin window.
// They are lazy-loaded so opening a folder doesn't pull in all CRUD bundles.

const ProjectsPanel = dynamic(() => import('@/app/workspace/projects/AdminProjectsClient'), {
  ssr: false,
  loading: () => <AdminLoading size="page" />,
});

const ProfilePanel = dynamic(() => import('./panels/ProfilePanel'), {
  ssr: false,
  loading: () => <AdminLoading size="page" />,
});

const ExperiencePanel = dynamic(
  () => import('@/app/workspace/content/experience/AdminExperienceClient'),
  { ssr: false, loading: () => <AdminLoading size="page" /> }
);

const SkillsPanel = dynamic(() => import('./panels/SkillsPanel'), {
  ssr: false,
  loading: () => <AdminLoading size="page" />,
});

const WorkflowPanel = dynamic(() => import('./panels/WorkflowPanel'), {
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

const ExplorerPanel = dynamic(() => import('@/app/workspace/projects/explorer/AdminExplorerClient'), {
  ssr: false,
  loading: () => <AdminLoading size="page" />,
});

const EventPagesPanel = dynamic(
  () => import('@/app/workspace/projects/event-pages/AdminEventPagesClient'),
  { ssr: false, loading: () => <AdminLoading size="page" /> }
);

const AppearancePanel = dynamic(() => import('./panels/AppearancePanel'), {
  ssr: false,
  loading: () => <AdminLoading size="page" />,
});

const DesktopIconsPanel = dynamic(() => import('./panels/DesktopIconsPanel'), {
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
  () => import('@/app/workspace/communications/feedback/AdminFeedbackClient'),
  { ssr: false, loading: () => <AdminLoading size="page" /> }
);

const ContactsPanel = dynamic(
  () => import('@/app/workspace/communications/contacts/AdminContactClient'),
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
  workflow: WorkflowPanel,
  archive: ArchivePanel,
  labels: LabelsPanel,
  explorer: ExplorerPanel,
  eventPages: EventPagesPanel,
  appearance: AppearancePanel,
  desktopIcons: DesktopIconsPanel,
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

// Editor visual penuh (Majalah & Canvas) mengelola scroll internalnya sendiri.
const FULLBLEED_APPS = new Set(['magazine', 'canvas', 'notifications']);

interface WindowContentRendererProps {
  appId: string;
}

export default function WindowContentRenderer({ appId }: WindowContentRendererProps) {
  const prefersReducedMotion = useReducedMotion();
  const Panel = PANEL_MAP[appId];

  if (!Panel) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-zinc-500">
        Modul &quot;{appId}&quot; belum tersedia.
      </div>
    );
  }

  const isFullbleed = FULLBLEED_APPS.has(appId);

  return (
    <Suspense fallback={<AdminLoading size="page" />}>
      <motion.div
        key={appId}
        initial={prefersReducedMotion ? false : { opacity: 0, y: 8, scale: 0.996 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: prefersReducedMotion ? 0 : 0.22, ease: [0.22, 1, 0.36, 1] }}
        className={isFullbleed ? 'ws-panel-fullbleed' : 'ws-panel-scroll'}
        data-lenis-prevent
      >
        <Panel />
      </motion.div>
    </Suspense>
  );
}
