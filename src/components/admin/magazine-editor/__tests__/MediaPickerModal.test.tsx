import React from 'react';
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/app/workspace/components/file-upload/hooks/useStorageUpload', () => ({
  useStorageUpload: () => ({
    upload: vi.fn(),
  }),
}));

vi.mock('@/lib/security/client-csrf', () => ({
  getWritableCsrfToken: (token?: string | null) => token || 'csrf-cookie',
}));

import MediaPickerModal from '../MediaPickerModal';

describe('MediaPickerModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('membaca daftar gambar Explorer dari format payload data.data.nodes', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            success: true,
            data: {
              nodes: [
                {
                  id: 'n1',
                  type: 'file',
                  fileType: 'image',
                  name: 'poster-majalah.png',
                  url: '/r2/sites/default-site/explorer/poster.png',
                },
                {
                  id: 'n2',
                  type: 'file',
                  fileType: 'video',
                  name: 'clip.mp4',
                  url: '/r2/sites/default-site/explorer/clip.mp4',
                },
              ],
              path: [],
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      )
    );

    render(
      <MediaPickerModal
        open={true}
        csrfToken="csrf-1"
        projects={[]}
        onSelect={vi.fn()}
        onClose={vi.fn()}
      />
    );

    expect(await screen.findByText('poster-majalah.png')).toBeInTheDocument();
    expect(screen.queryByText('clip.mp4')).not.toBeInTheDocument();
    expect(screen.getByText('Aset Situs (1)')).toBeInTheDocument();
  });
});
