'use client';

import { useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import { LayoutGroup, motion, useReducedMotion } from 'motion/react';
import { Monitor, Smartphone, Tablet, X } from 'lucide-react';

export type PreviewDeviceKey = 'desktop' | 'tablet' | 'mobile';

export interface PreviewDeviceSpec {
  key: PreviewDeviceKey;
  label: string;
  width: number;
  height: number;
  radius: number;
}

export const PREVIEW_DEVICES: Record<PreviewDeviceKey, PreviewDeviceSpec> = {
  desktop: { key: 'desktop', label: 'Desktop', width: 1440, height: 900, radius: 0 },
  tablet: { key: 'tablet', label: 'Tablet', width: 768, height: 1024, radius: 16 },
  mobile: { key: 'mobile', label: 'HP', width: 390, height: 844, radius: 26 },
};

const DEVICE_ORDER: PreviewDeviceKey[] = ['desktop', 'tablet', 'mobile'];

function DeviceIcon({ device }: { device: PreviewDeviceKey }) {
  if (device === 'tablet') return <Tablet size={13} aria-hidden="true" />;
  if (device === 'mobile') return <Smartphone size={13} aria-hidden="true" />;
  return <Monitor size={13} aria-hidden="true" />;
}

interface PreviewDeviceSwitcherProps {
  value: PreviewDeviceKey;
  onChange: (next: PreviewDeviceKey) => void;
  id?: string;
  showDimensions?: boolean;
  compact?: boolean;
}

/**
 * Switcher rasio device (Desktop / Tablet / HP) bergaya Minimal Brutalism
 * datar dengan pil geser `#CDF22B`. Dipakai bersama di Live Web halaman utama
 * dan halaman `/preview/*` langsung.
 */
export function PreviewDeviceSwitcher({
  value,
  onChange,
  id = 'preview-device-switcher',
  showDimensions = true,
  compact = false,
}: PreviewDeviceSwitcherProps) {
  const reduced = useReducedMotion();
  const activeSpec = PREVIEW_DEVICES[value];

  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        flexShrink: 0,
      }}
    >
      <LayoutGroup id={id}>
        <div
          role="group"
          aria-label="Pilih ukuran layar pratinjau"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 2,
            padding: 2,
            borderRadius: 999,
            background: 'rgba(255, 255, 255, 0.08)',
            border: '1px solid rgba(255, 255, 255, 0.16)',
          }}
        >
          {DEVICE_ORDER.map((key) => {
            const spec = PREVIEW_DEVICES[key];
            const active = value === key;
            return (
              <button
                key={key}
                type="button"
                className="mag-live-ctrl"
                aria-pressed={active}
                aria-label={compact ? spec.label : undefined}
                title={`${spec.label} (${spec.width}×${spec.height})`}
                onClick={() => onChange(key)}
                style={{
                  position: 'relative',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  padding: compact ? '4px 7px' : '4px 9px',
                  minHeight: 0,
                  minWidth: 0,
                  border: 'none',
                  borderRadius: 999,
                  background: 'transparent',
                  color: active ? '#0D0D10' : 'rgba(255, 255, 255, 0.78)',
                  fontSize: 11,
                  fontWeight: active ? 700 : 500,
                  lineHeight: 1.2,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                }}
              >
                {active && (
                  <motion.span
                    layoutId={`${id}-pill`}
                    aria-hidden="true"
                    transition={
                      reduced
                        ? { duration: 0 }
                        : { type: 'spring', stiffness: 460, damping: 36, mass: 0.7 }
                    }
                    style={{
                      position: 'absolute',
                      inset: 0,
                      borderRadius: 999,
                      background: '#CDF22B',
                      border: '1px solid #0D0D10',
                    }}
                  />
                )}
                <span
                  style={{
                    position: 'relative',
                    zIndex: 1,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                  }}
                >
                  <DeviceIcon device={key} />
                  {!compact && <span>{spec.label}</span>}
                </span>
              </button>
            );
          })}
        </div>
      </LayoutGroup>

      {showDimensions && (
        <span
          style={{
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
            fontSize: 10.5,
            color: 'rgba(255, 255, 255, 0.62)',
            whiteSpace: 'nowrap',
          }}
        >
          {activeSpec.width}×{activeSpec.height}
        </span>
      )}
    </div>
  );
}

/**
 * Pembungkus halaman `/preview/[template]` dan `/preview/leafthrough`:
 * - Jika dibuka di dalam iframe (`embed=1` atau `window.self !== window.top`),
 *   render `children` langsung tanpa bilah tambahan.
 * - Jika dibuka langsung di tab baru, tampilkan bilah kontrol rasio device
 *   (Desktop / Tablet / HP) di tepi bawah agar klien bisa menguji responsif
 *   di ukuran Tablet (`768×1024`) dan HP (`390×844`) secara nyata.
 */
const noopSubscribe = () => () => {};
const getClientMounted = () => true;
const getServerMounted = () => false;
const getClientEmbedded = () =>
  window.self !== window.top || new URLSearchParams(window.location.search).get('embed') === '1';
const getServerEmbedded = () => true;

/**
 * Di atas seluruh lapisan template/OS (dock OS 99_999, dock popover 100_000,
 * boot 999_999, critical modal 1_000_000) supaya bilah kendali pratinjau tidak
 * pernah tertutup konten atau dock template.
 */
const PREVIEW_BAR_Z_INDEX = 1_000_001;
/** Tinggi menu bar OS (32 px pada layar >=640 px) + jarak 16 px. */
const DOCK_SAFE_TOP = 48;

