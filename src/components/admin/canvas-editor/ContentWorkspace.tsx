'use client';

import { useState } from 'react';
import dynamic from 'next/dynamic';
import { LayoutGroup, motion, useReducedMotion } from 'motion/react';
import {
  Brain,
  BriefcaseBusiness,
  Camera,
  Compass,
  FolderKanban,
  Loader2,
  MessageSquare,
  MonitorPlay,
  PhoneCall,
  User,
} from 'lucide-react';

function PanelLoading() {
  return (
    <div className="flex items-center justify-center gap-2 py-16 text-sm text-neutral-500">
      <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Memuat panel…
    </div>
  );
}

const AdminProjectsClient = dynamic(() => import('@/app/workspace/projects/AdminProjectsClient'), {
  ssr: false,
  loading: () => <PanelLoading />,
});

const ProfilePanel = dynamic(() => import('@/app/workspace/desktop/panels/ProfilePanel'), {
  ssr: false,
  loading: () => <PanelLoading />,
});

const WorkflowPanel = dynamic(() => import('@/app/workspace/desktop/panels/WorkflowPanel'), {
  ssr: false,
  loading: () => <PanelLoading />,
});

const ArchivePanel = dynamic(() => import('@/app/workspace/desktop/panels/ArchivePanel'), {
  ssr: false,
  loading: () => <PanelLoading />,
});

const SkillsPanel = dynamic(() => import('@/app/workspace/desktop/panels/SkillsPanel'), {
  ssr: false,
  loading: () => <PanelLoading />,
});

const AdminExperienceClient = dynamic(
  () => import('@/app/workspace/content/experience/AdminExperienceClient'),
  { ssr: false, loading: () => <PanelLoading /> }
);

const AdminContactClient = dynamic(
  () => import('@/app/workspace/communications/contacts/AdminContactClient'),
  { ssr: false, loading: () => <PanelLoading /> }
);

const AdminTestimonialClient = dynamic(
  () => import('@/app/workspace/communications/notifications/AdminTestimonialClient'),
  { ssr: false, loading: () => <PanelLoading /> }
);

const LoaderPanel = dynamic(() => import('@/app/workspace/desktop/panels/LoaderPanel'), {
  ssr: false,
  loading: () => <PanelLoading />,
});

type PanelKey =
  | 'projects'
  | 'profile'
  | 'workflow'
  | 'gallery'
  | 'skills'
  | 'experience'
  | 'contacts'
  | 'testimonials'
  | 'loader';

const MENU: { key: PanelKey; label: string; icon: typeof FolderKanban }[] = [
  { key: 'projects', label: 'Showcase', icon: FolderKanban },
  { key: 'profile', label: 'Bio & Status', icon: User },
  { key: 'workflow', label: 'Cara Kerja', icon: Compass },
  { key: 'gallery', label: 'Galeri Foto', icon: Camera },
  { key: 'skills', label: 'Keahlian', icon: Brain },
  { key: 'experience', label: 'Pengalaman', icon: BriefcaseBusiness },
  { key: 'contacts', label: 'Kontak', icon: PhoneCall },
  { key: 'testimonials', label: 'Testimoni', icon: MessageSquare },
  { key: 'loader', label: 'Loader', icon: MonitorPlay },
];

function ActivePanel({
  panel,
  profileVariant,
}: {
  panel: PanelKey;
  profileVariant: 'default' | 'canvas';
}) {
  switch (panel) {
    case 'projects':
      return <AdminProjectsClient />;
    case 'profile':
      return <ProfilePanel variant={profileVariant} />;
    case 'workflow':
      return <WorkflowPanel />;
    case 'gallery':
      return <ArchivePanel />;
    case 'skills':
      return <SkillsPanel />;
    case 'experience':
      return <AdminExperienceClient hideHeader />;
    case 'contacts':
      return <AdminContactClient hideHeader />;
    case 'testimonials':
      return <AdminTestimonialClient />;
    case 'loader':
      return <LoaderPanel />;
  }
}

export default function ContentWorkspace({
  profileVariant = 'canvas',
  navLabel = 'Konten canvas',
}: {
  profileVariant?: 'default' | 'canvas';
  navLabel?: string;
} = {}) {
  const [panel, setPanel] = useState<PanelKey>('projects');
  const prefersReducedMotion = useReducedMotion();

  return (
    <div className="flex min-h-0 flex-1">
      <aside className="w-44 shrink-0 border-r border-neutral-200 bg-white">
        <LayoutGroup id={`content-nav-${profileVariant}`}>
          <nav aria-label={navLabel} className="space-y-0.5 p-2">
            <p className="px-2 pb-1.5 pt-1 text-[11px] font-medium text-neutral-500">Konten situs</p>
            {MENU.map((item) => {
              const Icon = item.icon;
              const active = panel === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setPanel(item.key)}
                  aria-current={active ? 'page' : undefined}
                  className={`relative flex w-full cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13px] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 ${active
                    ? 'font-medium text-neutral-900'
                    : 'text-neutral-600 hover:bg-neutral-50 hover:text-neutral-900'
                    }`}
                >
                  {active && (
                    <motion.span
                      layoutId="canvas-nav-active-pill"
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 rounded-md border-[1.5px] border-[#0D0D10] bg-[#CDF22B]"
                      transition={
                        prefersReducedMotion
                          ? { duration: 0 }
                          : { type: 'spring', stiffness: 460, damping: 36, mass: 0.7 }
                      }
                    />
                  )}
                  <Icon className="relative z-10 h-4 w-4 shrink-0" aria-hidden />
                  <span className="relative z-10">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </LayoutGroup>
      </aside>

      <div className="min-h-0 flex-1 overflow-y-auto" data-lenis-prevent data-canvas-content-scroll>
        <motion.div
          key={panel}
          initial={prefersReducedMotion ? false : { opacity: 0, y: 8, scale: 0.996 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: prefersReducedMotion ? 0 : 0.2, ease: [0.22, 1, 0.36, 1] }}
        >
          <ActivePanel panel={panel} profileVariant={profileVariant} />
        </motion.div>
      </div>
    </div>
  );
}
