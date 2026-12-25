import type { NextFunction, Response } from 'express';
import jwt from 'jsonwebtoken';
import { ApiError } from '../lib/http';
import { constantTimeEqual, sha256, verifyAccessToken } from '../lib/tokens';
import { ERROR_CODES } from '../shared/constants';
import type { AuthRequest } from '../types/express';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/** Verify the bearer access token. Runs on every authenticated route. */
export function requireAuth(req: AuthRequest, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    return next(new ApiError(401, ERROR_CODES.UNAUTHORIZED, 'Authentication required'));
  }
  const token = header.slice(7).trim();
  if (!token) {
    return next(new ApiError(401, ERROR_CODES.UNAUTHORIZED, 'Authentication required'));
  }
  try {
    const claims = verifyAccessToken(token);
    req.user = {
      id: claims.sub,
      email: claims.email,
      sid: claims.sid,
      csrfHash: claims.csrfHash,
    };
    return next();
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      return next(new ApiError(401, ERROR_CODES.TOKEN_EXPIRED, 'Access token expired'));
    }
    return next(new ApiError(401, ERROR_CODES.UNAUTHORIZED, 'Invalid access token'));
  }
}

/** Bound CSRF token: SHA-256(header) must match the hash claim in the access token. */
export function requireCsrf(req: AuthRequest, _res: Response, next: NextFunction) {
  if (SAFE_METHODS.has(req.method)) return next();
  const presented = req.get('x-csrf-token');
  if (!presented || !req.user || !constantTimeEqual(sha256(presented), req.user.csrfHash)) {
    return next(new ApiError(403, ERROR_CODES.CSRF_FAILED, 'CSRF validation failed'));
  }
  return next();
}
