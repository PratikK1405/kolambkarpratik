import type { Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { ApiError, h, ok, parseWith } from '../lib/http';
import { contactSchema, paginationSchema } from '../shared/schemas';
import { ERROR_CODES } from '../shared/constants';
import { toSafeRichText, renderBlogHtml, sanitizePlainText } from '../lib/sanitize';
import { sendContactNotification } from '../services/email';
import { requestIp } from '../services/audit';
import { logger } from '../lib/logger';

const isoDate = (value: Date | null) => (value ? value.toISOString().slice(0, 10) : null);

const mapTag = (tag: { id: string; name: string; slug: string }) => ({
  id: tag.id,
  name: tag.name,
  slug: tag.slug,
});

function mapProjectSummary(p: any) {
  return {
    id: p.id,
    slug: p.slug,
    title: p.title,
    summary: p.summary,
    coverImageUrl: p.coverMedia?.url ?? null,
    tags: (p.tags ?? []).map((t: any) => mapTag(t.tag)),
    featured: p.featured,
    liveUrl: p.liveUrl,
    githubUrl: p.githubUrl,
    viewCount: p.viewCount,
    updatedAt: p.updatedAt,
  };
}

async function getSettingsRow() {
  return prisma.siteSetting.findUnique({
    where: { id: 'site_setting_singleton' },
    include: { faviconMedia: true, ogImageMedia: true },
  });
}

export const publicController = {
  health: h(async (_req: Request, res: Response) => {
    let dbConnected = true;
    try {
      await prisma.$queryRaw`SELECT 1`;
    } catch {
      dbConnected = false;
    }
    res.setHeader('Cache-Control', 'no-store');
    return ok(res, {
      status: dbConnected ? 'ok' : 'degraded',
      uptimeSeconds: Math.floor(process.uptime()),
      dbConnected,
      timestamp: new Date().toISOString(),
    });
  }),

  getProfile: h(async (_req: Request, res: Response) => {
    const profile = await prisma.profile.findUnique({
      where: { id: 'profile_singleton' },
      include: {
        socialLinks: { orderBy: { order: 'asc' } },
        avatarMedia: true,
        resumeMedia: true,
      },
    });
    if (!profile) throw new ApiError(404, ERROR_CODES.NOT_FOUND, 'Profile not found');

    // Never expose phone on public endpoints (PRD §4.1).
    return ok(res, {
      fullName: profile.fullName,
      headline: profile.headline,
      shortBio: profile.shortBio,
      longBio: toSafeRichText(profile.longBio || ''),
      location: profile.location,
      email: profile.email,
      status: profile.availability,
      avatarUrl: profile.avatarMedia?.url ?? null,
      resumeUrl: profile.resumeMedia?.url ?? null,
      socialLinks: profile.socialLinks.map((link) => ({
        id: link.id,
        platform: link.platform,
        url: link.url,
        label: link.label,
        order: link.order,
      })),
    });
  }),

  getSocialLinks: h(async (_req: Request, res: Response) => {
    const links = await prisma.socialLink.findMany({ orderBy: { order: 'asc' } });
    return ok(
      res,
      links.map((link) => ({
        id: link.id,
        platform: link.platform,
        url: link.url,
        label: link.label,
        order: link.order,
      })),
    );
  }),

  getProjects: h(async (req: Request, res: Response) => {
    const query = parseWith(paginationSchema, {
      page: req.query.page,
      pageSize: req.query.pageSize,
      sort: req.query.sort,
      search: req.query.search,
      tag: req.query.tag,
    });

    const where: any = { status: 'PUBLISHED', deletedAt: null };
    if (query.search) {
      where.OR = [
        { title: { contains: query.search, mode: 'insensitive' } },
        { summary: { contains: query.search, mode: 'insensitive' } },
      ];
    }
    if (query.tag) where.tags = { some: { tag: { slug: query.tag } } };

    const orderBy =
      query.sort === 'newest'
        ? [{ createdAt: 'desc' as const }]
        : query.sort === 'oldest'
          ? [{ createdAt: 'asc' as const }]
          : [{ order: 'asc' as const }, { createdAt: 'desc' as const }];

    const [total, projects] = await Promise.all([
      prisma.project.count({ where }),
      prisma.project.findMany({
        where,
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
        orderBy,
        include: { coverMedia: true, tags: { include: { tag: true } } },
      }),
    ]);

    return ok(
      res,
      projects.map((p) => mapProjectSummary(p)),
      { page: query.page, pageSize: query.pageSize, total },
    );
  }),

  getProjectBySlug: h(async (req: Request, res: Response) => {
    const slug = String(req.params.slug);
    const project = await prisma.project.findFirst({
      where: { slug, status: 'PUBLISHED', deletedAt: null },
      include: {
        coverMedia: true,
        images: { orderBy: { order: 'asc' }, include: { media: true } },
        tags: { include: { tag: true } },
      },
    });
    if (!project) throw new ApiError(404, ERROR_CODES.NOT_FOUND, 'Project not found');

    return ok(res, {
      ...mapProjectSummary(project),
      problem: toSafeRichText(project.problem),
      approach: toSafeRichText(project.approach),
      stack: project.stack,
      challenges: toSafeRichText(project.challenges),
      outcome: toSafeRichText(project.outcome),
      images: project.images.map((image) => ({
        id: image.id,
        url: image.media.url,
        altText: image.altTextOverride || image.media.altText || project.title,
        order: image.order,
      })),
      createdAt: project.createdAt,
    });
  }),

  incrementProjectView: h(async (req: Request, res: Response) => {
    const slug = String(req.params.slug);
    const updated = await prisma.project.updateMany({
      where: { slug, status: 'PUBLISHED', deletedAt: null },
      data: { viewCount: { increment: 1 } },
    });
    if (updated.count === 0) throw new ApiError(404, ERROR_CODES.NOT_FOUND, 'Project not found');
    const project = await prisma.project.findUnique({ where: { slug }, select: { viewCount: true } });
    return ok(res, { viewCount: project?.viewCount ?? 0 });
  }),

  getSkillCategories: h(async (_req: Request, res: Response) => {
    const categories = await prisma.skillCategory.findMany({
      orderBy: { order: 'asc' },
      include: { skills: { orderBy: { order: 'asc' } } },
    });
    return ok(
      res,
      categories.map((category) => ({
        id: category.id,
        name: category.name,
        order: category.order,
        skills: category.skills.map((skill) => ({
          id: skill.id,
          name: skill.name,
          iconSlug: skill.iconSlug,
          proficiency: skill.proficiency,
          order: skill.order,
        })),
      })),
    );
  }),

  getExperience: h(async (_req: Request, res: Response) => {
    const items = await prisma.experience.findMany({ orderBy: { order: 'asc' } });
    return ok(
      res,
      items.map((item) => ({
        id: item.id,
        organization: item.organization,
        role: item.role,
        startDate: isoDate(item.startDate),
        endDate: isoDate(item.endDate),
        isCurrent: item.isCurrent,
        bullets: item.bullets,
        order: item.order,
      })),
    );
  }),

  getEducation: h(async (_req: Request, res: Response) => {
    const items = await prisma.education.findMany({ orderBy: { order: 'asc' } });
    return ok(
      res,
      items.map((item) => ({
        id: item.id,
        institution: item.institution,
        degree: item.degree,
        startYear: item.startYear,
        endYear: item.endYear,
        detail: item.detail,
        order: item.order,
      })),
    );
  }),

  getCertifications: h(async (_req: Request, res: Response) => {
    const items = await prisma.certification.findMany({ orderBy: { order: 'asc' } });
    return ok(
      res,
      items.map((item) => ({
        id: item.id,
        name: item.name,
        issuer: item.issuer,
        year: item.year,
        credentialUrl: item.credentialUrl,
        detail: item.detail,
        order: item.order,
      })),
    );
  }),

  getBlogPosts: h(async (req: Request, res: Response) => {
    const query = parseWith(paginationSchema, {
      page: req.query.page,
      pageSize: req.query.pageSize,
      sort: req.query.sort === 'oldest' ? 'oldest' : 'newest',
      search: req.query.search,
      tag: req.query.tag,
    });
    const where: any = { status: 'PUBLISHED', deletedAt: null };
    if (query.search) {
      where.OR = [
        { title: { contains: query.search, mode: 'insensitive' } },
        { excerpt: { contains: query.search, mode: 'insensitive' } },
      ];
    }
    if (query.tag) where.tags = { some: { tag: { slug: query.tag } } };

    const [total, posts] = await Promise.all([
      prisma.blogPost.count({ where }),
      prisma.blogPost.findMany({
        where,
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
        orderBy: [{ order: 'asc' }, { publishedAt: 'desc' }],
        include: { coverMedia: true, tags: { include: { tag: true } } },
      }),
    ]);

    return ok(
      res,
      posts.map((post) => ({
        id: post.id,
        slug: post.slug,
        title: post.title,
        excerpt: post.excerpt,
        coverImageUrl: post.coverMedia?.url ?? null,
        tags: post.tags.map((t) => mapTag(t.tag)),
        readingTimeMinutes: post.readingTimeMinutes,
        publishedAt: post.publishedAt,
      })),
      { page: query.page, pageSize: query.pageSize, total },
    );
  }),

  getBlogPostBySlug: h(async (req: Request, res: Response) => {
    const slug = String(req.params.slug);
    const post = await prisma.blogPost.findFirst({
      where: { slug, status: 'PUBLISHED', deletedAt: null },
      include: { coverMedia: true, tags: { include: { tag: true } } },
    });
    if (!post) throw new ApiError(404, ERROR_CODES.NOT_FOUND, 'Blog post not found');

    return ok(res, {
      id: post.id,
      slug: post.slug,
      title: post.title,
      excerpt: post.excerpt,
      coverImageUrl: post.coverMedia?.url ?? null,
      tags: post.tags.map((t) => mapTag(t.tag)),
      readingTimeMinutes: post.readingTimeMinutes,
      publishedAt: post.publishedAt,
      updatedAt: post.updatedAt,
      contentHtml: renderBlogHtml(post.contentJson),
    });
  }),

  getTestimonials: h(async (_req: Request, res: Response) => {
    const settings = await getSettingsRow();
    const visibility = (settings?.sectionVisibility as { testimonials?: boolean } | null) ?? {};
    if (visibility.testimonials === false) return ok(res, []);

    const items = await prisma.testimonial.findMany({
      where: { status: 'PUBLISHED', deletedAt: null },
      orderBy: { order: 'asc' },
      include: { avatarMedia: true },
    });
    return ok(
      res,
      items.map((item) => ({
        id: item.id,
        authorName: item.authorName,
        authorRole: item.authorRole,
        quote: item.quote,
        avatarUrl: item.avatarMedia?.url ?? null,
      })),
    );
  }),

  getSiteSettings: h(async (_req: Request, res: Response) => {
    const settings = await getSettingsRow();
    return ok(res, {
      siteTitle: settings?.siteTitle ?? 'Pratik Kolambkar',
      tagline: settings?.tagline ?? 'Full-Stack & Applied-ML Developer',
      accentColor: settings?.accentColor ?? '#0F398C',
      defaultTheme: settings?.defaultTheme ?? 'DARK',
      sectionVisibility: {
        blog: true,
        testimonials: false,
        ...((settings?.sectionVisibility as Record<string, boolean> | null) ?? {}),
      },
      sectionOrder: (settings?.sectionOrder as string[] | null) ?? [
        'hero',
        'projects',
        'about',
        'skills',
        'experience',
        'blog',
        'contact',
      ],
      navLinks: (settings?.navLinks as { label: string; href: string; order: number }[] | null) ?? [],
      footerText: settings?.footerText ?? '',
      seoDefaults: {
        metaTitleSuffix: ' | Pratik Kolambkar',
        metaDescription:
          'Portfolio of Pratik Kolambkar, full-stack and applied-ML developer.',
        ogImageUrl: '',
        ...((settings?.seoDefaults as Record<string, string> | null) ?? {}),
      },
      faviconUrl: settings?.faviconMedia?.url ?? null,
      ogImageUrl: settings?.ogImageMedia?.url ?? null,
    });
  }),

  submitContact: h(async (req: Request, res: Response) => {
    const input = parseWith(contactSchema, req.body);

    // Honeypot: return the same success shape, store nothing, send nothing.
    if (input.website && input.website.trim().length > 0) {
      return ok(res, { received: true });
    }

    const name = sanitizePlainText(input.name);
    const message = sanitizePlainText(input.message);

    const saved = await prisma.contactMessage.create({
      data: {
        name,
        email: input.email,
        message,
        ipAddress: requestIp(req),
      },
    });

    let emailStatus: 'PENDING' | 'SENT' | 'FAILED' = 'PENDING';
    try {
      const result = await sendContactNotification({ name, email: input.email, message });
      if (result.sent) emailStatus = 'SENT';
      else if (!result.simulated) emailStatus = 'FAILED';
    } catch (error) {
      emailStatus = 'FAILED';
      logger.warn({ err: (error as Error).message }, 'contact notification failed');
    }

    if (emailStatus !== 'PENDING') {
      await prisma.contactMessage
        .update({ where: { id: saved.id }, data: { emailStatus } })
        .catch(() => undefined);
    }

    return ok(res, { received: true });
  }),
};
