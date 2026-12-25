import type { Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { generateRefreshToken, sha256, signAccessToken, signGateToken, newCsrfToken } from '../lib/tokens';
import { clearSessionCookies, setSessionCookies } from '../lib/cookies';
import { SESSION } from '../shared/constants';

export interface SessionResponse {
  accessToken: string;
  csrfToken: string;
  expiresIn: number;
  user: { id: string; email: string };
}

interface AdminLike {
  id: string;
  email: string;
}

/** Create a fresh refresh-token family and issue access, CSRF and gate tokens. */
export async function createSession(
  admin: AdminLike,
  res: Response,
  options: { absoluteExpiresAt?: Date } = {},
): Promise<SessionResponse> {
  const family = generateRefreshToken().token.slice(0, 24) + sha256(`${admin.id}:${Date.now()}`).slice(0, 8);
  const { token: refreshToken, tokenHash } = generateRefreshToken();
  const expiresAt = options.absoluteExpiresAt ?? new Date(Date.now() + SESSION.refreshMs);

  await prisma.refreshToken.create({
    data: { tokenHash, family, adminUserId: admin.id, expiresAt },
  });

  const csrfToken = newCsrfToken();
  const accessToken = signAccessToken({
    userId: admin.id,
    email: admin.email,
    sid: family,
    csrfToken,
  });
  const gateToken = signGateToken(admin.id, family);

  setSessionCookies(res, { refreshToken, gateToken });

  return {
    accessToken,
    csrfToken,
    expiresIn: SESSION.accessSeconds,
    user: { id: admin.id, email: admin.email },
  };
}

/** Rotate within the same family; successor inherits the original absolute expiry. */
export async function rotateSession(
  tokenRowId: string,
  admin: AdminLike,
  family: string,
  expiresAt: Date,
  res: Response,
): Promise<SessionResponse> {
  const { token: refreshToken, tokenHash } = generateRefreshToken();
  await prisma.refreshToken.create({
    data: { tokenHash, family, adminUserId: admin.id, expiresAt },
  });

  const csrfToken = newCsrfToken();
  const accessToken = signAccessToken({
    userId: admin.id,
    email: admin.email,
    sid: family,
    csrfToken,
  });
  const gateToken = signGateToken(admin.id, family);
  setSessionCookies(res, { refreshToken, gateToken });

  return {
    accessToken,
    csrfToken,
    expiresIn: SESSION.accessSeconds,
    user: { id: admin.id, email: admin.email },
  };
}

export async function revokeFamily(family: string): Promise<number> {
  const result = await prisma.refreshToken.updateMany({
    where: { family, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  return result.count;
}

export async function revokeAllForUser(adminUserId: string): Promise<number> {
  const result = await prisma.refreshToken.updateMany({
    where: { adminUserId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  return result.count;
}

export function clearCookies(res: Response) {
  clearSessionCookies(res);
}
