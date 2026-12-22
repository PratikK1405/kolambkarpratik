import { Response } from 'express';
import { prisma } from '../lib/prisma';
import { AuthRequest } from '../middleware/auth.middleware';

export const adminController = {
  async getDashboard(_req: AuthRequest, res: Response) {
    const [projectCount, postCount, unreadMessages, recentMessages, recentAuditEntries, topProjects] =
      await Promise.all([
        prisma.project.count({ where: { deletedAt: null } }),
        prisma.blogPost.count({ where: { deletedAt: null } }),
        prisma.contactMessage.count({ where: { isRead: false, deletedAt: null } }),
        prisma.contactMessage.findMany({
          where: { deletedAt: null },
          orderBy: { createdAt: 'desc' },
          take: 5,
        }),
        prisma.auditLog.findMany({
          orderBy: { createdAt: 'desc' },
          take: 10,
        }),
        prisma.project.findMany({
          where: { deletedAt: null },
          orderBy: { viewCount: 'desc' },
          take: 5,
          select: { id: true, title: true, slug: true, viewCount: true },
        }),
      ]);

    return res.json({
      success: true,
      data: {
        counts: {
          projects: projectCount,
          blogPosts: postCount,
          unreadMessages,
        },
        recentMessages,
        recentAuditEntries,
        topViewedProjects: topProjects,
      },
    });
  },

  async updateProfile(req: AuthRequest, res: Response) {
    const data = req.body;
    const updated = await prisma.profile.upsert({
      where: { id: 'singleton' },
      update: data,
      create: { ...data, id: 'singleton' },
    });

    if (req.user) {
      await prisma.auditLog.create({
        data: {
          adminUserId: req.user.id,
          action: 'profile.update',
          entityType: 'Profile',
          entityId: 'singleton',
        },
      });
    }

    return res.json({ success: true, data: updated });
  },

  async listProjects(_req: AuthRequest, res: Response) {
    const projects = await prisma.project.findMany({
      where: { deletedAt: null },
      orderBy: { order: 'asc' },
      include: { coverImage: true, tags: { include: { tag: true } } },
    });
    return res.json({ success: true, data: projects });
  },

  async createProject(req: AuthRequest, res: Response) {
    const { title, slug, summary, problem, approach, challenges, outcome, metrics, featured, status, tagIds, coverImageId } = req.body;

    const createData: any = {
      title,
      slug,
      summary,
      problem,
      approach,
      challenges,
      outcome,
      metrics,
      featured: Boolean(featured),
      status: status || 'DRAFT',
    };

    if (coverImageId) {
      createData.coverImageId = coverImageId;
    }

    if (tagIds && Array.isArray(tagIds) && tagIds.length > 0) {
      createData.tags = {
        create: tagIds.map((tagId: string) => ({ tagId })),
      };
    }

    const project = await prisma.project.create({
      data: createData,
    });

    return res.status(201).json({ success: true, data: project });
  },

  async updateProject(req: AuthRequest, res: Response) {
    const id = req.params.id as string;
    const { updatedAt, ...fields } = req.body;

    const existing = await prisma.project.findUnique({ where: { id } as any });
    if (!existing || existing.deletedAt) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Project not found' } });
    }

    // Optimistic concurrency locking (Architecture.md §13)
    if (updatedAt && new Date(existing.updatedAt).toISOString() !== new Date(updatedAt).toISOString()) {
      return res.status(409).json({
        success: false,
        error: { code: 'CONFLICT', message: 'Resource has been modified by another request. Reload and try again.' },
      });
    }

    const updated = await prisma.project.update({
      where: { id } as any,
      data: fields,
    });

    return res.json({ success: true, data: updated });
  },

  async deleteProject(req: AuthRequest, res: Response) {
    const id = req.params.id as string;
    await prisma.project.update({
      where: { id } as any,
      data: { deletedAt: new Date() },
    });
    return res.json({ success: true, data: null });
  },

  async listMessages(_req: AuthRequest, res: Response) {
    const messages = await prisma.contactMessage.findMany({
      where: { deletedAt: null },
      orderBy: { createdAt: 'desc' },
    });
    return res.json({ success: true, data: messages });
  },

  async markMessageRead(req: AuthRequest, res: Response) {
    const id = req.params.id as string;
    const updated = await prisma.contactMessage.update({
      where: { id } as any,
      data: { isRead: true },
    });
    return res.json({ success: true, data: updated });
  },
};
