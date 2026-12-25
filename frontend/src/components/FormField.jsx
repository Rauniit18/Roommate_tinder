import { useId, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { cn } from '../utils/format';

/** Labelled input with inline error + helper text, and a show/hide toggle for passwords. */
export default function FormField({ label, error, hint, type = 'text', className, ...inputProps }) {
  const id = useId();
  const [reveal, setReveal] = useState(false);
  const isPassword = type === 'password';
  const describedBy = describedByFor(id, error, hint);

  return (
    <div className={className}>
      <label htmlFor={id} className="mb-2 block text-sm font-semibold text-navy-800">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={isPassword && reveal ? 'text' : type}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          className={cn('input-base', isPassword && 'pr-12', error && 'border-coral-600 focus:border-coral-600')}
          {...inputProps}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setReveal((v) => !v)}
            className="absolute inset-y-0 right-1 my-auto grid size-10 cursor-pointer place-items-center rounded-lg text-navy-400 transition-colors hover:text-navy-800"
            aria-label={reveal ? 'Hide password' : 'Show password'}
          >
            {reveal ? <EyeOff className="size-5" aria-hidden /> : <Eye className="size-5" aria-hidden />}
          </button>
        )}
      </div>
      <FieldMessage id={id} error={error} hint={hint} />
    </div>
  );
}

function FieldMessage({ id, error, hint }) {
  if (error) {
    return (
      <p id={`${id}-error`} className="mt-1.5 text-sm text-coral-700">
        {error}
      </p>
    );
  }
  return hint ? (
    <p id={`${id}-hint`} className="mt-1.5 text-sm text-navy-400">
      {hint}
    </p>
  ) : null;
}

const describedByFor = (id, error, hint) => [error && `${id}-error`, hint && `${id}-hint`].filter(Boolean).join(' ') || undefined;

/** Labelled <select> with the same error/hint treatment as FormField. */
export function SelectField({ label, error, hint, options, placeholder = 'Select…', className, ...selectProps }) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-2 block text-sm font-semibold text-navy-800">
        {label}
      </label>
      <select
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={describedByFor(id, error, hint)}
        className={cn('input-base cursor-pointer', error && 'border-coral-600 focus:border-coral-600')}
        {...selectProps}
      >
        <option value="">{placeholder}</option>
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
      <FieldMessage id={id} error={error} hint={hint} />
    </div>
  );
}

/** Labelled <textarea> with a live "characters left" counter. */
export function TextAreaField({ label, error, hint, maxLength, value, className, rows = 5, ...props }) {
  const id = useId();
  const left = maxLength ? maxLength - value.length : null;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-2 block text-sm font-semibold text-navy-800">
        {label}
      </label>
      <textarea
        id={id}
        rows={rows}
        maxLength={maxLength}
        value={value}
        aria-invalid={Boolean(error)}
        aria-describedby={describedByFor(id, error, hint)}
        className={cn('input-base resize-y leading-relaxed', error && 'border-coral-600 focus:border-coral-600')}
        {...props}
      />
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <FieldMessage id={id} error={error} hint={hint} />
        </div>
        {left !== null && (
          <p className={cn('mt-1.5 shrink-0 text-sm', left < 50 ? 'text-coral-700' : 'text-navy-400')} aria-live="polite">
            {left} left
          </p>
        )}
      </div>
    </div>
  );
}
