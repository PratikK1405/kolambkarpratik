import { z } from 'zod';
import { LIMITS, SLUG_PATTERN } from './constants';

/* ------------------------------------------------------------------ */
/* Primitives                                                          */
/* ------------------------------------------------------------------ */

export const cuidSchema = z.string().regex(/^c[a-z0-9]{20,40}$/, 'Invalid identifier');

export const slugSchema = z
  .string()
  .trim()
  .min(LIMITS.slugMin)
  .max(LIMITS.slugMax)
  .regex(SLUG_PATTERN, 'Use lowercase letters, numbers and single hyphens');

const HTTP_PROTOCOLS = new Set(['https:', 'http:']);

export const safeHttpUrl = z
  .string()
  .trim()
  .max(2048)
  .refine((value) => {
    try {
      return HTTP_PROTOCOLS.has(new URL(value).protocol);
    } catch {
      return false;
    }
  }, 'Must be an http(s) URL');

export const optionalSafeHttpUrl = safeHttpUrl.or(z.literal('')).default('');

export const socialUrl = z
  .string()
  .trim()
  .max(2048)
  .refine((value) => {
    try {
      const protocol = new URL(value).protocol;
      return protocol === 'https:' || protocol === 'http:' || protocol === 'mailto:';
    } catch {
      return false;
    }
  }, 'Must be an http(s) or mailto URL');

export const isoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD')
  .refine((value) => !Number.isNaN(Date.parse(value)), 'Invalid date');

export const emailSchema = z.string().trim().toLowerCase().email().max(254);

export const contentStatusEnum = z.enum(['DRAFT', 'PUBLISHED']);
export const availabilityEnum = z.enum(['OPEN_TO_WORK', 'NOT_LOOKING', 'EMPLOYED']);
export const socialPlatformEnum = z.enum([
  'GITHUB',
  'LINKEDIN',
  'TWITTER',
  'EMAIL',
  'TELEGRAM',
  'INSTAGRAM',
  'FACEBOOK',
  'OTHER',
]);
export const themeEnum = z.enum(['DARK', 'LIGHT']);

/* ------------------------------------------------------------------ */
/* Auth                                                                */
/* ------------------------------------------------------------------ */

export const loginSchema = z
  .object({
    email: emailSchema,
    password: z.string().min(1).max(LIMITS.passwordMax),
    totpCode: z.union([z.string().regex(/^\d{6}$/), z.null()]).optional(),
  })
  .strict();

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1).max(LIMITS.passwordMax),
    newPassword: z.string().min(LIMITS.passwordMin).max(LIMITS.passwordMax),
  })
  .strict();

/* ------------------------------------------------------------------ */
/* Public                                                              */
/* ------------------------------------------------------------------ */

export const paginationSchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(50).default(12),
    sort: z.enum(['newest', 'oldest', 'order']).default('order'),
    search: z.string().trim().max(LIMITS.searchMax).optional(),
    tag: z.string().trim().max(80).optional(),
  })
  .strict();

export const contactSchema = z
  .object({
    name: z.string().trim().min(1).max(LIMITS.contactNameMax),
    email: emailSchema,
    message: z
      .string()
      .trim()
      .min(LIMITS.contactMessageMin)
      .max(LIMITS.contactMessageMax),
    website: z.string().max(200).optional().default(''),
  })
  .strict();

/* ------------------------------------------------------------------ */
/* Content                                                             */
/* ------------------------------------------------------------------ */

const tagNames = z.array(z.string().trim().min(1).max(40)).max(15).default([]);
const tagIds = z.array(cuidSchema).max(15).default([]);

export const projectBaseSchema = z
  .object({
    title: z.string().trim().min(2).max(120),
    slug: slugSchema,
    summary: z.string().trim().min(10).max(300),
    problem: z.string().max(5000).default(''),
    approach: z.string().max(5000).default(''),
    stack: z.string().max(2000).default(''),
    challenges: z.string().max(5000).default(''),
    outcome: z.string().max(5000).default(''),
    liveUrl: optionalSafeHttpUrl,
    githubUrl: optionalSafeHttpUrl,
    coverMediaId: cuidSchema.nullable().optional(),
    coverImageUrl: optionalSafeHttpUrl.optional(),
    featured: z.boolean().default(false),
    status: contentStatusEnum.default('DRAFT'),
    tagIds,
    tags: tagNames.optional(),
  })
  .strict();

