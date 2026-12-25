import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CornerUpLeft, Mail, MailOpen, RefreshCw, Trash2 } from 'lucide-react';
import type { ContactMessageDTO } from '@shared/types';
import { api } from '../../lib/api';
import { formatDate } from '../../lib/utils';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { EmptyState, ErrorState, Skeleton } from '../../components/ui/Feedback';
import { InlineAlert, TextAreaField, TextField } from '../../components/ui/Field';
import { ConfirmDialog } from '../../components/ui/Modal';
import { cn } from '../../lib/utils';

type Filter = 'all' | 'unread';

export function MessagesAdminPage() {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<Filter>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ContactMessageDTO | null>(null);
  const [replySubject, setReplySubject] = useState('Re: your message to Pratik Kolambkar');
  const [replyMessage, setReplyMessage] = useState('');
  const [replyNotice, setReplyNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [replyError, setReplyError] = useState<string | null>(null);

  const messagesQuery = useQuery({
    queryKey: ['admin', 'messages', filter],
    queryFn: () =>
      api.get<ContactMessageDTO[]>(`/admin/contact-messages?pageSize=50${filter === 'unread' ? '&isRead=false' : ''}`),
  });

  const messages = messagesQuery.data ?? [];
  const selected = messages.find((message) => message.id === selectedId) ?? messages[0] ?? null;

  const selectMessage = (id: string) => {
    setSelectedId(id);
    setReplySubject('Re: your message to Pratik Kolambkar');
    setReplyMessage('');
    setReplyError(null);
    setReplyNotice(null);
  };

  const invalidate = async () => {
    await queryClient.invalidateQueries();
  };

  const readMutation = useMutation({
    mutationFn: ({ id, isRead }: { id: string; isRead: boolean }) =>
      api.put(`/admin/contact-messages/${id}`, { isRead }),
    onSuccess: invalidate,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/admin/contact-messages/${id}`),
    onSuccess: async () => {
      setDeleteTarget(null);
      setSelectedId(null);
      setReplyNotice(null);
      setReplyError(null);
      setReplyMessage('');
      await invalidate();
    },
  });

  const replyMutation = useMutation({
    mutationFn: () =>
      api.post<{ sent: boolean; simulated: boolean }>(`/admin/contact-messages/${selected!.id}/reply`, {
        subject: replySubject.trim(),
        message: replyMessage.trim(),
      }),
    onSuccess: async (result) => {
      setReplyNotice({
        tone: 'success',
        text: result.simulated
          ? 'Reply recorded. The email provider is not configured in this environment, so no real email left the server.'
          : 'Reply sent to the sender address on file.',
      });
      setReplyMessage('');
      await invalidate();
    },
    onError: (error: unknown) => {
      setReplyError(error instanceof Error ? error.message : 'Reply failed');
    },
  });

  const submitReply = () => {
    setReplyError(null);
    setReplyNotice(null);
    if (!selected) return;
    if (!replySubject.trim()) {
      setReplyError('Subject is required.');
      return;
    }
    if (replyMessage.trim().length < 1) {
      setReplyError('Message is required.');
      return;
    }
    replyMutation.mutate();
  };

  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-heading">Contact inbox</h1>
          <p className="mt-1 text-sm text-foreground">Messages sent from the public contact form.</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex rounded-[10px] border border-border-strong p-1" role="group" aria-label="Filter messages">
            {(['all', 'unread'] as Filter[]).map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setFilter(value)}
                aria-pressed={filter === value}
                className={cn(
                  'rounded-[7px] px-3 py-1.5 text-xs font-medium capitalize transition-colors',
                  filter === value ? 'bg-primary text-on-fill' : 'text-foreground hover:bg-sunken',
                )}
              >
                {value}
              </button>
            ))}
          </div>
          <Button variant="outline" size="sm" onClick={() => void messagesQuery.refetch()}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh
          </Button>
        </div>
      </div>

      {messagesQuery.isLoading && (
        <div className="space-y-3">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      )}
      {messagesQuery.isError && <ErrorState title="Messages could not load" onRetry={() => void messagesQuery.refetch()} />}

      {!messagesQuery.isLoading && !messagesQuery.isError && messages.length === 0 && (
        <EmptyState title="Inbox empty" description="New contact form messages will appear here." />
      )}

      {!messagesQuery.isLoading && !messagesQuery.isError && messages.length > 0 && (
        <div className="grid gap-5 lg:grid-cols-[340px_1fr]">
          <ul className="space-y-2" aria-label="Messages">
            {messages.map((message) => (
              <li key={message.id}>
                <button
                  type="button"
                  onClick={() => selectMessage(message.id)}
                  aria-pressed={selected?.id === message.id}
                  className={cn(
                    'w-full rounded-[12px] border px-4 py-3 text-left transition-colors',
                    selected?.id === message.id
                      ? 'border-primary bg-primary/8'
                      : 'border-border bg-raised hover:border-border-strong',
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-medium text-heading">{message.name}</span>
                    {!message.isRead && <Badge tone="primary">New</Badge>}
                  </div>
                  <p className="mt-1 truncate text-xs text-meta">
                    {message.email} · {formatDate(message.createdAt)}
                  </p>
                  <p className="mt-1 line-clamp-2 text-sm text-foreground">{message.message}</p>
                </button>
              </li>
            ))}
          </ul>

          {selected && (
            <section className="rounded-[16px] border border-border bg-raised p-5 sm:p-6" aria-label="Selected message">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold text-heading">{selected.name}</h2>
                  <a href={`mailto:${selected.email}`} className="text-sm text-link underline underline-offset-4">
                    {selected.email}
                  </a>
                  <p className="mt-1 text-xs text-meta">
                    Received {formatDate(selected.createdAt)} · Reply status: {selected.emailStatus}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => readMutation.mutate({ id: selected.id, isRead: !selected.isRead })}
                    disabled={readMutation.isPending}
                  >
                    {selected.isRead ? (
                      <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <MailOpen className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    {selected.isRead ? 'Mark unread' : 'Mark read'}
                  </Button>
                  <Button variant="danger" size="sm" onClick={() => setDeleteTarget(selected)}>
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Delete
                  </Button>
                </div>
              </div>

              <div className="mt-5 whitespace-pre-wrap rounded-[12px] border border-border bg-sunken/50 p-4 text-sm text-foreground">
                {selected.message}
              </div>

              <div className="mt-7 border-t border-border pt-5">
                <h3 className="mb-3 inline-flex items-center gap-2 text-sm font-semibold text-heading">
                  <CornerUpLeft className="h-4 w-4" aria-hidden="true" />
                  Reply to {selected.name}
                </h3>
                <p className="mb-4 text-xs text-meta">
                  Replies go only to the stored sender address. Never share personal contact details without consent.
                </p>
                <div className="space-y-4">
                  {replyError && (
                    <InlineAlert tone="error">
                      <span>{replyError}</span>
                    </InlineAlert>
                  )}
                  {replyNotice && (
                    <InlineAlert tone={replyNotice.tone}>
                      <span>{replyNotice.text}</span>
                    </InlineAlert>
                  )}
                  <TextField
                    label="Subject"
                    value={replySubject}
                    onChange={(event) => setReplySubject(event.target.value)}
                    required
                  />
                  <TextAreaField
                    label="Message"
                    value={replyMessage}
                    rows={5}
                    onChange={(event) => setReplyMessage(event.target.value)}
                    required
                  />
                  <Button variant="primary" onClick={submitReply} disabled={replyMutation.isPending}>
                    {replyMutation.isPending ? 'Sending…' : 'Send reply'}
                  </Button>
                </div>
              </div>
            </section>
          )}
        </div>
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        title="Delete message?"
        description={`The message from ${deleteTarget?.name ?? 'this sender'} will be removed permanently.`}
        busy={deleteMutation.isPending}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget.id);
        }}
      />
    </div>
  );
}
