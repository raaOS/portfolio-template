export function createPreviewSlug(title: string) {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

export function hasProjectFormTabErrors(
  errors: Record<string, string>,
  tabId: 'ringkasan' | 'proses' | 'galeri'
) {
  if (!errors || Object.keys(errors).length === 0) return false;

  if (tabId === 'ringkasan') {
    return !!(
      errors.title ||
      errors.slug ||
      errors.description ||
      errors.client ||
      errors.year ||
      errors.role ||
      errors.team ||
      errors.timeline ||
      errors.software ||
      errors.cover
    );
  }

  if (tabId === 'proses') {
    return Object.keys(errors).some((key) => key.startsWith('narrative.'));
  }

  return !!(errors.gallery || Object.keys(errors).some((key) => key.startsWith('gallery')));
}
