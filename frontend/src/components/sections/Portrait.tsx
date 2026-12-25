import { useRef } from 'react';
import { SafeImage } from '../ui/SafeImage';
import { cn } from '../../lib/utils';

export function Portrait({
  name,
  src,
  className,
  showMonogram = true,
}: {
  name: string;
  src?: string | null;
  className?: string;
  showMonogram?: boolean;
}) {
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('') || 'PK';

  return (
    <div className={cn('group relative mx-auto aspect-[4/5] w-full max-w-[420px]', className)}>
      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 aspect-square rounded-t-full bg-primary"
      />
      <div className="absolute inset-x-0 bottom-0 top-0 overflow-hidden">
        <SafeImage
          src={src || '/pratik.png'}
          alt={`Portrait of ${name}`}
          fit="contain"
          eager
          className="object-bottom grayscale transition-[filter] duration-500 group-hover:grayscale-0"
          wrapperClassName="h-full w-full [&>span]:bg-transparent [&>span]:text-6xl"
          fallback={
            <span className="grid h-full w-full place-items-center font-mono text-6xl font-semibold text-on-fill">
              {initials}
            </span>
          }
        />
      </div>
      {showMonogram && (
        <span className="sr-only">{initials}</span>
      )}
    </div>
  );
}

/** Decorative giant word band crossing the lower third of the portrait. */
export function WordBand() {
  const bandRef = useRef<HTMLDivElement>(null);

  return (
    <div
      ref={bandRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 bottom-2 z-10 select-none overflow-hidden sm:bottom-6"
    >
      <div className="whitespace-nowrap text-center font-sans text-[clamp(2.25rem,7vw,5rem)] font-medium uppercase leading-none tracking-[-0.03em] text-heading/15">
        Developer · Builder · Developer
      </div>
    </div>
  );
}
