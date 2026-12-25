import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '../../lib/utils';

interface CardProps extends HTMLAttributes<HTMLElement> {
  children: ReactNode;
  hover?: boolean;
  padded?: boolean;
  as?: 'div' | 'article' | 'section' | 'li';
}

export function Card({ children, hover = false, padded = true, className, as = 'div', ...rest }: CardProps) {
  // Widened deliberately so one primitive can render as several semantic elements.
  const Tag = as as 'div';
  return (
    <Tag
      className={cn(
        'rounded-[24px] border border-border bg-raised',
        padded && 'p-6 sm:p-7',
        hover && 'rx-card-hover',
        className,
      )}
      {...rest}
    >
      {children}
    </Tag>
  );
}
