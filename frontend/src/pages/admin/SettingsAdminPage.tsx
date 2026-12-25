import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, Download, Upload } from 'lucide-react';
import type { SiteSettingsDTO } from '@shared/types';
import { api, downloadBackupFile } from '../../lib/api';
import { Button } from '../../components/ui/Button';
import { ErrorState, SectionSkeleton } from '../../components/ui/Feedback';
import { CheckboxField, InlineAlert, SelectField, TextAreaField, TextField } from '../../components/ui/Field';
import { ConfirmDialog } from '../../components/ui/Modal';

const KNOWN_SECTIONS: { key: string; label: string }[] = [
  { key: 'hero', label: 'Hero (always shown first)' },
  { key: 'projects', label: 'Featured projects' },
  { key: 'about', label: 'About' },
  { key: 'skills', label: 'Skills' },
  { key: 'experience', label: 'Experience' },
  { key: 'testimonials', label: 'Testimonials' },
  { key: 'blog', label: 'Latest posts' },
  { key: 'contact', label: 'Contact panel' },
];

interface SettingsForm {
  siteTitle: string;
  tagline: string;
  footerText: string;
  accentColor: string;
  defaultTheme: 'DARK' | 'LIGHT';
  blogVisible: boolean;
  testimonialsVisible: boolean;
  sectionOrder: string[];
  metaTitleSuffix: string;
  metaDescription: string;
  ogImageUrl: string;
}

export function SettingsAdminPage() {
  const queryClient = useQueryClient();
  const settingsQuery = useQuery({
    queryKey: ['admin', 'site-settings'],
    queryFn: () => api.get<SiteSettingsDTO>('/admin/site-settings'),
  });
  const [version, setVersion] = useState(0);

  if (settingsQuery.isLoading) return <SectionSkeleton rows={2} />;
  if (settingsQuery.isError || !settingsQuery.data) {
    return <ErrorState title="Settings could not load" onRetry={() => void settingsQuery.refetch()} />;
  }
  return (
    <SettingsEditor
      key={version}
      initial={settingsQuery.data}
      onReload={async () => {
        const fresh = await api.get<SiteSettingsDTO>('/admin/site-settings');
        queryClient.setQueryData(['admin', 'site-settings'], fresh);
        setVersion((value) => value + 1);
      }}
    />
  );
}

