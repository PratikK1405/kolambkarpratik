import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, History, Pencil, Plus, Trash2 } from 'lucide-react';
import type { AdminProjectDTO } from '@shared/types';
import { ApiRequestError, api } from '../../lib/api';
import { formatDate } from '../../lib/utils';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { EmptyState, ErrorState, Skeleton } from '../../components/ui/Feedback';
import { CheckboxField, InlineAlert, SelectField, TextAreaField, TextField } from '../../components/ui/Field';
import { ConfirmDialog, Modal } from '../../components/ui/Modal';
import { StatusBadge } from './CrudManager';

interface ProjectForm {
  title: string;
  slug: string;
  summary: string;
  problem: string;
  approach: string;
  stack: string;
  challenges: string;
  outcome: string;
  liveUrl: string;
  githubUrl: string;
  coverImageUrl: string;
  featured: boolean;
  status: 'DRAFT' | 'PUBLISHED';
  tags: string;
}

const EMPTY: ProjectForm = {
  title: '',
  slug: '',
  summary: '',
  problem: '',
  approach: '',
  stack: '',
  challenges: '',
  outcome: '',
  liveUrl: '',
  githubUrl: '',
  coverImageUrl: '',
  featured: false,
  status: 'DRAFT',
  tags: '',
};

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const slugify = (value: string) =>
  value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

function toForm(project: AdminProjectDTO): ProjectForm {
  return {
    title: project.title ?? '',
    slug: project.slug ?? '',
    summary: project.summary ?? '',
    problem: project.problem ?? '',
    approach: project.approach ?? '',
    stack: project.stack ?? '',
    challenges: project.challenges ?? '',
    outcome: project.outcome ?? '',
    liveUrl: project.liveUrl ?? '',
    githubUrl: project.githubUrl ?? '',
    coverImageUrl: project.coverImageUrl ?? '',
    featured: Boolean(project.featured),
    status: project.status ?? 'DRAFT',
    tags: (project.tags ?? []).map((tag) => tag.name).join(', '),
  };
}

interface Revision {
  id: string;
  createdAt: string;
  snapshot: { title?: string; slug?: string; summary?: string; status?: string };
}