export function PreviewDeviceFrame({
  children,
  templateTitle,
  hasBottomDock = false,
}: {
  children: ReactNode;
  templateTitle?: string;
  /** Template punya dock bawah-tengah saat fullscreen (mis. os-desktop); bilah dipindah ke atas dock. */
  hasBottomDock?: boolean;
}) {
  const mounted = useSyncExternalStore(noopSubscribe, getClientMounted, getServerMounted);
  const isEmbedded = useSyncExternalStore(noopSubscribe, getClientEmbedded, getServerEmbedded);
  const [device, setDevice] = useState<PreviewDeviceKey>('desktop');
  const [barHidden, setBarHidden] = useState(false);
  const [viewport, setViewport] = useState(() =>
    typeof window === 'undefined'
      ? { w: 1280, h: 800 }
      : { w: window.innerWidth, h: window.innerHeight }
  );

  useEffect(() => {
    const syncViewport = () => {
      setViewport({ w: window.innerWidth, h: window.innerHeight });
    };
    window.addEventListener('resize', syncViewport);
    return () => window.removeEventListener('resize', syncViewport);
  }, []);

  const embedSrc = useMemo(() => {
    if (!mounted || typeof window === 'undefined') return '';
    const url = new URL(window.location.href);
    url.searchParams.set('embed', '1');
    return `${url.pathname}${url.search}`;
  }, [mounted]);

  const spec = PREVIEW_DEVICES[device];
  const isFrameMode = mounted && !isEmbedded && device !== 'desktop';
  const showBar = mounted && !isEmbedded && viewport.w >= 640;
  const dockAvoided = hasBottomDock && !isFrameMode;

  const frameScale = useMemo(() => {
    if (!isFrameMode) return 1;
    const availW = Math.max(240, viewport.w - 48);
    const availH = Math.max(300, viewport.h - 108);
    return Math.min(availW / spec.width, availH / spec.height, 1);
  }, [isFrameMode, spec.height, spec.width, viewport.h, viewport.w]);

  return (
    <>
      {isFrameMode ? (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 40,
            background: '#0D0D10',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px 24px 82px',
            overflow: 'hidden',
          }}
        >
          {templateTitle && (
            <div
              style={{
                marginBottom: 10,
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                color: 'rgba(255, 255, 255, 0.72)',
                fontSize: 12,
                fontWeight: 600,
              }}
            >
              <span>{templateTitle}</span>
              <span style={{ opacity: 0.4 }}>·</span>
              <span
                style={{
                  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                  color: '#CDF22B',
                }}
              >
                {spec.label} ({spec.width}×{spec.height})
              </span>
            </div>
          )}

          <div
            style={{
              width: Math.round(spec.width * frameScale),
              height: Math.round(spec.height * frameScale),
              borderRadius: Math.max(8, Math.round(spec.radius * frameScale)),
              border: '1.5px solid rgba(255, 255, 255, 0.24)',
              background: '#0D0D10',
              overflow: 'hidden',
              position: 'relative',
              flexShrink: 0,
            }}
          >
            {embedSrc && (
              <iframe
                src={embedSrc}
                title={`Pratinjau ${spec.label}: ${templateTitle || 'Template'}`}
                style={{
                  width: spec.width,
                  height: spec.height,
                  transform: `scale(${frameScale})`,
                  transformOrigin: 'top left',
                  border: 0,
                  display: 'block',
                  background: '#0D0D10',
                }}
              />
            )}
          </div>
        </div>
      ) : (
        children
      )}

      {showBar && (
        <div
          data-testid="preview-device-bar"
          style={{
            position: 'fixed',
            left: '50%',
            ...(dockAvoided ? { top: DOCK_SAFE_TOP } : { bottom: 16 }),
            transform: 'translateX(-50%)',
            zIndex: PREVIEW_BAR_Z_INDEX,
            display: 'flex',
            alignItems: 'center',
            gap: 8,
          }}
        >
          {barHidden ? (
            <button
              type="button"
              onClick={() => setBarHidden(false)}
              title="Tampilkan pratinjau rasio device"
              aria-label="Tampilkan pratinjau rasio device"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '7px 12px',
                minHeight: 0,
                minWidth: 0,
                borderRadius: 999,
                border: '1.5px solid rgba(255, 255, 255, 0.22)',
                background: 'rgba(13, 13, 16, 0.92)',
                color: '#ffffff',
                fontSize: 11.5,
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <Monitor size={13} aria-hidden="true" />
              <span>Rasio Device</span>
            </button>
          ) : (
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                padding: '5px 8px 5px 10px',
                borderRadius: 999,
                border: '1.5px solid rgba(255, 255, 255, 0.22)',
                background: 'rgba(13, 13, 16, 0.92)',
                backdropFilter: 'blur(10px)',
              }}
            >
              <PreviewDeviceSwitcher
                value={device}
                onChange={setDevice}
                id="standalone-preview-device"
              />
              <button
                type="button"
                onClick={() => {
                  setDevice('desktop');
                  setBarHidden(true);
                }}
                title="Sembunyikan bilah device"
                aria-label="Sembunyikan bilah device"
                style={{
                  width: 22,
                  height: 22,
                  minHeight: 0,
                  minWidth: 0,
                  borderRadius: '50%',
                  border: 'none',
                  background: 'rgba(255, 255, 255, 0.1)',
                  color: 'rgba(255, 255, 255, 0.72)',
                  display: 'grid',
                  placeItems: 'center',
                  cursor: 'pointer',
                }}
              >
                <X size={12} aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      )}
    </>
  );
}
