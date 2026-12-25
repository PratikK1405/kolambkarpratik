import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import type { BlogPostDTO } from '@shared/types';
import { Badge } from '../ui/Badge';
import { formatDate, readingLabel } from '../../lib/utils';

export function PostCard({ post }: { post: BlogPostDTO }) {
  return (
    <article className="group h-full">
      <Link
        to={`/blog/${post.slug}`}
        className="rx-card-hover flex h-full flex-col rounded-[24px] border border-border bg-raised p-6 sm:p-7"
      >
        <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-meta-style uppercase text-meta">
          <time dateTime={post.publishedAt ?? undefined}>{formatDate(post.publishedAt)}</time>
          <span aria-hidden="true">·</span>
          <span>{readingLabel(post.readingTimeMinutes)}</span>
        </div>
        <h3 className="rx-h3 text-heading transition-colors group-hover:text-link">{post.title}</h3>
        <p className="mt-3 line-clamp-3 text-sm text-foreground">{post.excerpt}</p>
        <div className="mt-5 flex flex-wrap gap-2">
          {post.tags.slice(0, 3).map((tag) => (
            <Badge key={tag.id}>{tag.name}</Badge>
          ))}
        </div>
        <span className="mt-auto inline-flex items-center gap-1.5 pt-6 text-sm font-medium text-link">
          Read post
          <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
        </span>
      </Link>
    </article>
  );
}
