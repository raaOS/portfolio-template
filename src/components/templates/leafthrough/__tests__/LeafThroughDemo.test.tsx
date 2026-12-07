import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import LeafThroughDemo from '../LeafThroughDemo';

const readerState = vi.hoisted(() => ({
  instance: {
    update: vi.fn(),
    next: vi.fn(() => true),
    prev: vi.fn(() => true),
  },
}));

vi.mock('leafthrough/react', async () => {
  const React = await import('react');
  return {
    LeafThrough: React.forwardRef((props: Record<string, unknown>, ref) => {
      React.useImperativeHandle(ref, () => ({
        next: readerState.instance.next,
        prev: readerState.instance.prev,
        goTo: vi.fn(),
        get page() { return 0; },
        get pageCount() { return 12; },
        get instance() { return readerState.instance; },
      }));
      return <div aria-label={String(props.label)} data-testid="flipbook-reader" />;
    }),
  };
});

describe('LeafThroughDemo', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders the reader, page controls, and customize entry point', () => {
    render(<LeafThroughDemo />);

    expect(screen.getByRole('region', { name: 'LeafThrough / Issue 01' })).toBeInTheDocument();
    expect(screen.getByTestId('flipbook-reader')).toBeInTheDocument();
    expect(screen.getByText('1 / 12')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Customize' })).toBeInTheDocument();
  });

  it('opens settings and applies reader options', () => {
    render(<LeafThroughDemo />);
    fireEvent.click(screen.getByRole('button', { name: 'Customize' }));

    expect(screen.getByRole('complementary', { name: 'Reader settings' })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Layout'), { target: { value: 'single' } });
    expect(readerState.instance.update).toHaveBeenCalledWith({ layout: 'single' });
  });

  it('opens and closes the React code example dialog', () => {
    render(<LeafThroughDemo />);
    fireEvent.click(screen.getByRole('button', { name: 'View code' }));
    expect(screen.getByRole('dialog', { name: 'React setup' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Close code example' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('menutup panel pengaturan dan dialog kode dengan Escape', () => {
    render(<LeafThroughDemo />);

    fireEvent.click(screen.getByRole('button', { name: 'Customize' }));
    expect(screen.getByRole('complementary', { name: 'Reader settings' })).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('complementary', { name: 'Reader settings' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'View code' }));
    expect(screen.getByRole('dialog', { name: 'React setup' })).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