function SettingsEditor({ initial, onReload }: { initial: SiteSettingsDTO; onReload: () => Promise<void> }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<SettingsForm>(() => ({
    siteTitle: initial.siteTitle ?? '',
    tagline: initial.tagline ?? '',
    footerText: initial.footerText ?? '',
    accentColor: initial.accentColor ?? '#0F398C',
    defaultTheme: initial.defaultTheme ?? 'DARK',
    blogVisible: initial.sectionVisibility?.blog !== false,
    testimonialsVisible: initial.sectionVisibility?.testimonials === true,
    sectionOrder: initial.sectionOrder?.length ? initial.sectionOrder : KNOWN_SECTIONS.map((item) => item.key),
    metaTitleSuffix: initial.seoDefaults?.metaTitleSuffix ?? '',
    metaDescription: initial.seoDefaults?.metaDescription ?? '',
    ogImageUrl: initial.seoDefaults?.ogImageUrl ?? '',
  }));
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [exporting, setExporting] = useState(false);
  const [importNotice, setImportNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [pendingImport, setPendingImport] = useState<Record<string, unknown> | null>(null);
  const [importName, setImportName] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const saveMutation = useMutation({
    mutationFn: () => {
      if (!form) throw new Error('Form not ready');
      return api.put('/admin/site-settings', {
        siteTitle: form.siteTitle.trim(),
        tagline: form.tagline.trim(),
        footerText: form.footerText.trim(),
        accentColor: form.accentColor.trim(),
        defaultTheme: form.defaultTheme,
        sectionVisibility: {
          blog: form.blogVisible,
          testimonials: form.testimonialsVisible,
        },
        sectionOrder: form.sectionOrder,
        seoDefaults: {
          metaTitleSuffix: form.metaTitleSuffix.trim(),
          metaDescription: form.metaDescription.trim(),
          ogImageUrl: form.ogImageUrl.trim(),
        },
      });
    },
    onSuccess: async () => {
      setNotice({ tone: 'success', text: 'Settings saved.' });
      await queryClient.invalidateQueries();
    },
    onError: (error: unknown) => {
      setNotice({ tone: 'error', text: error instanceof Error ? error.message : 'Save failed' });
    },
  });

  const moveSection = (index: number, direction: -1 | 1) => {
    if (!form) return;
    const target = index + direction;
    if (target < 0 || target >= form.sectionOrder.length) return;
    const next = [...form.sectionOrder];
    const [item] = next.splice(index, 1);
    if (!item) return;
    next.splice(target, 0, item);
    setForm({ ...form, sectionOrder: next });
  };

  const onExport = async () => {
    setExporting(true);
    setImportNotice(null);
    try {
      await downloadBackupFile();
      setImportNotice({ tone: 'success', text: 'Backup file downloaded. Store it somewhere safe and private.' });
    } catch (error) {
      setImportNotice({ tone: 'error', text: error instanceof Error ? error.message : 'Export failed' });
    } finally {
      setExporting(false);
    }
  };

  const onPickFile = async (file: File | null) => {
    setImportNotice(null);
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setImportNotice({ tone: 'error', text: 'Backup file is too large (limit 10 MB).' });
      return;
    }
    try {
      const parsed = JSON.parse(await file.text()) as Record<string, unknown>;
      if (typeof parsed !== 'object' || parsed === null || !parsed.version || !parsed.data) {
        setImportNotice({ tone: 'error', text: 'This file is not a portfolio backup.' });
        return;
      }
      setImportName(file.name);
      setPendingImport(parsed);
    } catch {
      setImportNotice({ tone: 'error', text: 'The file is not valid JSON.' });
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const importMutation = useMutation({
    mutationFn: () => api.post<{ restored: Record<string, number> }>('/admin/backup/import', pendingImport),
    onSuccess: async (result) => {
      const summary = Object.entries(result.restored ?? {})
        .map(([key, count]) => `${key}: ${count}`)
        .join(', ');
      setPendingImport(null);
      setImportNotice({
        tone: 'success',
        text: `Backup restored.${summary ? ` Restored ${summary}.` : ''}`,
      });
      await queryClient.invalidateQueries();
      await onReload();
    },
    onError: (error: unknown) => {
      setPendingImport(null);
      setImportNotice({ tone: 'error', text: error instanceof Error ? error.message : 'Import failed' });
    },
  });

  return (
    <div className="mx-auto max-w-3xl space-y-10">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-heading">Settings & backup</h1>
        <p className="mt-1 text-sm text-foreground">Site metadata, section visibility, order and data export.</p>
      </div>

      <form
        onSubmit={(event) => {
          event.preventDefault();
          setNotice(null);
          saveMutation.mutate();
        }}
        className="space-y-5 rounded-[16px] border border-border bg-raised p-5 sm:p-6"
      >
        <h2 className="text-lg font-semibold text-heading">Site</h2>
        {notice && (
          <InlineAlert tone={notice.tone}>
            <span>{notice.text}</span>
          </InlineAlert>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label="Site title"
            value={form.siteTitle}
            required
            onChange={(event) => setForm({ ...form, siteTitle: event.target.value })}
          />
          <TextField
            label="Tagline"
            value={form.tagline}
            required
            onChange={(event) => setForm({ ...form, tagline: event.target.value })}
          />
          <TextField
            label="Accent colour"
            value={form.accentColor}
            required
            hint="Hex colour, for example #0F398C."
            onChange={(event) => setForm({ ...form, accentColor: event.target.value })}
          />
          <SelectField
            label="Default theme"
            value={form.defaultTheme}
            onChange={(event) => setForm({ ...form, defaultTheme: event.target.value as SettingsForm['defaultTheme'] })}
          >
            <option value="DARK">Dark</option>
            <option value="LIGHT">Light</option>
          </SelectField>
          <TextField
            label="Meta title suffix"
            value={form.metaTitleSuffix}
            onChange={(event) => setForm({ ...form, metaTitleSuffix: event.target.value })}
          />
          <TextField
            label="OG image URL"
            type="url"
            value={form.ogImageUrl}
            placeholder="https://…"
            onChange={(event) => setForm({ ...form, ogImageUrl: event.target.value })}
          />
        </div>
        <TextAreaField
          label="Meta description"
          value={form.metaDescription}
          rows={2}
          onChange={(event) => setForm({ ...form, metaDescription: event.target.value })}
        />
        <TextAreaField
          label="Footer text"
          value={form.footerText}
          rows={2}
          onChange={(event) => setForm({ ...form, footerText: event.target.value })}
        />

        <fieldset className="space-y-3 rounded-[12px] border border-border p-4">
          <legend className="px-1 text-sm font-medium text-heading">Section visibility</legend>
          <CheckboxField
            label="Show blog section and blog page"
            checked={form.blogVisible}
            onChange={(event) => setForm({ ...form, blogVisible: event.target.checked })}
          />
          <CheckboxField
            label="Show testimonials section"
            checked={form.testimonialsVisible}
            hint="Only enable this when real testimonials are published."
            onChange={(event) => setForm({ ...form, testimonialsVisible: event.target.checked })}
          />
        </fieldset>

        <fieldset className="space-y-2 rounded-[12px] border border-border p-4">
          <legend className="px-1 text-sm font-medium text-heading">Home section order</legend>
          <p className="text-xs text-meta">Hero is always shown first. Hidden or empty sections are skipped.</p>
          <ul className="mt-2 space-y-1.5">
            {form.sectionOrder.map((key, index) => {
              const known = KNOWN_SECTIONS.find((item) => item.key === key);
              return (
                <li
                  key={key}
                  className="flex items-center justify-between gap-3 rounded-[10px] border border-border bg-sunken/40 px-3 py-2"
                >
                  <span className="text-sm text-foreground">
                    {known?.label ?? key}
                    {key === 'hero' && <span className="ml-2 text-xs text-meta">(first)</span>}
                  </span>
                  <span className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => moveSection(index, -1)}
                      disabled={index === 0}
                      className="rounded-lg p-1.5 text-meta hover:bg-sunken hover:text-heading disabled:opacity-30"
                      aria-label={`Move ${key} up`}
                    >
                      <ArrowUp className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveSection(index, 1)}
                      disabled={index === form.sectionOrder.length - 1}
                      className="rounded-lg p-1.5 text-meta hover:bg-sunken hover:text-heading disabled:opacity-30"
                      aria-label={`Move ${key} down`}
                    >
                      <ArrowDown className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </span>
                </li>
              );
            })}
          </ul>
        </fieldset>

        <Button type="submit" variant="primary" disabled={saveMutation.isPending}>
          {saveMutation.isPending ? 'Saving…' : 'Save settings'}
        </Button>
      </form>

      <section className="space-y-5 rounded-[16px] border border-border bg-raised p-5 sm:p-6">
        <div>
          <h2 className="text-lg font-semibold text-heading">Backup</h2>
          <p className="mt-1 text-sm text-foreground">
            Export content as JSON, or restore from a previous export. Images and the resume stay as URL references.
          </p>
        </div>
        {importNotice && (
          <InlineAlert tone={importNotice.tone}>
            <span>{importNotice.text}</span>
          </InlineAlert>
        )}
        <div className="flex flex-wrap gap-3">
          <Button variant="outline" onClick={() => void onExport()} disabled={exporting}>
            <Download className="h-4 w-4" aria-hidden="true" />
            {exporting ? 'Preparing…' : 'Export backup'}
          </Button>
          <label className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-[12px] border border-border-strong px-5 text-sm font-medium text-heading transition-colors hover:bg-sunken focus-within:border-ring">
            <Upload className="h-4 w-4" aria-hidden="true" />
            Import backup
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="sr-only"
              onChange={(event) => void onPickFile(event.target.files?.[0] ?? null)}
            />
          </label>
        </div>
        <p className="text-xs text-meta">
          Import replaces projects, posts, skills, timeline, testimonials and settings. Admin accounts and messages are
          not changed.
        </p>
      </section>

      <ConfirmDialog
        open={!!pendingImport}
        title="Restore this backup?"
        description={`"${importName}" will replace current public content. Export a backup first if you may need the current content.`}
        confirmLabel="Restore backup"
        busy={importMutation.isPending}
        onClose={() => setPendingImport(null)}
        onConfirm={() => importMutation.mutate()}
      />
    </div>
  );
}
