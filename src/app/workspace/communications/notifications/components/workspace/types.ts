import type { ChatHistoryMessage, Testimonial } from '@/types/testimonial';
import type { Project } from '@/types/projects';
import { getAvatarColors } from '@/lib/avatar';

export interface DraftTestimonial {
  name: string;
  notificationText: string;
  isActive: boolean;
  messages: ChatHistoryMessage[];
  projectId: string;
}

export function createEmptyDraft(): DraftTestimonial {
  return {
    name: '',
    notificationText: '',
    isActive: true,
    messages: [],
    projectId: '',
  };
}

export function normalizeMessage(message: ChatHistoryMessage): ChatHistoryMessage {
  const type = message.type || 'text';
  const normalized: ChatHistoryMessage = {
    id: Number.isFinite(message.id) ? message.id : createMessageId(),
    text: typeof message.text === 'string' ? message.text : '',
    isMe: message.isMe === true,
    time: typeof message.time === 'string' ? message.time : '',
    type,
  };
  if (type === 'image' && message.imageSrc) {
    normalized.imageSrc = message.imageSrc;
  }
  if (type === 'project') {
    normalized.projectId = message.projectId || '';
  }
  return normalized;
}

export function cloneDraft(draft: DraftTestimonial): DraftTestimonial {
  return {
    ...draft,
    messages: draft.messages.map((message) => ({ ...message })),
  };
}

export function draftFromTestimonial(testimonial: Testimonial): DraftTestimonial {
  return {
    name: testimonial.name || '',
    notificationText: testimonial.notificationText || '',
    isActive: testimonial.isActive !== false,
    messages: Array.isArray(testimonial.messages)
      ? testimonial.messages.map(normalizeMessage)
      : [],
    projectId: testimonial.projectId || '',
  };
}

export function normalizeDraftForSave(draft: DraftTestimonial): DraftTestimonial {
  return {
    name: draft.name.trim(),
    notificationText: draft.notificationText.trim(),
    isActive: draft.isActive !== false,
    messages: draft.messages.map(normalizeMessage),
    projectId: draft.projectId.trim(),
  };
}

export function draftsEqual(a: DraftTestimonial, b: DraftTestimonial): boolean {
  return (
    a.name === b.name &&
    a.notificationText === b.notificationText &&
    a.isActive === b.isActive &&
    a.projectId === b.projectId &&
    JSON.stringify(a.messages) === JSON.stringify(b.messages)
  );
}

export function hasDraftContent(draft: DraftTestimonial): boolean {
  return (
    draft.name.trim().length > 0 ||
    draft.notificationText.trim().length > 0 ||
    draft.messages.length > 0 ||
    draft.projectId.trim().length > 0 ||
    draft.isActive === false
  );
}

export function validateDraftForSave(draft: DraftTestimonial): string | null {
  const normalized = normalizeDraftForSave(draft);
  if (!normalized.name) return 'Nama kontak wajib diisi.';
  if (normalized.name.length > 120) return 'Nama kontak maksimal 120 karakter.';
  if (!normalized.notificationText) return 'Kutipan Testimoni wajib diisi.';
  if (normalized.notificationText.length > 280) return 'Kutipan Testimoni maksimal 280 karakter.';
  if (normalized.messages.length > 100) return 'Maksimal 100 pesan per testimoni.';
  for (const message of normalized.messages) {
    if (message.text.length > 5000) return 'Salah satu pesan melebihi 5000 karakter.';
    if (message.imageSrc && message.imageSrc.length > 1000) {
      return 'URL gambar terlalu panjang.';
    }
  }
  return null;
}

// ID unik per pesan: tetap numerik (sesuai skema ChatHistoryMessage.id) dan
// monoton walau beberapa pesan dibuat dalam milidetik yang sama.
let messageIdFloor = 0;
export function createMessageId(): number {
  const candidate = Date.now() * 1000;
  messageIdFloor = candidate > messageIdFloor ? candidate : messageIdFloor + 1;
  return messageIdFloor;
}

export function formatMessageTime(date: Date = new Date()): string {
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function findProject(projects: Project[], id?: string): Project | null {
  if (!id) return null;
  return projects.find((project) => project.id === id || project.slug === id) || null;
}

export function initialsForName(name: string): string {
  const trimmed = (name || '').trim();
  if (!trimmed) return '?';
  const match = trimmed.match(/[\p{L}\p{N}]/u);
  const char = match ? match[0] : trimmed[0];
  return (char ? [...char][0] : '?').toUpperCase();
}

export function avatarStyleForName(name: string): {
  backgroundColor: string;
  color: string;
} {
  const colors = getAvatarColors(name || '?');
  return {
    backgroundColor: `#${colors.bg}`,
    color: `#${colors.text}`,
  };
}

export function lastMessagePreview(messages?: ChatHistoryMessage[]): string {
  if (!messages || messages.length === 0) return 'Belum ada pesan';
  const last = messages[messages.length - 1];
  const text = (last.text || '').trim();
  if (last.type === 'image') return text || 'Gambar';
  if (last.type === 'project') return text || 'Link project';
  return text || 'Pesan kosong';
}
