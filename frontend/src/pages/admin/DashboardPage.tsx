import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowUpRight, Eye, FolderKanban, FileText, Inbox, Image as ImageIcon } from 'lucide-react';
import type { DashboardDTO } from '@shared/types';
import { api } from '../../lib/api';
import { formatDate } from '../../lib/utils';
import { ErrorState, SectionSkeleton } from '../../components/ui/Feedback';
import { Badge } from '../../components/ui/Badge';

export function DashboardPage() {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['admin', 'dashboard'],
    queryFn: () => api.get<DashboardDTO>('/admin/dashboard'),
  });

  if (isLoading) return <SectionSkeleton rows={3} />;
  if (isError || !data) return <ErrorState title="Dashboard could not load" onRetry={() => void refetch()} />;

  const cards = [
    { label: 'Projects', value: data.counts.projects, to: '/admin/projects', icon: FolderKanban },
    { label: 'Blog posts', value: data.counts.blogPosts, to: '/admin/blog', icon: FileText },
    { label: 'Unread messages', value: data.counts.unreadMessages, to: '/admin/messages', icon: Inbox },
    { label: 'Media records', value: data.counts.mediaFiles, to: '/admin/settings', icon: ImageIcon },
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-heading">Overview</h1>
        <p className="mt-1 text-sm text-foreground">Everything on the public site is managed from here.</p>
      </div>

      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((card) => (
          <li key={card.label}>
            <Link
              to={card.to}
              className="group flex h-full flex-col justify-between rounded-[16px] border border-border bg-raised p-5 transition-colors hover:border-border-strong"
            >
              <div className="flex items-center justify-between">
                <card.icon className="h-4 w-4 text-meta" aria-hidden="true" />
                <ArrowUpRight className="h-4 w-4 text-meta transition-colors group-hover:text-link" aria-hidden="true" />
              </div>
              <p className="mt-6 text-3xl font-medium tracking-tight text-heading">{card.value}</p>
              <p className="mt-1 text-sm text-foreground">{card.label}</p>
            </Link>
          </li>
        ))}
      </ul>

      <div className="grid gap-6 lg:grid-cols-2">
        <section aria-labelledby="recent-messages-heading" className="rounded-[16px] border border-border bg-raised">
          <div className="flex items-center justify-between border-b border-border px-5 py-4">
            <h2 id="recent-messages-heading" className="text-sm font-semibold text-heading">
              Recent messages
            </h2>
            <Link to="/admin/messages" className="text-xs text-link underline underline-offset-4">
              Open inbox
            </Link>
          </div>
          {data.recentMessages.length === 0 ? (
            <p className="px-5 py-6 text-sm text-meta">No messages yet.</p>
          ) : (
            <ul className="divide-y divide-border">
              {data.recentMessages.map((message) => (
                <li key={message.id} className="px-5 py-3">
                  <div className="flex items-center justify-between gap-3">
                    <p className="truncate text-sm font-medium text-heading">{message.name}</p>
                    {!message.isRead && <Badge tone="primary">New</Badge>}
                  </div>
                  <p className="mt-0.5 truncate text-xs text-meta">
                    {message.email} · {formatDate(message.createdAt)}
                  </p>
                  <p className="mt-1 line-clamp-2 text-sm text-foreground">{message.message}</p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="top-projects-heading" className="rounded-[16px] border border-border bg-raised">
          <div className="flex items-center justify-between border-b border-border px-5 py-4">
            <h2 id="top-projects-heading" className="text-sm font-semibold text-heading">
              Most viewed projects
            </h2>
            <Link to="/admin/projects" className="text-xs text-link underline underline-offset-4">
              Manage projects
            </Link>
          </div>
          {data.topViewedProjects.length === 0 ? (
            <p className="px-5 py-6 text-sm text-meta">No views recorded yet.</p>
          ) : (
            <ul className="divide-y divide-border">
              {data.topViewedProjects.map((project) => (
                <li key={project.slug} className="flex items-center justify-between gap-3 px-5 py-3">
                  <Link to={`/projects/${project.slug}`} className="truncate text-sm text-heading hover:text-link">
                    {project.title}
                  </Link>
                  <span className="inline-flex shrink-0 items-center gap-1.5 text-xs text-meta">
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    {project.viewCount}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section aria-labelledby="recent-audit-heading" className="rounded-[16px] border border-border bg-raised">
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <h2 id="recent-audit-heading" className="text-sm font-semibold text-heading">
            Recent activity
          </h2>
          <Link to="/admin/audit" className="text-xs text-link underline underline-offset-4">
            Full audit log
          </Link>
        </div>
        {data.recentAuditEntries.length === 0 ? (
          <p className="px-5 py-6 text-sm text-meta">No admin activity yet.</p>
        ) : (
          <ul className="divide-y divide-border">
            {data.recentAuditEntries.map((entry) => (
              <li key={entry.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                <span className="font-mono text-xs text-heading">{entry.action}</span>
                <span className="shrink-0 text-xs text-meta">{formatDate(entry.createdAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
