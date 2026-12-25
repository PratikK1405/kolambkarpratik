/* eslint-disable @typescript-eslint/no-explicit-any -- generic CRUD rows are loosely shaped on purpose. */
import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { formatDate, formatMonth } from '../../lib/utils';
import { Badge } from '../../components/ui/Badge';
import { CrudManager, StatusBadge, type ColumnDef, type FieldDef } from './CrudManager';

const slugify = (value: string) =>
  value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const statusOptions = [
  { label: 'Draft', value: 'DRAFT' },
  { label: 'Published', value: 'PUBLISHED' },
];

function slugField(): FieldDef {
  return { name: 'slug', label: 'Slug', type: 'text', required: true, hint: 'Lowercase letters, numbers and single hyphens.' };
}

function splitList(value: unknown): string[] {
  return String(value ?? '')
    .split(/[\n,]+/)
    .map((item) => item.trim())
    .filter(Boolean);
}

export function ContentAdminRouter({ kind }: { kind: AdminKind }) {
  const skillsCategoriesQuery = useQuery({
    queryKey: ['admin', 'skill-categories'],
    queryFn: () => api.get<Record<string, any>[]>('/admin/skill-categories'),
    enabled: kind === 'skills',
  });

  if (kind === 'blog') return <BlogManager />;
  if (kind === 'experience') return <ExperienceManager />;
  if (kind === 'education') return <EducationManager />;
  if (kind === 'certifications') return <CertificationsManager />;
  if (kind === 'skills')
    return (
      <SkillsManagers
        categories={skillsCategoriesQuery.data ?? []}
        loading={skillsCategoriesQuery.isLoading}
      />
    );
  if (kind === 'testimonials') return <TestimonialsManager />;
  if (kind === 'social-links') return <SocialLinksManager />;
  return null;
}

export type AdminKind =
  | 'blog'
  | 'experience'
  | 'education'
  | 'certifications'
  | 'skills'
  | 'testimonials'
  | 'social-links';

/* ------------------------------- Blog ------------------------------- */

const blogFields: FieldDef[] = [
  { name: 'title', label: 'Title', type: 'text', required: true, full: true },
  slugField(),
  {
    name: 'excerpt',
    label: 'Excerpt',
    type: 'textarea',
    required: true,
    full: true,
    rows: 3,
    hint: '10–400 characters. Shown on cards and in search results.',
  },
  {
    name: 'content',
    label: 'Content',
    type: 'textarea',
    required: true,
    full: true,
    rows: 14,
    hint: 'Plain text. Use ## for headings, - for lists, and ``` blocks for code.',
  },
  { name: 'coverImageUrl', label: 'Cover image URL', type: 'url', hint: 'Optional https URL.' },
  { name: 'tags', label: 'Tags', type: 'list', hint: 'Comma-separated, for example: Machine Learning, Backend' },
  { name: 'status', label: 'Status', type: 'select', options: statusOptions, required: true },
];

const blogColumns: ColumnDef[] = [
  { key: 'title', label: 'Title' },
  { key: 'slug', label: 'Slug', render: (row) => <span className="font-mono text-xs">{row.slug}</span> },
  { key: 'status', label: 'Status', render: (row) => <StatusBadge status={row.status} /> },
  { key: 'updatedAt', label: 'Updated', render: (row) => formatDate(row.updatedAt) },
];

function BlogManager() {
  return (
    <CrudManager
      title="Blog posts"
      description="Posts use a small markdown-like syntax. The API stores a structured document and renders sanitized HTML."
      resource="blog-posts"
      itemName="post"
      columns={blogColumns}
      fields={blogFields}
      defaults={{
        title: '',
        slug: '',
        excerpt: '',
        content: '',
        coverImageUrl: '',
        tags: '',
        status: 'DRAFT',
      }}
      loadRow={(row) => api.get<Record<string, any>>(`/admin/blog-posts/${row.id}`)}
      toForm={(row) => ({
        title: row.title ?? '',
        slug: row.slug ?? '',
        excerpt: row.excerpt ?? '',
        content: row.content ?? '',
        coverImageUrl: row.coverImageUrl ?? '',
        tags: (row.tags ?? []).map((tag: any) => tag.name).join(', '),
        status: row.status ?? 'DRAFT',
        updatedAt: row.updatedAt,
      })}
      toPayload={(values) => ({
        title: String(values.title).trim(),
        slug: String(values.slug).trim(),
        excerpt: String(values.excerpt).trim(),
        content: String(values.content),
        coverImageUrl: String(values.coverImageUrl ?? '').trim(),
        tags: splitList(values.tags),
        status: values.status,
        ...(values.updatedAt ? { updatedAt: values.updatedAt } : {}),
      })}
      validate={(values) => {
        const errors: Record<string, string> = {};
        if (String(values.slug).trim() !== slugify(String(values.slug))) {
          errors.slug = 'Use lowercase letters, numbers and single hyphens';
        }
        if (String(values.excerpt).trim().length < 10) errors.excerpt = 'Excerpt needs at least 10 characters';
        return errors;
      }}
      emptyText="Write the first post. Publishing sets the date automatically."
    />
  );
}

