import { Fragment, type ReactNode } from 'react';
import { DEFAULT_SECTION_ORDER } from '@shared/constants';
import { useEducation, useExperience, useProfile, useProjects, useSiteSettings } from '../hooks/useContent';
import { usePageMeta } from '../hooks/usePageMeta';
import { Hero } from '../components/sections/Hero';
import { StatStrip, buildStats } from '../components/sections/StatStrip';
import { FeaturedProjectsSection } from '../components/sections/FeaturedProjectsSection';
import { AboutStatement } from '../components/sections/AboutStatement';
import { SkillsSection } from '../components/sections/SkillsSection';
import { ExperienceSection } from '../components/sections/ExperienceSection';
import { LatestPostsSection } from '../components/sections/LatestPostsSection';
import { TestimonialsSection } from '../components/sections/TestimonialsSection';
import { ContactPanel } from '../components/sections/ContactPanel';
import { ErrorState, Skeleton } from '../components/ui/Feedback';
import { Container } from '../components/ui/Section';

export function HomePage() {
  const profileQuery = useProfile();
  const settingsQuery = useSiteSettings();
  const projectsQuery = useProjects();
  const experienceQuery = useExperience();
  const educationQuery = useEducation();

  const profile = profileQuery.data;
  usePageMeta(
    profile ? `${profile.fullName} | ${profile.headline}` : 'Pratik Kolambkar',
    profile?.shortBio,
  );

  if (profileQuery.isLoading) {
    return (
      <div className="pt-36 pb-20">
        <Container wide className="space-y-6">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-16 w-full max-w-2xl" />
          <Skeleton className="h-24 w-full max-w-xl" />
          <div className="flex gap-3">
            <Skeleton className="h-12 w-36" />
            <Skeleton className="h-12 w-36" />
          </div>
        </Container>
      </div>
    );
  }

  if (profileQuery.isError || !profile) {
    return (
      <div className="pt-36 pb-20">
        <Container>
          <ErrorState
            title="Portfolio content could not load"
            description="The API did not respond and no cached copy is available yet."
            onRetry={() => void profileQuery.refetch()}
          />
        </Container>
      </div>
    );
  }

  const hasStats = !!projectsQuery.data && !!experienceQuery.data;
  const stats = hasStats
    ? buildStats({
        experienceCount: experienceQuery.data!.length,
        projectCount: projectsQuery.data!.length,
        educationDetail: educationQuery.data?.[0]?.detail,
        status: profile.status,
      })
    : [];

  const visibility = settingsQuery.data?.sectionVisibility;
  const sections: Record<string, ReactNode> = {
    hero: (
      <Fragment key="hero">
        <Hero profile={profile} />
        {stats.length > 0 && <StatStrip stats={stats} />}
      </Fragment>
    ),
    projects: <FeaturedProjectsSection key="projects" />,
    about: <AboutStatement key="about" profile={profile} />,
    skills: <SkillsSection key="skills" />,
    experience: <ExperienceSection key="experience" />,
    testimonials: visibility?.testimonials ? <TestimonialsSection key="testimonials" /> : null,
    blog: visibility?.blog === false ? null : <LatestPostsSection key="blog" />,
    contact: <ContactPanel key="contact" profile={profile} />,
  };

  const configured =
    settingsQuery.data?.sectionOrder?.length ? settingsQuery.data.sectionOrder : [...DEFAULT_SECTION_ORDER];
  const order = configured.filter((key) => key in sections);
  if (!order.includes('hero')) order.unshift('hero');

  return <div>{order.map((key) => sections[key])}</div>;
}
