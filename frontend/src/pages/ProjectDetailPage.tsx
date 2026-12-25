import { useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight, ExternalLink, Eye } from 'lucide-react';
import type { ProjectDetailDTO } from '@shared/types';
import { ApiRequestError, api } from '../lib/api';
import { useProject, useProjects } from '../hooks/useContent';
import { usePageMeta } from '../hooks/usePageMeta';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { EmptyState, ErrorState, Skeleton } from '../components/ui/Feedback';
import { Prose } from '../components/ui/Prose';
import { SafeImage } from '../components/ui/SafeImage';
import { Container } from '../components/ui/Section';
import { GithubIcon } from '../components/icons';
import { ProjectCard } from '../components/sections/ProjectCard';

const CASE_SECTIONS: { key: 'problem' | 'approach' | 'challenges' | 'outcome'; label: string; heading: string }[] = [
  { key: 'problem', label: '01 / Problem', heading: 'Problem' },
  { key: 'approach', label: '02 / Approach', heading: 'Approach & architecture' },
  { key: 'challenges', label: '03 / Trade-offs', heading: 'Trade-offs & challenges' },
  { key: 'outcome', label: '04 / Results', heading: 'Outcome' },
];

function useViewCount(slug: string | undefined) {
  useEffect(() => {
    if (!slug) return;
    const key = `pk-viewed:${slug}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, '1');
    } catch {
      /* ignore */
    }
    // Fire-and-forget: never block rendering, never surface an error.
    void api.post(`/projects/${encodeURIComponent(slug)}/view`, undefined, { skipAuth: true, timeoutMs: 8_000 }).catch(() => undefined);
  }, [slug]);
}

export function ProjectDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const projectQuery = useProject(slug);
  const projectsQuery = useProjects();
  useViewCount(slug);

  const project = projectQuery.data;
  usePageMeta(
    project ? `${project.title} | Pratik Kolambkar` : 'Project | Pratik Kolambkar',
    project?.summary,
  );

  if (projectQuery.isLoading) {
    return (
      <div className="pt-32 sm:pt-36">
        <Container className="space-y-5">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-14 w-full max-w-xl" />
          <Skeleton className="h-24 w-full max-w-2xl" />
          <Skeleton className="h-72 w-full rounded-[24px]" />
        </Container>
      </div>
    );
  }

  if (projectQuery.isError && !project) {
    const notFound = projectQuery.error instanceof ApiRequestError && projectQuery.error.status === 404;
    return (
      <div className="pt-32 sm:pt-36">
        <Container>
          {notFound ? (
            <EmptyState
              title="Project not found"
              description="This case study does not exist, is still a draft, or was removed."
              action={
                <Button to="/projects" variant="outline">
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  Back to work
                </Button>
              }
            />
          ) : (
            <ErrorState
              title="Project could not load"
              onRetry={() => void projectQuery.refetch()}
            />
          )}
        </Container>
      </div>
    );
  }

  if (!project) return null;

  const stack = project.stack
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
  const others = (projectsQuery.data ?? []).filter((item) => item.slug !== project.slug);
  const currentIndex = (projectsQuery.data ?? []).findIndex((item) => item.slug === project.slug);
  const nextProject = others.length
    ? (projectsQuery.data ?? [])[(currentIndex + 1) % (projectsQuery.data ?? []).length]
    : null;

  return (
    <article className="pt-32 sm:pt-36">
      <Container>
        <Link
          to="/projects"
          className="inline-flex items-center gap-2 text-sm text-meta transition-colors hover:text-heading"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          All work
        </Link>

        <header className="mt-8">
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-meta-style uppercase text-link">Case study</p>
            <span className="inline-flex items-center gap-1.5 text-xs text-meta">
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              {project.viewCount} views
            </span>
          </div>
          <h1 className="rx-display mt-3 text-heading">{project.title}</h1>
          <p className="rx-body-lg mt-5 max-w-[62ch] text-foreground">{project.summary}</p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            {project.liveUrl && (
              <Button href={project.liveUrl} external variant="accent">
                Live demo
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
              </Button>
            )}
            {project.githubUrl && (
              <Button href={project.githubUrl} external variant="outline">
                <GithubIcon className="h-4 w-4" aria-hidden="true" />
                Source
              </Button>
            )}
          </div>

          {(project.tags.length > 0 || stack.length > 0) && (
            <div className="mt-7 flex flex-wrap gap-2">
              {(project.tags.length ? project.tags.map((tag) => tag.name) : stack).map((name) => (
                <Badge key={name}>{name}</Badge>
              ))}
            </div>
          )}
        </header>

        <div className="mt-10 overflow-hidden rounded-[24px] border border-border bg-sunken">
          <div className="aspect-[16/9]">
            <SafeImage
              src={project.coverImageUrl}
              alt={`${project.title} cover`}
              fallback={
                <div className="hero-grid grid h-full w-full place-items-center">
                  <span className="font-mono text-4xl text-heading/70">{project.title.slice(0, 2).toUpperCase()}</span>
                </div>
              }
            />
          </div>
        </div>

        <div className="mt-14 grid gap-12 lg:grid-cols-[1fr_260px]">
          <div className="space-y-12">
            {CASE_SECTIONS.map(({ key, label, heading }) => {
              const html = project[key as keyof ProjectDetailDTO] as string | undefined;
              if (!html) return null;
              return (
                <section key={key} aria-labelledby={`section-${key}`}>
                  <p className="text-meta-style mb-2 uppercase text-link">{label}</p>
                  <h2 id={`section-${key}`} className="rx-h2 mb-4 text-heading">
                    {heading}
                  </h2>
                  <Prose html={html} />
                </section>
              );
            })}

            {project.images.length > 0 && (
              <section aria-labelledby="section-gallery">
                <p className="text-meta-style mb-2 uppercase text-link">Gallery</p>
                <h2 id="section-gallery" className="rx-h2 mb-4 text-heading">
                  Screens
                </h2>
                <ul className="grid gap-4 sm:grid-cols-2">
                  {project.images.map((image) => (
                    <li key={image.id} className="overflow-hidden rounded-[24px] border border-border bg-sunken">
                      <div className="aspect-[16/10]">
                        <SafeImage src={image.url} alt={image.altText || project.title} />
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>

          <aside className="space-y-6 lg:sticky lg:top-28 lg:self-start">
            <div className="rounded-[24px] border border-border bg-raised p-6">
              <h2 className="text-meta-style uppercase text-meta">Stack</h2>
              {stack.length > 0 ? (
                <ul className="mt-3 space-y-1.5 text-sm text-foreground">
                  {stack.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-sm text-foreground">See tags above.</p>
              )}
            </div>
            <div className="rounded-[24px] border border-border bg-raised p-6">
              <h2 className="text-meta-style uppercase text-meta">Discuss this project</h2>
              <p className="mt-2 text-sm text-foreground">Questions about the design or the code?</p>
              <Button to="/contact" variant="outline" size="sm" className="mt-4">
                Contact me
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </div>
          </aside>
        </div>
      </Container>

      {nextProject && nextProject.id !== project.id && (
        <section className="mt-20 border-t border-border bg-raised/40 py-16" aria-labelledby="next-project-heading">
          <Container>
            <p className="text-meta-style mb-4 uppercase text-link">Next project</p>
            <h2 id="next-project-heading" className="sr-only">
              Next project
            </h2>
            <div className="max-w-md">
              <ProjectCard project={nextProject} />
            </div>
          </Container>
        </section>
      )}
    </article>
  );
}
