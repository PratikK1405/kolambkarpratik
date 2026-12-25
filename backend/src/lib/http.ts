import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { ZodError, type ZodTypeAny, type z } from 'zod';
import { ERROR_CODES, type ErrorCode } from '../shared/constants';
import { logger } from './logger';

export class ApiError extends Error {
  status: number;
  code: ErrorCode;
  details?: { path: string; message: string }[];

  constructor(
    status: number,
    code: ErrorCode,
    message: string,
    details?: { path: string; message: string }[],
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

type AsyncHandler = (req: any, res: Response, next: NextFunction) => Promise<unknown> | unknown;

/** Wrap async route handlers so rejections reach the error middleware. */
export const h =
  (fn: AsyncHandler): RequestHandler =>
  (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };

/** Parse a request part with Zod and turn failures into VALIDATION_ERROR. */
export function parseWith<T extends ZodTypeAny>(schema: T, data: unknown, message = 'Invalid input'): z.output<T> {
  const result = schema.safeParse(data);
  if (!result.success) {
    const details = result.error.issues.map((issue) => ({
      path: issue.path.join('.') || 'body',
      message: issue.message,
    }));
    throw new ApiError(400, ERROR_CODES.VALIDATION_ERROR, message, details);
  }
  return result.data;
}

export function fromZodError(error: ZodError): ApiError {
  return new ApiError(
    400,
    ERROR_CODES.VALIDATION_ERROR,
    'Invalid input',
    error.issues.map((issue) => ({
      path: issue.path.join('.') || 'body',
      message: issue.message,
    })),
  );
}

export function ok<T>(res: Response, data: T, meta?: { page: number; pageSize: number; total: number }) {
  return res.json({ success: true, data, ...(meta ? { meta } : {}) });
}

/** Translate known Prisma errors into stable API errors. */
export function mapPrismaError(error: unknown): ApiError | null {
  const code = (error as { code?: string })?.code;
  if (code === 'P2002') {
    const target = (error as { meta?: { target?: string[] } }).meta?.target?.join(', ');
    return new ApiError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      target ? `Duplicate value for ${target}` : 'Duplicate value',
      target ? [{ path: target.split(',')[0] ?? 'body', message: 'Must be unique' }] : undefined,
    );
  }
  if (code === 'P2025') {
    return new ApiError(404, ERROR_CODES.NOT_FOUND, 'Resource not found');
  }
  if (code === 'P1001' || code === 'P1017' || code === 'P2024') {
    return new ApiError(503, ERROR_CODES.SERVICE_UNAVAILABLE, 'Database temporarily unavailable');
  }
  return null;
}

export function notFoundHandler(_req: Request, res: Response) {
  return res.status(404).json({
    success: false,
    error: { code: ERROR_CODES.NOT_FOUND, message: 'Route not found' },
  });
}

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction) {
  let error: ApiError;

  if (err instanceof ApiError) {
    error = err;
  } else if (err instanceof ZodError) {
    error = fromZodError(err);
  } else if ((err as { type?: string })?.type === 'entity.too.large') {
    error = new ApiError(413, ERROR_CODES.PAYLOAD_TOO_LARGE, 'Request body is too large');
  } else if ((err as { type?: string })?.type === 'entity.parse.failed') {
    error = new ApiError(400, ERROR_CODES.VALIDATION_ERROR, 'Malformed JSON body');
  } else {
    const mapped = mapPrismaError(err);
    if (mapped) {
      error = mapped;
    } else {
      logger.error({ err: (err as Error)?.message, path: req.path, method: req.method }, 'Unhandled error');
      error = new ApiError(500, ERROR_CODES.INTERNAL_ERROR, 'Unexpected server error');
    }
  }

  if (error.status >= 500) {
    logger.error({ status: error.status, code: error.code, path: req.path }, error.message);
  }

  return res.status(error.status).json({
    success: false,
    error: {
      code: error.code,
      message: error.message,
      ...(error.details ? { details: error.details } : {}),
    },
  });
}
