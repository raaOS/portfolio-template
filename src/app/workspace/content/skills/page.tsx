'use client';

import { AdminAuthGuard } from '../../components/AdminAuthGuard';
import SkillsPanel from '../../desktop/panels/SkillsPanel';

export default function AdminSkillsPage() {
  return (
    <AdminAuthGuard>
      <SkillsPanel />
    </AdminAuthGuard>
  );
}
