import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import SaveActionBar, { useSaveBar, type SaveResult } from '../SaveActionBar';
import { formatSaveError } from '@/lib/admin/saveFeedback';

function TestSaveHarness({
  onSaveImpl,
  autoClearSavedMs = 500,
}: {
  onSaveImpl: () => Promise<SaveResult | boolean>;
  autoClearSavedMs?: number;
}) {
  const saveBar = useSaveBar({ autoClearSavedMs, warnOnUnload: false });
  return (
    <div>
      <button type="button" onClick={saveBar.markDirty}>
        Ubah Data
      </button>
      <button
        type="button"
        onClick={() => void saveBar.runSave(onSaveImpl, { allowSupersede: true })}
      >
        Simpan Instan
      </button>
      <SaveActionBar
        status={saveBar.status}
        errorMessage={saveBar.errorMessage}
        onSave={() => void saveBar.runSave(onSaveImpl)}
        onDiscard={saveBar.clearDirty}
        onDismissError={saveBar.dismissError}
      />
    </div>
  );
}

describe('formatSaveError', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('menerjemahkan kode status HTTP ke alasan Bahasa Indonesia yang jelas', () => {
    expect(formatSaveError(null, 401)).toContain('Sesi login');
    expect(formatSaveError(null, 403)).toContain('token keamanan');
    expect(formatSaveError(null, 413)).toContain('terlalu besar');
    expect(formatSaveError(null, 429)).toContain('Terlalu banyak permintaan');
    expect(formatSaveError(null, 400, 'Judul wajib diisi')).toContain('Judul wajib diisi');
    expect(formatSaveError(null, 503)).toContain('HTTP 503');
  });

  it('mendeteksi error jaringan dan AbortError', () => {
    expect(formatSaveError(new TypeError('Failed to fetch'))).toContain('Gagal terhubung');
    expect(formatSaveError(new DOMException('timeout', 'AbortError'))).toContain('timeout');
  });
});

