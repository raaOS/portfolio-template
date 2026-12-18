'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight, X } from 'lucide-react';
import { CheckMark } from '@/components/storefront/StorefrontMotion';
import { altOf, templateIdOf, type MagazineImage } from './magazine/magazineConfig';

interface LiveTemplateInfoPanelProps {
  img: MagazineImage;
  mode: 'side' | 'sheet';
  onClose?: () => void;
}

/**
 * Panel deskripsi & detail template yang tampil di samping Live Web (desktop)
 * atau sebagai sheet buka-tutup lewat tombol "Info" (HP / layar sempit).
 */
export function LiveTemplateInfoPanel({
  img,
  mode,
  onClose,
}: LiveTemplateInfoPanelProps) {
  const title = altOf(img) || 'Template Portofolio';
  const tplId = templateIdOf(img);
  const features = img.features ?? [];

  return (
    <aside
      className={`mag-info-panel mag-info-panel-${mode}`}
      aria-label={`Detail template ${title}`}
    >
      <div className="mag-info-scroll">
        <div className="mag-info-top">
          {img.badge && <span className="mag-info-badge">{img.badge}</span>}
          {img.priceLabel && <span className="mag-info-price">{img.priceLabel}</span>}
          {mode === 'sheet' && onClose && (
            <button
              type="button"
              onClick={onClose}
              className="mag-info-sheet-close"
              aria-label="Kembali ke demo live"
            >
              <X size={16} strokeWidth={1.75} aria-hidden="true" />
            </button>
          )}
        </div>

        <h2 className="mag-info-title">{title}</h2>
        {img.subtitle && <p className="mag-info-subtitle">{img.subtitle}</p>}

        {img.audience && (
          <p className="mag-info-audience">
            <strong>Cocok untuk:</strong> {img.audience}
          </p>
        )}

        {img.description && <p className="mag-info-desc">{img.description}</p>}

        {features.length > 0 && (
          <ul className="mag-info-features">
            {features.map((feat) => (
              <li key={feat}>
                <span className="mag-info-check" aria-hidden="true">
                  <CheckMark />
                </span>
                <span>{feat}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="mag-info-footer">
        {img.orderable !== false && (
          <Link href={`/checkout?template=${tplId}`} className="mag-info-cta">
            <span>Pesan {title}</span>
            <ArrowRight size={15} strokeWidth={1.75} aria-hidden="true" />
          </Link>
        )}
        {mode === 'sheet' && onClose && (
          <button type="button" onClick={onClose} className="mag-info-back-btn">
            Kembali ke Demo Live
          </button>
        )}
        <p className="mag-info-guarantee">
          Sekali bayar · Gratis 10 GB R2 · Aktif 1×24 jam · Garansi 7 hari
        </p>
      </div>
    </aside>
  );
}
