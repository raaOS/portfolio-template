import type { Dispatch, SetStateAction } from 'react';
import type { ProjectFormData } from '@/hooks/useProjectForm';
import type { Comment } from '@/lib/magic';

export type ProjectFormUpdateField = <K extends keyof ProjectFormData>(
  field: K,
  value: ProjectFormData[K]
) => void;

export type ProjectFormTabId = 'ringkasan' | 'proses' | 'galeri';
export type ProjectMediaFormat = 'single' | 'comparison';
export type SetComments = Dispatch<SetStateAction<Comment[]>>;
