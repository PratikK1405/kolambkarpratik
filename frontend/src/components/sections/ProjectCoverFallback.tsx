import { cn } from '../../lib/utils';

/** Decorative, honest cover art when a real screenshot is not available. */
export function ProjectCoverFallback({
  title,
  index = 0,
  className,
}: {
  title: string;
  index?: number;
  className?: string;
}) {
  const initials = title
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
  return (
    <div
      aria-hidden="true"
      className={cn(
        'relative flex h-full w-full items-center justify-center overflow-hidden bg-sunken',
        className,
      )}
    >
      <div className="hero-grid absolute inset-0 opacity-70" />
      <div className="hero-wash absolute inset-0 scale-90" />
      <span className="relative font-mono text-5xl font-semibold tracking-tight text-heading/80">
        {initials || 'PK'}
      </span>
      <span className="absolute bottom-3 right-4 font-mono text-xs tracking-[0.2em] text-meta">
        {String(index + 1).padStart(2, '0')}
      </span>
    </div>
  );
}
