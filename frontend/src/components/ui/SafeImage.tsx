import { useState, type ReactNode } from 'react';
import { cn } from '../../lib/utils';

interface SafeImageProps {
  src?: string | null;
  alt: string;
  className?: string;
  wrapperClassName?: string;
  fallback?: ReactNode;
  eager?: boolean;
  fit?: 'cover' | 'contain';
}

/** Image with a graceful fallback. A missing URL or load error never shows a broken icon. */
export function SafeImage({
  src,
  alt,
  className,
  wrapperClassName,
  fallback,
  eager = false,
  fit = 'cover',
}: SafeImageProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const failed = !!src && failedSrc === src;

  if (!src || failed) {
    return (
      <div className={cn('flex items-center justify-center overflow-hidden', wrapperClassName)} aria-hidden={!fallback}>
        {fallback ?? (
          <span
            role="img"
            aria-label={alt}
            className="grid h-full w-full place-items-center bg-primary/25 font-mono text-2xl text-heading"
          >
            PK
          </span>
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      fetchPriority={eager ? 'high' : 'auto'}
      onError={() => setFailedSrc(src)}
      className={cn('h-full w-full', fit === 'cover' ? 'object-cover' : 'object-contain', className)}
    />
  );
}