/* ---------------------------- Experience ---------------------------- */

const experienceFields: FieldDef[] = [
  { name: 'organization', label: 'Organization', type: 'text', required: true },
  { name: 'role', label: 'Role', type: 'text', required: true },
  { name: 'startDate', label: 'Start date', type: 'date', required: true, hint: 'Month precision: the first day is fine.' },
  { name: 'endDate', label: 'End date', type: 'date', hint: 'Leave empty when this is the current role.' },
  { name: 'isCurrent', label: 'Current role', type: 'checkbox' },
  {
    name: 'bullets',
    label: 'Bullets',
    type: 'list',
    full: true,
    rows: 5,
    hint: 'One achievement per line.',
  },
];

function ExperienceManager() {
  return (
    <CrudManager
      title="Experience"
      description="Roles are sorted by start date on the public site. Overlapping dates are supported."
      resource="experience"
      itemName="role"
      canReorder
      columns={[
        { key: 'role', label: 'Role' },
        { key: 'organization', label: 'Organization' },
        { key: 'startDate', label: 'Start', render: (row) => formatMonth(String(row.startDate).slice(0, 10)) },
        {
          key: 'endDate',
          label: 'End',
          render: (row) => (row.isCurrent ? <Badge tone="primary">Present</Badge> : formatMonth(String(row.endDate ?? '').slice(0, 10))),
        },
      ]}
      fields={experienceFields}
      defaults={{ organization: '', role: '', startDate: '', endDate: '', isCurrent: false, bullets: '' }}
      toForm={(row) => ({
        organization: row.organization ?? '',
        role: row.role ?? '',
        startDate: row.startDate ? String(row.startDate).slice(0, 10) : '',
        endDate: row.endDate ? String(row.endDate).slice(0, 10) : '',
        isCurrent: Boolean(row.isCurrent),
        bullets: (row.bullets ?? []).join('\n'),
      })}
      toPayload={(values) => ({
        organization: String(values.organization).trim(),
        role: String(values.role).trim(),
        startDate: values.startDate,
        endDate: values.isCurrent || !values.endDate ? null : values.endDate,
        isCurrent: Boolean(values.isCurrent),
        bullets: splitList(values.bullets),
      })}
    />
  );
}

/* ----------------------------- Education ---------------------------- */

function EducationManager() {
  return (
    <CrudManager
      title="Education"
      description="Degrees and schools shown on the About page."
      resource="education"
      itemName="education entry"
      canReorder
      columns={[
        { key: 'degree', label: 'Degree' },
        { key: 'institution', label: 'Institution' },
        { key: 'startYear', label: 'Start' },
        { key: 'endYear', label: 'End' },
        { key: 'detail', label: 'Detail' },
      ]}
      fields={[
        { name: 'degree', label: 'Degree', type: 'text', required: true },
        { name: 'institution', label: 'Institution', type: 'text', required: true },
        { name: 'startYear', label: 'Start year', type: 'number', required: true },
        { name: 'endYear', label: 'End year', type: 'number' },
        { name: 'detail', label: 'Detail', type: 'text', hint: 'For example: CGPA 8.52/10' },
      ]}
      defaults={{ degree: '', institution: '', startYear: 2023, endYear: 2027, detail: '' }}
      toPayload={(values) => ({
        degree: String(values.degree).trim(),
        institution: String(values.institution).trim(),
        startYear: Number(values.startYear),
        endYear: values.endYear === '' || values.endYear === null ? null : Number(values.endYear),
        detail: String(values.detail ?? '').trim() || null,
      })}
    />
  );
}

/* --------------------------- Certifications -------------------------- */

function CertificationsManager() {
  return (
    <CrudManager
      title="Certifications"
      description="Certification cards shown on the About page."
      resource="certifications"
      itemName="certification"
      canReorder
      columns={[
        { key: 'name', label: 'Name' },
        { key: 'issuer', label: 'Issuer' },
        { key: 'year', label: 'Year' },
      ]}
      fields={[
        { name: 'name', label: 'Name', type: 'text', required: true },
        { name: 'issuer', label: 'Issuer', type: 'text', required: true },
        { name: 'year', label: 'Year', type: 'number', required: true },
        { name: 'credentialUrl', label: 'Credential URL', type: 'url' },
        { name: 'detail', label: 'Detail', type: 'textarea', full: true },
      ]}
      defaults={{ name: '', issuer: '', year: 2026, credentialUrl: '', detail: '' }}
      toPayload={(values) => ({
        name: String(values.name).trim(),
        issuer: String(values.issuer).trim(),
        year: Number(values.year),
        credentialUrl: String(values.credentialUrl ?? '').trim(),
        detail: String(values.detail ?? '').trim() || null,
      })}
    />
  );
}

