import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { useProjects } from '../hooks/useContent';
import { usePageMeta } from '../hooks/usePageMeta';
import { Button } from '../components/ui/Button';
import { EmptyState, ErrorState, SectionSkeleton } from '../components/ui/Feedback';
import { Container, SectionHeading } from '../components/ui/Section';
import { ProjectGrid } from '../components/sections/ProjectGrid';
import { cn } from '../lib/utils';

export function ProjectsPage() {
  const { data, isLoading, isError, refetch } = useProjects();
  const [search, setSearch] = useState('');
  const [activeTag, setActiveTag] = useState<string>('all');
  usePageMeta('Work | Pratik Kolambkar', 'Case studies and engineering work by Pratik Kolambkar.');

  const allTags = useMemo(() => {
    const map = new Map<string, string>();
    for (const project of data ?? []) {
      for (const tag of project.tags) map.set(tag.slug, tag.name);
    }
    return [...map.entries()].sort((a, b) => a[1].localeCompare(b[1]));
  }, [data]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (data ?? []).filter((project) => {
      const matchesSearch =
        !term ||
        project.title.toLowerCase().includes(term) ||
        project.summary.toLowerCase().includes(term) ||
        project.tags.some((tag) => tag.name.toLowerCase().includes(term));
      const matchesTag = activeTag === 'all' || project.tags.some((tag) => tag.slug === activeTag);
      return matchesSearch && matchesTag;
    });
  }, [data, search, activeTag]);

  const resetFilters = () => {
    setSearch('');
    setActiveTag('all');
  };

  return (
    <div className="pt-32 sm:pt-36">
      <Container>
        <SectionHeading
          eyebrow="Work"
          title="Case studies, not screenshots."
          description="Search or filter by technology. Every card opens a full write-up of the problem, approach and outcome."
        />

        <div className="mb-10 flex flex-col gap-4 rounded-[24px] border border-border bg-raised p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-meta" aria-hidden="true" />
            <label htmlFor="project-search" className="sr-only">
              Search projects
            </label>
            <input
              id="project-search"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search projects or tools"
              className="w-full rounded-[8px] border border-border-strong bg-sunken py-2.5 pl-9 pr-3 text-sm text-heading placeholder:text-meta focus:border-ring"
            />
          </div>

          <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by technology">
            <FilterChip active={activeTag === 'all'} onClick={() => setActiveTag('all')}>
              All
            </FilterChip>
            {allTags.map(([slug, name]) => (
              <FilterChip key={slug} active={activeTag === slug} onClick={() => setActiveTag(slug)}>
                {name}
              </FilterChip>
            ))}
          </div>
        </div>

        {isLoading && <SectionSkeleton rows={3} />}

        {isError && (
          <ErrorState
            title="Projects could not load"
            description="The API did not respond and no cached copy is available."
            onRetry={() => void refetch()}
          />
        )}

        {!isLoading && !isError && filtered.length === 0 && (
          <EmptyState
            title="No projects match these filters"
            description="Try a different search term or clear the technology filter."
            action={
              <Button variant="outline" onClick={resetFilters}>
                Reset filters
              </Button>
            }
          />
        )}

        {!isLoading && !isError && filtered.length > 0 && (
          <ProjectGrid projects={filtered} columns={2} />
        )}
      </Container>
    </div>
  );
}

function FilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'rounded-full border px-3 py-1.5 text-xs font-mono transition-colors',
        active
          ? 'border-primary bg-primary text-on-fill'
          : 'border-border bg-sunken text-foreground hover:border-border-strong hover:text-heading',
      )}
    >
      {children}
    </button>
  );
}
