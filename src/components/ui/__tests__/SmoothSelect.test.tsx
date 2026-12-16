import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import SmoothSelect from '../SmoothSelect';

const WEIGHT_OPTIONS = [
  { value: '400', label: 'Regular (400)' },
  { value: '500', label: 'Medium (500)' },
  { value: '600', label: 'Semibold (600)' },
  { value: '700', label: 'Bold (700)' },
] as const;

describe('SmoothSelect', () => {
  it('membuka dan menutup menu dengan mulus serta memilih opsi lewat klik', async () => {
    const onChange = vi.fn();
    render(
      <SmoothSelect
        ariaLabel="Bobot Font"
        value="400"
        options={WEIGHT_OPTIONS}
        onChange={onChange}
      />
    );

    const trigger = screen.getByRole('combobox', { name: 'Bobot Font' });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(trigger).toHaveTextContent('Regular (400)');

    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('listbox')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('option', { name: 'Semibold (600)' }));
    expect(onChange).toHaveBeenCalledWith('600');
    await waitFor(() => {
      expect(trigger).toHaveAttribute('aria-expanded', 'false');
    });
  });

  it('mendukung navigasi keyboard ArrowDown, ArrowUp, Enter, dan Escape', async () => {
    const onChange = vi.fn();
    render(
      <SmoothSelect
        label="Bobot"
        value="400"
        options={WEIGHT_OPTIONS}
        onChange={onChange}
      />
    );

    const trigger = screen.getByRole('combobox', { name: 'Bobot' });
    fireEvent.keyDown(trigger, { key: 'ArrowDown' });
    expect(trigger).toHaveAttribute('aria-expanded', 'true');

    // Dari index 0 ('400') turun 2 kali ke index 2 ('600') lalu naik 1 kali ke index 1 ('500')
    fireEvent.keyDown(trigger, { key: 'ArrowDown' });
    fireEvent.keyDown(trigger, { key: 'ArrowDown' });
    fireEvent.keyDown(trigger, { key: 'ArrowUp' });
    fireEvent.keyDown(trigger, { key: 'Enter' });

    expect(onChange).toHaveBeenCalledWith('500');

    // Buka lagi dan tutup dengan Escape
    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    fireEvent.keyDown(trigger, { key: 'Escape' });
    await waitFor(() => {
      expect(trigger).toHaveAttribute('aria-expanded', 'false');
    });
  });
});
