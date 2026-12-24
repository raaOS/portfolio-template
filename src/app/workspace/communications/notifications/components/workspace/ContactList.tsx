'use client';

import { Plus, Search, X } from 'lucide-react';
import type { Testimonial } from '@/types/testimonial';
import {
  avatarStyleForName,
  initialsForName,
  lastMessagePreview,
  type DraftTestimonial,
} from './types';

export type ContactFilter = 'all' | 'active' | 'draft';

interface ContactListProps {
  testimonials: Testimonial[];
  selectedId: string | null;
  isDraftNew: boolean;
  draft: DraftTestimonial;
  draftDirty: boolean;
  search: string;
  onSearchChange: (value: string) => void;
  filter: ContactFilter;
  onFilterChange: (filter: ContactFilter) => void;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onSelect: (testimonial: Testimonial) => void;
  onSelectDraft: () => void;
  onNew: () => void;
}

function matchesSearch(values: Array<string | undefined>, query: string): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  return values.some((value) => (value || '').toLowerCase().includes(needle));
}

export default function ContactList({
  testimonials,
  selectedId,
  isDraftNew,
  draft,
  draftDirty,
  search,
  onSearchChange,
  filter,
  onFilterChange,
  loading,
  error,
  onRetry,
  onSelect,
  onSelectDraft,
  onNew,
}: ContactListProps) {
  const activeCount = testimonials.filter((item) => item.isActive !== false).length;
  const draftRowVisible =
    isDraftNew &&
    (filter === 'all' || filter === 'draft') &&
    matchesSearch([draft.name, draft.notificationText, lastMessagePreview(draft.messages)], search);

  const visibleTestimonials = testimonials.filter((testimonial) => {
    if (filter === 'active' && testimonial.isActive === false) return false;
    if (filter === 'draft' && testimonial.isActive !== false) return false;
    return matchesSearch(
      [
        testimonial.name,
        testimonial.notificationText,
        lastMessagePreview(testimonial.messages),
      ],
      search
    );
  });

  const hasAnyContact = testimonials.length > 0 || isDraftNew;
  const showEmptyFiltered =
    !loading && !error && hasAnyContact && !draftRowVisible && visibleTestimonials.length === 0;
  const showEmptyAll = !loading && !error && !hasAnyContact;

  return (
    <section className="wsw-rail" aria-label="Daftar kontak testimoni">
      <div className="wsw-rail-head">
        <div className="wsw-rail-heading">
          <h1 className="wsw-rail-title">Testimoni</h1>
          <p className="wsw-rail-sub">
            {loading && testimonials.length === 0
              ? 'Memuat kontak…'
              : `${testimonials.length} kontak · ${activeCount} aktif`}
          </p>
        </div>
        <button type="button" className="wsw-text-btn wsw-new-btn" onClick={onNew}>
          <Plus size={16} aria-hidden="true" />
          Baru
        </button>
      </div>

      <div className="wsw-search-wrap">
        <label className="wsw-search">
          <span className="sr-only">Cari kontak</span>
          <Search aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder="Cari kontak atau kutipan…"
            autoComplete="off"
          />
        </label>
        {search ? (
          <button
            type="button"
            className="wsw-search-clear"
            aria-label="Hapus pencarian"
            onClick={() => onSearchChange('')}
          >
            <X size={15} aria-hidden="true" />
          </button>
        ) : null}
      </div>

      <div className="wsw-filter-row" role="group" aria-label="Filter kontak">
        {(
          [
            { id: 'all', label: 'Semua' },
            { id: 'active', label: 'Aktif' },
            { id: 'draft', label: 'Draf' },
          ] as const
        ).map((option) => (
          <button
            key={option.id}
            type="button"
            className="wsw-filter-chip"
            aria-pressed={filter === option.id}
            onClick={() => onFilterChange(option.id)}
          >
            {option.label}
          </button>
        ))}
      </div>

      <div className="wsw-list" aria-busy={loading}>
        {loading && testimonials.length === 0 ? (
          <div className="wsw-skeleton-list" role="status" aria-live="polite">
            <span className="sr-only">Memuat daftar kontak…</span>
            {[0, 1, 2, 3, 4].map((index) => (
              <div key={index} className="wsw-skeleton-row" aria-hidden="true">
                <span className="wsw-skeleton wsw-skeleton-avatar" />
                <span className="wsw-skeleton-lines">
                  <span className="wsw-skeleton wsw-skeleton-line-lg" />
                  <span className="wsw-skeleton wsw-skeleton-line-sm" />
                </span>
              </div>
            ))}
          </div>
        ) : null}

        {!loading && error ? (
          <div className="wsw-state" role="alert">
            <p className="wsw-state-title">Daftar testimoni gagal dimuat.</p>
            <p className="wsw-state-desc">Periksa koneksi internet lalu coba lagi.</p>
            <button type="button" className="wsw-text-btn wsw-text-btn-accent" onClick={onRetry}>
              Coba lagi
            </button>
          </div>
        ) : null}

        {showEmptyAll ? (
          <div className="wsw-state">
            <p className="wsw-state-title">Belum ada kontak</p>
            <p className="wsw-state-desc">
              Tambahkan kontak pertama untuk mulai menyusun chat dan kutipan testimoni.
            </p>
            <button type="button" className="wsw-text-btn wsw-text-btn-accent" onClick={onNew}>
              Tambah kontak
            </button>
          </div>
        ) : null}

        {showEmptyFiltered ? (
          <div className="wsw-state">
            <p className="wsw-state-title">Tidak ada kontak yang cocok</p>
            <p className="wsw-state-desc">Coba kata kunci lain atau ganti filter.</p>
            <button
              type="button"
              className="wsw-text-btn wsw-text-btn-accent"
              onClick={() => {
                onSearchChange('');
                onFilterChange('all');
              }}
            >
              Reset pencarian &amp; filter
            </button>
          </div>
        ) : null}

        {draftRowVisible ? (
          <button
            type="button"
            className="wsw-row"
            aria-current={isDraftNew ? 'true' : undefined}
            onClick={onSelectDraft}
          >
            <span className="wsw-avatar" style={avatarStyleForName(draft.name)} aria-hidden="true">
              {initialsForName(draft.name)}
            </span>
            <span className="wsw-row-main">
              <span className="wsw-row-top">
                <span className="wsw-row-name">{draft.name.trim() || 'Kontak baru'}</span>
                {draftDirty ? (
                  <span className="wsw-badge-draft">{draft.name.trim() ? 'Belum disimpan' : 'Draf'}</span>
                ) : null}
              </span>
              <span className="wsw-row-bottom">
                <span className="wsw-row-preview">
                  {draft.messages.length > 0
                    ? lastMessagePreview(draft.messages)
                    : draft.notificationText.trim() || 'Belum ada kutipan'}
                </span>
              </span>
            </span>
          </button>
        ) : null}

        {visibleTestimonials.map((testimonial) => {
          const selected = !isDraftNew && selectedId === testimonial.id;
          const isDraft = testimonial.isActive === false;
          const preview =
            testimonial.messages && testimonial.messages.length > 0
              ? lastMessagePreview(testimonial.messages)
              : testimonial.notificationText?.trim() || 'Belum ada pesan';
          const lastTime =
            testimonial.messages && testimonial.messages.length > 0
              ? testimonial.messages[testimonial.messages.length - 1].time
              : '';

          return (
            <button
              key={testimonial.id}
              type="button"
              className="wsw-row"
              aria-current={selected ? 'true' : undefined}
              onClick={() => onSelect(testimonial)}
            >
              <span
                className="wsw-avatar"
                style={avatarStyleForName(testimonial.name)}
                aria-hidden="true"
              >
                {initialsForName(testimonial.name)}
              </span>
              <span className="wsw-row-main">
                <span className="wsw-row-top">
                  <span className="wsw-row-name">{testimonial.name}</span>
                  {lastTime ? <span className="wsw-row-time">{lastTime}</span> : null}
                </span>
                <span className="wsw-row-bottom">
                  <span className="wsw-row-preview">{preview}</span>
                  {isDraft ? <span className="wsw-badge-draft">Draf</span> : null}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      <button
        type="button"
        className="wsw-fab"
        aria-label="Tambah kontak baru"
        title="Tambah kontak baru"
        onClick={onNew}
      >
        <Plus size={24} aria-hidden="true" />
      </button>
    </section>
  );
}
