/* eslint-disable @typescript-eslint/no-explicit-any -- generic CRUD rows are loosely shaped on purpose. */
import { useState, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, Pencil, Plus, Trash2 } from 'lucide-react';
import { ApiRequestError, api } from '../../lib/api';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { ConfirmDialog, Modal } from '../../components/ui/Modal';
import { EmptyState, ErrorState, Skeleton } from '../../components/ui/Feedback';
import {
  CheckboxField,
  InlineAlert,
  SelectField,
  TextAreaField,
  TextField,
} from '../../components/ui/Field';

export type FieldType = 'text' | 'textarea' | 'number' | 'checkbox' | 'select' | 'date' | 'email' | 'url' | 'list';

export interface FieldDef {
  name: string;
  label: string;
  type: FieldType;
  options?: { label: string; value: string }[];
  required?: boolean;
  hint?: string;
  placeholder?: string;
  full?: boolean;
  rows?: number;
}

export interface ColumnDef {
  key: string;
  label: string;
  render?: (row: Record<string, any>) => ReactNode;
}

export interface CrudManagerProps {
  title: string;
  description?: string;
  resource: string;
  columns: ColumnDef[];
  fields: FieldDef[];
  defaults: Record<string, unknown>;
  toForm?: (row: Record<string, any>) => Record<string, any>;
  toPayload?: (values: Record<string, any>) => Record<string, unknown>;
  validate?: (values: Record<string, any>) => Record<string, string>;
  loadRow?: (row: Record<string, any>) => Promise<Record<string, any>>;
  canReorder?: boolean;
  emptyText?: string;
  itemName?: string;
  createLabel?: string;
}

function listToString(value: unknown): string {
  if (Array.isArray(value)) return value.join('\n');
  return typeof value === 'string' ? value : '';
}

