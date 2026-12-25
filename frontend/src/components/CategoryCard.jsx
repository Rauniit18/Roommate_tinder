import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { cn } from '../utils/format';

/** Large entry-point card on the homepage ("I Have a Room" / "I Need a Room"). */
export default function CategoryCard({ to, icon: Icon, title, subtitle, cta, stat, dark = false }) {
  return (
    <Link
      to={to}
      className={cn(
        'group relative flex flex-col overflow-hidden rounded-3xl p-6 sm:p-7',
        'transition-[transform,box-shadow] duration-300 ease-[var(--ease-out-soft)] hover:-translate-y-1',
        dark
          ? 'bg-navy-900 text-white shadow-card hover:shadow-card-hover'
          : 'border border-navy-100 bg-white text-navy-900 shadow-card hover:shadow-card-hover',
      )}
    >
      {/* soft accent glow */}
      <span
        aria-hidden
        className={cn(
          'pointer-events-none absolute -top-16 -right-16 size-48 rounded-full blur-3xl transition-opacity duration-500 group-hover:opacity-100',
          dark ? 'bg-coral-500/35 opacity-70' : 'bg-coral-200/70 opacity-60',
        )}
      />

      <div className="relative flex items-start justify-between">
        <span
          className={cn(
            'grid size-13 place-items-center rounded-2xl',
            dark ? 'bg-white/10 text-coral-400' : 'bg-coral-50 text-coral-600',
          )}
        >
          <Icon className="size-6" aria-hidden />
        </span>
        {stat && (
          <span className={cn('rounded-full px-3 py-1 text-xs font-semibold', dark ? 'bg-white/10 text-navy-100' : 'bg-navy-50 text-navy-600')}>
            {stat}
          </span>
        )}
      </div>

      <h3 className={cn('relative mt-6 text-2xl font-bold', dark ? 'text-white' : 'text-navy-900')}>{title}</h3>
      <p className={cn('relative mt-1.5', dark ? 'text-navy-200' : 'text-navy-500')}>{subtitle}</p>

      <span
        className={cn(
          'relative mt-6 inline-flex items-center gap-2 self-start rounded-full px-5 py-2.5 text-[15px] font-semibold transition-colors duration-200',
          dark ? 'bg-coral-600 text-white group-hover:bg-coral-700' : 'bg-navy-900 text-white group-hover:bg-navy-800',
        )}
      >
        {cta}
        <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-1" aria-hidden />
      </span>
    </Link>
  );
}
