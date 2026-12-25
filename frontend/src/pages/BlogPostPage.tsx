import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { ApiRequestError } from '../lib/api';
import { useBlogPost, useSiteSettings } from '../hooks/useContent';
import { usePageMeta } from '../hooks/usePageMeta';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { EmptyState, ErrorState, Skeleton } from '../components/ui/Feedback';
import { Prose } from '../components/ui/Prose';
import { SafeImage } from '../components/ui/SafeImage';
import { Container } from '../components/ui/Section';
import { formatDate, readingLabel } from '../lib/utils';

export function BlogPostPage() {
  const { slug } = useParams<{ slug: string }>();
  const settingsQuery = useSiteSettings();
  const blogVisible = settingsQuery.data?.sectionVisibility.blog !== false;
  const postQuery = useBlogPost(slug, blogVisible);
  const post = postQuery.data;
  usePageMeta(post ? `${post.title} | Pratik Kolambkar` : 'Post | Pratik Kolambkar', post?.excerpt);

  if (postQuery.isLoading || settingsQuery.isLoading) {
    return (
      <div className="pt-32 sm:pt-36">
        <Container className="space-y-5">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-14 w-full max-w-2xl" />
          <Skeleton className="h-72 w-full rounded-[24px]" />
        </Container>
      </div>
    );
  }

  if (!blogVisible) {
    return (
      <div className="pt-32 sm:pt-36">
        <Container>
          <EmptyState title="Writing is currently off" action={<Button to="/" variant="outline">Back home</Button>} />
        </Container>
      </div>
    );
  }

  if (postQuery.isError || !post) {
    const notFound = postQuery.error instanceof ApiRequestError && postQuery.error.status === 404;
    return (
      <div className="pt-32 sm:pt-36">
        <Container>
          {notFound ? (
            <EmptyState
              title="Post not found"
              description="This post does not exist, is still a draft, or was removed."
              action={
                <Button to="/blog" variant="outline">
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  All posts
                </Button>
              }
            />
          ) : (
            <ErrorState title="Post could not load" onRetry={() => void postQuery.refetch()} />
          )}
        </Container>
      </div>
    );
  }

  return (
    <article className="pt-32 sm:pt-36">
      <Container>
        <Link to="/blog" className="inline-flex items-center gap-2 text-sm text-meta hover:text-heading">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          All posts
        </Link>
        <header className="mt-8 max-w-[68ch]">
          <div className="flex flex-wrap gap-2">
            {post.tags.map((tag) => (
              <Badge key={tag.id}>{tag.name}</Badge>
            ))}
          </div>
          <h1 className="rx-display mt-4 text-heading">{post.title}</h1>
          <p className="rx-body-lg mt-5 text-foreground">{post.excerpt}</p>
          <p className="mt-5 text-meta-style uppercase text-meta">
            <time dateTime={post.publishedAt ?? undefined}>{formatDate(post.publishedAt)}</time>
            <span aria-hidden="true" className="mx-2">
              ·
            </span>
            {readingLabel(post.readingTimeMinutes)}
          </p>
        </header>

        {post.coverImageUrl && (
          <div className="mt-10 overflow-hidden rounded-[24px] border border-border bg-sunken">
            <div className="aspect-[16/9]">
              <SafeImage src={post.coverImageUrl} alt={post.title} eager />
            </div>
          </div>
        )}

        <div className="mt-12">
          <Prose html={post.contentHtml} className="mx-auto" />
        </div>

        <footer className="mt-14 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-8">
          <Link to="/blog" className="text-sm text-link underline underline-offset-4">
            Back to all posts
          </Link>
          <Link to="/contact" className="text-sm text-link underline underline-offset-4">
            Get in touch
          </Link>
        </footer>
      </Container>
    </article>
  );
}
