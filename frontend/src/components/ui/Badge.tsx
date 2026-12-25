import type { ReactNode } from 'react';
import { cn } from '../../lib/utils';

type Tone = 'neutral' | 'primary' | 'accent' | 'success' | 'warning' | 'danger';

const tones: Record<Tone, string> = {
  neutral: 'border-border bg-sunken text-foreground',
  primary: 'border-primary/40 bg-primary/15 text-heading',
  accent: 'border-accent/50 bg-accent/15 text-heading',
  success: 'border-primary/40 bg-primary/15 text-heading',
  warning: 'border-accent/50 bg-accent/10 text-heading',
  danger: 'border-accent/60 bg-accent/15 text-heading',
};

export function Badge({
  children,
  tone = 'neutral',
  className,
  mono = true,
}: {
  children: ReactNode;
  tone?: Tone;
  className?: string;
  mono?: boolean;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs leading-none',
        mono && 'font-mono tracking-[0.02em]',
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
