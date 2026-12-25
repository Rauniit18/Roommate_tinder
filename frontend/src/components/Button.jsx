import { Link } from 'react-router-dom';
import { cn } from '../utils/format';

const VARIANTS = {
  primary:
    'bg-coral-600 text-white shadow-glow hover:bg-coral-700 hover:-translate-y-0.5 active:translate-y-0',
  dark: 'bg-navy-900 text-white hover:bg-navy-800 hover:-translate-y-0.5 active:translate-y-0',
  outline: 'border border-navy-100 bg-white text-navy-900 hover:border-navy-200 hover:bg-navy-50',
  ghost: 'text-navy-700 hover:bg-navy-50 hover:text-navy-900',
  light: 'bg-white text-navy-900 hover:bg-coral-50',
};

const SIZES = {
  sm: 'h-9 px-3.5 text-sm gap-1.5',
  md: 'h-11 px-5 text-[15px] gap-2',
  lg: 'h-13 px-7 text-base gap-2',
};

/**
 * One button for every call to action. Renders a router <Link> when `to` is
 * given, otherwise a native <button>.
 */
export default function Button({ to, variant = 'primary', size = 'md', className, children, ...props }) {
  const classes = cn(
    'inline-flex cursor-pointer items-center justify-center rounded-full font-semibold whitespace-nowrap',
    'transition-[background-color,border-color,color,transform,box-shadow] duration-200 ease-[var(--ease-out-soft)]',
    'disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0',
    VARIANTS[variant],
    SIZES[size],
    className,
  );

  if (to) {
    return (
      <Link to={to} className={classes} {...props}>
        {children}
      </Link>
    );
  }
  return (
    <button type="button" className={classes} {...props}>
      {children}
    </button>
  );
}
