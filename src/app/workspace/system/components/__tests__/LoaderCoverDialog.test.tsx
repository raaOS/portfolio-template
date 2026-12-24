import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import LoaderCoverDialog from '../LoaderCoverDialog';

const covers = [
  { id: 'a', title: 'Promo Streaming', imageSrc: '/a.jpg' },
  { id: 'b', title: 'Rindu', imageSrc: '/b.jpg' },
  { id: 'c', title: 'Politik Pop Digital', imageSrc: '/c.jpg' },
];

function renderDialog(selectedIds: string[], overrides?: Partial<React.ComponentProps<typeof LoaderCoverDialog>>) {
  const props: React.ComponentProps<typeof LoaderCoverDialog> = {
    templateLabel: 'Infinite Canvas',
    covers,
    selectedIds,
    maxImages: 2,
    onToggle: vi.fn(),
    onClear: vi.fn(),
    onClose: vi.fn(),
    ...overrides,
  };
  render(<LoaderCoverDialog {...props} />);
  return props;
}

describe('LoaderCoverDialog', () => {
  beforeAll(() => {
    if (typeof HTMLDialogElement === 'undefined') return;
    if (typeof HTMLDialogElement.prototype.showModal !== 'function') {
      HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
        this.setAttribute('open', '');
      };
    }
    if (typeof HTMLDialogElement.prototype.close !== 'function') {
      HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
        this.removeAttribute('open');
      };
    }
  });

  it('menandai cover terpilih dengan urutan dan memanggil onToggle saat diklik', () => {
    const props = renderDialog(['b']);
    const checkbox = screen.getByRole('checkbox', { name: /Lepas Rindu \(urutan #1\)/i });
    expect(checkbox.getAttribute('aria-checked')).toBe('true');

    const other = screen.getByRole('checkbox', { name: /Pilih Promo Streaming/i });
    fireEvent.click(other);
    expect(props.onToggle).toHaveBeenCalledWith('a');
  });

  it('menonaktifkan cover lain saat batas tercapai', () => {
    renderDialog(['a', 'b']);
    expect(
      screen.getByText(/Batas 2 gambar tercapai/i)
    ).toBeTruthy();
    const third = screen.getByRole('checkbox', { name: /Pilih Politik Pop Digital/i });
    expect((third as HTMLButtonElement).disabled).toBe(true);
  });

  it('menyaring cover berdasarkan kata kunci pencarian', () => {
    renderDialog([]);
    fireEvent.change(screen.getByPlaceholderText(/Cari judul Showcase/i), {
      target: { value: 'rindu' },
    });
    expect(screen.getByRole('checkbox', { name: /Pilih Rindu/i })).toBeTruthy();
    expect(screen.queryByRole('checkbox', { name: /Pilih Promo Streaming/i })).toBeNull();
  });

  it('meneruskan aksi kosongkan dan tutup', () => {
    const props = renderDialog(['a']);
    fireEvent.click(screen.getByRole('button', { name: /Kosongkan/i }));
    expect(props.onClear).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Selesai' }));
    expect(props.onClose).toHaveBeenCalled();
  });
});
