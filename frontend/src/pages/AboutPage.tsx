import { ArrowDownToLine, MapPin } from 'lucide-react';
import { useProfile } from '../hooks/useContent';
import { usePageMeta } from '../hooks/usePageMeta';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { ErrorState, Skeleton } from '../components/ui/Feedback';
import { Prose } from '../components/ui/Prose';
import { Container, SectionHeading } from '../components/ui/Section';
import { SocialLinks } from '../components/ui/SocialLinks';
import { CopyEmailButton } from '../components/sections/ContactPanel';
import { Portrait } from '../components/sections/Portrait';
import { ExperienceSection } from '../components/sections/ExperienceSection';
import { CertificationsSection, EducationSection } from '../components/sections/EducationSection';
import { SkillsSection } from '../components/sections/SkillsSection';
import { availabilityLabel } from '../lib/utils';

export function AboutPage() {
  const profileQuery = useProfile();
  const profile = profileQuery.data;
  usePageMeta(
    profile ? `About ${profile.fullName}` : 'About | Pratik Kolambkar',
    profile?.shortBio,
  );

  if (profileQuery.isLoading) {
    return (
      <div className="pt-32 sm:pt-36">
        <Container className="space-y-5">
          <Skeleton className="h-6 w-32" />
          <Skeleton className="h-14 w-3/4" />
          <Skeleton className="h-40 w-full" />
        </Container>
      </div>
    );
  }

  if (profileQuery.isError || !profile) {
    return (
      <div className="pt-32 sm:pt-36">
        <Container>
          <ErrorState title="About page could not load" onRetry={() => void profileQuery.refetch()} />
        </Container>
      </div>
    );
  }

  return (
    <div>
      <div className="pt-32 sm:pt-36">
        <Container>
          <div className="grid items-center gap-12 lg:grid-cols-[1.1fr_0.9fr]">
            <div>
              <p className="text-meta-style mb-3 uppercase text-link">/ About</p>
              <h1 className="rx-display text-heading">{profile.fullName}</h1>
              <p className="mt-4 text-lg font-medium text-heading">{profile.headline}</p>
              <div className="mt-5 flex flex-wrap items-center gap-3">
                <Badge tone="primary">{availabilityLabel(profile.status)}</Badge>
                <span className="inline-flex items-center gap-1.5 text-sm text-meta">
                  <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                  {profile.location}
                </span>
              </div>
              <div className="mt-7 flex flex-wrap items-center gap-4">
                {profile.resumeUrl && (
                  <Button href={profile.resumeUrl} external variant="accent">
                    <ArrowDownToLine className="h-4 w-4" aria-hidden="true" />
                    Download resume
                  </Button>
                )}
                <CopyEmailButton email={profile.email} />
              </div>
              <SocialLinks links={profile.socialLinks} className="mt-5" />
            </div>
            <Portrait name={profile.fullName} src={profile.avatarUrl} showMonogram={false} />
          </div>

          <div className="mt-16 max-w-[68ch]">
            <SectionHeading eyebrow="Bio" title="Short version, then the longer one." />
            <p className="rx-body-lg text-foreground">{profile.shortBio}</p>
            <div className="mt-6">
              <Prose html={profile.longBio} />
            </div>
          </div>
        </Container>
      </div>

      <ExperienceSection />
      <EducationSection />
      <CertificationsSection />
      <SkillsSection />
    </div>
  );
}
