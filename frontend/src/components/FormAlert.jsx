import { AlertCircle } from 'lucide-react';

/** Form-level error (e.g. wrong password, server unreachable). Renders nothing when empty. */
export default function FormAlert({ message }) {
  if (!message) return null;
  return (
    <p role="alert" className="flex gap-3 rounded-2xl border border-coral-200 bg-coral-50 p-4 text-sm text-coral-700">
      <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
      {message}
    </p>
  );
}
