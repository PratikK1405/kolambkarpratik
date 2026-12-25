import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { cn } from '../../lib/utils';

type Variant = 'accent' | 'primary' | 'outline' | 'ghost' | 'danger';
type Size = 'sm' | 'md' | 'lg';

export interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'className' | 'children'> {
  variant?: Variant;
  size?: Size;
  className?: string;
  children?: ReactNode;
  to?: string;
  href?: string;
  external?: boolean;
}

const variants: Record<Variant, string> = {
  accent: 'bg-accent text-on-fill hover:bg-accent-hover border border-transparent',
  primary: 'bg-primary text-on-fill hover:bg-primary-hover border border-foreground/70',
  outline: 'border border-border-strong text-heading hover:bg-sunken',
  ghost: 'text-foreground hover:bg-sunken',
  danger: 'bg-accent text-on-fill hover:bg-accent-hover border border-transparent',
};

const sizes: Record<Size, string> = {
  sm: 'min-h-9 px-3.5 text-[0.8125rem] gap-1.5 rounded-[10px]',
  md: 'min-h-11 px-5 text-sm gap-2 rounded-[12px]',
  lg: 'min-h-12 px-6 text-base gap-2 rounded-[12px]',
};

export function buttonClasses(variant: Variant = 'primary', size: Size = 'md', className?: string) {
  return cn(
    'inline-flex items-center justify-center font-medium transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed',
    variants[variant],
    sizes[size],
    className,
  );
}

export function Button({
  variant = 'primary',
  size = 'md',
  className,
  children,
  to,
  href,
  external,
  type,
  ...rest
}: ButtonProps) {
  const classes = buttonClasses(variant, size, className);
  if (to) {
    return (
      <Link to={to} className={classes}>
        {children}
      </Link>
    );
  }
  if (href) {
    return (
      <a
        href={href}
        className={classes}
        {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
      >
        {children}
      </a>
    );
  }
  return (
    <button type={type ?? 'button'} className={classes} {...rest}>
      {children}
    </button>
  );
}
