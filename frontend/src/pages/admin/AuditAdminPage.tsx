import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { RefreshCw, Search } from 'lucide-react';
import type { AuditEntryDTO } from '@shared/types';
import { api } from '../../lib/api';
import { formatDate } from '../../lib/utils';
import { Button } from '../../components/ui/Button';
import { EmptyState, ErrorState, Skeleton } from '../../components/ui/Feedback';

export function AuditAdminPage() {
  const [filter, setFilter] = useState('');
  const [appliedFilter, setAppliedFilter] = useState('');

  const auditQuery = useQuery({
    queryKey: ['admin', 'audit', appliedFilter],
    queryFn: () =>
      api.get<AuditEntryDTO[]>(
        `/admin/audit-log?pageSize=50${appliedFilter ? `&action=${encodeURIComponent(appliedFilter)}` : ''}`,
      ),
  });

  const entries = auditQuery.data ?? [];

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-heading">Audit log</h1>
          <p className="mt-1 text-sm text-foreground">
            Read-only record of admin authentication and content changes. Latest 50 entries.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => void auditQuery.refetch()}>
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          Refresh
        </Button>
      </div>

      <form
        className="mb-5 flex flex-wrap items-center gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          setAppliedFilter(filter.trim());
        }}
      >
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-meta" aria-hidden="true" />
          <label htmlFor="audit-filter" className="sr-only">
            Filter by action
          </label>
          <input
            id="audit-filter"
            type="search"
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
            placeholder="Filter, for example: auth."
            className="w-full rounded-[8px] border border-border-strong bg-sunken py-2.5 pl-9 pr-3 text-sm text-heading placeholder:text-meta focus:border-ring"
          />
        </div>
        <Button type="submit" variant="outline" size="sm">
          Apply
        </Button>
        {appliedFilter && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setFilter('');
              setAppliedFilter('');
            }}
          >
            Clear
          </Button>
        )}
      </form>

      {auditQuery.isLoading && (
        <div className="space-y-3">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      )}
      {auditQuery.isError && <ErrorState title="Audit log could not load" onRetry={() => void auditQuery.refetch()} />}
      {!auditQuery.isLoading && !auditQuery.isError && entries.length === 0 && (
        <EmptyState title="No entries found" description="Try a different filter or clear it." />
      )}
      {!auditQuery.isLoading && !auditQuery.isError && entries.length > 0 && (
        <div className="overflow-hidden rounded-[16px] border border-border bg-raised">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="border-b border-border bg-sunken/60 text-xs uppercase tracking-wide text-meta">
                <tr>
                  <th scope="col" className="px-4 py-3 font-medium">Time</th>
                  <th scope="col" className="px-4 py-3 font-medium">Action</th>
                  <th scope="col" className="px-4 py-3 font-medium">Entity</th>
                  <th scope="col" className="px-4 py-3 font-medium">IP</th>
                  <th scope="col" className="px-4 py-3 font-medium">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {entries.map((entry) => (
                  <tr key={entry.id} className="align-top">
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-meta">{formatDate(entry.createdAt)}</td>
                    <td className="px-4 py-3 font-mono text-xs text-heading">{entry.action}</td>
                    <td className="px-4 py-3 text-xs text-foreground">
                      {entry.entityType ?? '—'}
                      {entry.entityId && <span className="block font-mono text-meta">{entry.entityId.slice(0, 12)}…</span>}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-foreground">{entry.ipAddress ?? '—'}</td>
                    <td className="max-w-[220px] break-words px-4 py-3 font-mono text-[11px] text-meta">
                      {entry.metadata ? JSON.stringify(entry.metadata) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
