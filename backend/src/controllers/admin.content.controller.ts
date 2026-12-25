import type { Request, Response } from 'express';
import type { ZodTypeAny } from 'zod';
import { prisma } from '../lib/prisma';
import { ApiError, h, ok, parseWith } from '../lib/http';
import {
  certificationSchema,
  createBlogPostSchema,
  createProjectSchema,
  educationSchema,
  experienceSchema,
  reorderSchema,
  skillCategorySchema,
  skillSchema,
  socialLinkSchema,
  tagSchema,
  testimonialSchema,
  updateBlogPostSchema,
  updateCertificationSchema,
  updateEducationSchema,
  updateExperienceSchema,
  updateProjectSchema,
  updateSkillCategorySchema,
  updateSkillSchema,
  updateSocialLinkSchema,
  updateTestimonialSchema,
} from '../shared/schemas';
import { ERROR_CODES } from '../shared/constants';
import {
  markdownToTiptap,
  mediaTypeFromUrl,
  readingMinutes,
  renderBlogHtml,
  toSafeRichText,
} from '../lib/sanitize';
import { richTextToPlain } from '../lib/html';
import { resolveOrder, renormalize, ORDER_STEP } from '../services/order';
import { requestIp, writeAudit } from '../services/audit';
import type { AuthRequest } from '../types/express';

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

export const slugify = (value: string) =>
  value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);

export async function resolveMediaUrl(
  url: string | null | undefined,
): Promise<string | null | undefined> {
  if (url === undefined) return undefined;
  if (!url) return null;
  const meta = mediaTypeFromUrl(url);
  const row = await prisma.media.upsert({
    where: { storagePath: url },
    update: { url },
    create: {
      url,
      storagePath: url,
      altText: '',
      mimeType: meta.mimeType,
      sizeBytes: 0,
      type: meta.type,
    },
  });
  return row.id;
}

async function resolveTagIds(input: {
  tagIds?: string[];
  tags?: string[];
}): Promise<string[] | undefined> {
  if (input.tags) {
    const ids: string[] = [];
    for (const raw of input.tags) {
      const name = raw.trim();
      if (!name) continue;
      const slug = slugify(name);
      if (!slug) continue;
      const tag = await prisma.tag.upsert({
        where: { slug },
        update: { name },
        create: { name, slug },
      });
      ids.push(tag.id);
    }
    return [...new Set(ids)];
  }
  if (input.tagIds) return [...new Set(input.tagIds)];
  return undefined;
}

function pageParams(req: Request, defaultSize = 20) {
  const page = Math.max(1, Number.parseInt(String(req.query.page ?? '1'), 10) || 1);
  const pageSize = Math.min(
    50,
    Math.max(1, Number.parseInt(String(req.query.pageSize ?? String(defaultSize)), 10) || defaultSize),
  );
  return { page, pageSize, skip: (page - 1) * pageSize };
}

const mapTag = (tag: { id: string; name: string; slug: string }) => ({
  id: tag.id,
  name: tag.name,
  slug: tag.slug,
});

