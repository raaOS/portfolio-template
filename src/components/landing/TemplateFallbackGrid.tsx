'use client';

import React from 'react';
import {
  altOf,
  openDemo,
  srcOf,
  type MagazineImage,
} from './magazine/magazineConfig';

interface TemplateFallbackGridProps {
  images: MagazineImage[];
  /** Default: buka demo di tab baru (`openDemo`). */
  onSelect?: (image: MagazineImage, index: number) => void;
}

/**
 * Grid kartu statis (v1.6.25) — dipakai saat `prefers-reduced-motion`,
 * layar sempit/hemat data, atau WebGL gagal. Tiap kartu adalah tombol
 * berlabel "Buka demo <nama>" (aksesibilitas keyboard & pembaca layar).
 */
export function TemplateFallbackGrid({
  images,
  onSelect,
}: TemplateFallbackGridProps) {
  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        overflowY: 'auto',
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(min(240px, 42vw), 1fr))',
        gap: 16,
        alignContent: 'safe center',
        // Ruang atas menghindari tertutup navbar storefront yang fixed
        // (sejak hero copy dihapus, panggung mulai dari atas viewport).
        padding:
          'clamp(78px, 10vh, 98px) clamp(16px, 6vw, 80px) clamp(24px, 4vh, 40px)',
      }}
    >
      {images.map((img, i) => {
        const label = altOf(img) || `Template ${i + 1}`;
        return (
          <button
            key={img.previewUrl || `${img.src}-${i}`}
            type="button"
            onClick={() => (onSelect ? onSelect(img, i) : openDemo(img))}
            aria-label={`Buka demo ${label}`}
            style={{
              position: 'relative',
              aspectRatio: '16 / 10',
              borderRadius: 12,
              overflow: 'hidden',
              border: '1.5px solid #0d0d10',
              background: '#fff',
              cursor: 'pointer',
              padding: 0,
            }}
          >
            <img
              src={srcOf(img)}
              alt={altOf(img)}
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                display: 'block',
              }}
            />
            <span
              style={{
                position: 'absolute',
                left: 10,
                bottom: 10,
                padding: '4px 9px',
                borderRadius: 6,
                background: 'rgba(13, 13, 16, 0.88)',
                color: '#ffffff',
                fontSize: 11.5,
                fontWeight: 600,
                lineHeight: 1.2,
                pointerEvents: 'none',
              }}
            >
              {label}
            </span>
          </button>
        );
      })}
    </div>
  );
}
