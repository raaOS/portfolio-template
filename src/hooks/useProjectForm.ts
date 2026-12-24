import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Project,
  CreateProjectData,
  UpdateProjectData,
  GalleryItem,
  GalleryGroup,
} from '@/types/projects';
import { isVideoLink, detectImageDimensions } from '@/lib/media';
import { Comment } from '@/lib/magic';

/**
 * Project Form Hook — Form state management untuk create/edit Showcase.
 *
 * Menangani validasi, gallery CRUD (flat + grouped), auto-detect dimensi gambar,
 * deteksi perubahan belum disimpan (isDirty), dan transformasi data ke format submit.
 *
 * @module useProjectForm
 */

export interface ProjectFormData {
  title: string;
  client: string;
  year: number;
  description: string;
  cover: string;
  coverWidth: number;
  coverHeight: number;
  gallery: string;
  galleryItems: GalleryItem[];
  galleryGroups: GalleryGroup[];
  visibleTemplates: string[];
  tags: string;
  status: 'published' | 'draft';
  autoplay: boolean;
  muted: boolean;
  loop: boolean;
  playsInline: boolean;
  id?: string;
  slug?: string;
  likes?: number;
  shares?: number;
  allowComments?: boolean;
  initialCommentCount?: number;
  // Case Study Fields
  role?: string;
  timeline?: string;
  team?: string;
  software?: string[];
  type?: 'commercial' | 'visual_art';
  narrative: {
    // Commercial
    context?: string;
    challenge?: string;
    solution?: string;
    impact?: string;
    result?: string; // Legacy

    // Visual Art
    concept?: string;
    process?: string;
    detail?: string;
  };
  comparison: {
    beforeImage: string;
    beforeType: 'image' | 'video';
    afterImage: string;
    afterType: 'image' | 'video';
  };
  comments?: Comment[];
}

function createInitialFormData(project?: Project): ProjectFormData {
  const galleryItems: GalleryItem[] =
    project?.galleryItems && project.galleryItems.length > 0
      ? project.galleryItems.map((item) => ({
          ...item,
          kind: item.kind || (isVideoLink(item.src) ? 'video' : 'image'),
          isActive: item.isActive ?? true,
        }))
      : (project?.gallery || [])
          .filter((src) => src.trim())
          .map((src) => ({
            kind: isVideoLink(src) ? 'video' : 'image',
            src,
            isActive: true,
          }));

  return {
    title: project?.title || '',
    client: project?.client || '',
    year: project?.year || new Date().getFullYear(),
    description: project?.description || '',
    cover: project?.cover || '',
    coverWidth: project?.coverWidth || 800,
    coverHeight: project?.coverHeight || 600,
    gallery: project?.gallery?.join(', ') || '',
    galleryItems,
    galleryGroups: project?.galleryGroups || [],
    visibleTemplates: project?.visibleTemplates || [],
    tags: project?.tags?.join(', ') || '',
    status: project?.status || 'published',
    autoplay: project?.autoplay ?? true,
    muted: project?.muted ?? true,
    loop: project?.loop ?? true,
    playsInline: project?.playsInline ?? true,
    id: project?.id,
    slug: project?.slug,
    likes: project?.likes ?? 0,
    shares: project?.shares ?? 0,
    allowComments: project?.allowComments ?? true,
    initialCommentCount: 0,

    // Case Study Fields
    role: project?.role || '',
    timeline: project?.timeline || '',
    team: project?.team || '',
    software: project?.software ?? [],
    type: project?.type || 'commercial',

    narrative: {
      context: project?.narrative?.context || '',
      challenge: project?.narrative?.challenge || '',
      solution: project?.narrative?.solution || '',
      impact: project?.narrative?.impact || '',
      result: project?.narrative?.result || '',
      concept: project?.narrative?.concept || '',
      process: project?.narrative?.process || '',
      detail: project?.narrative?.detail || '',
    },
    comparison: {
      beforeImage: project?.comparison?.beforeImage || '',
      beforeType: project?.comparison?.beforeType || 'image',
      afterImage: project?.comparison?.afterImage || '',
      afterType: project?.comparison?.afterType || 'image',
    },
  };
}

function serializeDirtySnapshot(data: ProjectFormData): string {
  return JSON.stringify({
    title: data.title,
    client: data.client,
    year: data.year,
    description: data.description,
    cover: data.cover,
    galleryItems: data.galleryItems,
    galleryGroups: data.galleryGroups,
    visibleTemplates: data.visibleTemplates,
    tags: data.tags,
    status: data.status,
    allowComments: data.allowComments,
    role: data.role,
    timeline: data.timeline,
    team: data.team,
    software: data.software,
    type: data.type,
    narrative: data.narrative,
    comparison: data.comparison,
  });
}

