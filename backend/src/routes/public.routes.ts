import { Router } from 'express';
import { publicController } from '../controller/public.controller';

export const publicRoutes = Router();

publicRoutes.get('/profile', publicController.getProfile);
publicRoutes.get('/social-links', publicController.getSocialLinks);

publicRoutes.get('/projects', publicController.getProjects);
publicRoutes.get('/projects/:slug', publicController.getProjectBySlug);
publicRoutes.post('/projects/:slug/view', publicController.incrementProjectView);

publicRoutes.get('/skill-categories', publicController.getSkillCategories);
publicRoutes.get('/experience', publicController.getExperience);
publicRoutes.get('/education', publicController.getEducation);
publicRoutes.get('/certifications', publicController.getCertifications);

publicRoutes.get('/blog-posts', publicController.getBlogPosts);
publicRoutes.get('/blog-posts/:slug', publicController.getBlogPostBySlug);

publicRoutes.get('/testimonials', publicController.getTestimonials);
publicRoutes.get('/site-settings', publicController.getSiteSettings);

publicRoutes.post('/contact', publicController.submitContact);