export function ProjectsAdminPage() {
  const queryClient = useQueryClient();
  const listQuery = useQuery({
    queryKey: ['admin', 'projects'],
    queryFn: () => api.get<AdminProjectDTO[]>('/admin/projects?pageSize=50'),
  });

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<AdminProjectDTO | null>(null);
  const [values, setValues] = useState<ProjectForm>(EMPTY);
  const [slugTouched, setSlugTouched] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [conflict, setConflict] = useState(false);
  const [reloading, setReloading] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AdminProjectDTO | null>(null);
  const [historyTarget, setHistoryTarget] = useState<AdminProjectDTO | null>(null);

  const projects = listQuery.data ?? [];

  const invalidate = async () => {
    await queryClient.invalidateQueries();
  };

  const setField = <K extends keyof ProjectForm>(key: K, value: ProjectForm[K]) => {
    setValues((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => {
      if (!prev[key as string]) return prev;
      const next = { ...prev };
      delete next[key as string];
      return next;
    });
  };

  const openCreate = () => {
    setEditing(null);
    setValues(EMPTY);
    setSlugTouched(false);
    setErrors({});
    setFormError(null);
    setConflict(false);
    setOpen(true);
  };

  const openEdit = (project: AdminProjectDTO) => {
    setEditing(project);
    setValues(toForm(project));
    setSlugTouched(true);
    setErrors({});
    setFormError(null);
    setConflict(false);
    setOpen(true);
  };

  const applyServerError = (error: unknown) => {
    if (error instanceof ApiRequestError) {
      if (error.status === 409) {
        setConflict(true);
        setFormError(error.message);
        return;
      }
      if (error.details?.length) {
        const fieldErrors: Record<string, string> = {};
        for (const detail of error.details) {
          const key = detail.path.split('.')[0] || 'form';
          if (!fieldErrors[key]) fieldErrors[key] = detail.message;
        }
        setErrors(fieldErrors);
      }
      setFormError(error.message);
    } else {
      setFormError('Save failed. Try again.');
    }
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload: Record<string, unknown> = {
        title: values.title.trim(),
        slug: values.slug.trim(),
        summary: values.summary.trim(),
        problem: values.problem,
        approach: values.approach,
        stack: values.stack.trim(),
        challenges: values.challenges,
        outcome: values.outcome,
        liveUrl: values.liveUrl.trim(),
        githubUrl: values.githubUrl.trim(),
        coverImageUrl: values.coverImageUrl.trim(),
        featured: values.featured,
        status: values.status,
        tags: values.tags
          .split(/[\n,]+/)
          .map((item) => item.trim())
          .filter(Boolean),
      };
      if (editing) {
        payload.updatedAt = editing.updatedAt;
        return api.put<AdminProjectDTO>(`/admin/projects/${editing.id}`, payload);
      }
      return api.post<AdminProjectDTO>('/admin/projects', payload);
    },
    onSuccess: async () => {
      setOpen(false);
      await invalidate();
    },
    onError: applyServerError,
  });

  const onSubmit = () => {
    setFormError(null);
    setConflict(false);
    const next: Record<string, string> = {};
    if (values.title.trim().length < 2) next.title = 'Title needs at least 2 characters';
    if (!SLUG_RE.test(values.slug.trim())) next.slug = 'Use lowercase letters, numbers and single hyphens';
    if (values.summary.trim().length < 10) next.summary = 'Summary needs at least 10 characters';
    setErrors(next);
    if (Object.keys(next).length) return;
    saveMutation.mutate();
  };

  const reloadLatest = async () => {
    if (!editing) return;
    setReloading(true);
    try {
      const fresh = await api.get<AdminProjectDTO>(`/admin/projects/${editing.id}`);
      setEditing(fresh);
      setValues(toForm(fresh));
      setConflict(false);
      setFormError(null);
      setErrors({});
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Reload failed');
    } finally {
      setReloading(false);
    }
  };

  const deleteMutation = useMutation({
    mutationFn: (project: AdminProjectDTO) => api.delete(`/admin/projects/${project.id}`),
    onSuccess: async () => {
      setDeleteTarget(null);
      await invalidate();
    },
  });

  const reorder = async (project: AdminProjectDTO, direction: -1 | 1) => {
    const index = projects.findIndex((item) => item.id === project.id);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= projects.length) return;
    const beforeId = direction === -1 ? (projects[index - 2]?.id ?? null) : projects[index + 1]?.id ?? null;
    const afterId = direction === -1 ? (projects[index - 1]?.id ?? null) : projects[index + 2]?.id ?? null;
    try {
      await api.post('/admin/projects/reorder', { id: project.id, beforeId, afterId });
      await invalidate();
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Reorder failed');
    }
  };

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-heading">Projects</h1>
          <p className="mt-1 max-w-2xl text-sm text-foreground">
            Case studies shown on the public site. Drafts stay hidden until published.
          </p>
        </div>
        <Button variant="primary" onClick={openCreate}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          New project
        </Button>
      </div>

      {listQuery.isLoading && (
        <div className="space-y-3">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      )}
      {listQuery.isError && <ErrorState title="Projects could not load" onRetry={() => void listQuery.refetch()} />}

      {!listQuery.isLoading && !listQuery.isError && projects.length === 0 && (
        <EmptyState
          title="No projects yet"
          description="Add the first case study. It can stay a draft until you are ready."
          action={
            <Button variant="primary" onClick={openCreate}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              New project
            </Button>
          }
        />
      )}

      {!listQuery.isLoading && !listQuery.isError && projects.length > 0 && (
        <div className="overflow-hidden rounded-[16px] border border-border bg-raised">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="border-b border-border bg-sunken/60 text-xs uppercase tracking-wide text-meta">
                <tr>
                  <th scope="col" className="px-4 py-3 font-medium">Project</th>
                  <th scope="col" className="px-4 py-3 font-medium">Status</th>
                  <th scope="col" className="px-4 py-3 font-medium">Views</th>
                  <th scope="col" className="px-4 py-3 font-medium">Updated</th>
                  <th scope="col" className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {projects.map((project, index) => (
                  <tr key={project.id} className="align-top">
                    <td className="px-4 py-3">
                      <p className="font-medium text-heading">{project.title}</p>
                      <p className="mt-0.5 font-mono text-xs text-meta">/{project.slug}</p>
                      {project.featured && (
                        <span className="mt-1 inline-block">
                          <Badge tone="primary">Featured</Badge>
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={project.status} />
                    </td>
                    <td className="px-4 py-3 text-foreground">{project.viewCount}</td>
                    <td className="px-4 py-3 text-foreground">{formatDate(project.updatedAt)}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => void reorder(project, -1)}
                          disabled={index === 0}
                          className="rounded-lg p-2 text-meta hover:bg-sunken hover:text-heading disabled:opacity-30"
                          aria-label={`Move ${project.title} up`}
                        >
                          <ArrowUp className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void reorder(project, 1)}
                          disabled={index === projects.length - 1}
                          className="rounded-lg p-2 text-meta hover:bg-sunken hover:text-heading disabled:opacity-30"
                          aria-label={`Move ${project.title} down`}
                        >
                          <ArrowDown className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setHistoryTarget(project)}
                          className="rounded-lg p-2 text-meta hover:bg-sunken hover:text-heading"
                          aria-label={`History for ${project.title}`}
                        >
                          <History className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(project)}
                          className="rounded-lg p-2 text-meta hover:bg-sunken hover:text-heading"
                          aria-label={`Edit ${project.title}`}
                        >
                          <Pencil className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(project)}
                          className="rounded-lg p-2 text-danger hover:bg-sunken"
                          aria-label={`Delete ${project.title}`}
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal
        open={open}
        title={editing ? 'Edit project' : 'New project'}
        onClose={() => setOpen(false)}
        footer={
          <>
            <Button variant="outline" onClick={() => setOpen(false)} disabled={saveMutation.isPending}>
              Cancel
            </Button>
            <Button variant="primary" onClick={onSubmit} disabled={saveMutation.isPending || conflict}>
              {saveMutation.isPending ? 'Saving…' : 'Save'}
            </Button>
          </>
        }
      >
        <div className="space-y-5">
          {formError && (
            <InlineAlert tone={conflict ? 'warning' : 'error'}>
              <div className="space-y-2">
                <p>{formError}</p>
                {conflict && (
                  <Button variant="outline" size="sm" onClick={() => void reloadLatest()} disabled={reloading}>
                    {reloading ? 'Reloading…' : 'Reload latest version'}
                  </Button>
                )}
              </div>
            </InlineAlert>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label="Title"
              value={values.title}
              required
              error={errors.title}
              onChange={(event) => {
                const title = event.target.value;
                setValues((prev) => ({
                  ...prev,
                  title,
                  slug: !editing && !slugTouched ? slugify(title) : prev.slug,
                }));
              }}
            />
            <TextField
              label="Slug"
              value={values.slug}
              required
              error={errors.slug}
              hint="Lowercase letters, numbers and single hyphens."
              onChange={(event) => {
                setSlugTouched(true);
                setField('slug', event.target.value);
              }}
            />
          </div>

          <TextAreaField
            label="Summary"
            value={values.summary}
            rows={3}
            required
            error={errors.summary}
            hint="10–300 characters. Shown on cards and in search results."
            onChange={(event) => setField('summary', event.target.value)}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <TextAreaField
              label="Problem"
              value={values.problem}
              rows={5}
              hint="Plain text. Use ## for headings, - for lists."
              error={errors.problem}
              onChange={(event) => setField('problem', event.target.value)}
            />
            <TextAreaField
              label="Approach & architecture"
              value={values.approach}
              rows={5}
              error={errors.approach}
              onChange={(event) => setField('approach', event.target.value)}
            />
            <TextAreaField
              label="Trade-offs & challenges"
              value={values.challenges}
              rows={5}
              error={errors.challenges}
              onChange={(event) => setField('challenges', event.target.value)}
            />
            <TextAreaField
              label="Outcome"
              value={values.outcome}
              rows={5}
              error={errors.outcome}
              onChange={(event) => setField('outcome', event.target.value)}
            />
          </div>

          <TextAreaField
            label="Stack"
            value={values.stack}
            rows={2}
            hint="Comma-separated, for example: React, Express, PostgreSQL"
            onChange={(event) => setField('stack', event.target.value)}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label="Live URL"
              type="url"
              value={values.liveUrl}
              error={errors.liveUrl}
              placeholder="https://example.com"
              onChange={(event) => setField('liveUrl', event.target.value)}
            />
            <TextField
              label="Source URL"
              type="url"
              value={values.githubUrl}
              error={errors.githubUrl}
              placeholder="https://github.com/…"
              onChange={(event) => setField('githubUrl', event.target.value)}
            />
            <TextField
              label="Cover image URL"
              type="url"
              value={values.coverImageUrl}
              error={errors.coverImageUrl}
              placeholder="https://…"
              onChange={(event) => setField('coverImageUrl', event.target.value)}
            />
            <TextField
              label="Tags"
              value={values.tags}
              error={errors.tags}
              hint="Comma-separated."
              placeholder="Machine Learning, Backend"
              onChange={(event) => setField('tags', event.target.value)}
            />
            <SelectField
              label="Status"
              value={values.status}
              onChange={(event) => setField('status', event.target.value as ProjectForm['status'])}
            >
              <option value="DRAFT">Draft (hidden from the public site)</option>
              <option value="PUBLISHED">Published</option>
            </SelectField>
            <div className="pt-7">
              <CheckboxField
                label="Feature on the home page"
                checked={values.featured}
                onChange={(event) => setField('featured', event.target.checked)}
                hint="Featured projects appear first."
              />
            </div>
          </div>
        </div>
      </Modal>

      <RevisionsModal
        project={historyTarget}
        onClose={() => setHistoryTarget(null)}
        onRestored={async () => {
          setHistoryTarget(null);
          await invalidate();
        }}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        title="Delete project?"
        description={`"${deleteTarget?.title ?? ''}" will be removed from the public site. You cannot undo this from the admin.`}
        busy={deleteMutation.isPending}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget);
        }}
      />
    </div>
  );
}