describe('SaveActionBar & useSaveBar', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('transisi penuh: idle → dirty → saving → saved → auto-hide', async () => {
    let resolveSave!: (value: SaveResult) => void;
    const onSaveImpl = vi.fn(
      () =>
        new Promise<SaveResult>((resolve) => {
          resolveSave = resolve;
        })
    );

    render(<TestSaveHarness onSaveImpl={onSaveImpl} autoClearSavedMs={200} />);

    // Awal idle: tidak tampil
    expect(screen.queryByRole('status')).toBeNull();

    // Ubah data → muncul tombol Batal & Simpan Perubahan
    fireEvent.click(screen.getByText('Ubah Data'));
    expect(screen.getByText('Ada perubahan belum disimpan')).toBeInTheDocument();
    expect(screen.getByText('Batal')).toBeInTheDocument();

    // Klik Simpan → tombol berubah jadi Menyimpan, tanpa persen palsu
    fireEvent.click(screen.getByText('Simpan Perubahan'));
    expect(screen.getByRole('button', { name: 'Menyimpan perubahan…' })).toBeDisabled();
    expect(screen.queryByText(/%/)).toBeNull();
    expect(onSaveImpl).toHaveBeenCalledTimes(1);

    // Selesai simpan → muncul animasi ceklis & Berhasil tersimpan
    await act(async () => {
      resolveSave({ ok: true });
    });
    await waitFor(() => expect(screen.getByText('Berhasil tersimpan')).toBeInTheDocument());

    // Setelah autoClearSavedMs → menutup otomatis
    await waitFor(() => expect(screen.queryByText('Berhasil tersimpan')).toBeNull(), {
      timeout: 1500,
    });
  });

  it('menampilkan alasan gagal spesifik + tombol Coba Lagi saat simpan gagal', async () => {
    const onSaveImpl = vi
      .fn<() => Promise<SaveResult>>()
      .mockResolvedValueOnce({
        ok: false,
        error: 'Koneksi internet terputus. Periksa jaringanmu lalu klik Coba Lagi.',
      })
      .mockResolvedValueOnce({ ok: true });

    render(<TestSaveHarness onSaveImpl={onSaveImpl} />);

    fireEvent.click(screen.getByText('Ubah Data'));
    fireEvent.click(screen.getByText('Simpan Perubahan'));

    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent('Koneksi internet terputus')
    );

    // Klik Coba Lagi → sukses
    fireEvent.click(screen.getByText('Coba Lagi'));
    await waitFor(() => expect(screen.getByText('Berhasil tersimpan')).toBeInTheDocument());
    expect(onSaveImpl).toHaveBeenCalledTimes(2);
  });

  it('tetap berstatus dirty jika user mengedit lagi saat penyimpanan sedang berjalan (anti race)', async () => {
    let resolveSave!: (value: SaveResult) => void;
    const onSaveImpl = vi.fn(
      () =>
        new Promise<SaveResult>((resolve) => {
          resolveSave = resolve;
        })
    );

    render(<TestSaveHarness onSaveImpl={onSaveImpl} />);

    fireEvent.click(screen.getByText('Ubah Data'));
    fireEvent.click(screen.getByText('Simpan Perubahan'));
    expect(screen.getByRole('button', { name: 'Menyimpan perubahan…' })).toBeInTheDocument();

    // User mengetik lagi sebelum request pertama selesai — tetap 'saving' (tidak muncul tombol Batal/Simpan mati)
    fireEvent.click(screen.getByText('Ubah Data'));
    expect(screen.getByRole('button', { name: 'Menyimpan perubahan…' })).toBeInTheDocument();
    expect(screen.queryByText('Batal')).toBeNull();

    await act(async () => {
      resolveSave({ ok: true });
    });

    // Tidak boleh salah mengaku "Berhasil tersimpan" karena ada editan baru
    await waitFor(() =>
      expect(screen.getByText('Ada perubahan belum disimpan')).toBeInTheDocument()
    );
    expect(screen.queryByText('Berhasil tersimpan')).toBeNull();
  });

  it('allowSupersede mengembalikan hasil asli tugas antrean, bukan { ok: true } palsu', async () => {
    let resolveFirst!: (value: SaveResult) => void;
    let resolveThird!: (value: SaveResult) => void;
    const onSaveImpl = vi
      .fn<() => Promise<SaveResult>>()
      .mockImplementationOnce(() => new Promise((r) => { resolveFirst = r; }))
      .mockImplementationOnce(() => new Promise((r) => { resolveThird = r; }));

    const results: Array<{ call: number; res: SaveResult }> = [];
    let callNum = 0;
    function SupersedeHarness() {
      const bar = useSaveBar({ autoClearSavedMs: 200, warnOnUnload: false });
      return (
        <div>
          <button
            type="button"
            onClick={() => {
              const id = ++callNum;
              void bar
                .runSave(onSaveImpl, { allowSupersede: true })
                .then((res) => results.push({ call: id, res }));
            }}
          >
            Trigger
          </button>
          <SaveActionBar status={bar.status} errorMessage={bar.errorMessage} />
        </div>
      );
    }

    render(<SupersedeHarness />);
    fireEvent.click(screen.getByText('Trigger')); // call 1 (running)
    fireEvent.click(screen.getByText('Trigger')); // call 2 (queued)
    fireEvent.click(screen.getByText('Trigger')); // call 3 (replaces call 2)

    // Call 2 harus langsung diberi status superseded: true (bukan ok: true palsu)
    await waitFor(() =>
      expect(results).toEqual([
        { call: 2, res: { ok: false, superseded: true, error: 'Digantikan oleh perubahan terbaru.' } },
      ])
    );

    await act(async () => {
      resolveFirst({ ok: true });
    });
    await waitFor(() => expect(onSaveImpl).toHaveBeenCalledTimes(2));

    await act(async () => {
      resolveThird({ ok: false, error: 'Gagal di server (500)' });
    });
    await waitFor(() => {
      expect(results.find((r) => r.call === 1)?.res.ok).toBe(false);
      expect(results.find((r) => r.call === 3)?.res).toEqual({
        ok: false,
        error: 'Gagal di server (500)',
        status: undefined,
      });
    });
    expect(screen.getByRole('alert')).toHaveTextContent('Gagal di server (500)');
  });
});
