import { cn } from '../../lib/utils';

/**
 * Renders server-sanitized HTML. The API sanitizes every rich text field with
 * an allowlist before it is stored or returned.
 */
export function Prose({ html, className }: { html: string; className?: string }) {
  if (!html) return null;
  return (
    <div
      className={cn('rx-prose rx-reading text-base leading-relaxed text-foreground', className)}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
