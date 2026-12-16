import type { CSSProperties, KeyboardEvent, ReactNode } from 'react';
import type {
  MagazineBlock,
  MagazineBlockAction,
  MagazineBlockStyle,
  MagazineContactBinding,
  MagazineProjectBinding,
  MagazineTheme,
} from '@/types/magazine';

export interface MagazineBlockProps {
  block: MagazineBlock;
  project?: MagazineProjectBinding;
  contact?: MagazineContactBinding;
  theme?: MagazineTheme;
  mode?: 'editor' | 'public';
  /** Aktifkan animasi appear (`fade` | `slide-up` | `pop`) di pratinjau/pembaca langsung. */
  animateEffects?: boolean;
  /** Aktifkan hover & klik aksi langsung pada DOM blok (mis. pratinjau HP). */
  interactiveActions?: boolean;
  onBlockAction?: (action: MagazineBlockAction, block: MagazineBlock) => void;
}

function typography(
  style: MagazineBlockStyle,
  fallbackFont?: string,
  fallbackColor?: string
): CSSProperties {
  return {
    fontFamily: style.fontFamily || fallbackFont,
    fontSize: style.fontSize ? `${style.fontSize}px` : undefined,
    fontWeight: style.fontWeight,
    lineHeight: style.lineHeight,
    letterSpacing:
      typeof style.letterSpacing === 'number' ? `${style.letterSpacing}px` : undefined,
    textAlign: style.align,
    color: style.color || fallbackColor,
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

function textBody(block: MagazineBlock, theme?: MagazineTheme): ReactNode {
  const text = block.content.text || '';
  const fallbackFont =
    block.type === 'heading' || block.type === 'quote'
      ? theme?.headingFont
      : theme?.bodyFont;
  const style: CSSProperties = {
    ...typography(block.style, fallbackFont, theme?.ink),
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
  theme,
  mode,
}: {
  block: MagazineBlock;
  project?: MagazineProjectBinding;
  theme?: MagazineTheme;
  mode: 'editor' | 'public';
}) {
  if (!project) {
    if (mode === 'public') return null;
    return (
      <div className="lt-block-placeholder" style={typography(block.style, theme?.bodyFont, theme?.ink)}>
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
      <div className="lt-project-body" style={typography(block.style, theme?.bodyFont, theme?.ink)}>
        <strong className="lt-project-title">{project.title}</strong>
        {meta ? <span className="lt-project-meta">{meta}</span> : null}
      </div>
    </div>
  );
}

function ContactBlock({
  block,
  contact,
  theme,
  mode,
}: {
  block: MagazineBlock;
  contact?: MagazineContactBinding;
  theme?: MagazineTheme;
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
      <div className="lt-block-placeholder" style={typography(block.style, theme?.bodyFont, theme?.ink)}>
        Kontak belum diisi
      </div>
    );
  }

  return (
    <ul className="lt-contact-list" style={typography(block.style, theme?.bodyFont, theme?.ink)}>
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
  theme,
  mode = 'editor',
  animateEffects = false,
  interactiveActions = false,
  onBlockAction,
}: MagazineBlockProps) {
  const effectType =
    animateEffects && block.effect?.type && block.effect.type !== 'none'
      ? block.effect.type
      : null;
  const hoverType =
    interactiveActions && block.hover && block.hover !== 'none' ? block.hover : null;
  const effectiveAction: MagazineBlockAction | undefined =
    block.action ??
    (block.type === 'project' && project ? { kind: 'project', value: project.id } : undefined);
  const canClick = Boolean(interactiveActions && effectiveAction && onBlockAction);

  const classes = [`lt-block`, `lt-block--${block.type}`];
  if (effectType) classes.push('lt-effect', `lt-effect--${effectType}`);
  if (hoverType) classes.push('lt-hover', `lt-hover--${hoverType}`);
  if (canClick) classes.push('lt-block--interactive');

  const animStyle: CSSProperties = effectType
    ? { animationDelay: `${Math.max(0, block.effect?.delayMs ?? 0)}ms` }
    : {};

  const interactiveProps = canClick
    ? {
        role: 'button' as const,
        tabIndex: 0,
        onClick: () => {
          if (effectiveAction) onBlockAction?.(effectiveAction, block);
        },
        onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            if (effectiveAction) onBlockAction?.(effectiveAction, block);
          }
        },
      }
    : {};

  const common = {
    'data-magazine-block-id': block.id,
    'data-magazine-block-type': block.type,
    ...(effectType ? { 'data-magazine-effect': effectType } : {}),
    ...(hoverType ? { 'data-magazine-hover': hoverType } : {}),
    className: classes.join(' '),
    ...interactiveProps,
  };

  if (block.type === 'divider') {
    return (
      <div
        {...common}
        style={{
          ...box(block),
          ...animStyle,
          background: block.style.background || block.style.color || theme?.ink || '#1c1a17',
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
          ...animStyle,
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
      <div {...common} style={{ ...box(block), ...animStyle }}>
        <ImageBlock block={block} mode={mode} />
      </div>
    );
  }

  if (block.type === 'project') {
    if (mode === 'public' && !project) return null;
    return (
      <div {...common} style={{ ...box(block), ...animStyle }}>
        <ProjectBlock block={block} project={project} theme={theme} mode={mode} />
      </div>
    );
  }

  if (block.type === 'contact') {
    return (
      <div {...common} style={{ ...box(block), ...animStyle }}>
        <ContactBlock block={block} contact={contact} theme={theme} mode={mode} />
      </div>
    );
  }

  return (
    <div {...common} style={{ ...box(block), ...animStyle }}>
      {textBody(block, theme)}
    </div>
  );
}
