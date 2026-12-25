import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '../utils/format';

export default function Pagination({ page, pages, onChange }) {
  if (pages <= 1) return null;

  const btn =
    'grid size-11 cursor-pointer place-items-center rounded-full text-sm font-semibold transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-40';

  return (
    <nav className="flex items-center justify-center gap-1.5" aria-label="Pagination">
      <button
        type="button"
        className={cn(btn, 'text-navy-700 hover:bg-navy-50')}
        onClick={() => onChange(page - 1)}
        disabled={page === 1}
        aria-label="Previous page"
      >
        <ChevronLeft className="size-5" aria-hidden />
      </button>
      {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
        <button
          key={n}
          type="button"
          onClick={() => onChange(n)}
          aria-current={n === page ? 'page' : undefined}
          aria-label={`Page ${n}`}
          className={cn(btn, n === page ? 'bg-navy-900 text-white' : 'text-navy-700 hover:bg-navy-50')}
        >
          {n}
        </button>
      ))}
      <button
        type="button"
        className={cn(btn, 'text-navy-700 hover:bg-navy-50')}
        onClick={() => onChange(page + 1)}
        disabled={page === pages}
        aria-label="Next page"
      >
        <ChevronRight className="size-5" aria-hidden />
      </button>
    </nav>
  );
}
