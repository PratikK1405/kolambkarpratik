import { useBlogPosts, useSiteSettings } from '../hooks/useContent';
import { usePageMeta } from '../hooks/usePageMeta';
import { Button } from '../components/ui/Button';
import { EmptyState, ErrorState, SectionSkeleton } from '../components/ui/Feedback';
import { Container, SectionHeading } from '../components/ui/Section';
import { PostCard } from '../components/sections/PostCard';

export function BlogPage() {
  const settingsQuery = useSiteSettings();
  const blogVisible = settingsQuery.data?.sectionVisibility.blog !== false;
  const { data, isLoading, isError, refetch } = useBlogPosts({ enabled: blogVisible });
  usePageMeta('Writing | Pratik Kolambkar', 'Notes and write-ups by Pratik Kolambkar.');

  if (settingsQuery.isLoading || isLoading) {
    return (
      <div className="pt-32 sm:pt-36">
        <Container>
          <SectionSkeleton rows={3} />
        </Container>
      </div>
    );
  }

  if (!blogVisible) {
    return (
      <div className="pt-32 sm:pt-36">
        <Container>
          <EmptyState
            title="Writing is currently off"
            description="The owner has hidden the blog section for now."
            action={
              <Button to="/" variant="outline">
                Back home
              </Button>
            }
          />
        </Container>
      </div>
    );
  }

  return (
    <div className="pt-32 sm:pt-36">
      <Container>
        <SectionHeading
          eyebrow="Writing"
          title="Notes from the build."
          description="Short write-ups about backend design, machine learning on CPU and lessons from shipping."
        />
        {isError && <ErrorState title="Posts could not load" onRetry={() => void refetch()} />}
        {!isError && data && data.length === 0 && (
          <EmptyState
            title="No posts yet"
            description="New posts will appear here once the owner publishes them."
            action={
              <Button to="/projects" variant="outline">
                Browse projects instead
              </Button>
            }
          />
        )}
        {!isError && data && data.length > 0 && (
          <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {data.map((post) => (
              <li key={post.id}>
                <PostCard post={post} />
              </li>
            ))}
          </ul>
        )}
      </Container>
    </div>
  );
}
