'use client';

import { useCallback, useMemo, useState } from 'react';
import type { AdminApp, AdminZone } from './types';
import { ADMIN_ZONES, OWNER_DEPLOYMENT } from './registry';
import { filterZonesByTemplate } from './templateScope';
import { useActiveTemplate } from './useActiveTemplate';

// Urutan zona berpusat pada alur kerja kreatif: konten & tampilan dulu,
// lalu komunikasi, baru sistem operasional owner.
const ZONE_ORDER = ['content', 'display', 'communications', 'system'];

function sortZones(zones: AdminZone[]): AdminZone[] {
  return [...zones].sort((a, b) => {
    const ia = ZONE_ORDER.indexOf(a.id);
    const ib = ZONE_ORDER.indexOf(b.id);
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
  });
}

function resolveActiveSelection(
  zones: AdminZone[],
  selectedAppId: string | null
): { activeZone: AdminZone | null; activeApp: AdminApp | null } {
  if (selectedAppId) {
    for (const zone of zones) {
      const found = zone.apps.find((app) => app.id === selectedAppId);
      if (found) return { activeZone: zone, activeApp: found };
    }
  }
  const firstZone = zones[0] ?? null;
  const firstApp = firstZone?.apps[0] ?? null;
  return { activeZone: firstZone, activeApp: firstApp };
}

export function useAdminDesktop() {
  const [selectedAppId, setSelectedAppId] = useState<string | null>(null);

  // Template yang sedang dikelola (klien = template aktif; owner = pilihan
  // sidebar). App di luar cakupannya disaring secara runtime.
  const { viewTemplate, isLoaded: isTemplateLoaded } = useActiveTemplate();
  const zones = useMemo(
    () =>
      sortZones(
        filterZonesByTemplate(ADMIN_ZONES, viewTemplate, {
          separateOwnerSystem: OWNER_DEPLOYMENT,
        })
      ),
    [viewTemplate]
  );

  // State turunan: bila app terpilih tidak ada di konteks template aktif
  // (mis. owner pindah template), langsung jatuh ke app pertama yang valid.
  const { activeZone, activeApp } = resolveActiveSelection(zones, selectedAppId);

  const activeAppId = activeApp?.id ?? null;

  const selectApp = useCallback(
    (appId: string) => {
      const exists = zones.some((zone) => zone.apps.some((app) => app.id === appId));
      if (exists) {
        setSelectedAppId(appId);
      }
    },
    [zones]
  );

  const openApp = useCallback(
    (_zoneId: string, appId: string) => {
      selectApp(appId);
    },
    [selectApp]
  );

  const actions = useMemo(() => ({ openApp }), [openApp]);

  return {
    zones,
    activeAppId,
    activeZone,
    activeApp,
    isTemplateLoaded,
    selectApp,
    actions,
  };
}
