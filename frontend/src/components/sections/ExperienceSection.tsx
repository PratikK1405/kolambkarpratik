import type { ExperienceDTO } from '@shared/types';
import { useExperience } from '../../hooks/useContent';
import { ErrorState, SectionSkeleton } from '../ui/Feedback';
import { Reveal } from '../ui/Reveal';
import { Section, SectionHeading } from '../ui/Section';
import { Timeline, TimelineBullets, type TimelineEntry } from './Timeline';
import { formatRange } from '../../lib/utils';

export function experienceEntries(items: ExperienceDTO[]): TimelineEntry[] {
  return [...items]
    .sort((a, b) => (a.startDate < b.startDate ? 1 : -1))
    .map((item) => ({
      id: item.id,
      title: item.role,
      subtitle: item.organization,
      meta: formatRange(item.startDate, item.endDate, item.isCurrent),
      body: <TimelineBullets bullets={item.bullets} />,
    }));
}

export function ExperienceSection() {
  const { data, isLoading, isError, refetch } = useExperience();

  if (isLoading) {
    return (
      <div className="mx-auto max-w-[1100px] px-6 sm:px-10">
        <SectionSkeleton rows={2} />
      </div>
    );
  }
  if (isError) {
    return (
      <Section id="experience">
        <ErrorState title="Experience could not load" onRetry={() => void refetch()} />
      </Section>
    );
  }
  if (!data?.length) return null;

  return (
    <Section id="experience" labelledBy="experience-heading">
      <SectionHeading
        id="experience-heading"
        eyebrow="Experience"
        title="Where I've built."
        description="Roles are sorted by start date. Overlapping roles render side by side."
      />
      <Reveal>
        <Timeline entries={experienceEntries(data)} />
      </Reveal>
    </Section>
  );
}
