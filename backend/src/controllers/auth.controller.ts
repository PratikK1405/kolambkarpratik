import type { Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { ApiError, h, ok, parseWith } from '../lib/http';
import { DUMMY_HASH, hashPassword, verifyPassword } from '../lib/password';
import { generateRefreshToken, sha256 } from '../lib/tokens';
import { clearSessionCookies } from '../lib/cookies';
import { changePasswordSchema, loginSchema } from '../shared/schemas';
import { ERROR_CODES, SESSION } from '../shared/constants';
import { isLocked, lockoutMs, LOCK_THRESHOLD } from '../services/lockout';
import { createSession, revokeAllForUser, revokeFamily, rotateSession } from '../services/session';
import { requestIp, writeAudit } from '../services/audit';
import { sendSecurityNotification } from '../services/email';
import { logger } from '../lib/logger';
import type { AuthRequest } from '../types/express';

const INVALID_CREDENTIALS = 'Invalid email or password';

async function recordFailure(admin: { id: string; failedLoginAttempts: number; lockedUntil: Date | null }) {
  if (isLocked(admin.lockedUntil)) return null;
  const attempts = admin.failedLoginAttempts + 1;
  const lockedUntil =
    attempts >= LOCK_THRESHOLD ? new Date(Date.now() + lockoutMs(attempts)) : null;
  await prisma.adminUser.update({
    where: { id: admin.id },
    data: { failedLoginAttempts: attempts, lockedUntil },
  });
  if (lockedUntil) {
    logger.warn({ userId: admin.id, attempts, lockedUntil }, 'auth.account.locked');
    await writeAudit({
      adminUserId: admin.id,
      action: 'auth.account.locked',
      entityType: 'AdminUser',
      entityId: admin.id,
      metadata: { attempts, lockedUntil: lockedUntil.toISOString() },
    });
    void sendSecurityNotification({
      event: 'Account locked',
      detail: `The admin account was locked until ${lockedUntil.toISOString()} after ${attempts} failed login attempts.`,
    });
  }
  return attempts;
}

export const authController = {
  login: h(async (req: Request, res: Response) => {
    const input = parseWith(loginSchema, req.body);
    const admin = await prisma.adminUser.findUnique({ where: { email: input.email } });

    // Always run exactly one Argon2 verification to keep timing uniform.
    const hash = admin?.passwordHash ?? (await DUMMY_HASH);
    const passwordOk = await verifyPassword(hash, input.password);
    const locked = admin ? isLocked(admin.lockedUntil) : false;

    if (!admin || locked || !passwordOk) {
      if (admin && !locked) await recordFailure(admin);
      logger.warn({ ip: req.ip, emailHash: sha256(input.email) }, 'auth.login.failed');
      throw new ApiError(401, ERROR_CODES.INVALID_CREDENTIALS, INVALID_CREDENTIALS);
    }

    await prisma.adminUser.update({
      where: { id: admin.id },
      data: { failedLoginAttempts: 0, lockedUntil: null },
    });

    const session = await createSession(admin, res);
    logger.info({ userId: admin.id, ip: req.ip }, 'auth.login.success');
    await writeAudit({
      adminUserId: admin.id,
      action: 'auth.login.success',
      entityType: 'AdminUser',
      entityId: admin.id,
      ipAddress: requestIp(req),
    });
    return ok(res, session);
  }),

  refresh: h(async (req: Request, res: Response) => {
    const rawToken = req.cookies?.['refreshToken'];
    if (!rawToken || typeof rawToken !== 'string') {
      clearSessionCookies(res);
      throw new ApiError(401, ERROR_CODES.UNAUTHORIZED, 'Session expired');
    }

    const tokenRow = await prisma.refreshToken.findUnique({
      where: { tokenHash: sha256(rawToken) },
      include: { adminUser: true },
    });

    if (!tokenRow) {
      clearSessionCookies(res);
      throw new ApiError(401, ERROR_CODES.UNAUTHORIZED, 'Session expired');
    }

    if (tokenRow.revokedAt) {
      const ageMs = Date.now() - tokenRow.revokedAt.getTime();
      if (ageMs <= SESSION.reuseGraceMs) {
        // Multi-tab rotation race: do not clear shared cookies or revoke the family.
        logger.debug({ sid: tokenRow.family }, 'auth.refresh.race');
        throw new ApiError(409, ERROR_CODES.CONFLICT, 'Refresh already in progress');
      }
      await revokeFamily(tokenRow.family);
      clearSessionCookies(res);
      logger.error({ userId: tokenRow.adminUserId, sid: tokenRow.family }, 'auth.refresh.replay_detected');
      await writeAudit({
        adminUserId: tokenRow.adminUserId,
        action: 'auth.refresh.replay_detected',
        entityType: 'RefreshToken',
        entityId: tokenRow.id,
        ipAddress: requestIp(req),
      });
      void sendSecurityNotification({
        event: 'Refresh token replay detected',
        detail: 'An already-rotated refresh token was used. All sessions in that family were revoked.',
      });
      throw new ApiError(401, ERROR_CODES.UNAUTHORIZED, 'Session expired');
    }

    if (tokenRow.expiresAt.getTime() <= Date.now()) {
      await revokeFamily(tokenRow.family);
      clearSessionCookies(res);
      throw new ApiError(401, ERROR_CODES.TOKEN_EXPIRED, 'Session expired');
    }

    // Compare-and-set: only one concurrent request wins the rotation.
    const consumed = await prisma.refreshToken.updateMany({
      where: { id: tokenRow.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (consumed.count === 0) {
      logger.debug({ sid: tokenRow.family }, 'auth.refresh.race');
      throw new ApiError(409, ERROR_CODES.CONFLICT, 'Refresh already in progress');
    }

    const session = await rotateSession(
      tokenRow.id,
      tokenRow.adminUser,
      tokenRow.family,
      tokenRow.expiresAt,
      res,
    );
    logger.debug({ userId: tokenRow.adminUserId, sid: tokenRow.family }, 'auth.refresh.success');
    return ok(res, session);
  }),

  logout: h(async (req: Request, res: Response) => {
    const rawToken = req.cookies?.['refreshToken'];
    if (rawToken && typeof rawToken === 'string') {
      const tokenRow = await prisma.refreshToken.findUnique({
        where: { tokenHash: sha256(rawToken) },
      });
      if (tokenRow) {
        await revokeFamily(tokenRow.family);
        await writeAudit({
          adminUserId: tokenRow.adminUserId,
          action: 'auth.logout',
          entityType: 'RefreshToken',
          entityId: tokenRow.id,
          ipAddress: requestIp(req),
        });
      }
    }
    clearSessionCookies(res);
    return ok(res, null);
  }),

  logoutAll: h(async (req: AuthRequest, res: Response) => {
    if (!req.user) throw new ApiError(401, ERROR_CODES.UNAUTHORIZED, 'Authentication required');
    const count = await revokeAllForUser(req.user.id);
    clearSessionCookies(res);
    await writeAudit({
      adminUserId: req.user.id,
      action: 'auth.logout_all',
      entityType: 'AdminUser',
      entityId: req.user.id,
      ipAddress: requestIp(req),
      metadata: { count },
    });
    return ok(res, null);
  }),

  me: h(async (req: AuthRequest, res: Response) => {
    if (!req.user) throw new ApiError(401, ERROR_CODES.UNAUTHORIZED, 'Authentication required');
    const admin = await prisma.adminUser.findUnique({
      where: { id: req.user.id },
      select: { id: true, email: true },
    });
    if (!admin) throw new ApiError(404, ERROR_CODES.NOT_FOUND, 'User not found');
    return ok(res, admin);
  }),

  changePassword: h(async (req: AuthRequest, res: Response) => {
    if (!req.user) throw new ApiError(401, ERROR_CODES.UNAUTHORIZED, 'Authentication required');
    const input = parseWith(changePasswordSchema, req.body);
    const admin = await prisma.adminUser.findUnique({ where: { id: req.user.id } });
    if (!admin) throw new ApiError(401, ERROR_CODES.UNAUTHORIZED, 'Authentication required');

    const okCurrent = await verifyPassword(admin.passwordHash, input.currentPassword);
    if (!okCurrent) {
      await recordFailure(admin);
      throw new ApiError(401, ERROR_CODES.INVALID_CREDENTIALS, INVALID_CREDENTIALS);
    }
    if (input.currentPassword === input.newPassword) {
      throw new ApiError(400, ERROR_CODES.VALIDATION_ERROR, 'New password must differ from the current password');
    }

    const passwordHash = await hashPassword(input.newPassword);
    await prisma.adminUser.update({
      where: { id: admin.id },
      data: { passwordHash, failedLoginAttempts: 0, lockedUntil: null },
    });
    await revokeAllForUser(admin.id);

    const session = await createSession(admin, res);
    await writeAudit({
      adminUserId: admin.id,
      action: 'auth.password.changed',
      entityType: 'AdminUser',
      entityId: admin.id,
      ipAddress: requestIp(req),
    });
    void sendSecurityNotification({
      event: 'Admin password changed',
      detail: 'The admin password was changed and all other sessions were signed out.',
    });
    return ok(res, session);
  }),
};

export { generateRefreshToken };
