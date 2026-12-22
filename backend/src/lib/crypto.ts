import argon2 from 'argon2';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';

const ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || 'access-secret-fallback-minimum-32-chars-long';
const REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'refresh-secret-fallback-minimum-32-chars-long';

export async function hashPassword(plain: string): Promise<string> {
  return argon2.hash(plain, {
    type: argon2.argon2id,
    memoryCost: 2 ** 16,
    timeCost: 3,
    parallelism: 1,
  });
}

export async function verifyPassword(hash: string, plain: string): Promise<boolean> {
  try {
    return await argon2.verify(hash, plain);
  } catch {
    return false;
  }
}

export function signAccessToken(payload: { sub: string; email: string }): string {
  return jwt.sign(payload, ACCESS_SECRET, { expiresIn: '15m' });
}

export function verifyAccessToken(token: string): { sub: string; email: string } {
  return jwt.verify(token, ACCESS_SECRET) as { sub: string; email: string };
}

export function generateRefreshToken(): { token: string; tokenHash: string } {
  const token = crypto.randomBytes(40).toString('hex');
  const tokenHash = hashToken(token);
  return { token, tokenHash };
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function generateCsrfToken(): string {
  return crypto.randomBytes(32).toString('hex');
}
