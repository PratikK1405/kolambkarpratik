import { ArrowUpRight } from 'lucide-react';
import { useProjects } from '../../hooks/useContent';
import { Button } from '../ui/Button';
import { ErrorState, SectionSkeleton } from '../ui/Feedback';
import { Reveal } from '../ui/Reveal';
import { Section, SectionHeading } from '../ui/Section';
import { ProjectGrid } from './ProjectGrid';

export function FeaturedProjectsSection() {
  const { data, isLoading, isError, refetch } = useProjects();

  if (isLoading) {
    return (
      <div className="mx-auto max-w-[1100px] px-6 sm:px-10">
        <SectionSkeleton rows={3} />
      </div>
    );
  }
  if (isError) {
    return (
      <Section id="projects">
        <ErrorState
          title="Projects could not load"
          description="The API did not respond. Cached content will appear when available."
          onRetry={() => void refetch()}
        />
      </Section>
    );
  }

  const projects = (data ?? []).slice(0, 3);
  if (!projects.length) return null;

  return (
    <Section id="projects" labelledBy="projects-heading">
      <SectionHeading
        id="projects-heading"
        eyebrow="Selected work"
        title="Work that ships."
        description="Projects built with a focus on clear boundaries, measured outcomes and safe defaults."
        action={
          <Button to="/projects" variant="outline">
            All projects
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        }
      />
      <Reveal>
        <ProjectGrid projects={projects} />
      </Reveal>
    </Section>
  );
}
