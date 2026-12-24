'use client';

import { useState } from 'react';
import { FolderKanban, ImageOff } from 'lucide-react';
import { isVideoLink } from '@/lib/media';

interface MediaPreviewProps {
  src?: string;
  alt: string;
  fallbackLabel?: string;
  fallbackIcon?: 'image' | 'project';
  className?: string;
}

export default function MediaPreview({
  src,
  alt,
  fallbackLabel = 'Media tidak tersedia',
  fallbackIcon = 'image',
  className = '',
}: MediaPreviewProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    const FallbackIcon = fallbackIcon === 'project' ? FolderKanban : ImageOff;
    return (
      <span className={`wsw-media-fallback ${className}`} role="img" aria-label={fallbackLabel}>
        <FallbackIcon size={20} aria-hidden="true" />
        <span className="wsw-media-fallback-text">{fallbackLabel}</span>
      </span>
    );
  }

  if (isVideoLink(src)) {
    return (
      <video
        className={className}
        src={`${src}#t=0.1`}
        autoPlay
        muted
        loop
        playsInline
        preload="metadata"
        aria-label={alt}
        onError={() => setFailed(true)}
      />
    );
  }

  return (
    <img
      className={className}
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
    />
  );
}
