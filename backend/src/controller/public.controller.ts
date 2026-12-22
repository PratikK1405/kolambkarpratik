import { Request, Response } from 'express';
import { prisma } from '../lib/prisma';

export const publicController = {
  async getProfile(_req: Request, res: Response) {
    const profile = await prisma.profile.findUnique({
      where: { id: 'singleton' },
      include: {
        socialLinks: { orderBy: { order: 'asc' } },
        avatar: true,
        resume: true,
      },
    });

    if (!profile) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Profile not found' } });
    }

    // Never expose private phone number publicly per PRD §4.1
    const { phone: _phone, ...publicProfile } = profile;

    return res.json({
      success: true,
      data: {
        ...publicProfile,
        avatarUrl: profile.avatar?.publicUrl || null,
        resumeUrl: profile.resume?.publicUrl || null,
      },
    });
  },

  async getSocialLinks(_req: Request, res: Response) {
    const links = await prisma.socialLink.findMany({
      orderBy: { order: 'asc' },
    });
    return res.json({ success: true, data: links });
  },

  async getProjects(req: Request, res: Response) {
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const pageSize = Math.min(50, Math.max(1, parseInt(req.query.pageSize as string) || 12));
    const search = (req.query.search as string)?.trim();
    const tag = (req.query.tag as string)?.trim();

    const where: any = {
      status: 'PUBLISHED',
      deletedAt: null,
    };

    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { summary: { contains: search, mode: 'insensitive' } },
      ];
    }

    if (tag) {
      where.tags = {
        some: {
          tag: { slug: tag },
        },
      };
    }

    const [total, projects] = await Promise.all([
      prisma.project.count({ where }),
      prisma.project.findMany({
        where,
        skip: (page - 1) * pageSize,
        take: pageSize,
        orderBy: [{ featured: 'desc' }, { order: 'asc' }],
        include: {
          tags: { include: { tag: true } },
          coverImage: true,
        },
      }),
    ]);

    const formatted = projects.map((p:any) => ({
      id: p.id,
      slug: p.slug,
      title: p.title,
      summary: p.summary,
      metrics: p.metrics,
      coverImageUrl: p.coverImage?.publicUrl || null,
      tags: p.tags.map((t:any) => t.tag),
      featured: p.featured,
      liveUrl: p.liveUrl,
      githubUrl: p.githubUrl,
      viewCount: p.viewCount,
      updatedAt: p.updatedAt,
    }));

    return res.json({
      success: true,
      data: formatted,
      meta: { page, pageSize, total },
    });
  },

  async getProjectBySlug(req: Request, res: Response) {
    const slug = req.params.slug as string;
    const project = await prisma.project.findFirst({
      where: { slug, status: 'PUBLISHED', deletedAt: null },
      include: {
        coverImage: true,
        images: {
          orderBy: { order: 'asc' },
          include: { media: true },
        },
        tags: { include: { tag: true } },
      },
    }) as any;

    if (!project) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Project not found' } });
    }

    return res.json({
      success: true,
      data: {
        id: project.id,
        slug: project.slug,
        title: project.title,
        summary: project.summary,
        problem: project.problem,
        approach: project.approach,
        challenges: project.challenges,
        outcome: project.outcome,
        metrics: project.metrics,
        liveUrl: project.liveUrl,
        githubUrl: project.githubUrl,
        coverImageUrl: project.coverImage?.publicUrl || null,
        images: project.images.map((img: any) => ({
          id: img.id,
          url: img.media.publicUrl,
          altText: img.caption || img.media.altText,
          order: img.order,
        })),
        tags: project.tags.map((t: any) => t.tag),
        viewCount: project.viewCount,
        createdAt: project.createdAt,
        updatedAt: project.updatedAt,
      },
    });
  },

  async incrementProjectView(req: Request, res: Response) {
    const slug = req.params.slug as string;
    try {
      const updated = await prisma.project.update({
        where: { slug } as any,
        data: { viewCount: { increment: 1 } },
        select: { viewCount: true },
      });
      return res.json({ success: true, data: { viewCount: updated.viewCount } });
    } catch {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Project not found' } });
    }
  },

  async getSkillCategories(_req: Request, res: Response) {
    const categories = await prisma.skillCategory.findMany({
      orderBy: { order: 'asc' },
      include: {
        skills: { orderBy: { order: 'asc' } },
      },
    });
    return res.json({ success: true, data: categories });
  },

  async getExperience(_req: Request, res: Response) {
    const list = await prisma.experience.findMany({
      orderBy: { order: 'asc' },
    });
    return res.json({ success: true, data: list });
  },

  async getEducation(_req: Request, res: Response) {
    const list = await prisma.education.findMany({
      orderBy: { order: 'asc' },
    });
    return res.json({ success: true, data: list });
  },

  async getCertifications(_req: Request, res: Response) {
    const list = await prisma.certification.findMany({
      orderBy: { order: 'asc' },
    });
    return res.json({ success: true, data: list });
  },

  async getBlogPosts(req: Request, res: Response) {
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const pageSize = Math.min(50, Math.max(1, parseInt(req.query.pageSize as string) || 12));

    const where = { status: 'PUBLISHED' as const, deletedAt: null };
    const [total, posts] = await Promise.all([
      prisma.blogPost.count({ where }),
      prisma.blogPost.findMany({
        where,
        skip: (page - 1) * pageSize,
        take: pageSize,
        orderBy: { publishedAt: 'desc' },
        include: { coverImage: true, tags: { include: { tag: true } } },
      }),
    ]);

    return res.json({
      success: true,
      data: posts.map((post:any) => ({
        id: post.id,
        slug: post.slug,
        title: post.title,
        summary: post.summary,
        coverImageUrl: post.coverImage?.publicUrl || null,
        tags: post.tags.map((t:any) => t.tag),
        publishedAt: post.publishedAt,
      })),
      meta: { page, pageSize, total },
    });
  },

  async getBlogPostBySlug(req: Request, res: Response) {
    const slug = req.params.slug as string;
    const post = await prisma.blogPost.findFirst({
      where: { slug, status: 'PUBLISHED', deletedAt: null },
      include: { coverImage: true, tags: { include: { tag: true } } },
    }) as any;

    if (!post) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Blog post not found' } });
    }

    return res.json({
      success: true,
      data: {
        id: post.id,
        slug: post.slug,
        title: post.title,
        summary: post.summary,
        content: post.content,
        coverImageUrl: post.coverImage?.publicUrl || null,
        tags: post.tags.map((t: any) => t.tag),
        publishedAt: post.publishedAt,
        updatedAt: post.updatedAt,
      },
    });
  },

  async getTestimonials(_req: Request, res: Response) {
    const items = await prisma.testimonial.findMany({
      where: { status: 'PUBLISHED' },
      orderBy: { order: 'asc' },
      include: { avatar: true },
    });

    return res.json({
      success: true,
      data: items.map((i:any) => ({
        id: i.id,
        name: i.name,
        role: i.role,
        company: i.company,
        quote: i.quote,
        avatarUrl: i.avatar?.publicUrl || null,
      })),
    });
  },

  async getSiteSettings(_req: Request, res: Response) {
    const settings = await prisma.siteSetting.findUnique({
      where: { id: 'singleton' },
      include: { favicon: true, ogImage: true },
    });

    return res.json({
      success: true,
      data: {
        siteTitle: settings?.siteTitle || 'Pratik Kolambkar | Backend & Full-Stack SDE',
        tagline: settings?.tagline || 'Backend-Leaning Full-Stack Engineer',
        defaultTheme: settings?.defaultTheme || 'DARK',
        faviconUrl: settings?.favicon?.publicUrl || null,
        ogImageUrl: settings?.ogImage?.publicUrl || null,
      },
    });
  },

  async submitContact(req: Request, res: Response) {
    const { name, email, message, website } = req.body;

    // Honeypot bot protection: if hidden 'website' field is populated, return 200 silently
    if (website) {
      return res.json({ success: true, data: { received: true } });
    }

    if (!name || !email || !message) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Name, email, and message are required' },
      });
    }

    const saved = await prisma.contactMessage.create({
      data: { name, email, message },
    });

    return res.status(201).json({ success: true, data: { id: saved.id, received: true } });
  },
};
