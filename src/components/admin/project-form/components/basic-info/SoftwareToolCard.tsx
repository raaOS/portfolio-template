import { Check } from 'lucide-react';
import { getIconMap } from '@/constants/skillIcons';

interface SoftwareToolCardProps {
  tool: string;
  isSelected: boolean;
  variant: 'summary' | 'picker';
  onToggle: (tool: string) => void;
}

function getToolLabel(tool: string) {
  return tool
    .replace('affinity_', '')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function getFallbackIcon(tool: string) {
  return (
    <span className="flex h-7 w-7 items-center justify-center rounded border border-zinc-300 bg-[#F8F8F6] text-[10px] font-bold uppercase text-[#2E2E35]">
      {tool.substring(0, 2)}
    </span>
  );
}

export default function SoftwareToolCard({
  tool,
  isSelected,
  onToggle,
}: SoftwareToolCardProps) {
  const iconNode =
    getIconMap('h-7 w-7 !rounded-md !text-[10px] !font-semibold tracking-normal')[tool] ||
    getFallbackIcon(tool);
  const label = getToolLabel(tool);

  return (
    <button
      type="button"
      onClick={() => onToggle(tool)}
      aria-pressed={isSelected}
      className={`flex h-[78px] min-h-0 min-w-0 w-full cursor-pointer flex-col items-center justify-center gap-2 border-0 bg-transparent p-2 text-center transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB] ${
        isSelected
          ? 'font-bold text-[#1E45FB]'
          : 'font-medium text-[#0D0D10] hover:text-[#1E45FB]'
      }`}
    >
      <div className="flex items-center justify-center">{iconNode}</div>

      <div className="flex w-full items-center justify-center gap-1 px-1">
        {isSelected && <Check className="h-3 w-3 flex-shrink-0 stroke-[3]" aria-hidden="true" />}
        <span className="truncate text-[11px]">{label}</span>
      </div>
    </button>
  );
}
