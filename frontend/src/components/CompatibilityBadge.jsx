import { Sparkles } from 'lucide-react';
import { cn } from '../utils/format';

const TONES = {
  overlay: 'bg-white/95 text-navy-900 shadow-sm backdrop-blur', // on top of a photo
  light: 'bg-navy-50 text-navy-800',
};

/**
 * "82% match": how many lifestyle habits you share with this person. The server sends a
 * score only to logged-in users (null for guests, your own listings and empty profiles),
 * and nothing is shown without one.
 */
export default function CompatibilityBadge({ score, tone = 'overlay', className }) {
  if (score == null) return null;
  return (
    <span
      className={cn('inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold', TONES[tone], className)}
      title="Share of lifestyle habits you have in common"
    >
      <Sparkles className="size-3.5 text-coral-600" aria-hidden />
      {score}% match
    </span>
  );
}
