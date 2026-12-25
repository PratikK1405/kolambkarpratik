import type { ReactNode } from 'react';
import { Globe, Mail } from 'lucide-react';
import type { SocialLinkDTO } from '@shared/types';
import { GithubIcon, LinkedinIcon } from '../icons';
import { cn, platformLabel } from '../../lib/utils';

export function platformIcon(platform: string): ReactNode {
  if (platform === 'GITHUB') return <GithubIcon className="h-4 w-4" aria-hidden="true" />;
  if (platform === 'LINKEDIN') return <LinkedinIcon className="h-4 w-4" aria-hidden="true" />;
  if (platform === 'EMAIL') return <Mail className="h-4 w-4" aria-hidden="true" />;
  return <Globe className="h-4 w-4" aria-hidden="true" />;
}

export function SocialLinks({
  links,
  className,
  tone = 'default',
}: {
  links: SocialLinkDTO[];
  className?: string;
  tone?: 'default' | 'on-fill';
}) {
  if (!links.length) return null;
  const base =
    tone === 'on-fill'
      ? 'border-on-fill/35 text-on-fill hover:bg-on-fill/15'
      : 'border-border-strong text-foreground hover:bg-sunken hover:text-heading';
  return (
    <ul className={cn('flex flex-wrap items-center gap-2', className)}>
      {links.map((link) => {
        const external = link.url.startsWith('http');
        return (
          <li key={link.id}>
            <a
              href={link.url}
              aria-label={platformLabel(link.platform, link.label)}
              title={platformLabel(link.platform, link.label)}
              {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
              className={cn(
                'inline-flex h-11 w-11 items-center justify-center rounded-full border transition-colors',
                base,
              )}
            >
              {platformIcon(link.platform)}
            </a>
          </li>
        );
      })}
    </ul>
  );
}
