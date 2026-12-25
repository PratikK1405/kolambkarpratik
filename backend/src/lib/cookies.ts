import type { Response } from 'express';
import { env } from '../config/env';
import { AUTH_COOKIES, SESSION } from '../shared/constants';

const base = () => ({
  httpOnly: true,
  // localhost is treated as a secure context by modern browsers. AUTH_COOKIE_INSECURE
  // exists only for non-HTTPS LAN testing and is ignored in production.
  secure: env.NODE_ENV === 'production' ? true : process.env.AUTH_COOKIE_INSECURE !== 'true',
  sameSite: 'lax' as const,
  ...(env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}),
});

export function setSessionCookies(res: Response, session: { refreshToken: string; gateToken: string }) {
  res.cookie(AUTH_COOKIES.refresh, session.refreshToken, {
    ...base(),
    path: AUTH_COOKIES.refreshPath,
    maxAge: SESSION.refreshMs,
  });
  res.cookie(AUTH_COOKIES.gate, session.gateToken, {
    ...base(),
    path: AUTH_COOKIES.gatePath,
    maxAge: SESSION.gateSeconds * 1000,
  });
}

export function clearSessionCookies(res: Response) {
  res.clearCookie(AUTH_COOKIES.refresh, { ...base(), path: AUTH_COOKIES.refreshPath });
  res.clearCookie(AUTH_COOKIES.gate, { ...base(), path: AUTH_COOKIES.gatePath });
}
