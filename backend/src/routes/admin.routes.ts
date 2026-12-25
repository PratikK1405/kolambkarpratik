import { Router } from 'express';
import { requireAuth, requireCsrf } from '../middleware/auth';
import { adminWriteLimiter } from '../middleware/rateLimit';
import { blogAdmin, crud, crudConfigs, projectAdmin } from '../controllers/admin.content.controller';
import { systemController } from '../controllers/admin.system.controller';

export const adminRoutes = Router();

// Every admin route authenticates independently of the web shell gate.
adminRoutes.use(requireAuth);
adminRoutes.use(adminWriteLimiter);
adminRoutes.use(requireCsrf);

adminRoutes.get('/dashboard', systemController.dashboard);

adminRoutes.get('/profile', systemController.getProfile);
adminRoutes.put('/profile', systemController.updateProfile);

adminRoutes.get('/site-settings', systemController.getSettings);
adminRoutes.put('/site-settings', systemController.updateSettings);

// Projects
adminRoutes.get('/projects', projectAdmin.list);
adminRoutes.post('/projects', projectAdmin.create);
adminRoutes.post('/projects/reorder', projectAdmin.reorder);
adminRoutes.get('/projects/:id', projectAdmin.get);
adminRoutes.put('/projects/:id', projectAdmin.update);
adminRoutes.delete('/projects/:id', projectAdmin.remove);
adminRoutes.get('/projects/:id/revisions', projectAdmin.revisions);
adminRoutes.post('/projects/:id/revisions/:revisionId/restore', projectAdmin.restoreRevision);

// Blog posts
adminRoutes.get('/blog-posts', blogAdmin.list);
adminRoutes.post('/blog-posts', blogAdmin.create);
adminRoutes.get('/blog-posts/:id', blogAdmin.get);
adminRoutes.put('/blog-posts/:id', blogAdmin.update);
adminRoutes.delete('/blog-posts/:id', blogAdmin.remove);
adminRoutes.get('/blog-posts/:id/revisions', blogAdmin.revisions);
adminRoutes.post('/blog-posts/:id/revisions/:revisionId/restore', blogAdmin.restoreRevision);

// Contact inbox
adminRoutes.get('/contact-messages', systemController.listMessages);
adminRoutes.put('/contact-messages/:id', systemController.updateMessage);
adminRoutes.delete('/contact-messages/:id', systemController.deleteMessage);
adminRoutes.post('/contact-messages/:id/reply', systemController.replyMessage);

// Media library (URL-referenced assets; binary upload awaits the storage decision)
adminRoutes.get('/media', systemController.listMedia);
adminRoutes.post('/media', systemController.createMedia);
adminRoutes.put('/media/:id', systemController.updateMedia);
adminRoutes.delete('/media/:id', systemController.deleteMedia);

// Audit log (read-only)
adminRoutes.get('/audit-log', systemController.auditLog);

// Backup export / import
adminRoutes.get('/backup/export', systemController.exportBackup);
adminRoutes.post('/backup/import', systemController.importBackup);

// Generic CRUD resources: experience, education, certifications, skill-categories,
// skills, social-links, testimonials, tags.
for (const name of Object.keys(crudConfigs)) {
  adminRoutes.get(`/${name}`, crud.list(name));
  adminRoutes.post(`/${name}`, crud.create(name));
  adminRoutes.put(`/${name}/:id`, crud.update(name));
  adminRoutes.delete(`/${name}/:id`, crud.remove(name));
  adminRoutes.post(`/${name}/reorder`, crud.reorder(name));
}
