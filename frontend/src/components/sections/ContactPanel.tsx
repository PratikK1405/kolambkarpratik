import { Link } from 'react-router-dom';
import { ArrowUpRight, Check, Copy, Mail } from 'lucide-react';
import type { ProfileDTO } from '@shared/types';
import { useClipboard } from '../../hooks/useClipboard';
import { Button } from '../ui/Button';
import { Section } from '../ui/Section';
import { SocialLinks } from '../ui/SocialLinks';

export function CopyEmailButton({ email }: { email: string }) {
  const { copied, copy } = useClipboard();
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button variant="outline" onClick={() => void copy(email)}>
        {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
        {copied ? 'Copied' : 'Copy email'}
      </Button>
      <a
        href={`mailto:${email}`}
        className="inline-flex items-center gap-2 text-sm text-link underline underline-offset-4"
      >
        <Mail className="h-4 w-4" aria-hidden="true" />
        {email}
      </a>
      <span role="status" aria-live="polite" className="sr-only">
        {copied ? 'Email address copied to clipboard' : ''}
      </span>
    </div>
  );
}

export function CircularCta({ to, label = 'Get in touch' }: { to: string; label?: string }) {
  return (
    <Link
      to={to}
      className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-[12px] bg-accent px-6 text-base font-medium text-on-fill transition-colors hover:bg-accent-hover sm:h-40 sm:w-40 sm:flex-col sm:rounded-full sm:text-center sm:leading-tight"
    >
      <span className="max-w-[6rem]">{label}</span>
      <ArrowUpRight className="h-5 w-5" aria-hidden="true" />
    </Link>
  );
}

export function ContactPanel({ profile }: { profile: ProfileDTO }) {
  return (
    <Section id="contact">
      <div className="relative overflow-hidden rounded-[32px] border border-border bg-raised p-8 sm:p-12">
        <div aria-hidden="true" className="hero-wash pointer-events-none absolute inset-0 opacity-40" />
        <div className="relative grid items-center gap-10 lg:grid-cols-[1.2fr_0.8fr]">
          <div>
            <p className="text-meta-style mb-3 uppercase text-link">/ Contact</p>
            <h2 className="rx-h2 text-heading">Have a role or a problem worth solving?</h2>
            <p className="mt-4 max-w-[52ch] text-base text-foreground">
              I am open to software engineering internships and full-time roles. Send a message and I will reply
              directly.
            </p>
            <div className="mt-7 space-y-4">
              <CopyEmailButton email={profile.email} />
              <SocialLinks links={profile.socialLinks} />
            </div>
          </div>
          <div className="flex justify-start lg:justify-center">
            <CircularCta to="/contact" />
          </div>
        </div>
      </div>
    </Section>
  );
}
