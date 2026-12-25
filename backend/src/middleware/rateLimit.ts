import rateLimit from 'express-rate-limit';
import type { Request, Response } from 'express';
import { env } from '../config/env';
import { ERROR_CODES } from '../shared/constants';

const skipAll = () => env.NODE_ENV === 'test';
const skipSafeMethods = (req: Request) => ['GET', 'HEAD', 'OPTIONS'].includes(req.method);

function limitHandler(_req: Request, res: Response) {
  res.status(429).json({
    success: false,
    error: { code: ERROR_CODES.RATE_LIMITED, message: 'Too many requests. Try again later.' },
  });
}

const base = {
  handler: limitHandler,
  standardHeaders: 'draft-8' as const,
  legacyHeaders: false,
};

export const loginLimiter = rateLimit({
  ...base,
  windowMs: 15 * 60 * 1000,
  limit: 5,
  skip: skipAll,
});

export const refreshLimiter = rateLimit({
  ...base,
  windowMs: 60 * 1000,
  limit: 30,
  skip: skipAll,
});

export const contactLimiter = rateLimit({
  ...base,
  windowMs: 60 * 60 * 1000,
  limit: 5,
  skip: skipAll,
});

export const adminWriteLimiter = rateLimit({
  ...base,
  windowMs: 60 * 1000,
  limit: 30,
  skip: (req) => skipAll() || skipSafeMethods(req),
});

export const publicReadLimiter = rateLimit({
  ...base,
  windowMs: 60 * 1000,
  limit: 100,
  skip: (req) => skipAll() || !['GET', 'HEAD'].includes(req.method),
});

export const viewLimiter = rateLimit({
  ...base,
  windowMs: 60 * 1000,
  limit: 60,
  skip: skipAll,
});
