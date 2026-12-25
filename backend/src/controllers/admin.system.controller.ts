import type { Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { ApiError, h, ok, parseWith } from '../lib/http';
import {
  backupImportSchema,
  contactReadSchema,
  contactReplySchema,
  mediaCreateSchema,
  mediaUpdateSchema,
  profileUpdateSchema,
  siteSettingsUpdateSchema,
} from '../shared/schemas';
import { ERROR_CODES } from '../shared/constants';
import { mediaTypeFromUrl, sanitizePlainText, toSafeRichText } from '../lib/sanitize';
import { richTextToPlain } from '../lib/html';
import { resolveMediaUrl } from './admin.content.controller';
import { requestIp, writeAudit } from '../services/audit';
import { sendContactReply } from '../services/email';
import type { AuthRequest } from '../types/express';

const DEFAULT_SETTINGS = {
  siteTitle: 'Pratik Kolambkar',
  tagline: 'Full-Stack & Applied-ML Developer',
  accentColor: '#0F398C',
  defaultTheme: 'DARK' as const,
  sectionVisibility: { blog: true, testimonials: false },
  sectionOrder: ['hero', 'projects', 'about', 'skills', 'experience', 'blog', 'contact'],
  navLinks: [] as { label: string; href: string; order: number }[],
  seoDefaults: {
    metaTitleSuffix: ' | Pratik Kolambkar',
    metaDescription: 'Portfolio of Pratik Kolambkar, full-stack and applied-ML developer.',
    ogImageUrl: '',
  },
  footerText: '',
};

function parsePage(req: Request, defaultSize = 20) {
  const page = Math.max(1, Number.parseInt(String(req.query.page ?? '1'), 10) || 1);
  const pageSize = Math.min(
    50,
    Math.max(1, Number.parseInt(String(req.query.pageSize ?? String(defaultSize)), 10) || defaultSize),
  );
  return { page, pageSize, skip: (page - 1) * pageSize };
}

function adminProfileShape(profile: any) {
  return {
    fullName: profile.fullName,
    headline: profile.headline,
    shortBio: profile.shortBio,
    longBio: richTextToPlain(profile.longBio || ''),
    location: profile.location,
    email: profile.email,
    phone: profile.phone,
    status: profile.availability,
    avatarUrl: profile.avatarMedia?.url ?? null,
    resumeUrl: profile.resumeMedia?.url ?? null,
    socialLinks: (profile.socialLinks ?? []).map((link: any) => ({
      id: link.id,
      platform: link.platform,
      url: link.url,
      label: link.label,
      order: link.order,
    })),
  };
}

async function settingsShape() {
  const row = await prisma.siteSetting.findUnique({
    where: { id: 'site_setting_singleton' },
    include: { faviconMedia: true, ogImageMedia: true },
  });
  return {
    siteTitle: row?.siteTitle ?? DEFAULT_SETTINGS.siteTitle,
    tagline: row?.tagline ?? DEFAULT_SETTINGS.tagline,
    accentColor: row?.accentColor ?? DEFAULT_SETTINGS.accentColor,
    defaultTheme: row?.defaultTheme ?? DEFAULT_SETTINGS.defaultTheme,
    sectionVisibility: {
      ...DEFAULT_SETTINGS.sectionVisibility,
      ...((row?.sectionVisibility as Record<string, boolean> | null) ?? {}),
    },
    sectionOrder:
      (row?.sectionOrder as string[] | null) ?? DEFAULT_SETTINGS.sectionOrder,
    navLinks: (row?.navLinks as { label: string; href: string; order: number }[] | null) ?? [],
    footerText: row?.footerText ?? '',
    seoDefaults: {
      ...DEFAULT_SETTINGS.seoDefaults,
      ...((row?.seoDefaults as Record<string, string> | null) ?? {}),
    },
    faviconUrl: row?.faviconMedia?.url ?? null,
    ogImageUrl: row?.ogImageMedia?.url ?? null,
  };
}

export const systemController = {
  dashboard: h(async (_req: Request, res: Response) => {
    const [projects, blogPosts, unreadMessages, mediaFiles, recentMessages, recentAuditEntries, topViewedProjects] =
      await Promise.all([
        prisma.project.count({ where: { deletedAt: null } }),
        prisma.blogPost.count({ where: { deletedAt: null } }),
        prisma.contactMessage.count({ where: { isRead: false } }),
        prisma.media.count(),
        prisma.contactMessage.findMany({ orderBy: { createdAt: 'desc' }, take: 5 }),
        prisma.auditLog.findMany({ orderBy: { createdAt: 'desc' }, take: 10 }),
        prisma.project.findMany({
          where: { deletedAt: null },
          orderBy: { viewCount: 'desc' },
          take: 5,
          select: { id: true, title: true, slug: true, viewCount: true },
        }),
      ]);

    return ok(res, {
      counts: { projects, blogPosts, unreadMessages, mediaFiles },
      recentMessages: recentMessages.map((m) => ({
        id: m.id,
        name: m.name,
        email: m.email,
        message: m.message.slice(0, 180),
        createdAt: m.createdAt,
        isRead: m.isRead,
      })),
      recentAuditEntries: recentAuditEntries.map((entry) => ({
        id: entry.id,
        action: entry.action,
        entityId: entry.entityId,
        createdAt: entry.createdAt,
      })),
      topViewedProjects: topViewedProjects.map((p) => ({
        slug: p.slug,
        title: p.title,
        viewCount: p.viewCount,
      })),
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
    return ok(res, adminProfileShape(profile));
  }),

  updateProfile: h(async (req: AuthRequest, res: Response) => {
    const input = parseWith(profileUpdateSchema, req.body) as any;
    const data: any = { ...input };
    if (input.longBio !== undefined) data.longBio = toSafeRichText(input.longBio);
    if (input.avatarUrl !== undefined) {
      data.avatarMediaId = await resolveMediaUrl(input.avatarUrl);
      delete data.avatarUrl;
    }
    if (input.resumeUrl !== undefined) {
      data.resumeMediaId = await resolveMediaUrl(input.resumeUrl);
      delete data.resumeUrl;
    }
    if (input.phone !== undefined) data.phone = input.phone ? sanitizePlainText(input.phone) : null;

    const updated = await prisma.profile.upsert({
      where: { id: 'profile_singleton' },
      update: data,
      create: {
        id: 'profile_singleton',
        fullName: 'Pratik Kolambkar',
        headline: DEFAULT_SETTINGS.tagline,
        shortBio: '',
        longBio: '',
        location: '',
        email: req.user?.email ?? '',
        ...data,
      },
      include: {
        socialLinks: { orderBy: { order: 'asc' } },
        avatarMedia: true,
        resumeMedia: true,
      },
    });
    await writeAudit({
      adminUserId: req.user!.id,
      action: 'profile.update',
      entityType: 'Profile',
      entityId: 'profile_singleton',
      ipAddress: requestIp(req),
    });
    return ok(res, adminProfileShape(updated));
  }),

  getSettings: h(async (_req: Request, res: Response) => {
    return ok(res, await settingsShape());
  }),

  updateSettings: h(async (req: AuthRequest, res: Response) => {
    const input = parseWith(siteSettingsUpdateSchema, req.body) as any;
    const current = await settingsShape();
    const sectionVisibility = {
      ...current.sectionVisibility,
      ...(input.sectionVisibility ?? {}),
    };
    const seoDefaults = { ...current.seoDefaults, ...(input.seoDefaults ?? {}) };

    const shared = {
      siteTitle: input.siteTitle ?? current.siteTitle,
      tagline: input.tagline ?? current.tagline,
      accentColor: input.accentColor ?? current.accentColor,
      defaultTheme: input.defaultTheme ?? current.defaultTheme,
      sectionVisibility: sectionVisibility as never,
      sectionOrder: (input.sectionOrder ?? current.sectionOrder) as never,
      navLinks: (input.navLinks ?? current.navLinks) as never,
      seoDefaults: seoDefaults as never,
      footerText: input.footerText ?? current.footerText,
    };

    await prisma.siteSetting.upsert({
      where: { id: 'site_setting_singleton' },
      update: shared,
      create: { id: 'site_setting_singleton', ...shared },
    });
    await writeAudit({
      adminUserId: req.user!.id,
      action: 'siteSetting.update',
      entityType: 'SiteSetting',
      entityId: 'site_setting_singleton',
      ipAddress: requestIp(req),
    });
    return ok(res, await settingsShape());
  }),

  listMessages: h(async (req: Request, res: Response) => {
    const { page, pageSize, skip } = parsePage(req, 20);
    const where: any = {};
    if (req.query.isRead === 'true') where.isRead = true;
    if (req.query.isRead === 'false') where.isRead = false;
    const [total, messages] = await Promise.all([
      prisma.contactMessage.count({ where }),
      prisma.contactMessage.findMany({
        where,
        skip,
        take: pageSize,
        orderBy: { createdAt: 'desc' },
      }),
    ]);
    return ok(
      res,
      messages.map((m) => ({
        id: m.id,
        name: m.name,
        email: m.email,
        message: m.message,
        isRead: m.isRead,
        emailStatus: m.emailStatus,
        createdAt: m.createdAt,
        updatedAt: m.updatedAt,
      })),
      { page, pageSize, total },
    );
  }),

  updateMessage: h(async (req: AuthRequest, res: Response) => {
    const id = String(req.params.id);
    const input = parseWith(contactReadSchema, req.body);
    const updated = await prisma.contactMessage.update({
      where: { id },
      data: { isRead: input.isRead },
    });
    await writeAudit({
      adminUserId: req.user!.id,
      action: 'contactMessage.update',
      entityType: 'ContactMessage',
      entityId: id,
      ipAddress: requestIp(req),
      metadata: { isRead: input.isRead },
    });
    return ok(res, {
      id: updated.id,
      name: updated.name,
      email: updated.email,
      message: updated.message,
      isRead: updated.isRead,
      emailStatus: updated.emailStatus,
      createdAt: updated.createdAt,
      updatedAt: updated.updatedAt,
    });
  }),

  deleteMessage: h(async (req: AuthRequest, res: Response) => {
    const id = String(req.params.id);
    await prisma.contactMessage.delete({ where: { id } });
    await writeAudit({
      adminUserId: req.user!.id,
      action: 'contactMessage.delete',
      entityType: 'ContactMessage',
      entityId: id,
      ipAddress: requestIp(req),
    });
    return ok(res, null);
  }),

  replyMessage: h(async (req: AuthRequest, res: Response) => {
    const id = String(req.params.id);
    const input = parseWith(contactReplySchema, req.body);
    const message = await prisma.contactMessage.findUnique({ where: { id } });
    if (!message) throw new ApiError(404, ERROR_CODES.NOT_FOUND, 'Message not found');

    // Reply only to the stored sender address. Never accept a recipient from the request body.
    const result = await sendContactReply({
      to: message.email,
      subject: input.subject,
      message: input.message,
    });
    if (!result.sent && !result.simulated) {
      throw new ApiError(502, ERROR_CODES.UPSTREAM_ERROR, 'Email provider unavailable; message not sent');
    }
    await prisma.contactMessage.update({ where: { id }, data: { isRead: true } });
    await writeAudit({
      adminUserId: req.user!.id,
      action: 'contactMessage.reply',
      entityType: 'ContactMessage',
      entityId: id,
      ipAddress: requestIp(req),
      metadata: { simulated: result.simulated },
    });
    return ok(res, { sent: true, simulated: result.simulated });
  }),

  auditLog: h(async (req: Request, res: Response) => {
    const { page, pageSize, skip } = parsePage(req, 50);
    const where: any = {};
    if (typeof req.query.action === 'string' && req.query.action.trim()) {
      where.action = { contains: req.query.action.trim(), mode: 'insensitive' };
    }
    const [total, entries] = await Promise.all([
      prisma.auditLog.count({ where }),
      prisma.auditLog.findMany({ where, skip, take: pageSize, orderBy: { createdAt: 'desc' } }),
    ]);
    return ok(
      res,
      entries.map((entry) => ({
        id: entry.id,
        adminUserId: entry.adminUserId,
        action: entry.action,
        entityType: entry.entityType,
        entityId: entry.entityId,
        ipAddress: entry.ipAddress,
        metadata: entry.metadata,
        createdAt: entry.createdAt,
      })),
      { page, pageSize, total },
    );
  }),

  listMedia: h(async (req: Request, res: Response) => {
    const { page, pageSize, skip } = parsePage(req, 24);
    const where: any = {};
    if (req.query.type === 'IMAGE' || req.query.type === 'PDF') where.type = req.query.type;
    const [total, items] = await Promise.all([
      prisma.media.count({ where }),
      prisma.media.findMany({ where, skip, take: pageSize, orderBy: { createdAt: 'desc' } }),
    ]);
    return ok(
      res,
      items.map((item) => ({
        id: item.id,
        url: item.url,
        altText: item.altText,
        mimeType: item.mimeType,
        sizeBytes: item.sizeBytes,
        type: item.type,
        createdAt: item.createdAt,
      })),
      { page, pageSize, total },
    );
  }),

  createMedia: h(async (req: AuthRequest, res: Response) => {
    const input = parseWith(mediaCreateSchema, req.body);
    const inferred = mediaTypeFromUrl(input.url);
    const type = input.type ?? inferred.type;
    const row = await prisma.media.upsert({
      where: { storagePath: input.url },
      update: { altText: input.altText },
      create: {
        url: input.url,
        storagePath: input.url,
        altText: input.altText,
        mimeType: type === 'PDF' ? 'application/pdf' : inferred.mimeType,
        sizeBytes: 0,
        type,
      },
    });
    await writeAudit({
      adminUserId: req.user!.id,
      action: 'media.create',
      entityType: 'Media',
      entityId: row.id,
      ipAddress: requestIp(req),
    });
    return res.status(201).json({
      success: true,
      data: {
        id: row.id,
        url: row.url,
        altText: row.altText,
        mimeType: row.mimeType,
        sizeBytes: row.sizeBytes,
        type: row.type,
        createdAt: row.createdAt,
      },
    });
  }),

  updateMedia: h(async (req: AuthRequest, res: Response) => {
    const id = String(req.params.id);
    const input = parseWith(mediaUpdateSchema, req.body);
    const row = await prisma.media.update({ where: { id }, data: { altText: input.altText } });
    await writeAudit({
      adminUserId: req.user!.id,
      action: 'media.update',
      entityType: 'Media',
      entityId: id,
      ipAddress: requestIp(req),
    });
    return ok(res, {
      id: row.id,
      url: row.url,
      altText: row.altText,
      mimeType: row.mimeType,
      sizeBytes: row.sizeBytes,
      type: row.type,
      createdAt: row.createdAt,
    });
  }),

  deleteMedia: h(async (req: AuthRequest, res: Response) => {
    const id = String(req.params.id);
    const [avatars, resumes, covers, gallery, postCovers, testimonialAvatars, favicons, ogImages] =
      await Promise.all([
        prisma.profile.count({ where: { avatarMediaId: id } }),
        prisma.profile.count({ where: { resumeMediaId: id } }),
        prisma.project.count({ where: { coverMediaId: id } }),
        prisma.projectImage.count({ where: { mediaId: id } }),
        prisma.blogPost.count({ where: { coverMediaId: id } }),
        prisma.testimonial.count({ where: { avatarMediaId: id } }),
        prisma.siteSetting.count({ where: { faviconMediaId: id } }),
        prisma.siteSetting.count({ where: { ogImageMediaId: id } }),
      ]);
    const referencedBy: string[] = [];
    if (avatars) referencedBy.push('Profile:avatar');
    if (resumes) referencedBy.push('Profile:resume');
    if (covers) referencedBy.push('Project:cover');
    if (gallery) referencedBy.push('Project:gallery');
    if (postCovers) referencedBy.push('BlogPost:cover');
    if (testimonialAvatars) referencedBy.push('Testimonial:avatar');
    if (favicons) referencedBy.push('SiteSetting:favicon');
    if (ogImages) referencedBy.push('SiteSetting:ogImage');
    if (referencedBy.length) {
      throw new ApiError(409, ERROR_CODES.CONFLICT, 'Media is still referenced', [
        { path: 'referencedBy', message: referencedBy.join(', ') },
      ]);
    }
    await prisma.media.delete({ where: { id } });
    await writeAudit({
      adminUserId: req.user!.id,
      action: 'media.delete',
      entityType: 'Media',
      entityId: id,
      ipAddress: requestIp(req),
    });
    return ok(res, null);
  }),

  exportBackup: h(async (_req: Request, res: Response) => {
    const [
      profile,
      socialLinks,
      projects,
      projectTags,
      projectImages,
      skillCategories,
      skills,
      experience,
      education,
      certifications,
      blogPosts,
      blogPostTags,
      testimonials,
      siteSettings,
    ] = await Promise.all([
      prisma.profile.findUnique({ where: { id: 'profile_singleton' } }),
      prisma.socialLink.findMany(),
      prisma.project.findMany({ where: { deletedAt: null } }),
      prisma.projectTag.findMany(),
      prisma.projectImage.findMany(),
      prisma.skillCategory.findMany(),
      prisma.skill.findMany(),
      prisma.experience.findMany(),
      prisma.education.findMany(),
      prisma.certification.findMany(),
      prisma.blogPost.findMany({ where: { deletedAt: null } }),
      prisma.blogPostTag.findMany(),
      prisma.testimonial.findMany({ where: { deletedAt: null } }),
      prisma.siteSetting.findUnique({ where: { id: 'site_setting_singleton' } }),
    ]);

    const payload = {
      exportedAt: new Date().toISOString(),
      version: '1.0',
      data: {
        profile,
        socialLinks,
        projects,
        projectTags,
        projectImages,
        skillCategories,
        skills,
        experience,
        education,
        certifications,
        blogPosts,
        blogPostTags,
        testimonials,
        siteSettings,
      },
    };
    const filename = `portfolio-backup-${new Date().toISOString().slice(0, 10)}.json`;
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return res.send(JSON.stringify(payload, null, 2));
  }),

  importBackup: h(async (req: AuthRequest, res: Response) => {
    const payload = parseWith(backupImportSchema, req.body);
    const data = payload.data as Record<string, any>;
    const toDate = (value: unknown) => (value ? new Date(String(value)) : null);

    const counts: Record<string, number> = {};
    await prisma.$transaction(async (tx) => {
      await tx.projectTag.deleteMany();
      await tx.projectImage.deleteMany();
      await tx.blogPostTag.deleteMany();
      await tx.project.deleteMany();
      await tx.blogPost.deleteMany();
      await tx.testimonial.deleteMany();
      await tx.skill.deleteMany();
      await tx.skillCategory.deleteMany();
      await tx.experience.deleteMany();
      await tx.education.deleteMany();
      await tx.certification.deleteMany();
      await tx.socialLink.deleteMany();

      if (data.profile) {
        await tx.profile.upsert({
          where: { id: 'profile_singleton' },
          update: { ...data.profile, id: 'profile_singleton' } as never,
          create: { ...data.profile, id: 'profile_singleton' } as never,
        });
      }
      if (data.socialLinks?.length) {
        await tx.socialLink.createMany({
          data: data.socialLinks.map((row: any) => ({
            ...row,
            profileId: 'profile_singleton',
            createdAt: toDate(row.createdAt) ?? new Date(),
            updatedAt: toDate(row.updatedAt) ?? new Date(),
          })),
        });
      }
      if (data.skillCategories?.length) {
        await tx.skillCategory.createMany({
          data: data.skillCategories.map((row: any) => ({
            ...row,
            createdAt: toDate(row.createdAt) ?? new Date(),
            updatedAt: toDate(row.updatedAt) ?? new Date(),
          })),
        });
      }
      if (data.skills?.length) {
        await tx.skill.createMany({
          data: data.skills.map((row: any) => ({
            ...row,
            createdAt: toDate(row.createdAt) ?? new Date(),
            updatedAt: toDate(row.updatedAt) ?? new Date(),
          })),
        });
      }
      if (data.experience?.length) {
        await tx.experience.createMany({
          data: data.experience.map((row: any) => ({
            ...row,
            startDate: toDate(row.startDate) ?? new Date(),
            endDate: toDate(row.endDate),
            createdAt: toDate(row.createdAt) ?? new Date(),
            updatedAt: toDate(row.updatedAt) ?? new Date(),
          })),
        });
      }
      if (data.education?.length) {
        await tx.education.createMany({
          data: data.education.map((row: any) => ({
            ...row,
            createdAt: toDate(row.createdAt) ?? new Date(),
            updatedAt: toDate(row.updatedAt) ?? new Date(),
          })),
        });
      }
      if (data.certifications?.length) {
        await tx.certification.createMany({
          data: data.certifications.map((row: any) => ({
            ...row,
            createdAt: toDate(row.createdAt) ?? new Date(),
            updatedAt: toDate(row.updatedAt) ?? new Date(),
          })),
        });
      }
      if (data.projects?.length) {
        await tx.project.createMany({
          data: data.projects.map((row: any) => ({
            ...row,
            deletedAt: toDate(row.deletedAt),
            createdAt: toDate(row.createdAt) ?? new Date(),
            updatedAt: toDate(row.updatedAt) ?? new Date(),
          })),
        });
      }
      if (data.projectTags?.length) {
        await tx.projectTag.createMany({ data: data.projectTags });
      }
      if (data.projectImages?.length) {
        await tx.projectImage.createMany({
          data: data.projectImages.map((row: any) => ({
            ...row,
            createdAt: toDate(row.createdAt) ?? new Date(),
            updatedAt: toDate(row.updatedAt) ?? new Date(),
          })),
        });
      }
      if (data.blogPosts?.length) {
        await tx.blogPost.createMany({
          data: data.blogPosts.map((row: any) => ({
            ...row,
            publishedAt: toDate(row.publishedAt),
            deletedAt: toDate(row.deletedAt),
            createdAt: toDate(row.createdAt) ?? new Date(),
            updatedAt: toDate(row.updatedAt) ?? new Date(),
          })),
        });
      }
      if (data.blogPostTags?.length) {
        await tx.blogPostTag.createMany({ data: data.blogPostTags });
      }
      if (data.testimonials?.length) {
        await tx.testimonial.createMany({
          data: data.testimonials.map((row: any) => ({
            ...row,
            deletedAt: toDate(row.deletedAt),
            createdAt: toDate(row.createdAt) ?? new Date(),
            updatedAt: toDate(row.updatedAt) ?? new Date(),
          })),
        });
      }
      if (data.siteSettings) {
        await tx.siteSetting.upsert({
          where: { id: 'site_setting_singleton' },
          update: { ...data.siteSettings, id: 'site_setting_singleton' } as never,
          create: { ...data.siteSettings, id: 'site_setting_singleton' } as never,
        });
      }

      for (const key of [
        'socialLinks',
        'projects',
        'skillCategories',
        'experience',
        'education',
        'certifications',
        'blogPosts',
        'testimonials',
      ]) {
        counts[key] = data[key]?.length ?? 0;
      }
    });

    await writeAudit({
      adminUserId: req.user!.id,
      action: 'backup.import',
      ipAddress: requestIp(req),
      metadata: counts,
    });
    return ok(res, { restored: counts });
  }),
};
