import { Check } from 'lucide-react';
import { cn } from '../utils/format';

/**
 * Static chip by default; becomes a toggle button when `onToggle` is passed
 * (used by the discovery filters now, and by profile setup in Phase 2).
 */
export default function PreferenceChip({ label, selected = false, onToggle, size = 'md', tone = 'light' }) {
  const sizes = size === 'sm' ? 'h-7 px-2.5 text-xs' : 'h-9 px-3.5 text-sm';

  if (!onToggle) {
    return (
      <span
        className={cn(
          'inline-flex items-center rounded-full font-medium whitespace-nowrap',
          sizes,
          tone === 'glass' ? 'bg-white/15 text-white backdrop-blur-sm' : 'bg-navy-50 text-navy-700',
        )}
      >
        {label}
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={selected}
      className={cn(
        'inline-flex cursor-pointer items-center gap-1.5 rounded-full border font-medium whitespace-nowrap',
        'transition-[background-color,border-color,color] duration-200',
        sizes,
        selected
          ? 'border-coral-600 bg-coral-50 text-coral-700'
          : 'border-navy-100 bg-white text-navy-700 hover:border-navy-200 hover:bg-navy-50',
      )}
    >
      {selected && <Check className="size-3.5" strokeWidth={2.5} aria-hidden />}
      {label}
    </button>
  );
}
