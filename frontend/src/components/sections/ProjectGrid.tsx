import type { ProjectDTO } from '@shared/types';
import { ProjectCard } from './ProjectCard';
import { cn } from '../../lib/utils';

export function ProjectGrid({
  projects,
  columns = 3,
  className,
}: {
  projects: ProjectDTO[];
  columns?: 2 | 3;
  className?: string;
}) {
  const layout =
    columns === 2
      ? 'grid gap-6 sm:grid-cols-2'
      : projects.length === 2
        ? 'grid gap-6 sm:grid-cols-2'
        : 'grid gap-6 sm:grid-cols-2 lg:grid-cols-3';
  return (
    <ul className={cn(layout, className)}>
      {projects.map((project, index) => (
        <li key={project.id}>
          <ProjectCard project={project} index={index} />
        </li>
      ))}
    </ul>
  );
}
