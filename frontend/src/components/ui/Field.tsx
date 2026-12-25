import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { AlertCircle } from 'lucide-react';
import { cn } from '../../lib/utils';

const controlClasses =
  'w-full rounded-[8px] border border-border-strong bg-sunken px-3 py-2.5 text-sm text-heading placeholder:text-meta transition-colors focus:border-ring disabled:opacity-60';

function Shell({
  id,
  label,
  hint,
  error,
  required,
  children,
  className,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  required?: boolean;
  children: (aria: { id: string; 'aria-describedby'?: string; 'aria-invalid'?: boolean }) => ReactNode;
  className?: string;
}) {
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className={cn('space-y-1.5', className)}>
      <label htmlFor={id} className="block text-sm font-medium text-heading">
        {label}
        {required && (
          <span aria-hidden="true" className="ml-1 text-meta">
            *
          </span>
        )}
      </label>
      {children({
        id,
        ...(describedBy ? { 'aria-describedby': describedBy } : {}),
        ...(error ? { 'aria-invalid': true } : {}),
      })}
      {hint && !error && (
        <p id={`${id}-hint`} className="text-xs text-meta">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="flex items-center gap-1.5 text-xs font-medium text-danger" role="alert">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {error}
        </p>
      )}
    </div>
  );
}

interface CommonFieldProps {
  label: string;
  hint?: string;
  error?: string;
  containerClassName?: string;
}

export function TextField({
  label,
  hint,
  error,
  containerClassName,
  id,
  className,
  required,
  ...rest
}: InputHTMLAttributes<HTMLInputElement> & CommonFieldProps) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  return (
    <Shell id={fieldId} label={label} hint={hint} error={error} required={required} className={containerClassName}>
      {(aria) => (
        <input {...rest} {...aria} required={required} className={cn(controlClasses, error && 'border-danger', className)} />
      )}
    </Shell>
  );
}

export function TextAreaField({
  label,
  hint,
  error,
  containerClassName,
  id,
  className,
  required,
  ...rest
}: TextareaHTMLAttributes<HTMLTextAreaElement> & CommonFieldProps) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  return (
    <Shell id={fieldId} label={label} hint={hint} error={error} required={required} className={containerClassName}>
      {(aria) => (
        <textarea
          {...rest}
          {...aria}
          required={required}
          className={cn(controlClasses, 'min-h-28 resize-y', error && 'border-danger', className)}
        />
      )}
    </Shell>
  );
}

export function SelectField({
  label,
  hint,
  error,
  containerClassName,
  id,
  className,
  children,
  required,
  ...rest
}: SelectHTMLAttributes<HTMLSelectElement> &
  CommonFieldProps & { children: ReactNode }) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  return (
    <Shell id={fieldId} label={label} hint={hint} error={error} required={required} className={containerClassName}>
      {(aria) => (
        <select {...rest} {...aria} required={required} className={cn(controlClasses, error && 'border-danger', className)}>
          {children}
        </select>
      )}
    </Shell>
  );
}

export function CheckboxField({
  label,
  hint,
  error,
  containerClassName,
  id,
  ...rest
}: InputHTMLAttributes<HTMLInputElement> & Omit<CommonFieldProps, 'label'> & { label: string }) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  const describedBy = error ? `${fieldId}-error` : hint ? `${fieldId}-hint` : undefined;
  return (
    <div className={cn('space-y-1', containerClassName)}>
      <label htmlFor={fieldId} className="flex cursor-pointer items-center gap-2.5 text-sm text-heading">
        <input
          {...rest}
          id={fieldId}
          type="checkbox"
          aria-describedby={describedBy}
          className="h-4 w-4 accent-[var(--primary)]"
        />
        <span>{label}</span>
      </label>
      {hint && !error && (
        <p id={`${fieldId}-hint`} className="pl-6 text-xs text-meta">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${fieldId}-error`} className="pl-6 text-xs font-medium text-danger" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function InlineAlert({
  tone = 'error',
  children,
}: {
  tone?: 'error' | 'success' | 'info' | 'warning';
  children: ReactNode;
}) {
  const styles = {
    error: 'border-accent/60 bg-accent/10 text-danger',
    success: 'border-primary/50 bg-primary/10 text-heading',
    info: 'border-border-strong bg-sunken text-foreground',
    warning: 'border-accent/50 bg-accent/10 text-heading',
  }[tone];
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn('flex items-start gap-2 rounded-[12px] border px-4 py-3 text-sm', styles)}
    >
      {children}
    </div>
  );
}
