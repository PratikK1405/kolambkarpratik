import type { ReactNode } from 'react';
import { cn } from '../../lib/utils';

export interface TimelineEntry {
  id: string;
  title: string;
  subtitle: string;
  meta?: string;
  body?: ReactNode;
}

/** Dotted-spine timeline. Two columns on desktop; every entry keeps its own card. */
export function Timeline({ entries, columns = 2 }: { entries: TimelineEntry[]; columns?: 1 | 2 }) {
  if (!entries.length) return null;
  return (
    <ol className={cn('grid gap-6', columns === 2 && 'md:grid-cols-2 md:gap-x-10')}>
      {entries.map((entry) => (
        <li key={entry.id} className="relative border-l border-dashed border-border-strong pl-6">
          <span
            aria-hidden="true"
            className="absolute -left-[5px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-background bg-primary"
          />
          <div className="rounded-[24px] border border-border bg-raised p-6">
            {entry.meta && <p className="text-meta-style mb-2 uppercase text-link">{entry.meta}</p>}
            <h3 className="rx-h3 text-heading">{entry.title}</h3>
            <p className="mt-1 text-sm font-medium text-foreground">{entry.subtitle}</p>
            {entry.body && <div className="mt-4">{entry.body}</div>}
          </div>
        </li>
      ))}
    </ol>
  );
}

export function TimelineBullets({ bullets }: { bullets: string[] }) {
  if (!bullets.length) return null;
  return (
    <ul className="space-y-2 text-sm text-foreground">
      {bullets.map((bullet, index) => (
        <li key={index} className="flex gap-2.5">
          <span aria-hidden="true" className="mt-2 h-1 w-1 shrink-0 rounded-full bg-primary" />
          <span>{bullet}</span>
        </li>
      ))}
    </ul>
  );
}
