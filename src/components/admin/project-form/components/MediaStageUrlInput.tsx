import { useId } from 'react';

interface MediaStageUrlInputProps {
  value: string;
  placeholder: string;
  label: string;
  onValueChange: (value: string) => void;
}

export default function MediaStageUrlInput({
  value,
  placeholder,
  label,
  onValueChange,
}: MediaStageUrlInputProps) {
  const inputId = useId();

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1">
      <label htmlFor={inputId} className="text-xs font-semibold text-[#2E2E35]">
        {label}
      </label>
      <input
        id={inputId}
        type="text"
        value={value}
        onChange={(event) => onValueChange(event.target.value)}
        onBlur={(event) => {
          const trimmed = event.target.value.trim();
          if (trimmed !== event.target.value) onValueChange(trimmed);
        }}
        className="h-9 min-w-0 rounded-md border border-zinc-300 bg-white px-3 text-xs text-[#0D0D10] placeholder:text-[#64646E] transition-colors hover:border-[#0D0D10] focus:border-[#1E45FB] focus:outline-none"
        placeholder={placeholder}
      />
    </div>
  );
}
