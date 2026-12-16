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
      className={`relative grid rounded-lg border border-black/15 bg-[#F8F8F6] p-[3px] ${className}`}
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute top-[3px] bottom-[3px] left-[3px] rounded-[6px] transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform ${
          isTabs
            ? 'border border-[#0D0D10] bg-[#CDF22B]'
            : 'border border-black/15 bg-white'
        }`}
        style={{
          width: `calc((100% - 6px) / ${options.length})`,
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
            className={`relative z-10 h-7 min-h-0 cursor-pointer rounded-[6px] px-3 text-[11.5px] font-semibold transition-colors duration-150 ${
              active
                ? isTabs
                  ? 'text-[#0D0D10]'
                  : 'text-[#1E45FB]'
                : 'text-[#64646E] hover:text-[#0D0D10]'
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
