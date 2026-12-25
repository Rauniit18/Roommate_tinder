import { Link } from 'react-router-dom';
import { cn } from '../utils/format';

export function LogoMark({ className }) {
  return (
    <svg viewBox="0 0 32 32" className={cn('size-9', className)} aria-hidden>
      <defs>
        <linearGradient id="rm-logo" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FF5A5F" />
          <stop offset="1" stopColor="#E0306A" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="10" fill="url(#rm-logo)" />
      {/* House outline holding a heart: a home, shared well. */}
      <path d="M16 7.5 7.5 14.2V24.5h17V14.2z" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinejoin="round" />
      <path
        d="M16 21.2s-4-2.4-4-5a2.1 2.1 0 0 1 4-1 2.1 2.1 0 0 1 4 1c0 2.6-4 5-4 5z"
        fill="#fff"
      />
    </svg>
  );
}

export default function Logo({ light = false, className }) {
  return (
    <Link to="/" className={cn('inline-flex items-center gap-2.5 rounded-lg', className)} aria-label="RoomMatch home">
      <LogoMark />
      <span className={cn('font-heading text-xl font-bold tracking-tight', light ? 'text-white' : 'text-navy-900')}>
        Room<span className={light ? 'text-coral-400' : 'text-coral-600'}>Match</span>
      </span>
    </Link>
  );
}