/* ------------------------------- Skills ------------------------------ */

function SkillsManagers({
  categories,
  loading,
}: {
  categories: Record<string, any>[];
  loading: boolean;
}) {
  const categoryOptions = categories.map((category) => ({ label: category.name, value: category.id }));
  const categoryMap = new Map(categories.map((category) => [category.id, category.name]));

  return (
    <div className="mx-auto max-w-5xl space-y-14">
      <CrudManager
        title="Skill categories"
        description="Groups shown in the skills bento. Reorder them with the arrow buttons."
        resource="skill-categories"
        itemName="category"
        canReorder
        columns={[
          { key: 'name', label: 'Name' },
          { key: 'count', label: 'Skills', render: (row) => String(row.skills?.length ?? 0) },
        ]}
        fields={[{ name: 'name', label: 'Name', type: 'text', required: true }]}
        defaults={{ name: '' }}
      />

      <CrudManager
        title="Skills"
        description="Each skill belongs to one category. Category changes take effect on save."
        resource="skills"
        itemName="skill"
        canReorder
        emptyText={loading ? 'Loading categories…' : 'Add a category, then add skills to it.'}
        columns={[
          { key: 'name', label: 'Skill' },
          { key: 'categoryId', label: 'Category', render: (row) => categoryMap.get(row.categoryId) ?? '—' },
          { key: 'proficiency', label: 'Level', render: (row) => (row.proficiency ? `${row.proficiency}/5` : '—') },
        ]}
        fields={[
          { name: 'categoryId', label: 'Category', type: 'select', options: categoryOptions, required: true },
          { name: 'name', label: 'Name', type: 'text', required: true },
          { name: 'iconSlug', label: 'Icon slug', type: 'text', hint: 'Simple Icons slug, optional.' },
          { name: 'proficiency', label: 'Proficiency (1–5)', type: 'number' },
        ]}
        defaults={{ categoryId: categories[0]?.id ?? '', name: '', iconSlug: '', proficiency: null }}
        toPayload={(values) => ({
          categoryId: values.categoryId,
          name: String(values.name).trim(),
          iconSlug: String(values.iconSlug ?? '').trim() || undefined,
          proficiency:
            values.proficiency === '' || values.proficiency === null || values.proficiency === undefined
              ? null
              : Number(values.proficiency),
        })}
      />
    </div>
  );
}

/* ---------------------------- Testimonials --------------------------- */

function TestimonialsManager() {
  return (
    <CrudManager
      title="Testimonials"
      description="Hidden by default. Turn the section on in Settings after adding real testimonials."
      resource="testimonials"
      itemName="testimonial"
      canReorder
      columns={[
        { key: 'authorName', label: 'Author' },
        { key: 'authorRole', label: 'Role' },
        { key: 'status', label: 'Status', render: (row) => <StatusBadge status={row.status} /> },
      ]}
      fields={[
        { name: 'authorName', label: 'Author name', type: 'text', required: true },
        { name: 'authorRole', label: 'Author role', type: 'text' },
        { name: 'quote', label: 'Quote', type: 'textarea', required: true, full: true },
        { name: 'avatarUrl', label: 'Avatar URL', type: 'url' },
        { name: 'status', label: 'Status', type: 'select', options: statusOptions, required: true },
      ]}
      defaults={{ authorName: '', authorRole: '', quote: '', avatarUrl: '', status: 'DRAFT' }}
      toPayload={(values) => ({
        authorName: String(values.authorName).trim(),
        authorRole: String(values.authorRole ?? '').trim() || null,
        quote: String(values.quote).trim(),
        avatarUrl: String(values.avatarUrl ?? '').trim(),
        status: values.status,
      })}
    />
  );
}

/* ---------------------------- Social links --------------------------- */

function SocialLinksManager() {
  return (
    <CrudManager
      title="Social links"
      description="Links shown in the hero, footer and contact panel."
      resource="social-links"
      itemName="social link"
      canReorder
      columns={[
        { key: 'platform', label: 'Platform' },
        { key: 'label', label: 'Label' },
        { key: 'url', label: 'URL', render: (row) => <span className="break-all font-mono text-xs">{row.url}</span> },
      ]}
      fields={[
        {
          name: 'platform',
          label: 'Platform',
          type: 'select',
          required: true,
          options: ['GITHUB', 'LINKEDIN', 'TWITTER', 'EMAIL', 'TELEGRAM', 'INSTAGRAM', 'FACEBOOK', 'OTHER'].map((platform) => ({
            label: platform,
            value: platform,
          })),
        },
        { name: 'label', label: 'Label', type: 'text' },
        { name: 'url', label: 'URL', type: 'url', required: true, hint: 'http(s) or mailto: URL.' },
      ]}
      defaults={{ platform: 'GITHUB', label: '', url: '' }}
      toPayload={(values) => ({
        platform: values.platform,
        label: String(values.label ?? '').trim() || null,
        url: String(values.url).trim(),
      })}
    />
  );
}
