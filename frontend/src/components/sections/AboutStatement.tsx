import { ArrowUpRight } from 'lucide-react';
import type { ProfileDTO } from '@shared/types';
import { Button } from '../ui/Button';
import { Section, SectionHeading } from '../ui/Section';
import { Reveal } from '../ui/Reveal';

export function AboutStatement({ profile }: { profile: ProfileDTO }) {
  return (
    <Section id="about" labelledBy="about-heading">
      <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
        <SectionHeading
          id="about-heading"
          eyebrow="About"
          title="Engineer first. Everything else follows."
          description="Backend systems, applied machine learning and the interfaces that make them useful."
        />
        <Reveal className="space-y-6">
          <p className="rx-body-lg text-foreground">{profile.shortBio}</p>
          <p className="text-base text-foreground">
            Based in {profile.location}. I care about software that stays reliable under load, protects its data and
            is easy for the next engineer to change.
          </p>
          <Button to="/about" variant="outline">
            More about me
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        </Reveal>
      </div>
    </Section>
  );
}
