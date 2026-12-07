'use client';

import { useEffect, useRef } from 'react';
import { ArrowLeft, ArrowRight, X } from 'lucide-react';
import { resolveStorageUrl } from '@/lib/urlResolver';
import type { Project } from '@/types/projects';

const NARRATIVE_LABELS: Array<[keyof NonNullable<Project['narrative']>, string]> = [
  ['context', 'Konteks'],
  ['challenge', 'Tantangan'],
  ['solution', 'Solusi'],
  ['impact', 'Dampak'],
  ['result', 'Hasil'],
  ['concept', 'Konsep'],
  ['process', 'Proses'],
  ['detail', 'Detail'],
];

const pad = (value: number) => String(value).padStart(2, '0');

function clipText(value: string | undefined | null, max: number): string {
  const clean = (value ?? '').replace(/\s+/g, ' ').trim();
  if (!clean || clean.length <= max) return clean;
  return `${clean.slice(0, Math.max(0, max - 1)).trimEnd()}…`;
}

const paragraphs = (value: string | undefined | null) =>
  (value ?? '')
    .split(/\r?\n+/)
    .map((part) => part.trim())
    .filter(Boolean);

interface WorkDrawerProps {
  works: Project[];
  activeIndex: number | null;
  onClose: () => void;
  onSelect: (index: number) => void;
}

/**
 * Cerita lengkap satu karya. Berupa HTML asli agar teks dapat dipilih,
 * digulir, dan dibaca screen reader.
 */
export default function WorkDrawer({ works, activeIndex, onClose, onSelect }: WorkDrawerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const project = activeIndex === null ? null : works[activeIndex] ?? null;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !project || dialog.open) return;
    if (typeof dialog.showModal === 'function') {
      try {
        dialog.showModal();
      } catch {
        dialog.setAttribute('open', '');
      }
    } else {
      dialog.setAttribute('open', '');
    }
  }, [project]);

  if (!project || activeIndex === null) return null;

  const meta = [
    clipText(project.client, 40),
    project.year ? String(project.year) : '',
    clipText(project.role, 40),
  ]
    .filter(Boolean)
    .join(' · ');

  const description = paragraphs(project.description);
  const descriptionParagraphs = new Set(description.map((part) => part.toLowerCase()));
  const narrative = NARRATIVE_LABELS.map(([key, label]) => ({
    label,
    body: paragraphs(project.narrative?.[key]).filter(
      (part) => !descriptionParagraphs.has(part.toLowerCase())
    ),
  })).filter((section) => section.body.length > 0);

  const gallery = (project.galleryItems ?? [])
    .filter((item) => item.isActive !== false)
    .map((item) => ({
      src: resolveStorageUrl(item.kind === 'image' ? item.src : item.poster ?? ''),
      alt: item.alt || project.title,
      kind: item.kind,
    }))
    .filter((item) => item.src);
  const legacyGallery = (project.gallery ?? []).map((src) => ({
    src: resolveStorageUrl(src),
    alt: project.title,
    kind: 'image' as const,
  }));
  const images = (gallery.length ? gallery : legacyGallery).slice(0, 6);

  const specs: Array<[string, string]> = [
    ['Peran', clipText(project.role, 80)],
    ['Linimasa', clipText(project.timeline, 80)],
    ['Tim', clipText(project.team, 80)],
    [
      'Perangkat',
      (project.software ?? [])
        .map((tool) => clipText(tool, 32))
        .filter(Boolean)
        .join(', '),
    ],
    [
      'Tipe',
      project.type === 'visual_art'
        ? 'Visual art'
        : project.type === 'commercial'
          ? 'Commercial'
          : '',
    ],
  ].filter((entry): entry is [string, string] => Boolean(entry[1]));

  const tags = (project.tags ?? []).map((tag) => clipText(tag, 32)).filter(Boolean);

  return (
    <dialog
      ref={dialogRef}
      className="leafthrough-drawer"
      aria-labelledby="leafthrough-drawer-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <article className="leafthrough-drawer-card">
        <button
          type="button"
          className="leafthrough-drawer-close"
          aria-label="Tutup cerita karya"
          onClick={onClose}
        >
          <X size={20} />
        </button>

        <p className="leafthrough-drawer-eyebrow">
          Karya {pad(activeIndex + 1)} / {pad(works.length)}
        </p>
        <h2 id="leafthrough-drawer-title">{clipText(project.title, 120)}</h2>
        {meta ? <p className="leafthrough-drawer-meta">{meta}</p> : null}

        {description.length ? (
          <div className="leafthrough-drawer-body">
            {description.map((part, index) => (
              <p key={`description-${index}`}>{part}</p>
            ))}
          </div>
        ) : null}

        {narrative.length ? (
          <div className="leafthrough-drawer-narrative">
            {narrative.map((section) => (
              <section key={section.label}>
                <h3>{section.label}</h3>
                {section.body.map((part, index) => (
                  <p key={`${section.label}-${index}`}>{part}</p>
                ))}
              </section>
            ))}
          </div>
        ) : null}

        {images.length ? (
          <div className="leafthrough-drawer-gallery">
            {images.map((image, index) => (
              <figure key={`${image.src}-${index}`}>
                <img src={image.src} alt={image.alt} loading="lazy" />
                {image.kind === 'video' ? <figcaption>Video</figcaption> : null}
              </figure>
            ))}
          </div>
        ) : null}

        {specs.length ? (
          <dl className="leafthrough-drawer-specs">
            {specs.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        ) : null}

        {tags.length ? <p className="leafthrough-drawer-tags">{tags.join(' · ')}</p> : null}

        <footer className="leafthrough-drawer-foot">
          <button
            type="button"
            onClick={() => onSelect(activeIndex - 1)}
            disabled={activeIndex <= 0}
          >
            <ArrowLeft size={16} />
            Sebelumnya
          </button>
          <span>
            {pad(activeIndex + 1)} / {pad(works.length)}
          </span>
          <button
            type="button"
            onClick={() => onSelect(activeIndex + 1)}
            disabled={activeIndex >= works.length - 1}
          >
            Berikutnya
            <ArrowRight size={16} />
          </button>
        </footer>
      </article>
    </dialog>
  );
}
