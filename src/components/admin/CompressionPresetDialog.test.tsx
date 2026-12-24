import React, { useState } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CompressionPresetProvider,
  useCompressionPreset,
} from './CompressionPresetDialog';
import type { CompressionContext, CompressionPresetId } from '@/lib/media/compressionPresets';

function Harness({
  files,
  context = 'default',
}: {
  files: File[];
  context?: CompressionContext;
}) {
  const { chooseCompressionPreset } = useCompressionPreset();
  const [result, setResult] = useState<string>('idle');

  const trigger = async () => {
    const picked: CompressionPresetId | null = await chooseCompressionPreset({
      files,
      context,
    });
    setResult(picked === null ? 'cancelled' : picked);
  };

  return (
    <div>
      <button type="button" onClick={trigger}>
        Trigger Upload
      </button>
      <span data-testid="result">{result}</span>
    </div>
  );
}

describe('CompressionPresetDialog', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    // jsdom belum mengimplementasikan HTMLDialogElement.prototype.showModal/close penuh
    HTMLDialogElement.prototype.showModal = vi.fn(function (this: HTMLDialogElement) {
      this.setAttribute('open', '');
    });
    HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
      this.removeAttribute('open');
    });
  });

  it('menampilkan popup dan hanya menyelesaikan upload setelah user memilih preset & klik Mulai Unggah', async () => {
    const file = new File([new Uint8Array(2048)], 'clip.mp4', { type: 'video/mp4' });

    render(
      <CompressionPresetProvider>
        <Harness files={[file]} />
      </CompressionPresetProvider>
    );

    fireEvent.click(screen.getByText('Trigger Upload'));

    expect(await screen.findByText('Pilih Kompresi Unggahan')).toBeInTheDocument();
    expect(screen.getByTestId('result').textContent).toBe('idle');

    // Pilih Ringan & Cepat (veryfast)
    fireEvent.click(screen.getByRole('radio', { name: /Ringan & Cepat/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Mulai Unggah' }));

    await waitFor(() => {
      expect(screen.getByTestId('result').textContent).toBe('low');
    });
  });

  it('membatalkan upload (mengembalikan null) saat user klik Batal', async () => {
    const file = new File([new Uint8Array(2048)], 'foto.png', { type: 'image/png' });

    render(
      <CompressionPresetProvider>
        <Harness files={[file]} context="wallpaper" />
      </CompressionPresetProvider>
    );

    fireEvent.click(screen.getByText('Trigger Upload'));

    expect(await screen.findByText('Pilih Kompresi Wallpaper')).toBeInTheDocument();
    expect(screen.getByText(/Maks 2560px/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Batal' }));

    await waitFor(() => {
      expect(screen.getByTestId('result').textContent).toBe('cancelled');
    });
  });

  it('langsung melewati popup (original) untuk berkas non-gambar/non-video seperti audio & SVG', async () => {
    const audio = new File([new Uint8Array(1024)], 'track.mp3', { type: 'audio/mpeg' });

    render(
      <CompressionPresetProvider>
        <Harness files={[audio]} />
      </CompressionPresetProvider>
    );

    fireEvent.click(screen.getByText('Trigger Upload'));

    await waitFor(() => {
      expect(screen.getByTestId('result').textContent).toBe('original');
    });
    expect(screen.queryByText('Pilih Kompresi Unggahan')).not.toBeInTheDocument();
  });

  it('menonaktifkan opsi Asli untuk video .mov dan memindahkan fokus saat navigasi panah berulang', async () => {
    const mov = new File([new Uint8Array(2048)], 'rekaman.mov', { type: 'video/quicktime' });

    render(
      <CompressionPresetProvider>
        <Harness files={[mov]} />
      </CompressionPresetProvider>
    );

    fireEvent.click(screen.getByText('Trigger Upload'));
    expect(await screen.findByText('Pilih Kompresi Unggahan')).toBeInTheDocument();

    const originalRadio = screen.getByRole('radio', { name: /Asli/i });
    expect(originalRadio).toBeDisabled();

    const lowRadio = screen.getByRole('radio', { name: /Ringan & Cepat/i });
    const mediumRadio = screen.getByRole('radio', { name: /Seimbang/i });
    const highRadio = screen.getByRole('radio', { name: /Tajam & Padat/i });

    lowRadio.focus();
    fireEvent.keyDown(lowRadio, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(mediumRadio);
    fireEvent.keyDown(mediumRadio, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(highRadio);
    expect(highRadio).toHaveAttribute('aria-checked', 'true');
  });

  it('menahan tombol Escape agar tidak menutup modal induk di bawahnya', async () => {
    const parentEscSpy = vi.fn();
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') parentEscSpy();
    });

    const file = new File([new Uint8Array(1024)], 'img.jpg', { type: 'image/jpeg' });
    render(
      <CompressionPresetProvider>
        <Harness files={[file]} />
      </CompressionPresetProvider>
    );

    fireEvent.click(screen.getByText('Trigger Upload'));
    expect(await screen.findByText('Pilih Kompresi Unggahan')).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });

    await waitFor(() => {
      expect(screen.getByTestId('result').textContent).toBe('cancelled');
    });
    expect(parentEscSpy).not.toHaveBeenCalled();
  });

  it('menonaktifkan opsi Asli untuk foto HEIC agar wajib dikonversi ke WebP', async () => {
    const heic = new File([new Uint8Array(2048)], 'foto.heic', { type: 'image/heic' });
    render(
      <CompressionPresetProvider>
        <Harness files={[heic]} />
      </CompressionPresetProvider>
    );

    fireEvent.click(screen.getByText('Trigger Upload'));
    expect(await screen.findByText('Pilih Kompresi Unggahan')).toBeInTheDocument();

    const originalRadio = screen.getByRole('radio', { name: /Asli/i });
    expect(originalRadio).toBeDisabled();
  });
});
