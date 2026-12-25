import { useQuery } from '@tanstack/react-query';
import { fetchPublic } from '../lib/api';
import type {
  BlogPostDTO,
  BlogPostDetailDTO,
  CertificationDTO,
  EducationDTO,
  ExperienceDTO,
  ProfileDTO,
  ProjectDTO,
  ProjectDetailDTO,
  SiteSettingsDTO,
  SkillCategoryDTO,
  TestimonialDTO,
} from '../../../backend/src/shared/types';

export const useProfile = () =>
  useQuery({ queryKey: ['profile'], queryFn: () => fetchPublic<ProfileDTO>('/profile') });

export const useSiteSettings = () =>
  useQuery({
    queryKey: ['site-settings'],
    queryFn: () => fetchPublic<SiteSettingsDTO>('/site-settings'),
    staleTime: 5 * 60_000,
  });

export const useProjects = (params?: { search?: string; tag?: string }) => {
  const query = new URLSearchParams({ pageSize: '50' });
  if (params?.search) query.set('search', params.search);
  if (params?.tag) query.set('tag', params.tag);
  return useQuery({
    queryKey: ['projects', params?.search ?? '', params?.tag ?? ''],
    queryFn: () => fetchPublic<ProjectDTO[]>(`/projects?${query.toString()}`),
  });
};

export const useProject = (slug: string | undefined) =>
  useQuery({
    queryKey: ['project', slug],
    queryFn: () => fetchPublic<ProjectDetailDTO>(`/projects/${encodeURIComponent(slug ?? '')}`),
    enabled: !!slug,
    retry: false,
  });

export const useSkillCategories = () =>
  useQuery({
    queryKey: ['skill-categories'],
    queryFn: () => fetchPublic<SkillCategoryDTO[]>('/skill-categories'),
  });

export const useExperience = () =>
  useQuery({
    queryKey: ['experience'],
    queryFn: () => fetchPublic<ExperienceDTO[]>('/experience'),
  });

export const useEducation = () =>
  useQuery({
    queryKey: ['education'],
    queryFn: () => fetchPublic<EducationDTO[]>('/education'),
  });

export const useCertifications = () =>
  useQuery({
    queryKey: ['certifications'],
    queryFn: () => fetchPublic<CertificationDTO[]>('/certifications'),
  });

export const useTestimonials = () =>
  useQuery({
    queryKey: ['testimonials'],
    queryFn: () => fetchPublic<TestimonialDTO[]>('/testimonials'),
  });

export const useBlogPosts = (options: { enabled?: boolean } = {}) =>
  useQuery({
    queryKey: ['blog-posts'],
    queryFn: () => fetchPublic<BlogPostDTO[]>('/blog-posts?pageSize=50'),
    enabled: options.enabled ?? true,
  });

export const useBlogPost = (slug: string | undefined, enabled = true) =>
  useQuery({
    queryKey: ['blog-post', slug],
    queryFn: () => fetchPublic<BlogPostDetailDTO>(`/blog-posts/${encodeURIComponent(slug ?? '')}`),
    enabled: !!slug && enabled,
    retry: false,
  });
