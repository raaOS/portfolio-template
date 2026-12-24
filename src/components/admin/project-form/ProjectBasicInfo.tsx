/**
 * Project Basic Info — orchestrator metadata, tag, visibilitas template,
 * perangkat lunak, dan pengaturan komentar pada form Showcase.
 *
 * @module components/admin/project-form/ProjectBasicInfo
 */
import { useState } from 'react';
import { ProjectFormData } from '@/hooks/useProjectForm';
import { Project } from '@/types/projects';
import { Label } from '@/types/labels';
import ProjectMetadataFields from './components/basic-info/ProjectMetadataFields';
import ProjectSoftwarePickerModal from './components/basic-info/ProjectSoftwarePickerModal';
import ProjectSoftwareSection from './components/basic-info/ProjectSoftwareSection';
import ProjectTagEditor from './components/basic-info/ProjectTagEditor';
import ProjectTemplateVisibility from './components/basic-info/ProjectTemplateVisibility';
import ProjectTelemetryFields from './components/basic-info/ProjectTelemetryFields';

interface ProjectBasicInfoProps {
  formData: ProjectFormData;
  errors: Record<string, string>;
  updateField: <K extends keyof ProjectFormData>(field: K, value: ProjectFormData[K]) => void;
  allProjects?: Project[];
  labels?: Label[];
}

export default function ProjectBasicInfo({
  formData,
  errors,
  updateField,
}: ProjectBasicInfoProps) {
  const [isSoftwareModalOpen, setIsSoftwareModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('Adobe Creative Cloud');

  const closeSoftwareModal = () => {
    setIsSoftwareModalOpen(false);
    setSearchQuery('');
  };

  return (
    <div className="space-y-6">
      <ProjectMetadataFields formData={formData} errors={errors} updateField={updateField} />
      <ProjectTagEditor formData={formData} updateField={updateField} />
      <ProjectTemplateVisibility formData={formData} updateField={updateField} />
      <ProjectSoftwareSection
        formData={formData}
        updateField={updateField}
        onOpenModal={() => setIsSoftwareModalOpen(true)}
      />
      <ProjectTelemetryFields formData={formData} updateField={updateField} />

      {isSoftwareModalOpen && (
        <ProjectSoftwarePickerModal
          activeCategory={activeCategory}
          formData={formData}
          searchQuery={searchQuery}
          onActiveCategoryChange={setActiveCategory}
          onClose={closeSoftwareModal}
          onSearchChange={setSearchQuery}
          updateField={updateField}
        />
      )}
    </div>
  );
}
