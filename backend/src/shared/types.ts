/** API response shapes shared by the API and the web app. */

export interface ApiSuccess<T> {
  success: true;
  data: T;
  meta?: { page: number; pageSize: number; total: number };
  warning?: string | null;
}

export interface ApiFailure {
  success: false;
  error: {
    code: string;
    message: string;
    details?: { path: string; message: string }[];
  };
}

export type ApiResponse<T> = ApiSuccess<T> | ApiFailure;

export interface TagDTO {
  id: string;
  name: string;
  slug: string;
}

export interface SocialLinkDTO {
  id: string;
  platform: string;
  url: string;
  label: string | null;
  order: number;
}

export interface ProfileDTO {
  fullName: string;
  headline: string;
  shortBio: string;
  longBio: string;
  location: string;
  email: string;
  status: 'OPEN_TO_WORK' | 'NOT_LOOKING' | 'EMPLOYED';
  avatarUrl: string | null;
  resumeUrl: string | null;
  socialLinks: SocialLinkDTO[];
  /** Admin response only; never present on the public endpoint. */
  phone?: string | null;
}

export interface ProjectImageDTO {
  id: string;
  url: string;
  altText: string;
  order: number;
}

export interface ProjectDTO {
  id: string;
  slug: string;
  title: string;
  summary: string;
  coverImageUrl: string | null;
  tags: TagDTO[];
  featured: boolean;
  liveUrl: string | null;
  githubUrl: string | null;
  viewCount: number;
  updatedAt: string;
}

export interface ProjectDetailDTO extends ProjectDTO {
  problem: string;
  approach: string;
  stack: string;
  challenges: string;
  outcome: string;
  images: ProjectImageDTO[];
  createdAt: string;
  status?: 'DRAFT' | 'PUBLISHED';
  order?: number;
}

export interface SkillDTO {
  id: string;
  name: string;
  iconSlug: string | null;
  proficiency: number | null;
  order: number;
}

export interface SkillCategoryDTO {
  id: string;
  name: string;
  order: number;
  skills: SkillDTO[];
}

export interface ExperienceDTO {
  id: string;
  organization: string;
  role: string;
  startDate: string;
  endDate: string | null;
  isCurrent: boolean;
  bullets: string[];
  order: number;
}

export interface EducationDTO {
  id: string;
  institution: string;
  degree: string;
  startYear: number;
  endYear: number | null;
  detail: string | null;
  order: number;
}

export interface CertificationDTO {
  id: string;
  name: string;
  issuer: string;
  year: number;
  credentialUrl: string | null;
  detail: string | null;
  order: number;
}

export interface BlogPostDTO {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  coverImageUrl: string | null;
  tags: TagDTO[];
  readingTimeMinutes: number;
  publishedAt: string | null;
  status?: 'DRAFT' | 'PUBLISHED';
  updatedAt?: string;
}

export interface BlogPostDetailDTO extends BlogPostDTO {
  contentHtml: string;
  contentText?: string;
}

export interface TestimonialDTO {
  id: string;
  authorName: string;
  authorRole: string | null;
  quote: string;
  avatarUrl: string | null;
}

export interface SiteSettingsDTO {
  siteTitle: string;
  tagline: string;
  accentColor: string;
  defaultTheme: 'DARK' | 'LIGHT';
  sectionVisibility: { blog: boolean; testimonials: boolean };
  sectionOrder: string[];
  navLinks: { label: string; href: string; order: number }[];
  footerText: string;
  seoDefaults: {
    metaTitleSuffix: string;
    metaDescription: string;
    ogImageUrl: string;
  };
  faviconUrl: string | null;
  ogImageUrl: string | null;
}

export interface ContactMessageDTO {
  id: string;
  name: string;
  email: string;
  message: string;
  isRead: boolean;
  emailStatus: 'PENDING' | 'SENT' | 'FAILED';
  createdAt: string;
  updatedAt: string;
}

export interface DashboardDTO {
  counts: {
    projects: number;
    blogPosts: number;
    unreadMessages: number;
    mediaFiles: number;
  };
  recentMessages: { id: string; name: string; email: string; message: string; createdAt: string; isRead: boolean }[];
  recentAuditEntries: { id: string; action: string; entityId: string | null; createdAt: string }[];
  topViewedProjects: { slug: string; title: string; viewCount: number }[];
}

export interface AuditEntryDTO {
  id: string;
  adminUserId: string;
  action: string;
  entityType: string | null;
  entityId: string | null;
  ipAddress: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}

export interface AdminProjectDTO extends ProjectDetailDTO {
  coverImageUrl: string | null;
  tags: TagDTO[];
  status: 'DRAFT' | 'PUBLISHED';
}

export interface AdminBlogPostDTO extends BlogPostDTO {
  content: string;
}

export interface MediaDTO {
  id: string;
  url: string;
  altText: string;
  mimeType: string;
  sizeBytes: number;
  type: 'IMAGE' | 'PDF';
  createdAt: string;
}

export interface AuthSessionDTO {
  accessToken: string;
  csrfToken: string;
  expiresIn: number;
  user?: { id: string; email: string };
}
