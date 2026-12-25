import { ArrowUpRight } from 'lucide-react';
import { useBlogPosts, useSiteSettings } from '../../hooks/useContent';
import { Button } from '../ui/Button';
import { ErrorState, SectionSkeleton } from '../ui/Feedback';
import { Reveal } from '../ui/Reveal';
import { Section, SectionHeading } from '../ui/Section';
import { PostCard } from './PostCard';

export function LatestPostsSection() {
  const settingsQuery = useSiteSettings();
  const blogVisible = settingsQuery.data?.sectionVisibility.blog !== false;
  const { data, isLoading, isError, refetch } = useBlogPosts({ enabled: blogVisible });

  if (!blogVisible) return null;
  if (isLoading) {
    return (
      <div className="mx-auto max-w-[1100px] px-6 sm:px-10">
        <SectionSkeleton rows={3} />
      </div>
    );
  }
  if (isError) {
    return (
      <Section id="blog">
        <ErrorState title="Posts could not load" onRetry={() => void refetch()} />
      </Section>
    );
  }
  if (!data?.length) return null;

  return (
    <Section id="blog" labelledBy="blog-heading">
      <SectionHeading
        id="blog-heading"
        eyebrow="Writing"
        title="Notes from the build."
        action={
          <Button to="/blog" variant="outline">
            All posts
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        }
      />
      <Reveal>
        <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {data.slice(0, 3).map((post) => (
            <li key={post.id}>
              <PostCard post={post} />
            </li>
          ))}
        </ul>
      </Reveal>
    </Section>
  );
}
