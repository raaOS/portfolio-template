import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  PREVIEW_DEVICES,
  PreviewDeviceFrame,
  PreviewDeviceSwitcher,
} from '../PreviewDeviceFrame';

describe('PreviewDeviceFrame & PreviewDeviceSwitcher', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('merender tombol Desktop, Tablet, dan HP serta memanggil onChange saat diklik', () => {
    const onChange = vi.fn();
    render(<PreviewDeviceSwitcher value="desktop" onChange={onChange} />);

    expect(screen.getByText('1440×900')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Tablet' }));
    expect(onChange).toHaveBeenCalledWith('tablet');

    fireEvent.click(screen.getByRole('button', { name: 'HP' }));
    expect(onChange).toHaveBeenCalledWith('mobile');
  });

  it('menampilkan bilah kontrol di halaman /preview langsung dan beralih ke iframe embed saat HP dipilih', () => {
    Object.defineProperty(window, 'innerWidth', { value: 1280, configurable: true });
    Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true });

    render(
      <PreviewDeviceFrame templateTitle="Infinite Canvas">
        <div data-testid="preview-child">Konten Fullscreen</div>
      </PreviewDeviceFrame>
    );

    expect(screen.getByTestId('preview-child')).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Pilih ukuran layar pratinjau' })).toBeInTheDocument();
    expect(screen.getByTestId('preview-device-bar')).toHaveStyle({
      bottom: '16px',
      zIndex: '1000001',
    });

    fireEvent.click(screen.getByRole('button', { name: 'HP' }));

    const iframe = screen.getByTitle('Pratinjau HP: Infinite Canvas');
    expect(iframe).toBeInTheDocument();
    expect(iframe.getAttribute('src')).toContain('embed=1');
    expect(iframe).toHaveStyle({
      width: `${PREVIEW_DEVICES.mobile.width}px`,
      height: `${PREVIEW_DEVICES.mobile.height}px`,
    });
  });

  it('memindahkan bilah ke atas dock pada template OS dan kembali ke bawah saat mode frame', () => {
    Object.defineProperty(window, 'innerWidth', { value: 1280, configurable: true });
    Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true });

    render(
      <PreviewDeviceFrame templateTitle="OS Desktop" hasBottomDock>
        <div>Konten OS</div>
      </PreviewDeviceFrame>
    );

    const bar = screen.getByTestId('preview-device-bar');
    expect(bar).toHaveStyle({ top: '48px', zIndex: '1000001' });
    expect(bar).not.toHaveStyle({ bottom: '16px' });

    fireEvent.click(screen.getByRole('button', { name: 'Tablet' }));
    expect(screen.getByTestId('preview-device-bar')).toHaveStyle({
      bottom: '16px',
      zIndex: '1000001',
    });
  });
});
