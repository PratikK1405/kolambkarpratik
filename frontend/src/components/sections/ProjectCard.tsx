import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import type { ProjectDTO } from '@shared/types';
import { Badge } from '../ui/Badge';
import { SafeImage } from '../ui/SafeImage';
import { ProjectCoverFallback } from './ProjectCoverFallback';

export function ProjectCard({ project, index = 0 }: { project: ProjectDTO; index?: number }) {
  const visibleTags = project.tags.slice(0, 4);
  const extraTags = project.tags.length - visibleTags.length;
  return (
    <article className="group h-full">
      <Link
        to={`/projects/${project.slug}`}
        className="rx-card-hover flex h-full flex-col overflow-hidden rounded-[24px] border border-border bg-raised focus-visible:outline-offset-4"
        aria-label={`${project.title} — view case study`}
      >
        <div className="relative aspect-[16/10] overflow-hidden bg-sunken">
          {project.coverImageUrl ? (
            <SafeImage
              src={project.coverImageUrl}
              alt={`${project.title} cover image`}
              className="transition-transform duration-500 group-hover:scale-[1.04]"
              fallback={<ProjectCoverFallback title={project.title} index={index} />}
            />
          ) : (
            <ProjectCoverFallback title={project.title} index={index} />
          )}
          {project.featured && (
            <span className="absolute left-4 top-4">
              <Badge tone="primary">Featured</Badge>
            </span>
          )}
        </div>

        <div className="flex flex-1 flex-col p-6 sm:p-7">
          <div className="flex items-start justify-between gap-4">
            <h3 className="rx-h3 text-heading transition-colors group-hover:text-link">{project.title}</h3>
            <ArrowUpRight
              className="mt-1 h-5 w-5 shrink-0 text-meta transition-colors group-hover:text-heading"
              aria-hidden="true"
            />
          </div>
          <p className="mt-3 line-clamp-3 text-base text-foreground">{project.summary}</p>

          <div className="mt-5 flex flex-wrap gap-2">
            {visibleTags.map((tag) => (
              <Badge key={tag.id}>{tag.name}</Badge>
            ))}
            {extraTags > 0 && <Badge>+{extraTags}</Badge>}
          </div>

          <div className="mt-auto flex items-center justify-between gap-4 pt-6 text-meta-style uppercase text-meta">
            <span>Case study</span>
            {project.viewCount > 0 && <span>{project.viewCount} views</span>}
          </div>
        </div>
      </Link>
    </article>
  );
}
