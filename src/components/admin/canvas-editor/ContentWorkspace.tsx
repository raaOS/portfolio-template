'use client';

import { useState } from 'react';
import dynamic from 'next/dynamic';
import {
  Brain,
  BriefcaseBusiness,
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

const AdminProjectsClient = dynamic(() => import('@/app/admin/projects/AdminProjectsClient'), {
  ssr: false,
  loading: () => <PanelLoading />,
});

const ProfilePanel = dynamic(() => import('@/app/admin/desktop/panels/ProfilePanel'), {
  ssr: false,
  loading: () => <PanelLoading />,
});

const SkillsPanel = dynamic(() => import('@/app/admin/desktop/panels/SkillsPanel'), {
  ssr: false,
  loading: () => <PanelLoading />,
});

const AdminExperienceClient = dynamic(
  () => import('@/app/admin/content/experience/AdminExperienceClient'),
  { ssr: false, loading: () => <PanelLoading /> }
);

const AdminContactClient = dynamic(
  () => import('@/app/admin/communications/contacts/AdminContactClient'),
  { ssr: false, loading: () => <PanelLoading /> }
);

const AdminTestimonialClient = dynamic(
  () => import('@/app/admin/communications/notifications/AdminTestimonialClient'),
  { ssr: false, loading: () => <PanelLoading /> }
);

const LoaderPanel = dynamic(() => import('@/app/admin/desktop/panels/LoaderPanel'), {
  ssr: false,
  loading: () => <PanelLoading />,
});

type PanelKey =
  | 'projects'
  | 'profile'
  | 'skills'
  | 'experience'
  | 'contacts'
  | 'testimonials'
  | 'loader';

const MENU: { key: PanelKey; label: string; icon: typeof FolderKanban }[] = [
  { key: 'projects', label: 'Karya', icon: FolderKanban },
  { key: 'profile', label: 'Profil', icon: User },
  { key: 'skills', label: 'Skills', icon: Brain },
  { key: 'experience', label: 'Pengalaman', icon: BriefcaseBusiness },
  { key: 'contacts', label: 'Kontak', icon: PhoneCall },
  { key: 'testimonials', label: 'Testimoni', icon: MessageSquare },
  { key: 'loader', label: 'Loader', icon: MonitorPlay },
];

function ActivePanel({ panel }: { panel: PanelKey }) {
  switch (panel) {
    case 'projects':
      return <AdminProjectsClient />;
    case 'profile':
      return <ProfilePanel />;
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

export default function ContentWorkspace() {
  const [panel, setPanel] = useState<PanelKey>('projects');

  return (
    <div className="flex min-h-0 flex-1">
      <aside className="w-44 shrink-0 border-r border-neutral-200 bg-white">
        <nav aria-label="Konten canvas" className="space-y-0.5 p-2">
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
                className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13px] ${
                  active
                    ? 'bg-neutral-100 font-medium text-neutral-900'
                    : 'text-neutral-600 hover:bg-neutral-50 hover:text-neutral-900'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden />
                {item.label}
              </button>
            );
          })}
        </nav>
      </aside>

      <div className="min-h-0 flex-1 overflow-y-auto" data-lenis-prevent data-canvas-content-scroll>
        <ActivePanel panel={panel} />
      </div>
    </div>
  );
}
