import { Request, Response } from 'express';
import { OAuth2Client } from 'google-auth-library';
import { prisma } from '../lib/prisma';
import {
  verifyPassword,
  signAccessToken,
  generateRefreshToken,
  hashToken,
  generateCsrfToken,
} from '../lib/crypto';
import { sendOtpEmail } from '../lib/email';
import { AuthRequest } from '../middleware/auth.middleware';

const REFRESH_EXPIRES_DAYS = 30;

async function issueAuthSession(admin: { id: string; email: string }, res: Response) {
  const accessToken = signAccessToken({ sub: admin.id, email: admin.email });
  const { token: rawRefreshToken, tokenHash } = generateRefreshToken();
  const expiresAt = new Date(Date.now() + REFRESH_EXPIRES_DAYS * 24 * 60 * 60 * 1000);

  await prisma.refreshToken.create({
    data: {
      tokenHash,
      adminUserId: admin.id,
      expiresAt,
    },
  });

  const csrfToken = generateCsrfToken();
  const isProd = process.env.NODE_ENV === 'production';

  res.cookie('refreshToken', rawRefreshToken, {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    expires: expiresAt,
    path: '/api/v1/auth',
  });

  res.cookie('csrfToken', csrfToken, {
    httpOnly: false,
    secure: isProd,
    sameSite: 'lax',
    expires: expiresAt,
  });

  return { accessToken, expiresIn: 900, user: { id: admin.id, email: admin.email } };
}

