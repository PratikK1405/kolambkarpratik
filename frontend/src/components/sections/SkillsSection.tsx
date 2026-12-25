import type { SkillCategoryDTO } from '@shared/types';
import { useSkillCategories } from '../../hooks/useContent';
import { Card } from '../ui/Card';
import { ErrorState, SectionSkeleton } from '../ui/Feedback';
import { Reveal } from '../ui/Reveal';
import { Section, SectionHeading } from '../ui/Section';

export function SkillsBento({ categories }: { categories: SkillCategoryDTO[] }) {
  return (
    <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {categories.map((category) => (
        <li key={category.id}>
          <Card hover className="h-full">
            <div className="mb-4 flex items-baseline justify-between gap-3">
              <h3 className="rx-h3 text-heading">{category.name}</h3>
              <span className="font-mono text-xs text-meta">
                {String(category.skills.length).padStart(2, '0')}
              </span>
            </div>
            <ul className="flex flex-wrap gap-x-4 gap-y-2.5">
              {category.skills.map((skill) => (
                <li key={skill.id} className="flex items-center gap-2 text-sm text-foreground">
                  <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-primary" />
                  {skill.name}
                </li>
              ))}
            </ul>
          </Card>
        </li>
      ))}
    </ul>
  );
}

export function SkillsSection() {
  const { data, isLoading, isError, refetch } = useSkillCategories();

  if (isLoading) {
    return (
      <div className="mx-auto max-w-[1100px] px-6 sm:px-10">
        <SectionSkeleton rows={6} />
      </div>
    );
  }
  if (isError) {
    return (
      <Section id="skills">
        <ErrorState title="Skills could not load" onRetry={() => void refetch()} />
      </Section>
    );
  }
  if (!data?.length) return null;

  return (
    <Section id="skills" labelledBy="skills-heading">
      <SectionHeading
        id="skills-heading"
        eyebrow="Toolkit"
        title="Tools I reach for."
        description="Grouped by where they sit in the stack. No percentage bars, no guesswork."
      />
      <Reveal>
        <SkillsBento categories={data} />
      </Reveal>
    </Section>
  );
}
