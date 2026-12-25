import { useState } from 'react';
import { cn, initials } from '../utils/format';

/**
 * <img> with lazy loading and a branded fallback, so a broken or slow remote
 * image never leaves an empty box or a broken-image icon.
 */
export default function SafeImage({ src, alt, name, className, imgClassName, loading = 'lazy', ...props }) {
  const [failed, setFailed] = useState(!src);

  return (
    <div className={cn('@container relative overflow-hidden bg-gradient-to-br from-navy-100 to-coral-100', className)}>
      {failed ? (
        // Initials scale with the box (36% of its width, capped), so they fit tiny avatars and big cards alike.
        <div
          className="absolute inset-0 grid place-items-center font-heading text-[min(36cqw,2.25rem)] leading-none font-semibold text-navy-500"
          aria-label={alt}
          role="img"
        >
          {name ? initials(name) : null}
        </div>
      ) : (
        <img
          src={src}
          alt={alt}
          loading={loading}
          decoding="async"
          onError={() => setFailed(true)}
          className={cn('size-full object-cover', imgClassName)}
          {...props}
        />
      )}
    </div>
  );
}
