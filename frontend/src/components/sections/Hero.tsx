import { ArrowDownToLine, ArrowUpRight } from 'lucide-react';
import type { ProfileDTO } from '@shared/types';
import { Button } from '../ui/Button';
import { Container } from '../ui/Section';
import { SocialLinks } from '../ui/SocialLinks';
import { Portrait, WordBand } from './Portrait';
import { availabilityLabel } from '../../lib/utils';

export function Hero({ profile }: { profile: ProfileDTO }) {
  const firstName = profile.fullName.split(' ')[0] || profile.fullName;
  return (
    <section className="relative overflow-hidden pb-16 pt-32 sm:pt-36 md:pb-24 md:pt-44" aria-labelledby="hero-heading">
      <div aria-hidden="true" className="hero-grid pointer-events-none absolute inset-0 -z-10" />
      <div aria-hidden="true" className="hero-wash pointer-events-none absolute inset-x-0 top-0 -z-10 h-[44rem]" />

      <Container wide>
        <div className="grid items-center gap-12 lg:grid-cols-[1.15fr_0.85fr]">
          <div>
            <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-border bg-raised px-3.5 py-1.5 text-meta-style uppercase text-link">
              <span aria-hidden="true" className="h-2 w-2 rounded-full bg-primary" />
              Hello, I&apos;m {firstName}
            </p>

            <h1 id="hero-heading" className="rx-display text-heading">
              {profile.headline}
            </h1>

            <p className="rx-body-lg mt-6 max-w-[54ch] text-foreground">{profile.shortBio}</p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Button to="/projects" variant="accent" size="lg">
                View work
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </Button>
              {profile.resumeUrl && (
                <Button href={profile.resumeUrl} external variant="outline" size="lg">
                  <ArrowDownToLine className="h-4 w-4" aria-hidden="true" />
                  Resume
                </Button>
              )}
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-3">
              <p className="text-meta-style text-meta">{availabilityLabel(profile.status)}</p>
              <span aria-hidden="true" className="text-meta">
                ·
              </span>
              <p className="text-meta-style text-meta">{profile.location}</p>
              <SocialLinks links={profile.socialLinks} className="ml-auto sm:ml-0" />
            </div>
          </div>

          <div className="relative">
            <Portrait name={profile.fullName} src={profile.avatarUrl} />
            <WordBand />
          </div>
        </div>
      </Container>
    </section>
  );
}
