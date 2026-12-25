import type { NextFunction, Request, Response } from 'express';
import { allowedOrigins, env } from '../config/env';
import { ApiError } from '../lib/http';
import { logger } from '../lib/logger';
import { ERROR_CODES } from '../shared/constants';

/**
 * Reject browser requests from any origin that is not allowlisted.
 * Requests without an Origin header (server-to-server, curl) pass through.
 */
export function rejectUnknownOrigin(req: Request, _res: Response, next: NextFunction) {
  const origin = req.get('origin');
  if (origin && !allowedOrigins.has(origin)) {
    logger.warn({ ip: req.ip, origin }, 'origin.rejected');
    return next(new ApiError(403, ERROR_CODES.FORBIDDEN, 'Origin not allowed'));
  }
  return next();
}

/**
 * Cookie-authenticated endpoints (/auth/refresh, /auth/logout) need a custom
 * request marker and an allowlisted Origin, because they cannot use the
 * bearer-bound CSRF token.
 */
export function requireCookieOrigin(req: Request, _res: Response, next: NextFunction) {
  const origin = req.get('origin');
  if (!req.get('x-requested-with')) {
    return next(new ApiError(403, ERROR_CODES.FORBIDDEN, 'Missing request marker'));
  }
  if (!origin || !allowedOrigins.has(origin)) {
    return next(new ApiError(403, ERROR_CODES.FORBIDDEN, 'Origin not allowed'));
  }
  return next();
}

/** Refuse plain HTTP in production (defense in depth behind the edge proxy). */
export function requireHttps(req: Request, _res: Response, next: NextFunction) {
  if (env.NODE_ENV === 'production' && req.get('x-forwarded-proto') === 'http') {
    return next(new ApiError(403, ERROR_CODES.FORBIDDEN, 'HTTPS required'));
  }
  return next();
}

/** Cache headers for public vs private responses. */
export function cacheHeaders(req: Request, res: Response, next: NextFunction) {
  const isPublicRead =
    (req.method === 'GET' || req.method === 'HEAD') &&
    !req.path.startsWith('/admin') &&
    !req.path.startsWith('/auth');
  if (isPublicRead) {
    res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
  } else {
    res.setHeader('Cache-Control', 'no-store, private');
    res.setHeader('Pragma', 'no-cache');
  }
  next();
}