export const createProjectSchema = projectBaseSchema;
export const updateProjectSchema = projectBaseSchema
  .partial()
  .extend({ updatedAt: z.string().datetime() })
  .strict();

export const experienceSchema = z
  .object({
    organization: z.string().trim().min(1).max(120),
    role: z.string().trim().min(1).max(120),
    startDate: isoDateSchema,
    endDate: isoDateSchema.nullable().optional(),
    isCurrent: z.boolean().default(false),
    bullets: z.array(z.string().trim().min(1).max(600)).max(20).default([]),
  })
  .strict();
export const updateExperienceSchema = experienceSchema.partial().strict();

export const educationSchema = z
  .object({
    institution: z.string().trim().min(1).max(200),
    degree: z.string().trim().min(1).max(160),
    startYear: z.number().int().min(1950).max(2100),
    endYear: z.number().int().min(1950).max(2100).nullable().optional(),
    detail: z.string().trim().max(300).nullable().optional(),
  })
  .strict();
export const updateEducationSchema = educationSchema.partial().strict();

export const certificationSchema = z
  .object({
    name: z.string().trim().min(1).max(160),
    issuer: z.string().trim().min(1).max(120),
    year: z.number().int().min(1950).max(2100),
    credentialUrl: z.union([safeHttpUrl, z.literal(''), z.null()]).optional(),
    detail: z.string().trim().max(600).nullable().optional(),
  })
  .strict();
export const updateCertificationSchema = certificationSchema.partial().strict();

export const skillCategorySchema = z
  .object({ name: z.string().trim().min(1).max(60) })
  .strict();
export const updateSkillCategorySchema = skillCategorySchema.partial().strict();

export const skillSchema = z
  .object({
    categoryId: cuidSchema,
    name: z.string().trim().min(1).max(60),
    iconSlug: z.string().trim().max(60).optional(),
    proficiency: z.number().int().min(1).max(5).nullable().optional(),
  })
  .strict();
export const updateSkillSchema = skillSchema.partial().strict();

export const socialLinkSchema = z
  .object({
    platform: socialPlatformEnum,
    url: socialUrl,
    label: z.string().trim().max(60).nullable().optional(),
  })
  .strict();
export const updateSocialLinkSchema = socialLinkSchema.partial().strict();

export const tagSchema = z
  .object({
    name: z.string().trim().min(1).max(40),
    slug: z.string().trim().min(1).max(60).regex(SLUG_PATTERN),
  })
  .strict();

export const blogPostBaseSchema = z
  .object({
    title: z.string().trim().min(2).max(160),
    slug: slugSchema,
    excerpt: z.string().trim().min(10).max(400),
    content: z.string().min(1).max(100_000),
    coverMediaId: cuidSchema.nullable().optional(),
    coverImageUrl: optionalSafeHttpUrl.optional(),
    status: contentStatusEnum.default('DRAFT'),
    publishedAt: z.string().datetime().nullable().optional(),
    tags: tagNames.optional(),
    tagIds: tagIds.optional(),
  })
  .strict();
export const createBlogPostSchema = blogPostBaseSchema;
export const updateBlogPostSchema = blogPostBaseSchema
  .partial()
  .extend({ updatedAt: z.string().datetime() })
  .strict();

export const testimonialSchema = z
  .object({
    authorName: z.string().trim().min(1).max(120),
    authorRole: z.string().trim().max(160).nullable().optional(),
    quote: z.string().trim().min(10).max(2000),
    status: contentStatusEnum.default('DRAFT'),
    avatarUrl: optionalSafeHttpUrl.optional(),
  })
  .strict();
export const updateTestimonialSchema = testimonialSchema.partial().strict();

export const profileUpdateSchema = z
  .object({
    fullName: z.string().trim().min(2).max(120),
    headline: z.string().trim().min(2).max(160),
    shortBio: z.string().trim().min(10).max(600),
    longBio: z.string().max(20_000),
    location: z.string().trim().min(2).max(120),
    email: emailSchema,
    phone: z.string().trim().max(40).nullable().optional(),
    availability: availabilityEnum,
    avatarUrl: optionalSafeHttpUrl.optional(),
    resumeUrl: optionalSafeHttpUrl.optional(),
  })
  .strict()
  .partial();

