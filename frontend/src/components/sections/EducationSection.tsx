import { Award, ExternalLink } from 'lucide-react';
import type { CertificationDTO, EducationDTO } from '@shared/types';
import { useCertifications, useEducation } from '../../hooks/useContent';
import { Badge } from '../ui/Badge';
import { Card } from '../ui/Card';
import { ErrorState, SectionSkeleton } from '../ui/Feedback';
import { Reveal } from '../ui/Reveal';
import { Section, SectionHeading } from '../ui/Section';
import { Timeline, type TimelineEntry } from './Timeline';

export function educationEntries(items: EducationDTO[]): TimelineEntry[] {
  return items.map((item) => ({
    id: item.id,
    title: item.degree,
    subtitle: item.institution,
    meta: item.endYear ? `${item.startYear} – ${item.endYear}` : String(item.startYear),
    body: item.detail ? (
      <Badge tone="primary" mono>
        {item.detail}
      </Badge>
    ) : undefined,
  }));
}

export function EducationSection() {
  const { data, isLoading, isError, refetch } = useEducation();

  if (isLoading) {
    return (
      <div className="mx-auto max-w-[1100px] px-6 sm:px-10">
        <SectionSkeleton rows={3} />
      </div>
    );
  }
  if (isError) {
    return (
      <Section id="education">
        <ErrorState title="Education could not load" onRetry={() => void refetch()} />
      </Section>
    );
  }
  if (!data?.length) return null;

  return (
    <Section id="education" labelledBy="education-heading">
      <SectionHeading id="education-heading" eyebrow="Education" title="Academic background." />
      <Reveal>
        <Timeline entries={educationEntries(data)} />
      </Reveal>
    </Section>
  );
}

export function CertificationsSection() {
  const { data, isLoading, isError, refetch } = useCertifications();

  if (isLoading) {
    return (
      <div className="mx-auto max-w-[1100px] px-6 sm:px-10">
        <SectionSkeleton rows={2} />
      </div>
    );
  }
  if (isError) {
    return (
      <Section id="certifications">
        <ErrorState title="Certifications could not load" onRetry={() => void refetch()} />
      </Section>
    );
  }
  if (!data?.length) return null;

  return (
    <Section id="certifications" labelledBy="certifications-heading">
      <SectionHeading id="certifications-heading" eyebrow="Certifications" title="Continuous learning." />
      <Reveal>
        <ul className="grid gap-5 sm:grid-cols-2">
          {data.map((cert) => (
            <li key={cert.id}>
              <CertificationCard cert={cert} />
            </li>
          ))}
        </ul>
      </Reveal>
    </Section>
  );
}

function CertificationCard({ cert }: { cert: CertificationDTO }) {
  return (
    <Card hover className="flex h-full flex-col">
      <div className="mb-3 flex items-center justify-between gap-3">
        <span className="text-meta-style text-link">{cert.year}</span>
        <Award className="h-4 w-4 text-meta" aria-hidden="true" />
      </div>
      <h3 className="rx-h3 text-heading">{cert.name}</h3>
      <p className="mt-1 text-sm font-medium text-foreground">{cert.issuer}</p>
      {cert.detail && <p className="mt-3 text-sm text-foreground">{cert.detail}</p>}
      {cert.credentialUrl && (
        <a
          href={cert.credentialUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-4 inline-flex items-center gap-1.5 text-sm text-link underline underline-offset-4"
        >
          View credential
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </a>
      )}
    </Card>
  );
}
