'use client';

interface SlidingSegmentedOption<T extends string> {
  value: T;
  label: string;
}

interface SlidingSegmentedProps<T extends string> {
  options: readonly SlidingSegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  variant?: 'tabs' | 'chips';
  className?: string;
}

/**
 * Segmented control dengan indikator geser (bukan highlight yang melompat).
 * Dipakai untuk tab Halaman/Layer dan pilihan latar halaman.
 */
export default function SlidingSegmented<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  variant = 'tabs',
  className = '',
}: SlidingSegmentedProps<T>) {
  const activeIndex = Math.max(
    0,
    options.findIndex((option) => option.value === value)
  );
  const isTabs = variant === 'tabs';

  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={`relative grid rounded-lg bg-black/[0.04] p-0.5 ${className}`}
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute top-0.5 bottom-0.5 left-0.5 rounded-[7px] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.08)] transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform ${
          isTabs ? '' : 'ring-1 ring-black/[0.04]'
        }`}
        style={{
          width: `calc((100% - 4px) / ${options.length})`,
          transform: `translateX(${activeIndex * 100}%)`,
        }}
      />
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={`relative z-10 h-7 rounded-[7px] text-[11px] font-medium transition-colors duration-150 ${
              active
                ? isTabs
                  ? 'text-[#1d1d1f]'
                  : 'text-[#0071e3]'
                : isTabs
                  ? 'text-[#6e6e73] hover:text-[#1d1d1f]'
                  : 'text-[#424245] hover:text-[#1d1d1f]'
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
