import { Router } from 'express';
import { authController } from '../controller/auth.controller';
import { requireAuth } from '../middleware/auth.middleware';

export const authRoutes = Router();

// Password fallback
authRoutes.post('/login', authController.login);

// Email OTP flow
authRoutes.post('/otp/send', authController.sendOtp);
authRoutes.post('/otp/verify', authController.verifyOtp);

// Google OAuth 2.0 flow
authRoutes.get('/google/url', authController.getGoogleAuthUrl);
authRoutes.get('/google/callback', authController.googleCallback);
authRoutes.post('/google', authController.googleLogin);

// Session & profile
authRoutes.post('/refresh', authController.refresh);
authRoutes.post('/logout', authController.logout);
authRoutes.get('/me', requireAuth, authController.me);
