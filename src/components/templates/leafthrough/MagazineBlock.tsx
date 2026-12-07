import type { CSSProperties, ReactNode } from 'react';
import type {
  MagazineBlock,
  MagazineBlockStyle,
  MagazineContactBinding,
  MagazineProjectBinding,
} from '@/types/magazine';

export interface MagazineBlockProps {
  block: MagazineBlock;
  project?: MagazineProjectBinding;
  contact?: MagazineContactBinding;
  mode?: 'editor' | 'public';
}

function typography(style: MagazineBlockStyle): CSSProperties {
  return {
    fontFamily: style.fontFamily,
    fontSize: style.fontSize ? `${style.fontSize}px` : undefined,
    fontWeight: style.fontWeight,
    lineHeight: style.lineHeight,
    letterSpacing:
      typeof style.letterSpacing === 'number' ? `${style.letterSpacing}px` : undefined,
    textAlign: style.align,
    color: style.color,
    textTransform: style.uppercase ? 'uppercase' : undefined,
  };
}

function box(block: MagazineBlock): CSSProperties {
  return {
    position: 'absolute',
    left: block.x,
    top: block.y,
    width: block.w,
    height: block.h,
    zIndex: block.z,
    textAlign: block.style.align,
    borderRadius: block.style.radius,
  };
}

function textBody(block: MagazineBlock): ReactNode {
  const text = block.content.text || '';
  const style: CSSProperties = {
    ...typography(block.style),
    margin: 0,
    whiteSpace: 'pre-wrap',
    overflowWrap: 'anywhere',
  };

  if (block.type === 'heading') {
    return (
      <h2 className="lt-block-heading" style={style}>
        {text}
      </h2>
    );
  }
  if (block.type === 'quote') {
    return (
      <blockquote className="lt-block-quote" style={style}>
        {text}
      </blockquote>
    );
  }
  return (
    <p className="lt-block-text" style={style}>
      {text}
    </p>
  );
}

function ImageBlock({
  block,
  mode,
}: {
  block: MagazineBlock;
  mode: 'editor' | 'public';
}) {
  const src = block.content.mediaUrl;
  const alt = block.content.alt || block.content.text || '';

  if (!src) {
    if (mode === 'public') return null;
    return (
      <div className="lt-block-placeholder" style={typography(block.style)}>
        Gambar
      </div>
    );
  }

  return (
    <img
      className="lt-block-image"
      src={src}
      alt={alt}
      draggable={false}
      style={{
        display: 'block',
        width: '100%',
        height: '100%',
        objectFit: block.style.fit || 'contain',
        borderRadius: block.style.radius,
      }}
    />
  );
}

function ProjectBlock({
  block,
  project,
  mode,
}: {
  block: MagazineBlock;
  project?: MagazineProjectBinding;
  mode: 'editor' | 'public';
}) {
  if (!project) {
    if (mode === 'public') return null;
    return (
      <div className="lt-block-placeholder" style={typography(block.style)}>
        Pilih karya
      </div>
    );
  }

  const meta = [project.client, project.year].filter(Boolean).join(' · ');

  return (
    <div className="lt-project-card">
      {project.coverUrl ? (
        <img className="lt-project-cover" src={project.coverUrl} alt="" draggable={false} />
      ) : (
        <div className="lt-project-cover lt-project-cover--empty" aria-hidden="true" />
      )}
      <div className="lt-project-body" style={typography(block.style)}>
        <strong className="lt-project-title">{project.title}</strong>
        {meta ? <span className="lt-project-meta">{meta}</span> : null}
      </div>
    </div>
  );
}

function ContactBlock({
  block,
  contact,
  mode,
}: {
  block: MagazineBlock;
  contact?: MagazineContactBinding;
  mode: 'editor' | 'public';
}) {
  const lines = [
    contact?.email,
    contact?.phone,
    contact?.whatsapp,
    contact?.address,
  ].filter((line): line is string => Boolean(line && line.trim()));

  if (!lines.length) {
    if (mode === 'public') return null;
    return (
      <div className="lt-block-placeholder" style={typography(block.style)}>
        Kontak belum diisi
      </div>
    );
  }

  return (
    <ul className="lt-contact-list" style={typography(block.style)}>
      {lines.map((line) => (
        <li key={line}>{line}</li>
      ))}
    </ul>
  );
}

/** Render satu blok dokumen majalah. Server-safe (tanpa hook). */
export default function MagazineBlockView({
  block,
  project,
  contact,
  mode = 'editor',
}: MagazineBlockProps) {
  const common = {
    'data-magazine-block-id': block.id,
    'data-magazine-block-type': block.type,
    className: `lt-block lt-block--${block.type}`,
  };

  if (block.type === 'divider') {
    return (
      <div
        {...common}
        style={{
          ...box(block),
          background: block.style.background || block.style.color || '#1c1a17',
        }}
      />
    );
  }

  if (block.type === 'shape') {
    return (
      <div
        {...common}
        style={{
          ...box(block),
          background: block.style.background,
          border:
            block.style.borderWidth && block.style.borderColor
              ? `${block.style.borderWidth}px solid ${block.style.borderColor}`
              : undefined,
        }}
      />
    );
  }

  if (block.type === 'image') {
    if (mode === 'public' && !block.content.mediaUrl) return null;
    return (
      <div {...common} style={box(block)}>
        <ImageBlock block={block} mode={mode} />
      </div>
    );
  }

  if (block.type === 'project') {
    if (mode === 'public' && !project) return null;
    return (
      <div {...common} style={box(block)}>
        <ProjectBlock block={block} project={project} mode={mode} />
      </div>
    );
  }

  if (block.type === 'contact') {
    return (
      <div {...common} style={box(block)}>
        <ContactBlock block={block} contact={contact} mode={mode} />
      </div>
    );
  }

  return (
    <div {...common} style={box(block)}>
      {textBody(block)}
    </div>
  );
}
