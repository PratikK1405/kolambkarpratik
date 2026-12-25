import type { ReactNode } from 'react';
import { cn } from '../../lib/utils';

export function Container({
  children,
  wide = false,
  className,
}: {
  children: ReactNode;
  wide?: boolean;
  className?: string;
}) {
  return (
    <div className={cn('mx-auto w-full px-6 sm:px-10', wide ? 'max-w-[1248px]' : 'max-w-[1100px]', className)}>
      {children}
    </div>
  );
}

export function Section({
  children,
  id,
  className,
  as: Tag = 'section',
  labelledBy,
}: {
  children: ReactNode;
  id?: string;
  className?: string;
  as?: 'section' | 'div' | 'article';
  labelledBy?: string;
}) {
  return (
    <Tag
      id={id}
      aria-labelledby={labelledBy}
      className={cn('py-20 md:py-28', className)}
    >
      <Container>{children}</Container>
    </Tag>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  description,
  id,
  align = 'left',
  action,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  id?: string;
  align?: 'left' | 'center';
  action?: ReactNode;
}) {
  return (
    <header
      className={cn(
        'mb-10 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between',
        align === 'center' && 'sm:flex-col sm:items-center sm:text-center',
      )}
    >
      <div className={cn(align === 'center' && 'mx-auto max-w-2xl')}>
        {eyebrow && (
          <p className="text-meta-style mb-2 uppercase text-link">
            <span aria-hidden="true" className="mr-2 text-meta">/</span>
            {eyebrow}
          </p>
        )}
        <h2 id={id} className="rx-h2 text-heading">
          {title}
        </h2>
        {description && <p className="mt-3 max-w-2xl text-base text-foreground">{description}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </header>
  );
}
