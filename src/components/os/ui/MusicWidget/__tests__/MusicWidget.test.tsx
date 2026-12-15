import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '@/contexts/LanguageContext';
import MusicPlayerWidget from '../index';

vi.mock('@/contexts/MusicPlayerContext', () => ({
  useMusicPlayer: () => ({
    tracks: [],
    currentTrack: null,
    isPlaying: false,
    position: 0,
    duration: 0,
    progress: 0,
    toggle: vi.fn(),
    next: vi.fn(),
    previous: vi.fn(),
    selectTrack: vi.fn(),
    selectCustomTrack: vi.fn(),
    isLooping: false,
    isShuffling: false,
    toggleLoop: vi.fn(),
    toggleShuffle: vi.fn(),
  }),
}));

vi.mock('../MusicTrigger', () => ({
  default: ({ onToggle }: { onToggle: (e: React.MouseEvent) => void }) => (
    <button type="button" onClick={onToggle}>
      Music
    </button>
  ),
}));

vi.mock('../SearchMode', () => ({
  default: ({
    searchQuery,
    onSearchChange,
  }: {
    searchQuery: string;
    onSearchChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  }) => (
    <input
      aria-label="Search music"
      value={searchQuery}
      onChange={onSearchChange}
    />
  ),
}));

vi.mock('../PlayerMode', () => ({
  default: () => <div data-testid="player-mode" />,
}));

describe('MusicWidget (T-098)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('mengirim AbortSignal saat fetch pencarian dan membatalkan request lama saat query berubah atau unmount', async () => {
    const signals: AbortSignal[] = [];
    const fetchMock = vi.fn((_url: string, init?: RequestInit) => {
      if (init?.signal) signals.push(init.signal);
      return new Promise<Response>(() => {});
    });
    vi.stubGlobal('fetch', fetchMock);

    const { unmount } = render(
      <LanguageProvider>
        <MusicPlayerWidget />
      </LanguageProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Music' }));
    const input = screen.getByLabelText('Search music');

    fireEvent.change(input, { target: { value: 'lofi' } });
    await act(async () => {
      vi.advanceTimersByTime(500);
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(signals).toHaveLength(1);
    expect(signals[0].aborted).toBe(false);

    fireEvent.change(input, { target: { value: 'jazz' } });
    expect(signals[0].aborted).toBe(true);

    await act(async () => {
      vi.advanceTimersByTime(500);
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(signals[1].aborted).toBe(false);

    unmount();
    expect(signals[1].aborted).toBe(true);
  });
});