function stringToList(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(String);
  return String(value ?? '')
    .split(/[\n,]+/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function valuesFromRow(fields: FieldDef[], row: Record<string, any>): Record<string, any> {
  const values: Record<string, any> = {};
  for (const field of fields) {
    const raw = row[field.name];
    if (field.type === 'list') values[field.name] = listToString(raw);
    else if (field.type === 'date') values[field.name] = raw ? String(raw).slice(0, 10) : '';
    else if (field.type === 'checkbox') values[field.name] = Boolean(raw);
    else values[field.name] = raw ?? '';
  }
  return values;
}

export function CrudManager({
  title,
  description,
  resource,
  columns,
  fields,
  defaults,
  toForm,
  toPayload,
  validate,
  loadRow,
  canReorder = false,
  emptyText,
  itemName = 'item',
  createLabel,
}: CrudManagerProps) {
  const queryClient = useQueryClient();
  const queryKey = ['admin', resource];
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey,
    queryFn: () => api.get<Record<string, any>[]>(`/admin/${resource}`),
  });

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Record<string, any> | null>(null);
  const [values, setValues] = useState<Record<string, any>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [loadingRow, setLoadingRow] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Record<string, any> | null>(null);

  const rows = data ?? [];

  const invalidate = async () => {
    await queryClient.invalidateQueries();
  };

  const setField = (name: string, value: any) => {
    setValues((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => {
      if (!prev[name]) return prev;
      const next = { ...prev };
      delete next[name];
      return next;
    });
  };

  const openCreate = () => {
    setEditing(null);
    setValues({ ...defaults });
    setErrors({});
    setFormError(null);
    setOpen(true);
  };

  const openEdit = async (row: Record<string, any>) => {
    setErrors({});
    setFormError(null);
    setOpen(true);
    setLoadingRow(true);
    try {
      const full = loadRow ? await loadRow(row) : row;
      const formValues = toForm ? toForm(full) : valuesFromRow(fields, full);
      setValues(formValues);
      setEditing(full);
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Could not load this item');
      setEditing(row);
      setValues(valuesFromRow(fields, row));
    } finally {
      setLoadingRow(false);
    }
  };

  const buildPayload = (): Record<string, unknown> => {
    if (toPayload) return toPayload(values);
    const payload: Record<string, any> = {};
    for (const field of fields) {
      const raw = values[field.name];
      if (field.type === 'number') payload[field.name] = raw === '' || raw === null || raw === undefined ? null : Number(raw);
      else if (field.type === 'checkbox') payload[field.name] = Boolean(raw);
      else if (field.type === 'list') payload[field.name] = stringToList(raw);
      else if (field.type === 'date') payload[field.name] = raw ? String(raw) : null;
      else payload[field.name] = typeof raw === 'string' ? raw.trim() : raw;
    }
    return payload;
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = buildPayload();
      if (editing?.id) {
        return api.put(`/admin/${resource}/${editing.id}`, payload);
      }
      return api.post(`/admin/${resource}`, payload);
    },
    onSuccess: async () => {
      setOpen(false);
      await invalidate();
    },
    onError: (error: unknown) => {
      if (error instanceof ApiRequestError) {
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
    },
  });

  const onSubmit = () => {
    setFormError(null);
    const nextErrors: Record<string, string> = {};
    for (const field of fields) {
      if (field.required) {
        const value = values[field.name];
        const empty =
          value === undefined ||
          value === null ||
          (typeof value === 'string' && value.trim() === '') ||
          (field.type === 'list' && stringToList(value).length === 0);
        if (empty) nextErrors[field.name] = `${field.label} is required`;
      }
    }
    if (validate) Object.assign(nextErrors, validate(values));
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;
    saveMutation.mutate();
  };

  const deleteMutation = useMutation({
    mutationFn: async (row: Record<string, any>) => api.delete(`/admin/${resource}/${row.id}`),
    onSuccess: async () => {
      setDeleteTarget(null);
      await invalidate();
    },
  });

  const reorder = async (row: Record<string, any>, direction: -1 | 1) => {
    const index = rows.findIndex((item) => item.id === row.id);
    const targetIndex = index + direction;
    if (index < 0 || targetIndex < 0 || targetIndex >= rows.length) return;
    const beforeId =
      direction === -1 ? (rows[index - 2]?.id ?? null) : rows[index + 1]?.id ?? null;
    const afterId =
      direction === -1 ? (rows[index - 1]?.id ?? null) : rows[index + 2]?.id ?? null;
    try {
      await api.post(`/admin/${resource}/reorder`, { id: row.id, beforeId, afterId });
      await invalidate();
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Reorder failed');
    }
  };

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-heading">{title}</h1>
          {description && <p className="mt-1 max-w-2xl text-sm text-foreground">{description}</p>}
        </div>
        <Button variant="primary" onClick={openCreate}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          {createLabel ?? `New ${itemName}`}
        </Button>
      </div>

      {isLoading && (
        <div className="space-y-3">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      )}
      {isError && <ErrorState title="Items could not load" onRetry={() => void refetch()} />}

      {!isLoading && !isError && rows.length === 0 && (
        <EmptyState
          title={`No ${itemName}s yet`}
          description={emptyText ?? `Create the first ${itemName} to see it on the public site.`}
          action={
            <Button variant="primary" onClick={openCreate}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              {createLabel ?? `New ${itemName}`}
            </Button>
          }
        />
      )}

      {!isLoading && !isError && rows.length > 0 && (
        <div className="overflow-hidden rounded-[16px] border border-border bg-raised">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="border-b border-border bg-sunken/60 text-xs uppercase tracking-wide text-meta">
                <tr>
                  {columns.map((column) => (
                    <th key={column.key} scope="col" className="px-4 py-3 font-medium">
                      {column.label}
                    </th>
                  ))}
                  <th scope="col" className="px-4 py-3 text-right font-medium">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((row, index) => (
                  <tr key={row.id} className="align-top">
                    {columns.map((column) => (
                      <td key={column.key} className="px-4 py-3 text-foreground">
                        {column.render ? column.render(row) : String(row[column.key] ?? '—')}
                      </td>
                    ))}
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        {canReorder && (
                          <>
                            <button
                              type="button"
                              onClick={() => void reorder(row, -1)}
                              disabled={index === 0}
                              className="rounded-lg p-2 text-meta hover:bg-sunken hover:text-heading disabled:opacity-30"
                              aria-label="Move up"
                            >
                              <ArrowUp className="h-4 w-4" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void reorder(row, 1)}
                              disabled={index === rows.length - 1}
                              className="rounded-lg p-2 text-meta hover:bg-sunken hover:text-heading disabled:opacity-30"
                              aria-label="Move down"
                            >
                              <ArrowDown className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => void openEdit(row)}
                          className="rounded-lg p-2 text-meta hover:bg-sunken hover:text-heading"
                          aria-label="Edit"
                        >
                          <Pencil className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(row)}
                          className="rounded-lg p-2 text-danger hover:bg-sunken"
                          aria-label="Delete"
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
        title={editing ? `Edit ${itemName}` : `New ${itemName}`}
        onClose={() => setOpen(false)}
        footer={
          <>
            <Button variant="outline" onClick={() => setOpen(false)} disabled={saveMutation.isPending}>
              Cancel
            </Button>
            <Button variant="primary" onClick={onSubmit} disabled={saveMutation.isPending || loadingRow}>
              {saveMutation.isPending ? 'Saving…' : 'Save'}
            </Button>
          </>
        }
      >
        {loadingRow ? (
          <div className="space-y-3">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : (
          <div className="space-y-4">
            {formError && (
              <InlineAlert tone="error">
                <span>{formError}</span>
              </InlineAlert>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              {fields.map((field) => (
                <div key={field.name} className={field.full ? 'sm:col-span-2' : ''}>
                  <FieldControl
                    field={field}
                    value={values[field.name]}
                    error={errors[field.name]}
                    onChange={(value) => setField(field.name, value)}
                  />
                </div>
              ))}
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        title={`Delete ${itemName}?`}
        description="This action cannot be undone. Public pages update immediately."
        busy={deleteMutation.isPending}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget);
        }}
      />
    </div>
  );
}

function FieldControl({
  field,
  value,
  error,
  onChange,
}: {
  field: FieldDef;
  value: any;
  error?: string;
  onChange: (value: any) => void;
}) {
  if (field.type === 'checkbox') {
    return (
      <CheckboxField
        label={field.label}
        checked={Boolean(value)}
        onChange={(event) => onChange(event.target.checked)}
        hint={field.hint}
        error={error}
      />
    );
  }
  if (field.type === 'select') {
    return (
      <SelectField
        label={field.label}
        value={value ?? ''}
        onChange={(event) => onChange(event.target.value)}
        required={field.required}
        error={error}
        hint={field.hint}
      >
        <option value="">Select…</option>
        {(field.options ?? []).map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </SelectField>
    );
  }
  if (field.type === 'textarea' || field.type === 'list') {
    return (
      <TextAreaField
        label={field.label}
        value={value ?? ''}
        rows={field.rows ?? (field.type === 'list' ? 4 : 4)}
        onChange={(event) => onChange(event.target.value)}
        required={field.required}
        error={error}
        hint={field.hint}
        placeholder={field.placeholder}
      />
    );
  }
  return (
    <TextField
      label={field.label}
      type={field.type === 'number' ? 'number' : field.type === 'date' ? 'date' : field.type === 'email' ? 'email' : field.type === 'url' ? 'url' : 'text'}
      value={value ?? ''}
      onChange={(event) => onChange(event.target.value)}
      required={field.required}
      error={error}
      hint={field.hint}
      placeholder={field.placeholder}
    />
  );
}

export function StatusBadge({ status }: { status?: string }) {
  if (status === 'PUBLISHED') return <Badge tone="primary">Published</Badge>;
  return <Badge>Draft</Badge>;
}
