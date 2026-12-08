import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { createScaffoldDoc } from '@/lib/magazine/scaffold';
import type { MagazinePage } from '@/types/magazine';
import Inspector from '../Inspector';

describe('Inspector — latar gambar halaman', () => {
  const doc = createScaffoldDoc({ siteName: 'Studio Rupa', year: 2026 });
  const page: MagazinePage = {
    ...doc.pages[0],
    background: { kind: 'image', value: '/r2/assets/media/latar.png' },
  };

  it('menampilkan pratinjau gambar dan menghapusnya kembali ke kertas', () => {
    const onUpdatePage = vi.fn();

    render(
      <Inspector
        doc={doc}
        page={page}
        selectedBlock={null}
        projects={[]}
        projectMap={{}}
        contactBinding={{}}
        csrfToken="csrf-test"
        onUpdatePage={onUpdatePage}
        onUpdateBlock={vi.fn()}
        onUpdateTheme={vi.fn()}
        onDuplicateBlock={vi.fn()}
        onDeleteBlock={vi.fn()}
      />
    );

    expect(screen.getByAltText('Pratinjau latar belakang halaman')).toHaveAttribute(
      'src',
      '/r2/assets/media/latar.png'
    );

    fireEvent.click(screen.getByRole('button', { name: 'Hapus gambar latar' }));

    expect(onUpdatePage).toHaveBeenCalledTimes(1);
    const updater = onUpdatePage.mock.calls[0][0] as (prev: MagazinePage) => MagazinePage;
    expect(updater(page).background).toEqual({ kind: 'paper' });
  });
});