export const authController = {
  // 1. Password login (fallback)
  async login(req: Request, res: Response) {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Email and password are required' },
      });
    }

    const admin = await prisma.adminUser.findUnique({ where: { email: email.toLowerCase().trim() } });
    if (!admin || !admin.passwordHash) {
      return res.status(401).json({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Invalid email or password' },
      });
    }

    // Check account lockout
    if (admin.lockedUntil && admin.lockedUntil > new Date()) {
      return res.status(429).json({
        success: false,
        error: { code: 'RATE_LIMITED', message: 'Account locked due to failed attempts. Try later.' },
      });
    }

    const isValid = await verifyPassword(admin.passwordHash, password);
    if (!isValid) {
      const attempts = admin.failedLoginAttempts + 1;
      const lockedUntil = attempts >= 5 ? new Date(Date.now() + 15 * 60 * 1000) : null;
      await prisma.adminUser.update({
        where: { id: admin.id } as any,
        data: { failedLoginAttempts: attempts, lockedUntil },
      });

      return res.status(401).json({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Invalid email or password' },
      });
    }

    await prisma.adminUser.update({
      where: { id: admin.id } as any,
      data: { failedLoginAttempts: 0, lockedUntil: null },
    });

    const sessionData = await issueAuthSession(admin, res);
    return res.json({ success: true, data: sessionData });
  },

  // 2. Send Email OTP (Passwordless authentication)
  async sendOtp(req: Request, res: Response) {
    const { email } = req.body;
    if (!email || typeof email !== 'string') {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Valid email address is required' },
      });
    }

    const cleanEmail = email.trim().toLowerCase();
    const admin = await prisma.adminUser.findUnique({ where: { email: cleanEmail } });

    if (!admin) {
      return res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: 'This email is not authorized for admin access' },
      });
    }

    // Check rate limit: 1 OTP per 30 seconds
    const recentOtp = await prisma.emailOtp.findFirst({
      where: {
        adminUserId: admin.id,
        createdAt: { gt: new Date(Date.now() - 30 * 1000) },
      },
    });

    if (recentOtp) {
      return res.status(429).json({
        success: false,
        error: { code: 'RATE_LIMITED', message: 'Please wait 30 seconds before requesting another code' },
      });
    }

    // Generate random 6-digit number
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    const codeHash = hashToken(code);

    // Invalidate prior unconsumed OTPs
    await prisma.emailOtp.updateMany({
      where: { adminUserId: admin.id, consumedAt: null },
      data: { consumedAt: new Date() },
    });

    // Save new OTP valid for 10 minutes
    await prisma.emailOtp.create({
      data: {
        adminUserId: admin.id,
        codeHash,
        expiresAt: new Date(Date.now() + 10 * 60 * 1000),
      },
    });

    // Send email or log to dev console
    await sendOtpEmail({ to: admin.email, code, expiresInMinutes: 10 });

    const isDev = process.env.NODE_ENV !== 'production';
    return res.json({
      success: true,
      data: {
        message: `Verification code sent to ${admin.email}`,
        ...(isDev ? { devOtp: code } : {}),
      },
    });
  },

  // 3. Verify Email OTP & Issue Session
  async verifyOtp(req: Request, res: Response) {
    const { email, code } = req.body;
    if (!email || !code) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Email and 6-digit code are required' },
      });
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanCode = code.toString().trim();

    const admin = await prisma.adminUser.findUnique({ where: { email: cleanEmail } });
    if (!admin) {
      return res.status(401).json({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Invalid or expired verification code' },
      });
    }

    const codeHash = hashToken(cleanCode);
    const validOtp = await prisma.emailOtp.findFirst({
      where: {
        adminUserId: admin.id,
        codeHash,
        consumedAt: null,
        expiresAt: { gt: new Date() },
      },
    });

    if (!validOtp) {
      return res.status(401).json({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Invalid or expired verification code' },
      });
    }

    // Mark OTP as consumed
    await prisma.emailOtp.update({
      where: { id: validOtp.id } as any,
      data: { consumedAt: new Date() },
    });

    // Reset failed counter
    await prisma.adminUser.update({
      where: { id: admin.id } as any,
      data: { failedLoginAttempts: 0, lockedUntil: null },
    });

    const sessionData = await issueAuthSession(admin, res);
    return res.json({ success: true, data: sessionData });
  },

  // 4. Google OAuth 2.0: Generate Authorization URL (Redirect flow)
  async getGoogleAuthUrl(_req: Request, res: Response) {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    const redirectUri = process.env.GOOGLE_CALLBACK_URL || 'http://localhost:5000/api/v1/auth/google/callback';

    if (!clientId || clientId.includes('your-client-id') || clientId.includes('placeholder')) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'CONFIG_ERROR',
          message: 'GOOGLE_CLIENT_ID is not configured in backend/.env',
        },
      });
    }

    const client = new OAuth2Client(clientId, process.env.GOOGLE_CLIENT_SECRET, redirectUri);
    const url = client.generateAuthUrl({
      access_type: 'offline',
      scope: ['https://www.googleapis.com/auth/userinfo.profile', 'https://www.googleapis.com/auth/userinfo.email'],
      prompt: 'consent',
    });

    return res.json({ success: true, data: { url } });
  },

  // 5. Google OAuth 2.0: Callback Handler (Redirect flow)
  async googleCallback(req: Request, res: Response) {
    const { code, error } = req.query;
    const frontendBase = process.env.FRONTEND_URL || 'http://localhost:5173';

    if (error || !code) {
      const errCode = (error as string) || 'AUTH_CANCELLED';
      return res.redirect(`${frontendBase}/admin/login?error=${encodeURIComponent(errCode)}`);
    }

    try {
      const clientId = process.env.GOOGLE_CLIENT_ID;
      const redirectUri = process.env.GOOGLE_CALLBACK_URL || 'http://localhost:5000/api/v1/auth/google/callback';
      const client = new OAuth2Client(clientId, process.env.GOOGLE_CLIENT_SECRET, redirectUri);

      const { tokens } = await client.getToken(code as string);
      client.setCredentials(tokens);

      let email: string | undefined;
      let googleSub: string | undefined;

      if (tokens.id_token) {
        const ticket: any = await client.verifyIdToken({
          idToken: tokens.id_token,
          audience: clientId as string,
        } as any);
        const payload = ticket?.getPayload ? ticket.getPayload() : ticket;
        email = payload?.email?.toLowerCase();
        googleSub = payload?.sub;
      }

      if (!email) {
        return res.redirect(`${frontendBase}/admin/login?error=EMAIL_UNVERIFIED`);
      }

      const admin = await prisma.adminUser.findUnique({ where: { email } });
      if (!admin) {
        return res.redirect(`${frontendBase}/admin/login?error=FORBIDDEN_USER`);
      }

      if (googleSub && (!admin.googleId || admin.googleId !== googleSub)) {
        await prisma.adminUser.update({
          where: { id: admin.id } as any,
          data: { googleId: googleSub },
        });
      }

      const sessionData = await issueAuthSession(admin, res);
      return res.redirect(`${frontendBase}/admin?token=${encodeURIComponent(sessionData.accessToken)}`);
    } catch (err: any) {
      return res.redirect(`${frontendBase}/admin/login?error=${encodeURIComponent(err.message || 'GOOGLE_AUTH_FAILED')}`);
    }
  },

  // 6. Google OAuth 2.0: Verify ID Token (Popup / One-Tap / SDK flow)
  async googleLogin(req: Request, res: Response) {
    const { credential } = req.body;
    if (!credential) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Google credential token is required' },
      });
    }

    try {
      let email: string | undefined;
      let googleSub: string | undefined;

      const clientId = process.env.GOOGLE_CLIENT_ID;
      const isPlaceholder = !clientId || clientId.includes('your-client-id') || clientId.includes('placeholder');

      if (!isPlaceholder && clientId) {
        const client = new OAuth2Client(clientId);
        const ticket: any = await client.verifyIdToken({
          idToken: credential,
          audience: clientId as string,
        } as any);
        const payload = ticket?.getPayload ? ticket.getPayload() : ticket;
        if (!payload || !payload.email || !payload.email_verified) {
          return res.status(401).json({
            success: false,
            error: { code: 'UNAUTHORIZED', message: 'Google email is not verified' },
          });
        }
        email = payload.email.toLowerCase();
        googleSub = payload.sub;
      } else {
        // Fallback for development decoding
        const parts = credential.split('.');
        if (parts.length === 3 && parts[1]) {
          const payload = JSON.parse(Buffer.from(parts[1], 'base64').toString('utf8'));
          if (payload.email) {
            email = payload.email.toLowerCase();
            googleSub = payload.sub;
          }
        }
      }

      if (!email) {
        return res.status(401).json({
          success: false,
          error: { code: 'UNAUTHORIZED', message: 'Could not resolve verified email from Google credential' },
        });
      }

      const admin = await prisma.adminUser.findUnique({ where: { email } });
      if (!admin) {
        return res.status(403).json({
          success: false,
          error: {
            code: 'FORBIDDEN',
            message: `Account ${email} is not authorized for administrator access.`,
          },
        });
      }

      // Link googleId if not linked yet
      if (googleSub && (!admin.googleId || admin.googleId !== googleSub)) {
        await prisma.adminUser.update({
          where: { id: admin.id } as any,
          data: { googleId: googleSub },
        });
      }

      const sessionData = await issueAuthSession(admin, res);
      return res.json({ success: true, data: sessionData });
    } catch (err: any) {
      return res.status(401).json({
        success: false,
        error: { code: 'UNAUTHORIZED', message: err?.message || 'Google token validation failed' },
      });
    }
  },

  // 7. Refresh token session
  async refresh(req: Request, res: Response) {
    const rawToken = req.cookies?.refreshToken;
    if (!rawToken) {
      return res.status(401).json({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Refresh token cookie missing' },
      });
    }

    const tokenHash = hashToken(rawToken);
    const storedToken = await prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: { adminUser: true },
    });

    if (!storedToken || storedToken.revokedAt) {
      if (storedToken?.adminUserId) {
        await prisma.refreshToken.updateMany({
          where: { adminUserId: storedToken.adminUserId },
          data: { revokedAt: new Date() },
        });
      }
      res.clearCookie('refreshToken', { path: '/api/v1/auth' });
      res.clearCookie('csrfToken');
      return res.status(401).json({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Invalid or replayed refresh token' },
      });
    }

    if (storedToken.expiresAt < new Date()) {
      return res.status(401).json({
        success: false,
        error: { code: 'TOKEN_EXPIRED', message: 'Refresh token expired' },
      });
    }

    // Revoke old token and rotate
    await prisma.refreshToken.update({
      where: { id: storedToken.id } as any,
      data: { revokedAt: new Date() },
    });

    const sessionData = await issueAuthSession(storedToken.adminUser, res);
    return res.json({ success: true, data: sessionData });
  },

  // 8. Logout
  async logout(req: Request, res: Response) {
    const rawToken = req.cookies?.refreshToken;
    if (rawToken) {
      const tokenHash = hashToken(rawToken);
      await prisma.refreshToken
        .update({
          where: { tokenHash },
          data: { revokedAt: new Date() },
        })
        .catch(() => {});
    }

    res.clearCookie('refreshToken', { path: '/api/v1/auth' });
    res.clearCookie('csrfToken');
    return res.json({ success: true, data: null });
  },

  // 9. Profile check (me)
  async me(req: AuthRequest, res: Response) {
    if (!req.user) {
      return res.status(401).json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Not logged in' } });
    }

    const admin = await prisma.adminUser.findUnique({
      where: { id: req.user.id } as any,
      select: { id: true, email: true, createdAt: true, googleId: true },
    });

    if (!admin) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'User not found' } });
    }

    return res.json({ success: true, data: admin });
  },
};
