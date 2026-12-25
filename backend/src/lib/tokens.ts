import crypto, { createHash, randomBytes, timingSafeEqual } from 'crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { SESSION } from '../shared/constants';

export const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');

export const newOpaqueToken = () => randomBytes(32).toString('base64url');

/** Constant-time comparison. Length mismatch returns false without throwing. */
export function constantTimeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

export function newCsrfToken(): string {
  return randomBytes(32).toString('base64url');
}

export interface AccessClaims {
  sub: string;
  email: string;
  sid: string;
  csrfHash: string;
}

export function signAccessToken(input: {
  userId: string;
  email: string;
  sid: string;
  csrfToken: string;
}): string {
  return jwt.sign(
    { email: input.email, sid: input.sid, csrf: sha256(input.csrfToken) },
    env.JWT_ACCESS_SECRET,
    {
      subject: input.userId,
      issuer: SESSION.issuer,
      audience: SESSION.audAdmin,
      algorithm: 'HS256',
      expiresIn: SESSION.accessSeconds,
      jwtid: randomBytes(16).toString('hex'),
    },
  );
}

export function verifyAccessToken(token: string): AccessClaims {
  const payload = jwt.verify(token, env.JWT_ACCESS_SECRET, {
    algorithms: ['HS256'],
    issuer: SESSION.issuer,
    audience: SESSION.audAdmin,
  }) as jwt.JwtPayload;

  if (
    typeof payload.sub !== 'string' ||
    typeof payload.sid !== 'string' ||
    typeof payload.csrf !== 'string'
  ) {
    throw new jwt.JsonWebTokenError('Missing required claims');
  }

  return {
    sub: payload.sub,
    email: String(payload.email ?? ''),
    sid: payload.sid,
    csrfHash: payload.csrf,
  };
}

export function signGateToken(userId: string, sid: string): string {
  return jwt.sign({ sid }, env.ADMIN_GATE_SECRET, {
    subject: userId,
    issuer: SESSION.issuer,
    audience: SESSION.audGate,
    algorithm: 'HS256',
    expiresIn: SESSION.gateSeconds,
  });
}

export function verifyGateToken(token: string): { sub: string; sid: string } {
  const payload = jwt.verify(token, env.ADMIN_GATE_SECRET, {
    algorithms: ['HS256'],
    issuer: SESSION.issuer,
    audience: SESSION.audGate,
  }) as jwt.JwtPayload;
  if (typeof payload.sub !== 'string' || typeof payload.sid !== 'string') {
    throw new jwt.JsonWebTokenError('Missing required claims');
  }
  return { sub: payload.sub, sid: payload.sid };
}

export function generateRefreshToken(): { token: string; tokenHash: string } {
  const token = newOpaqueToken();
  return { token, tokenHash: sha256(token) };
}
