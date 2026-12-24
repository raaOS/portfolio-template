/**
 * Image Cropper — Komponen crop gambar dengan react-easy-crop.
 *
 * Menyediakan UI interaktif untuk memotong gambar sebelum diunggah,
 * mendukung aspect ratio dan zoom yang dapat disesuaikan.
 *
 * @module components/admin/ImageCropper
 */
import React, { useState, useCallback, useEffect } from 'react';
import Cropper, { Area } from 'react-easy-crop';
import { X } from 'lucide-react';
import getCroppedImg from '@/utils/cropImage';

interface ImageCropperProps {
  imageSrc: string;
  onCropComplete: (croppedBlob: Blob) => void;
  onCancel: () => void;
}

const ASPECT_RATIOS = [
  { label: 'Bebas', value: undefined },
  { label: '1:1', value: 1 / 1 },
  { label: '4:5', value: 4 / 5 },
  { label: '9:16', value: 9 / 16 },
  { label: '16:9', value: 16 / 9 },
];

export default function ImageCropper({ imageSrc, onCropComplete, onCancel }: ImageCropperProps) {
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [aspect, setAspect] = useState<number | undefined>(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<Area | null>(null);

  const onCropChange = (nextCrop: { x: number; y: number }) => {
    setCrop(nextCrop);
  };

  const onCropCompleteEvent = useCallback((_croppedArea: Area, nextCroppedAreaPixels: Area) => {
    setCroppedAreaPixels(nextCroppedAreaPixels);
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation();
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onCancel]);

  const handleSave = async () => {
    try {
      if (!croppedAreaPixels) return;
      const croppedImage = await getCroppedImg(imageSrc, croppedAreaPixels);
      if (croppedImage) {
        onCropComplete(croppedImage);
      }
    } catch (err) {
      console.warn('[ImageCropper] Gagal memotong gambar:', err);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Potong Gambar"
      onClick={(e) => e.stopPropagation()}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0D0D10]/70 p-2 sm:p-4"
    >
      <div className="flex h-full max-h-[95vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border-[1.5px] border-[#0D0D10] bg-white text-[#0D0D10] sm:max-h-[90vh]">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b-[1.5px] border-[#0D0D10] bg-[#F8F8F6] px-4 py-3">
          <h3 className="text-base font-bold text-[#0D0D10]">Potong Gambar</h3>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Tutup pemotong gambar"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border-[1.5px] border-transparent text-[#2E2E35] transition-colors hover:border-[#0D0D10] hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Cropper Area */}
        <div className="relative min-h-0 flex-1 bg-[#0D0D10]">
          <Cropper
            image={imageSrc}
            crop={crop}
            zoom={zoom}
            aspect={aspect}
            onCropChange={onCropChange}
            onCropComplete={onCropCompleteEvent}
            onZoomChange={setZoom}
          />
        </div>

        {/* Controls */}
        <div className="max-h-[40vh] shrink-0 space-y-3 overflow-y-auto border-t-[1.5px] border-[#0D0D10] bg-[#F8F8F6] p-3 sm:p-4">
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-bold text-[#0D0D10]">Rasio Aspek</span>
            <div className="flex flex-wrap gap-2">
              {ASPECT_RATIOS.map((ratio) => {
                const isSelected = aspect === ratio.value;
                return (
                  <button
                    key={ratio.label}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setAspect(ratio.value)}
                    className={`rounded-lg border-[1.5px] px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB] ${
                      isSelected
                        ? 'border-[#0D0D10] bg-[#1E45FB] text-white'
                        : 'border-[#0D0D10] bg-white text-[#0D0D10] hover:bg-[#F8F8F6]'
                    }`}
                  >
                    {ratio.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="image-cropper-zoom" className="text-xs font-bold text-[#0D0D10]">
              Perbesar
            </label>
            <input
              id="image-cropper-zoom"
              type="range"
              value={zoom}
              min={1}
              max={3}
              step={0.1}
              onChange={(e) => setZoom(Number(e.target.value))}
              className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-[#0D0D10]/15 accent-[#1E45FB] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1E45FB]"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onCancel}
              className="inline-flex h-9 items-center justify-center rounded-lg border-[1.5px] border-[#0D0D10] bg-white px-4 text-sm font-semibold text-[#0D0D10] transition-colors hover:bg-[#F8F8F6] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB]"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="inline-flex h-9 items-center justify-center rounded-lg border-[1.5px] border-[#0D0D10] bg-[#1E45FB] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#1738D8] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB]"
            >
              Potong &amp; Lanjut
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