function RevisionsModal({
  project,
  onClose,
  onRestored,
}: {
  project: AdminProjectDTO | null;
  onClose: () => void;
  onRestored: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const revisionsQuery = useQuery({
    queryKey: ['admin', 'project-revisions', project?.id],
    queryFn: () => api.get<Revision[]>(`/admin/projects/${project!.id}/revisions`),
    enabled: !!project,
  });

  const restore = async (revision: Revision) => {
    if (!project) return;
    setBusyId(revision.id);
    setError(null);
    try {
      await api.post(`/admin/projects/${project.id}/revisions/${revision.id}/restore`);
      onRestored();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Restore failed');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Modal
      open={!!project}
      title="Revision history"
      size="md"
      onClose={onClose}
      footer={
        <Button variant="outline" onClick={onClose}>
          Close
        </Button>
      }
    >
      <div className="space-y-4">
        <p className="text-sm text-foreground">
          Each save stores a snapshot of the previous version. Restoring replaces the current content and saves a
          snapshot first.
        </p>
        {error && (
          <InlineAlert tone="error">
            <span>{error}</span>
          </InlineAlert>
        )}
        {revisionsQuery.isLoading && <Skeleton className="h-16 w-full" />}
        {revisionsQuery.isError && <p className="text-sm text-danger">Revisions could not load.</p>}
        {revisionsQuery.data && revisionsQuery.data.length === 0 && (
          <p className="text-sm text-meta">No revisions yet. They appear after the first edit.</p>
        )}
        {revisionsQuery.data && revisionsQuery.data.length > 0 && (
          <ul className="space-y-2">
            {revisionsQuery.data.map((revision) => (
              <li
                key={revision.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-border bg-sunken/50 px-4 py-3"
              >
                <div>
                  <p className="text-sm font-medium text-heading">{revision.snapshot.title || 'Untitled'}</p>
                  <p className="text-xs text-meta">
                    {formatDate(revision.createdAt)} · {revision.snapshot.status ?? 'DRAFT'}
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void restore(revision)}
                  disabled={busyId !== null}
                >
                  {busyId === revision.id ? 'Restoring…' : 'Restore'}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Modal>
  );
}