function serializeAdminProject(p: any) {
  return {
    id: p.id,
    slug: p.slug,
    title: p.title,
    summary: p.summary,
    problem: richTextToPlain(p.problem),
    approach: richTextToPlain(p.approach),
    stack: p.stack,
    challenges: richTextToPlain(p.challenges),
    outcome: richTextToPlain(p.outcome),
    coverImageUrl: p.coverMedia?.url ?? null,
    tags: (p.tags ?? []).map((t: any) => mapTag(t.tag)),
    images: (p.images ?? []).map((img: any) => ({
      id: img.id,
      url: img.media?.url ?? '',
      altText: img.altTextOverride || img.media?.altText || '',
      order: img.order,
    })),
    featured: p.featured,
    status: p.status,
    order: p.order,
    viewCount: p.viewCount,
    liveUrl: p.liveUrl,
    githubUrl: p.githubUrl,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
}

async function snapshotRevision(
  entityType: 'PROJECT' | 'BLOG_POST',
  entityId: string,
  snapshot: unknown,
  adminUserId: string,
) {
  await prisma.contentRevision.create({
    data: {
      entityType,
      entityId,
      snapshot: JSON.parse(JSON.stringify(snapshot)) as never,
      createdByAdminId: adminUserId,
    },
  });
  const old = await prisma.contentRevision.findMany({
    where: { entityType, entityId },
    orderBy: { createdAt: 'desc' },
    skip: 20,
    select: { id: true },
  });
  if (old.length) {
    await prisma.contentRevision.deleteMany({ where: { id: { in: old.map((r) => r.id) } } });
  }
}

const projectInclude = {
  coverMedia: true,
  tags: { include: { tag: true } },
  images: { include: { media: true }, orderBy: { order: 'asc' as const } },
};

async function findProjectOr404(id: string) {
  const project = await prisma.project.findFirst({
    where: { id, deletedAt: null },
    include: projectInclude,
  });
  if (!project) throw new ApiError(404, ERROR_CODES.NOT_FOUND, 'Project not found');
  return project;
}

function buildProjectData(input: any): any {
  const data: any = {};
  const richFields = ['problem', 'approach', 'challenges', 'outcome'] as const;
  for (const key of [
    'title',
    'slug',
    'summary',
    'stack',
    'liveUrl',
    'githubUrl',
    'featured',
    'status',
  ] as const) {
    if (input[key] !== undefined) data[key] = input[key];
  }
  for (const key of richFields) {
    if (input[key] !== undefined) data[key] = toSafeRichText(input[key]);
  }
  return data;
}

/* ------------------------------------------------------------------ */
/* Projects                                                            */
/* ------------------------------------------------------------------ */

export const projectAdmin = {
  list: h(async (req: Request, res: Response) => {
    const { page, pageSize, skip } = pageParams(req, 20);
    const where: any = { deletedAt: null };
    if (req.query.status === 'DRAFT' || req.query.status === 'PUBLISHED') {
      where.status = req.query.status;
    }
    if (typeof req.query.search === 'string' && req.query.search.trim()) {
      where.OR = [
        { title: { contains: req.query.search.trim(), mode: 'insensitive' } },
        { summary: { contains: req.query.search.trim(), mode: 'insensitive' } },
      ];
    }
    const [total, projects] = await Promise.all([
      prisma.project.count({ where }),
      prisma.project.findMany({
        where,
        skip,
        take: pageSize,
        orderBy: [{ order: 'asc' }, { updatedAt: 'desc' }],
        include: projectInclude,
      }),
    ]);
    return ok(res, projects.map(serializeAdminProject), { page, pageSize, total });
  }),

  get: h(async (req: AuthRequest, res: Response) => {
    const project = await findProjectOr404(String(req.params.id));
    return ok(res, serializeAdminProject(project));
  }),

  create: h(async (req: AuthRequest, res: Response) => {
    const input = parseWith(createProjectSchema, req.body);
    const tagIds = await resolveTagIds(input);
    const coverMediaId =
      input.coverImageUrl !== undefined
        ? await resolveMediaUrl(input.coverImageUrl)
        : (input.coverMediaId ?? null);

    const project = await prisma.project.create({
      data: {
        ...buildProjectData(input),
        coverMediaId: coverMediaId ?? null,
        tags: tagIds?.length ? { create: tagIds.map((tagId) => ({ tagId })) } : undefined,
      },
      include: projectInclude,
    });

    await writeAudit({
      adminUserId: req.user!.id,
      action: 'project.create',
      entityType: 'Project',
      entityId: project.id,
      ipAddress: requestIp(req),
      metadata: { slug: project.slug },
    });
    return res.status(201).json({ success: true, data: serializeAdminProject(project) });
  }),

  update: h(async (req: AuthRequest, res: Response) => {
    const id = String(req.params.id);
    const input = parseWith(updateProjectSchema, req.body);
    const existing = await findProjectOr404(id);

    if (new Date(existing.updatedAt).toISOString() !== new Date(input.updatedAt).toISOString()) {
      throw new ApiError(
        409,
        ERROR_CODES.CONFLICT,
        'This project was edited elsewhere. Reload and try again.',
      );
    }

    const tagIds = await resolveTagIds(input);
    const coverMediaId =
      input.coverImageUrl !== undefined
        ? await resolveMediaUrl(input.coverImageUrl)
        : input.coverMediaId !== undefined
          ? input.coverMediaId
          : undefined;

    await snapshotRevision('PROJECT', id, existing, req.user!.id);

    const data: any = buildProjectData(input);
    if (coverMediaId !== undefined) data.coverMediaId = coverMediaId;
    if (tagIds !== undefined) {
      data.tags = { deleteMany: {}, create: tagIds.map((tagId) => ({ tagId })) };
    }

    const updated = await prisma.project.update({ where: { id }, data, include: projectInclude });
    await writeAudit({
      adminUserId: req.user!.id,
      action: 'project.update',
      entityType: 'Project',
      entityId: id,
      ipAddress: requestIp(req),
      metadata: { slug: updated.slug, status: updated.status },
    });
    return ok(res, serializeAdminProject(updated));
  }),

  remove: h(async (req: AuthRequest, res: Response) => {
    const id = String(req.params.id);
    await findProjectOr404(id);
    await prisma.project.update({ where: { id }, data: { deletedAt: new Date() } });
    await writeAudit({
      adminUserId: req.user!.id,
      action: 'project.delete',
      entityType: 'Project',
      entityId: id,
      ipAddress: requestIp(req),
    });
    return ok(res, null);
  }),

  reorder: h(async (req: AuthRequest, res: Response) => {
    const input = parseWith(reorderSchema, req.body);
    const siblings = await prisma.project.findMany({
      where: { deletedAt: null },
      select: { id: true, order: true },
    });
    if (!siblings.some((item) => item.id === input.id)) {
      throw new ApiError(404, ERROR_CODES.NOT_FOUND, 'Project not found');
    }
    let order: number;
    let shouldRenormalize: boolean;
    try {
      const resolved = resolveOrder(siblings, input.id, input.beforeId, input.afterId);
      order = resolved.order;
      shouldRenormalize = resolved.renormalize;
    } catch {
      throw new ApiError(400, ERROR_CODES.VALIDATION_ERROR, 'Invalid neighbour identifier');
    }
    if (shouldRenormalize) {
      const ordered = siblings
        .filter((item) => item.id !== input.id)
        .sort((a, b) => a.order - b.order);
      const index = input.beforeId
        ? ordered.findIndex((item) => item.id === input.beforeId) + 1
        : 0;
      const list = [
        ...ordered.slice(0, index),
        { id: input.id, order: 0 },
        ...ordered.slice(index),
      ];
      const normalized = renormalize(list);
      await prisma.$transaction(
        normalized.map((item) =>
          prisma.project.update({ where: { id: item.id }, data: { order: item.order } }),
        ),
      );
      order = normalized.find((item) => item.id === input.id)!.order;
    } else {
      await prisma.project.update({ where: { id: input.id }, data: { order } });
    }
    await writeAudit({
      adminUserId: req.user!.id,
      action: 'project.reorder',
      entityType: 'Project',
      entityId: input.id,
      ipAddress: requestIp(req),
      metadata: { order },
    });
    return ok(res, { id: input.id, order });
  }),

  revisions: h(async (req: AuthRequest, res: Response) => {
    const entityId = String(req.params.id);
    await findProjectOr404(entityId);
    const take = Math.min(20, Math.max(1, Number.parseInt(String(req.query.take ?? '10'), 10) || 10));
    const revisions = await prisma.contentRevision.findMany({
      where: { entityType: 'PROJECT', entityId },
      orderBy: { createdAt: 'desc' },
      take,
      select: { id: true, snapshot: true, createdAt: true },
    });
    return ok(
      res,
      revisions.map((r) => ({
        id: r.id,
        snapshot: {
          title: (r.snapshot as any)?.title,
          slug: (r.snapshot as any)?.slug,
          summary: (r.snapshot as any)?.summary,
          status: (r.snapshot as any)?.status,
        },
        createdAt: r.createdAt,
      })),
    );
  }),

  restoreRevision: h(async (req: AuthRequest, res: Response) => {
    const id = String(req.params.id);
    const revisionId = String(req.params.revisionId);
    const existing = await findProjectOr404(id);
    const revision = await prisma.contentRevision.findFirst({
      where: { id: revisionId, entityType: 'PROJECT', entityId: id },
    });
    if (!revision) throw new ApiError(404, ERROR_CODES.NOT_FOUND, 'Revision not found');

    const snap = revision.snapshot as any;
    await snapshotRevision('PROJECT', id, existing, req.user!.id);
    const data: any = {};
    for (const key of [
      'title',
      'slug',
      'summary',
      'problem',
      'approach',
      'stack',
      'challenges',
      'outcome',
      'liveUrl',
      'githubUrl',
      'featured',
      'status',
    ] as const) {
      if (snap[key] !== undefined) data[key] = key === 'problem' || key === 'approach' || key === 'challenges' || key === 'outcome'
        ? toSafeRichText(String(snap[key] ?? ''))
        : snap[key];
    }
    const updated = await prisma.project.update({ where: { id }, data, include: projectInclude });
    await writeAudit({
      adminUserId: req.user!.id,
      action: 'project.restore',
      entityType: 'Project',
      entityId: id,
      ipAddress: requestIp(req),
      metadata: { revisionId },
    });
    return ok(res, serializeAdminProject(updated));
  }),
};

/* ------------------------------------------------------------------ */
/* Blog posts                                                          */
/* ------------------------------------------------------------------ */

const blogInclude = { coverMedia: true, tags: { include: { tag: true } } };

function serializeAdminPost(p: any) {
  return {
    id: p.id,
    slug: p.slug,
    title: p.title,
    excerpt: p.excerpt,
    coverImageUrl: p.coverMedia?.url ?? null,
    tags: (p.tags ?? []).map((t: any) => mapTag(t.tag)),
    readingTimeMinutes: p.readingTimeMinutes,
    publishedAt: p.publishedAt,
    status: p.status,
    order: p.order,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
}

async function findPostOr404(id: string) {
  const post = await prisma.blogPost.findFirst({
    where: { id, deletedAt: null },
    include: blogInclude,
  });
  if (!post) throw new ApiError(404, ERROR_CODES.NOT_FOUND, 'Blog post not found');
  return post;
}

async function buildPostData(input: any): Promise<any> {
  const data: any = {};
  for (const key of ['title', 'slug', 'excerpt', 'status'] as const) {
    if (input[key] !== undefined) data[key] = input[key];
  }
  if (input.content !== undefined) {
    data.contentJson = markdownToTiptap(input.content) as never;
    data.readingTimeMinutes = readingMinutes(input.content);
  }
  if (input.publishedAt !== undefined) {
    data.publishedAt = input.publishedAt ? new Date(input.publishedAt) : null;
  }
  return data;
}

export const blogAdmin = {
  list: h(async (req: Request, res: Response) => {
    const { page, pageSize, skip } = pageParams(req, 20);
    const where: any = { deletedAt: null };
    if (req.query.status === 'DRAFT' || req.query.status === 'PUBLISHED') {
      where.status = req.query.status;
    }
    const [total, posts] = await Promise.all([
      prisma.blogPost.count({ where }),
      prisma.blogPost.findMany({
        where,
        skip,
        take: pageSize,
        orderBy: { updatedAt: 'desc' },
        include: blogInclude,
      }),
    ]);
    return ok(res, posts.map(serializeAdminPost), { page, pageSize, total });
  }),

  get: h(async (req: AuthRequest, res: Response) => {
    const post = await findPostOr404(String(req.params.id));
    return ok(res, {
      ...serializeAdminPost(post),
      content:
        typeof (post.contentJson as any)?.raw === 'string'
          ? (post.contentJson as any).raw
          : richTextToPlain(renderBlogHtml(post.contentJson)),
    });
  }),

  create: h(async (req: AuthRequest, res: Response) => {
    const input = parseWith(createBlogPostSchema, req.body);
    const tagIds = await resolveTagIds(input);
    const coverMediaId =
      input.coverImageUrl !== undefined
        ? await resolveMediaUrl(input.coverImageUrl)
        : (input.coverMediaId ?? null);
    const data = await buildPostData(input);
    if (input.status === 'PUBLISHED' && !data.publishedAt) data.publishedAt = new Date();

    const post = await prisma.blogPost.create({
      data: {
        ...data,
        contentJson: { ...(data.contentJson as object), raw: input.content } as never,
        coverMediaId: coverMediaId ?? null,
        tags: tagIds?.length ? { create: tagIds.map((tagId) => ({ tagId })) } : undefined,
      },
      include: blogInclude,
    });

    await writeAudit({
      adminUserId: req.user!.id,
      action: 'blogPost.create',
      entityType: 'BlogPost',
      entityId: post.id,
      ipAddress: requestIp(req),
      metadata: { slug: post.slug },
    });
    return res.status(201).json({ success: true, data: serializeAdminPost(post) });
  }),

  update: h(async (req: AuthRequest, res: Response) => {
    const id = String(req.params.id);
    const input = parseWith(updateBlogPostSchema, req.body);
    const existing = await findPostOr404(id);
    if (new Date(existing.updatedAt).toISOString() !== new Date(input.updatedAt).toISOString()) {
      throw new ApiError(409, ERROR_CODES.CONFLICT, 'This post was edited elsewhere. Reload and try again.');
    }

    const tagIds = await resolveTagIds(input);
    const coverMediaId =
      input.coverImageUrl !== undefined
        ? await resolveMediaUrl(input.coverImageUrl)
        : input.coverMediaId !== undefined
          ? input.coverMediaId
          : undefined;

    await snapshotRevision('BLOG_POST', id, existing, req.user!.id);

    const data = await buildPostData(input);
    if (input.content !== undefined) {
      data.contentJson = { ...(data.contentJson as object), raw: input.content } as never;
    }
    if (input.status === 'PUBLISHED' && !existing.publishedAt && input.publishedAt === undefined) {
      data.publishedAt = new Date();
    }
    if (coverMediaId !== undefined) data.coverMediaId = coverMediaId;
    if (tagIds !== undefined) {
      data.tags = { deleteMany: {}, create: tagIds.map((tagId) => ({ tagId })) };
    }

    const updated = await prisma.blogPost.update({ where: { id }, data, include: blogInclude });
    await writeAudit({
      adminUserId: req.user!.id,
      action: 'blogPost.update',
      entityType: 'BlogPost',
      entityId: id,
      ipAddress: requestIp(req),
      metadata: { slug: updated.slug, status: updated.status },
    });
    return ok(res, serializeAdminPost(updated));
  }),

  remove: h(async (req: AuthRequest, res: Response) => {
    const id = String(req.params.id);
    await findPostOr404(id);
    await prisma.blogPost.update({ where: { id }, data: { deletedAt: new Date() } });
    await writeAudit({
      adminUserId: req.user!.id,
      action: 'blogPost.delete',
      entityType: 'BlogPost',
      entityId: id,
      ipAddress: requestIp(req),
    });
    return ok(res, null);
  }),

  revisions: h(async (req: AuthRequest, res: Response) => {
    const entityId = String(req.params.id);
    await findPostOr404(entityId);
    const revisions = await prisma.contentRevision.findMany({
      where: { entityType: 'BLOG_POST', entityId },
      orderBy: { createdAt: 'desc' },
      take: 10,
      select: { id: true, snapshot: true, createdAt: true },
    });
    return ok(
      res,
      revisions.map((r) => ({
        id: r.id,
        snapshot: {
          title: (r.snapshot as any)?.title,
          slug: (r.snapshot as any)?.slug,
          status: (r.snapshot as any)?.status,
        },
        createdAt: r.createdAt,
      })),
    );
  }),

  restoreRevision: h(async (req: AuthRequest, res: Response) => {
    const id = String(req.params.id);
    const revisionId = String(req.params.revisionId);
    const existing = await findPostOr404(id);
    const revision = await prisma.contentRevision.findFirst({
      where: { id: revisionId, entityType: 'BLOG_POST', entityId: id },
    });
    if (!revision) throw new ApiError(404, ERROR_CODES.NOT_FOUND, 'Revision not found');
    const snap = revision.snapshot as any;
    await snapshotRevision('BLOG_POST', id, existing, req.user!.id);

    const updated = await prisma.blogPost.update({
      where: { id },
      data: {
        title: snap.title ?? existing.title,
        slug: snap.slug ?? existing.slug,
        excerpt: snap.excerpt ?? existing.excerpt,
        contentJson: snap.contentJson ?? existing.contentJson,
        readingTimeMinutes: snap.readingTimeMinutes ?? existing.readingTimeMinutes,
        status: snap.status ?? existing.status,
        publishedAt: snap.publishedAt ? new Date(snap.publishedAt) : existing.publishedAt,
      },
      include: blogInclude,
    });
    await writeAudit({
      adminUserId: req.user!.id,
      action: 'blogPost.restore',
      entityType: 'BlogPost',
      entityId: id,
      ipAddress: requestIp(req),
      metadata: { revisionId },
    });
    return ok(res, serializeAdminPost(updated));
  }),
};

/* ------------------------------------------------------------------ */
/* Generic CRUD resources                                              */
/* ------------------------------------------------------------------ */

interface CrudConfig {
  name: string;
  entityType: string;
  model: any;
  createSchema: ZodTypeAny;
  updateSchema: ZodTypeAny;
  orderable?: boolean;
  softDelete?: boolean;
  orderBy?: any;
  include?: any;
  where?: (req: Request) => any;
  scopeWhere?: (moved: any) => any;
  transform?: (input: any) => Promise<any> | any;
}

const dateOrNull = (value: string | null | undefined) =>
  value === undefined ? undefined : value ? new Date(value) : null;

const crudConfigs: Record<string, CrudConfig> = {
  experience: {
    name: 'experience',
    entityType: 'Experience',
    model: prisma.experience,
    createSchema: experienceSchema,
    updateSchema: updateExperienceSchema,
    orderable: true,
    transform: (input) => {
      const data: any = { ...input };
      if (input.startDate !== undefined) data.startDate = new Date(input.startDate);
      if (input.endDate !== undefined) data.endDate = dateOrNull(input.endDate);
      if (input.isCurrent) data.endDate = null;
      return data;
    },
  },
  education: {
    name: 'education',
    entityType: 'Education',
    model: prisma.education,
    createSchema: educationSchema,
    updateSchema: updateEducationSchema,
    orderable: true,
  },
  certifications: {
    name: 'certifications',
    entityType: 'Certification',
    model: prisma.certification,
    createSchema: certificationSchema,
    updateSchema: updateCertificationSchema,
    orderable: true,
    transform: (input) => ({
      ...input,
      ...(input.credentialUrl !== undefined
        ? { credentialUrl: input.credentialUrl || null }
        : {}),
    }),
  },
  'skill-categories': {
    name: 'skill-categories',
    entityType: 'SkillCategory',
    model: prisma.skillCategory,
    createSchema: skillCategorySchema,
    updateSchema: updateSkillCategorySchema,
    orderable: true,
    include: { skills: { orderBy: { order: 'asc' } } },
  },
  skills: {
    name: 'skills',
    entityType: 'Skill',
    model: prisma.skill,
    createSchema: skillSchema,
    updateSchema: updateSkillSchema,
    orderable: true,
    scopeWhere: (moved) => ({ categoryId: moved.categoryId }),
  },
  'social-links': {
    name: 'social-links',
    entityType: 'SocialLink',
    model: prisma.socialLink,
    createSchema: socialLinkSchema,
    updateSchema: updateSocialLinkSchema,
    orderable: true,
    transform: (input) => ({ ...input, profileId: 'profile_singleton' }),
  },
  testimonials: {
    name: 'testimonials',
    entityType: 'Testimonial',
    model: prisma.testimonial,
    createSchema: testimonialSchema,
    updateSchema: updateTestimonialSchema,
    orderable: true,
    softDelete: true,
    where: () => ({ deletedAt: null }),
    include: { avatarMedia: true },
    transform: async (input) => {
      const data: any = { ...input };
      if (input.avatarUrl !== undefined) {
        data.avatarMediaId = await resolveMediaUrl(input.avatarUrl);
        delete data.avatarUrl;
      }
      return data;
    },
  },
  tags: {
    name: 'tags',
    entityType: 'Tag',
    model: prisma.tag,
    createSchema: tagSchema,
    updateSchema: tagSchema.partial().strict(),
    orderBy: { name: 'asc' },
    transform: (input) => ({ ...input }),
  },
};

export const crud = {
  list:
    (name: string) =>
    h(async (req: Request, res: Response) => {
      const cfg = crudConfigs[name]!;
      const rows = await cfg.model.findMany({
        where: cfg.where ? cfg.where(req) : undefined,
        orderBy: cfg.orderBy ?? { order: 'asc' },
        ...(cfg.include ? { include: cfg.include } : {}),
      });
      return ok(res, rows);
    }),

  create:
    (name: string) =>
    h(async (req: AuthRequest, res: Response) => {
      const cfg = crudConfigs[name]!;
      const input = parseWith(cfg.createSchema, req.body);
      const data = cfg.transform ? await cfg.transform(input) : { ...input };
      if (cfg.orderable) {
        const max = await cfg.model.aggregate({ _max: { order: true } });
        data.order = (max?._max?.order ?? 0) + ORDER_STEP;
      }
      const row = await cfg.model.create({
        data,
        ...(cfg.include ? { include: cfg.include } : {}),
      });
      await writeAudit({
        adminUserId: req.user!.id,
        action: `${name}.create`,
        entityType: cfg.entityType,
        entityId: row.id,
        ipAddress: requestIp(req),
      });
      return res.status(201).json({ success: true, data: row });
    }),

  update:
    (name: string) =>
    h(async (req: AuthRequest, res: Response) => {
      const cfg = crudConfigs[name]!;
      const id = String(req.params.id);
      const input = parseWith(cfg.updateSchema, req.body);
      const data = cfg.transform ? await cfg.transform(input) : { ...input };
      const row = await cfg.model.update({
        where: { id },
        data,
        ...(cfg.include ? { include: cfg.include } : {}),
      });
      await writeAudit({
        adminUserId: req.user!.id,
        action: `${name}.update`,
        entityType: cfg.entityType,
        entityId: id,
        ipAddress: requestIp(req),
      });
      return ok(res, row);
    }),

  remove:
    (name: string) =>
    h(async (req: AuthRequest, res: Response) => {
      const cfg = crudConfigs[name]!;
      const id = String(req.params.id);
      if (cfg.softDelete) {
        await cfg.model.update({ where: { id }, data: { deletedAt: new Date() } });
      } else {
        await cfg.model.delete({ where: { id } });
      }
      await writeAudit({
        adminUserId: req.user!.id,
        action: `${name}.delete`,
        entityType: cfg.entityType,
        entityId: id,
        ipAddress: requestIp(req),
      });
      return ok(res, null);
    }),

  reorder:
    (name: string) =>
    h(async (req: AuthRequest, res: Response) => {
      const cfg = crudConfigs[name]!;
      const input = parseWith(reorderSchema, req.body);
      const moved = await cfg.model.findUnique({ where: { id: input.id } });
      if (!moved) throw new ApiError(404, ERROR_CODES.NOT_FOUND, 'Item not found');
      const scope = cfg.scopeWhere ? cfg.scopeWhere(moved) : {};
      const siblings = await cfg.model.findMany({
        where: { ...scope, ...(cfg.softDelete ? { deletedAt: null } : {}) },
        select: { id: true, order: true },
      });
      let order: number;
      let shouldRenormalize: boolean;
      try {
        const resolved = resolveOrder(siblings, input.id, input.beforeId, input.afterId);
        order = resolved.order;
        shouldRenormalize = resolved.renormalize;
      } catch {
        throw new ApiError(400, ERROR_CODES.VALIDATION_ERROR, 'Invalid neighbour identifier');
      }
      if (shouldRenormalize) {
        const ordered = siblings
          .filter((item: any) => item.id !== input.id)
          .sort((a: any, b: any) => a.order - b.order);
        const index = input.beforeId
          ? ordered.findIndex((item: any) => item.id === input.beforeId) + 1
          : 0;
        const normalized = renormalize([
          ...ordered.slice(0, index),
          { id: input.id, order: 0 },
          ...ordered.slice(index),
        ]);
        await prisma.$transaction(
          normalized.map((item) =>
            cfg.model.update({ where: { id: item.id }, data: { order: item.order } }),
          ),
        );
        order = normalized.find((item) => item.id === input.id)!.order;
      } else {
        await cfg.model.update({ where: { id: input.id }, data: { order } });
      }
      await writeAudit({
        adminUserId: req.user!.id,
        action: `${name}.reorder`,
        entityType: cfg.entityType,
        entityId: input.id,
        ipAddress: requestIp(req),
        metadata: { order },
      });
      return ok(res, { id: input.id, order });
    }),
};

export { crudConfigs, pageParams, serializeAdminProject, serializeAdminPost };
export { markdownToTiptap };