export const useProjectForm = (project?: Project) => {
  const [formData, setFormData] = useState<ProjectFormData>(() => createInitialFormData(project));
  const [initialSnapshot, setInitialSnapshot] = useState<string>(() =>
    serializeDirtySnapshot(createInitialFormData(project))
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isDetectingDimensions, setIsDetectingDimensions] = useState(false);
  const dimTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dimSeqRef = useRef(0);

  useEffect(() => {
    return () => {
      if (dimTimerRef.current) clearTimeout(dimTimerRef.current);
    };
  }, []);

  // Re-sync form data when the project prop changes (Sync during render for better purity)
  const [prevProjectMeta, setPrevProjectMeta] = useState({
    id: project?.id,
    updatedAt: project?.updatedAt,
  });
  if (project?.id !== prevProjectMeta.id || project?.updatedAt !== prevProjectMeta.updatedAt) {
    setPrevProjectMeta({ id: project?.id, updatedAt: project?.updatedAt });
    if (project) {
      const nextInitial = createInitialFormData(project);
      setFormData(nextInitial);
      setInitialSnapshot(serializeDirtySnapshot(nextInitial));
    }
  }

  const isDirty = useMemo(
    () => serializeDirtySnapshot(formData) !== initialSnapshot,
    [formData, initialSnapshot]
  );

  const validateForm = () => {
    const newErrors: Record<string, string> = {};
    const maxYear = new Date().getFullYear() + 1;

    if (!formData.title.trim()) newErrors.title = 'Judul showcase wajib diisi';
    else if (formData.title.trim().length < 2) newErrors.title = 'Judul minimal 2 karakter';

    if (!formData.client.trim()) newErrors.client = 'Nama klien wajib diisi';

    if (!formData.year || formData.year < 2000 || formData.year > maxYear) {
      newErrors.year = `Tahun harus antara 2000 dan ${maxYear}`;
    }

    if (!formData.description.trim()) newErrors.description = 'Deskripsi singkat wajib diisi';
    else if (formData.description.trim().length < 5)
      newErrors.description = 'Deskripsi minimal 5 karakter';

    const cleanCover = formData.cover.trim();
    if (!cleanCover) {
      newErrors.cover = 'Media cover wajib diunggah atau diisi tautannya';
    } else if (!/^(\/(?!\/)|https?:\/\/|blob:)/i.test(cleanCover)) {
      newErrors.cover = 'Masukkan tautan media yang valid (diawali https://, http://, atau /)';
    }

    const emptyGroup = formData.galleryGroups.find((g) => !g.name.trim());
    if (emptyGroup) {
      newErrors.galleryGroups = 'Nama grup galeri tidak boleh kosong';
    }

    return newErrors;
  };

  const updateField = <K extends keyof ProjectFormData>(field: K, value: ProjectFormData[K]) => {
    if (field === 'tags' && typeof value === 'string') {
      setFormData((prev) => ({ ...prev, tags: value.toLowerCase() }));
    } else if (field === 'narrative') {
      setFormData((prev) => ({
        ...prev,
        narrative: { ...prev.narrative, ...(value as Record<string, string>) },
      }));
    } else if (field === 'comparison') {
      setFormData((prev) => ({
        ...prev,
        comparison: { ...prev.comparison, ...(value as Record<string, string>) },
      }));
    } else {
      setFormData((prev) => ({ ...prev, [field]: value }));
    }

    if (typeof field === 'string' && errors[field as string]) {
      setErrors((prev) => {
        const newErrs = { ...prev };
        delete newErrs[field as string];
        return newErrs;
      });
    }

    if (field === 'cover' && typeof value === 'string') {
      if (dimTimerRef.current) clearTimeout(dimTimerRef.current);
      dimTimerRef.current = setTimeout(() => {
        void handleDetectDimensions(value.trim());
      }, 350);
    }
  };

  const handleDetectDimensions = async (url: string) => {
    const seq = ++dimSeqRef.current;
    if (!url || !/^(\/(?!\/)|https?:\/\/|blob:)/i.test(url)) return;
    try {
      setIsDetectingDimensions(true);
      const dims = await detectImageDimensions(url);
      if (seq !== dimSeqRef.current) return;
      setFormData((prev) => ({
        ...prev,
        coverWidth: dims.width,
        coverHeight: dims.height,
      }));
    } catch (error) {
      if (seq === dimSeqRef.current) {
        console.error('Error detecting media dimensions:', error);
      }
    } finally {
      if (seq === dimSeqRef.current) {
        setIsDetectingDimensions(false);
      }
    }
  };

  const addGalleryItem = (url: string) => {
    const cleanUrl = url.trim();
    if (!cleanUrl) return false;
    if (formData.galleryItems.some((item) => item.src === cleanUrl)) return false;

    const newItem: GalleryItem = {
      kind: isVideoLink(cleanUrl) ? 'video' : 'image',
      src: cleanUrl,
      isActive: true,
    };

    setFormData((prev) => ({
      ...prev,
      galleryItems: [...prev.galleryItems, newItem],
    }));
    return true;
  };

  const removeGalleryItem = (index: number) => {
    setFormData((prev) => ({
      ...prev,
      galleryItems: prev.galleryItems.filter((_, i) => i !== index),
    }));
  };

  const toggleGalleryItem = (index: number) => {
    setFormData((prev) => ({
      ...prev,
      galleryItems: prev.galleryItems.map((item, i) =>
        i === index ? { ...item, isActive: !item.isActive } : item
      ),
    }));
  };

  const addGalleryGroup = (name: string) => {
    const newGroup: GalleryGroup = {
      id: Math.random().toString(36).slice(2, 11),
      name,
      items: [],
    };
    setFormData((prev) => ({
      ...prev,
      galleryGroups: [...prev.galleryGroups, newGroup],
    }));
  };

  const removeGalleryGroup = (groupId: string) => {
    setFormData((prev) => ({
      ...prev,
      galleryGroups: prev.galleryGroups.filter((g) => g.id !== groupId),
    }));
  };

  const addGalleryItemToGroup = (groupId: string, url: string) => {
    const cleanUrl = url.trim();
    if (!cleanUrl) return false;

    const newItem: GalleryItem = {
      kind: isVideoLink(cleanUrl) ? 'video' : 'image',
      src: cleanUrl,
      isActive: true,
    };

    setFormData((prev) => ({
      ...prev,
      galleryGroups: prev.galleryGroups.map((group) =>
        group.id === groupId ? { ...group, items: [...group.items, newItem] } : group
      ),
    }));
    return true;
  };

  const removeGalleryItemFromGroup = (groupId: string, itemIndex: number) => {
    setFormData((prev) => ({
      ...prev,
      galleryGroups: prev.galleryGroups.map((group) =>
        group.id === groupId
          ? { ...group, items: group.items.filter((_: GalleryItem, i: number) => i !== itemIndex) }
          : group
      ),
    }));
  };

  const toggleGalleryItemInGroup = (groupId: string, itemIndex: number) => {
    setFormData((prev) => ({
      ...prev,
      galleryGroups: prev.galleryGroups.map((group) =>
        group.id === groupId
          ? {
              ...group,
              items: group.items.map((item: GalleryItem, i: number) =>
                i === itemIndex ? { ...item, isActive: !item.isActive } : item
              ),
            }
          : group
      ),
    }));
  };

  const updateGroupName = (groupId: string, name: string) => {
    setFormData((prev) => ({
      ...prev,
      galleryGroups: prev.galleryGroups.map((group) =>
        group.id === groupId ? { ...group, name } : group
      ),
    }));
  };

  const getSubmitData = (
    overrideStatus?: 'published' | 'draft'
  ): CreateProjectData | UpdateProjectData | null => {
    const validationErrors = validateForm();
    setErrors(validationErrors);

    if (Object.keys(validationErrors).length > 0) return null;

    const cleanComparison = {
      ...formData.comparison,
      beforeImage: formData.comparison.beforeImage.trim(),
      afterImage: formData.comparison.afterImage.trim(),
    };

    const basePayload = {
      ...formData,
      cover: formData.cover.trim(),
      status: overrideStatus ?? formData.status,
      initialCommentCount: 0,
      tags: formData.tags
        .split(',')
        .map((tag) => tag.trim())
        .filter((tag) => tag),
      gallery: formData.galleryItems.map((item) => item.src),
      galleryItems: formData.galleryItems,
      galleryGroups: formData.galleryGroups.map((g) => ({ ...g, name: g.name.trim() })),
      visibleTemplates: formData.visibleTemplates,
      narrative: formData.narrative,
    };

    if (project) {
      const updatePayload: UpdateProjectData = {
        ...basePayload,
        id: project.id,
        comparison: cleanComparison.beforeImage
          ? cleanComparison
          : project.comparison
            ? null
            : undefined,
      };
      return updatePayload;
    }

    const createPayload: CreateProjectData = {
      ...basePayload,
      comparison: cleanComparison.beforeImage ? cleanComparison : undefined,
    };
    return createPayload;
  };

  return {
    formData,
    errors,
    isDirty,
    isDetectingDimensions,
    updateField,
    addGalleryItem,
    removeGalleryItem,
    toggleGalleryItem,
    addGalleryGroup,
    removeGalleryGroup,
    addGalleryItemToGroup,
    removeGalleryItemFromGroup,
    toggleGalleryItemInGroup,
    updateGroupName,
    getSubmitData,
    setFieldError: (field: string, msg: string | null) => {
      setErrors((prev) => {
        const newErrs = { ...prev };
        if (msg) {
          newErrs[field] = msg;
        } else {
          delete newErrs[field];
        }
        return newErrs;
      });
    },
  };
};
