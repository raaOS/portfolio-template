/**
 * Video Trimmer — Komponen trim dan crop video di sisi client.
 *
 * Menyediakan UI untuk memotong durasi video dan crop aspect ratio
 * sebelum diupload ke R2, menggunakan rc-slider dan react-easy-crop.
 *
 * @module components/admin/VideoTrimmer
 */
import React, { useState, useRef, useEffect, useCallback } from 'react';
import Slider from 'rc-slider';
import 'rc-slider/assets/index.css';
import Cropper, { Area } from 'react-easy-crop';
import { Play, Pause, ZoomIn, Maximize2 } from 'lucide-react';

interface VideoTrimmerProps {
  file: File;
  onConfirm: (start: number, end: number, crop: Area | null) => void;
  onCancel: () => void;
}

interface MediaSize {
  width: number;
  height: number;
  naturalWidth: number;
  naturalHeight: number;
}

export default function VideoTrimmer({ file, onConfirm, onCancel }: VideoTrimmerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Playback State
  const [duration, setDuration] = useState(0);
  const [range, setRange] = useState<[number, number]>([0, 10]);
  const [isPlaying, setIsPlaying] = useState(false);

  // Crop State
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [aspect, setAspect] = useState<number | undefined>(undefined);
  const [naturalAspect, setNaturalAspect] = useState<number | undefined>(undefined);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<Area | null>(null);

  // Internal Video Source
  const [videoSrc, setVideoSrc] = useState<string>('');

  // Blob URL Lifecycle
  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    requestAnimationFrame(() => setVideoSrc(url));

    return () => {
      URL.revokeObjectURL(url);
    };
  }, [file]);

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

  // Safety check for video element ref
  useEffect(() => {
    if (containerRef.current) {
      const videoEl = containerRef.current.querySelector('video');
      if (videoEl) {
        videoRef.current = videoEl;
        if (!Number.isNaN(videoEl.duration)) {
          const dur = videoEl.duration;
          requestAnimationFrame(() => {
            setDuration(dur);
            if (range[1] === 10 && dur > 0) setRange([0, dur]);
          });
        }
      }
    }
  }, [range]); // Run when range changes to check if we need to expand it to full duration

  const onMediaLoaded = (mediaSize: MediaSize) => {
    // Ensure ref is captured
    if (!videoRef.current && containerRef.current) {
      videoRef.current = containerRef.current.querySelector('video');
    }

    // Initialize duration
    if (videoRef.current) {
      const vidDur = videoRef.current.duration;
      if (!Number.isNaN(vidDur)) {
        setDuration(vidDur);
        if (range[1] === 10) setRange([0, vidDur]);
      }
    }

    // Initialize Aspect Ratio
    if (mediaSize.naturalWidth && mediaSize.naturalHeight) {
      const natAspect = mediaSize.naturalWidth / mediaSize.naturalHeight;
      setNaturalAspect(natAspect);

      // Set initial aspect to Natural (Original) if not set
      if (aspect === undefined) {
        setAspect(natAspect);
      }
    }
  };

  const handleTimeUpdate = () => {
    if (videoRef.current) {
      const currentTime = videoRef.current.currentTime;
      if (currentTime >= range[1]) {
        videoRef.current.currentTime = range[0];
        if (isPlaying) {
          videoRef.current.play();
        }
      }
    }
  };

  const togglePlay = () => {
    if (videoRef.current) {
      if (isPlaying) {
        videoRef.current.pause();
        setIsPlaying(false);
      } else {
        if (videoRef.current.currentTime < range[0] || videoRef.current.currentTime >= range[1]) {
          videoRef.current.currentTime = range[0];
        }
        videoRef.current.play().catch((e) => console.error('Play failed', e));
        setIsPlaying(true);
      }
    }
  };

  const handleSliderChange = (value: number | number[]) => {
    if (Array.isArray(value)) {
      const [start, end] = value;
      setRange([start, end]);
      if (videoRef.current) {
        const tolerance = 0.1;
        if (!isPlaying) {
          if (Math.abs(range[0] - start) > tolerance) {
            videoRef.current.currentTime = start;
          } else if (Math.abs(range[1] - end) > tolerance) {
            videoRef.current.currentTime = end;
          }
        }
      }
    }
  };

  const onCropCompleteEvent = useCallback((_croppedArea: Area, croppedAreaPixels: Area) => {
    setCroppedAreaPixels(croppedAreaPixels);
  }, []);

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  // Aspect Ratio Options
  // We define this inside render to access 'naturalAspect'
  const aspectOptions = [
    { label: 'Free', value: undefined },
    { label: 'Original', value: naturalAspect },
    { label: '16:9', value: 16 / 9 },
    { label: '9:16', value: 9 / 16 },
    { label: '4:5', value: 4 / 5 },
    { label: '1:1', value: 1 / 1 },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Potong Video"
      onClick={(e) => e.stopPropagation()}
      className="animate-in motion-reduce:animate-none fade-in fixed inset-0 z-50 flex items-center justify-center bg-[#0D0D10]/85 p-4 duration-200"
    >
      <div className="flex h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border-[1.5px] border-[#0D0D10] bg-white">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b-[1.5px] border-[#0D0D10] bg-[#F8F8F6] p-4">
          <div>
            <h3 className="text-base font-bold text-[#0D0D10]">Potong &amp; Sesuaikan Video</h3>
            <p className="text-xs text-[#64646E]">Atur durasi dan area tampilan sebelum memilih kompresi</p>
          </div>

          <button
            type="button"
            onClick={onCancel}
            aria-label="Tutup pemotong video"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border-[1.5px] border-transparent text-[#2E2E35] transition-colors hover:border-[#0D0D10] hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB]"
          >
            ✕
          </button>
        </div>

        {/* Main Area: Cropper */}
        <div ref={containerRef} className="group relative flex-1 overflow-hidden bg-black">
          <Cropper
            video={videoSrc}
            crop={crop}
            zoom={zoom}
            aspect={aspect}
            onCropChange={setCrop}
            onCropComplete={onCropCompleteEvent}
            onZoomChange={setZoom}
            onMediaLoaded={onMediaLoaded}
            mediaProps={
              {
                playsInline: true,
                crossOrigin: 'anonymous',
                onTimeUpdate: handleTimeUpdate,
                onEnded: () => setIsPlaying(false),
                onClick: togglePlay,
              } as React.VideoHTMLAttributes<HTMLVideoElement>
            }
          />

          {/* Controls Overlay (Top Right) */}
          <div className="absolute right-4 top-4 z-10 flex flex-col gap-2 rounded-lg border-[1.5px] border-[#0D0D10] bg-white p-2 text-xs">
            <span className="flex items-center gap-1 font-bold text-[#0D0D10]">
              <Maximize2 size={12} /> Rasio
            </span>
            <div className="flex flex-col gap-1">
              {aspectOptions.map((opt) => (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => setAspect(opt.value)}
                  className={`rounded border px-2 py-1 font-semibold transition-colors ${
                    aspect === opt.value && (opt.value !== undefined || aspect === undefined)
                      ? 'border-[#0D0D10] bg-[#1E45FB] text-white'
                      : 'border-[#0D0D10]/30 bg-white text-[#0D0D10] hover:bg-[#F8F8F6]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Centered Play Control */}
          {!isPlaying && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-white/40">
                <Play className="ml-1 h-8 w-8 text-white" fill="currentColor" />
              </div>
            </div>
          )}
        </div>

        {/* Bottom Panel */}
        <div className="shrink-0 space-y-4 border-t-[1.5px] border-[#0D0D10] bg-[#F8F8F6] p-4">
          <div className="flex items-end gap-4">
            {/* Play Button */}
            <button
              type="button"
              onClick={togglePlay}
              aria-label={isPlaying ? 'Jeda video' : 'Putar video'}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border-[1.5px] border-[#0D0D10] bg-white text-[#0D0D10] transition-colors hover:bg-[#1E45FB] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB]"
              title={isPlaying ? 'Jeda' : 'Putar'}
            >
              {isPlaying ? (
                <Pause size={20} fill="currentColor" />
              ) : (
                <Play size={20} fill="currentColor" className="ml-0.5" />
              )}
            </button>

            {/* Slider & Info */}
            <div className="flex-1 space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-[#0D0D10]">
                <span>Durasi</span>
                <span className="font-mono">
                  {formatTime(range[0])} - {formatTime(range[1])} / {formatTime(duration)}
                </span>
              </div>
              <div className="px-1">
                <Slider
                  range
                  min={0}
                  max={duration || 10}
                  step={0.1}
                  value={range}
                  onChange={handleSliderChange as (value: number | number[]) => void}
                  trackStyle={[{ backgroundColor: '#1E45FB', height: 6 }]}
                  handleStyle={[
                    {
                      borderColor: '#0D0D10',
                      backgroundColor: '#fff',
                      opacity: 1,
                      height: 18,
                      width: 18,
                      marginTop: -6,
                      cursor: 'ew-resize',
                    },
                    {
                      borderColor: '#0D0D10',
                      backgroundColor: '#fff',
                      opacity: 1,
                      height: 18,
                      width: 18,
                      marginTop: -6,
                      cursor: 'ew-resize',
                    },
                  ]}
                  railStyle={{ backgroundColor: '#d1d5db', height: 6 }}
                />
              </div>
            </div>
          </div>

          {/* Footer Actions */}
          <div className="mt-2 flex items-center justify-between border-t border-[#0D0D10]/15 pt-3">
            <div className="flex items-center gap-2">
              <ZoomIn size={16} className="text-[#2E2E35]" aria-hidden="true" />
              <input
                type="range"
                min={1}
                max={3}
                step={0.1}
                value={zoom}
                aria-label="Perbesar area video"
                onChange={(e) => setZoom(Number(e.target.value))}
                className="h-1.5 w-32 cursor-pointer appearance-none rounded-lg bg-[#0D0D10]/15 accent-[#1E45FB]"
                title="Perbesar"
              />
            </div>

            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={onCancel}
                className="inline-flex h-9 items-center justify-center rounded-lg border-[1.5px] border-[#0D0D10] bg-white px-4 text-sm font-semibold text-[#0D0D10] transition-colors hover:bg-[#F8F8F6] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB]"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => onConfirm(range[0], range[1], croppedAreaPixels)}
                className="inline-flex h-9 items-center justify-center rounded-lg border-[1.5px] border-[#0D0D10] bg-[#1E45FB] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#1738D8] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB]"
              >
                Lanjut Pilih Kompresi
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
