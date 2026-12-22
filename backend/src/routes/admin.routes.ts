import { Router } from 'express';
import { adminController } from '../controller/admin.controller';
import { requireAuth, requireCsrf } from '../middleware/auth.middleware';

export const adminRoutes = Router();

// Apply Auth and CSRF protection to all admin endpoints
adminRoutes.use(requireAuth);
adminRoutes.use(requireCsrf);

adminRoutes.get('/dashboard', adminController.getDashboard);
adminRoutes.put('/profile', adminController.updateProfile);

adminRoutes.get('/projects', adminController.listProjects);
adminRoutes.post('/projects', adminController.createProject);
adminRoutes.put('/projects/:id', adminController.updateProject);
adminRoutes.delete('/projects/:id', adminController.deleteProject);

adminRoutes.get('/messages', adminController.listMessages);
adminRoutes.patch('/messages/:id/read', adminController.markMessageRead);
