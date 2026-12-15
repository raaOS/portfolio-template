import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const chunkMock = vi.hoisted(() => ({
  calls: 0,
  shouldFail: true,
}));

vi.mock('@/components/os/core/DesktopEnvironmentClient', () => {
  chunkMock.calls += 1;
  if (chunkMock.shouldFail) {
    throw new Error('ChunkLoadError');
  }
  return {
    default: () => <div data-testid="desktop-os-loaded">Loaded</div>,
  };
});

vi.mock('@/components/os/ui/DesktopSkeleton', () => ({
  default: () => <div data-testid="desktop-skeleton" />,
}));

vi.mock('@/components/os/ui/DesktopBackground', () => ({
  default: () => <div data-testid="desktop-bg" />,
}));

vi.mock('@/components/os/layers/GhostCursorsLayer', () => ({
  GhostCursorsLayer: () => null,
}));

vi.mock('@/components/os/context/OSSystemContext', () => ({
  useOSOverlaysOptional: () => null,
}));

import HomeOSWrapper from '../HomeOSWrapper';

describe('HomeOSWrapper (T-062)', () => {
  beforeEach(() => {
    chunkMock.calls = 0;
    chunkMock.shouldFail = true;
    vi.useFakeTimers();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    document.documentElement.setAttribute('data-os-booted', 'true');
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    document.documentElement.removeAttribute('data-os-booted');
  });

  it('tombol Reload Desktop memicu ulang useEffect untuk memuat chunk desktop', async () => {
    render(
      <HomeOSWrapper
        siteId="s1"
        aboutData={null}
        experienceData={null}
        hardSkillsData={null}
        projects={[]}
        testimonialsData={null}
        contactData={null}
      />
    );

    // Putaran awal + 1x retry otomatis (2000ms) gagal -> tampil tombol Reload Desktop
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2200);
    });

    const reloadBtn = screen.getByRole('button', { name: 'Reload Desktop' });
    expect(reloadBtn).toBeInTheDocument();
    const callsBeforeReload = chunkMock.calls;

    // Klik Reload Desktop harus memicu percobaan muat ulang (retryCount bertambah)
    chunkMock.shouldFail = false;
    await act(async () => {
      fireEvent.click(reloadBtn);
      await vi.advanceTimersByTimeAsync(2200);
    });

    expect(chunkMock.calls).toBeGreaterThan(callsBeforeReload);
  });
});
