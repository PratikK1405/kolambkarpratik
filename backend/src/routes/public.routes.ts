import { Router } from 'express';
import { publicController } from '../controllers/public.controller';
import { contactLimiter, publicReadLimiter, viewLimiter } from '../middleware/rateLimit';

export const publicRoutes = Router();

publicRoutes.get('/health', publicController.health);
publicRoutes.get('/profile', publicReadLimiter, publicController.getProfile);
publicRoutes.get('/social-links', publicReadLimiter, publicController.getSocialLinks);

publicRoutes.get('/projects', publicReadLimiter, publicController.getProjects);
publicRoutes.get('/projects/:slug', publicReadLimiter, publicController.getProjectBySlug);
publicRoutes.post('/projects/:slug/view', viewLimiter, publicController.incrementProjectView);

publicRoutes.get('/skill-categories', publicReadLimiter, publicController.getSkillCategories);
publicRoutes.get('/experience', publicReadLimiter, publicController.getExperience);
publicRoutes.get('/education', publicReadLimiter, publicController.getEducation);
publicRoutes.get('/certifications', publicReadLimiter, publicController.getCertifications);

publicRoutes.get('/blog-posts', publicReadLimiter, publicController.getBlogPosts);
publicRoutes.get('/blog-posts/:slug', publicReadLimiter, publicController.getBlogPostBySlug);

publicRoutes.get('/testimonials', publicReadLimiter, publicController.getTestimonials);
publicRoutes.get('/site-settings', publicReadLimiter, publicController.getSiteSettings);

publicRoutes.post('/contact', contactLimiter, publicController.submitContact);
