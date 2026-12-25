import { Router } from 'express';
import { authController } from '../controllers/auth.controller';
import { requireAuth, requireCsrf } from '../middleware/auth';
import { requireCookieOrigin } from '../middleware/guards';
import { loginLimiter, refreshLimiter } from '../middleware/rateLimit';

export const authRoutes = Router();

authRoutes.post('/login', loginLimiter, authController.login);
authRoutes.post('/refresh', refreshLimiter, requireCookieOrigin, authController.refresh);
authRoutes.post('/logout', requireCookieOrigin, authController.logout);
authRoutes.post('/logout-all', requireAuth, requireCsrf, authController.logoutAll);
authRoutes.get('/me', requireAuth, authController.me);
authRoutes.post('/change-password', requireAuth, requireCsrf, authController.changePassword);