const navLinkSchema = z
  .object({
    label: z.string().trim().min(1).max(40),
    href: z.string().trim().min(1).max(200),
    order: z.number(),
  })
  .strict();

export const siteSettingsUpdateSchema = z
  .object({
    siteTitle: z.string().trim().min(2).max(160),
    tagline: z.string().trim().min(2).max(200),
    accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Use a hex color'),
    defaultTheme: themeEnum,
    sectionVisibility: z
      .object({ blog: z.boolean(), testimonials: z.boolean() })
      .partial()
      .strict(),
    sectionOrder: z.array(z.string().trim().min(1).max(40)).max(20),
    navLinks: z.array(navLinkSchema).max(12),
    seoDefaults: z
      .object({
        metaTitleSuffix: z.string().trim().max(80),
        metaDescription: z.string().trim().max(300),
        ogImageUrl: optionalSafeHttpUrl,
      })
      .partial()
      .strict(),
    footerText: z.string().trim().max(300),
  })
  .strict()
  .partial();

export const reorderSchema = z
  .object({
    id: cuidSchema,
    beforeId: cuidSchema.nullable(),
    afterId: cuidSchema.nullable(),
  })
  .strict();

export const mediaCreateSchema = z
  .object({
    url: safeHttpUrl,
    altText: z.string().trim().max(300).optional().default(''),
    type: z.enum(['IMAGE', 'PDF']).optional(),
  })
  .strict();

export const mediaUpdateSchema = z
  .object({ altText: z.string().trim().max(300) })
  .strict();

export const contactReadSchema = z.object({ isRead: z.boolean() }).strict();

export const contactReplySchema = z
  .object({
    subject: z.string().trim().min(1).max(160),
    message: z.string().trim().min(1).max(5000),
  })
  .strict();

export const backupImportSchema = z
  .object({
    version: z.string(),
    data: z
      .object({
        profile: z.record(z.any()).nullable(),
        socialLinks: z.array(z.record(z.any())),
        projects: z.array(z.record(z.any())),
        projectTags: z.array(z.record(z.any())),
        projectImages: z.array(z.record(z.any())),
        skillCategories: z.array(z.record(z.any())),
        skills: z.array(z.record(z.any())),
        experience: z.array(z.record(z.any())),
        education: z.array(z.record(z.any())),
        certifications: z.array(z.record(z.any())),
        blogPosts: z.array(z.record(z.any())),
        blogPostTags: z.array(z.record(z.any())),
        testimonials: z.array(z.record(z.any())),
        siteSettings: z.record(z.any()).nullable(),
      })
      .partial()
      .strict(),
  })
  .strict();

/* ------------------------------------------------------------------ */
/* Inferred types                                                      */
/* ------------------------------------------------------------------ */

export type LoginInput = z.infer<typeof loginSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export type ContactInput = z.infer<typeof contactSchema>;
export type ExperienceInput = z.infer<typeof experienceSchema>;
export type EducationInput = z.infer<typeof educationSchema>;
export type CertificationInput = z.infer<typeof certificationSchema>;
export type SkillCategoryInput = z.infer<typeof skillCategorySchema>;
export type SkillInput = z.infer<typeof skillSchema>;
export type SocialLinkInput = z.infer<typeof socialLinkSchema>;
export type ProjectInput = z.infer<typeof createProjectSchema>;
export type ProjectUpdateInput = z.infer<typeof updateProjectSchema>;
export type BlogPostInput = z.infer<typeof createBlogPostSchema>;
export type BlogPostUpdateInput = z.infer<typeof updateBlogPostSchema>;
export type TestimonialInput = z.infer<typeof testimonialSchema>;
export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>;
export type SiteSettingsUpdateInput = z.infer<typeof siteSettingsUpdateSchema>;
export type PaginationInput = z.infer<typeof paginationSchema>;
export type ReorderInput = z.infer<typeof reorderSchema>;
