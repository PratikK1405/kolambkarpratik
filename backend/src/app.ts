import express, { type NextFunction, type Request, type Response } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import pinoHttp from 'pino-http';
import swaggerUi from 'swagger-ui-express';
import { allowedOrigins, env } from './config/env';
import { publicRoutes } from './routes/public.routes';
import { authRoutes } from './routes/auth.routes';
import { adminRoutes } from './routes/admin.routes';
import { openApiSpec } from './lib/openapi';
import { logger } from './lib/logger';
import { errorHandler, notFoundHandler } from './lib/http';
import { cacheHeaders, rejectUnknownOrigin, requireHttps } from './middleware/guards';

export function createApp() {
  const app = express();

  // Render sits behind exactly one trusted proxy hop (A-S4).
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'none'"],
          frameAncestors: ["'none'"],
        },
      },
      crossOriginResourcePolicy: { policy: 'same-site' },
      crossOriginOpenerPolicy: { policy: 'same-origin' },
      hsts: { maxAge: 63_072_000, includeSubDomains: true, preload: false },
      referrerPolicy: { policy: 'no-referrer' },
      noSniff: true,
      frameguard: { action: 'deny' },
    }),
  );

  app.use(
    cors({
      // Omit the ACAO header for unknown origins. Never turn a denial into a 500.
      origin: (origin, callback) => callback(null, !!origin && allowedOrigins.has(origin)),
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token', 'X-Requested-With'],
      exposedHeaders: ['RateLimit-Limit', 'RateLimit-Remaining', 'RateLimit-Reset', 'Retry-After'],
      maxAge: 600,
      optionsSuccessStatus: 204,
    }),
  );

  app.use(pinoHttp({ logger, autoLogging: env.NODE_ENV !== 'test' }));
  app.use(express.json({ limit: `${100}kb` }));
  app.use(express.urlencoded({ extended: false, limit: '100kb' }));
  app.use(cookieParser());
  app.use(requireHttps);
  app.use(rejectUnknownOrigin);

  // Health lives both at /health (uptime ping) and /api/v1/health.
  app.use('/api/v1', cacheHeaders, publicRoutes);
  app.get('/health', cacheHeaders, publicRoutes);

  // API docs are disabled unless explicitly enabled (AD-6).
  if (env.ENABLE_API_DOCS) {
    app.use(
      '/api/v1/docs',
      (_req: Request, res: Response, next: NextFunction) => {
        res.setHeader(
          'Content-Security-Policy',
          "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; script-src 'self' 'unsafe-inline'",
        );
        next();
      },
      swaggerUi.serve,
      swaggerUi.setup(openApiSpec),
    );
  }

  app.use('/api/v1/auth', authRoutes);
  app.use('/api/v1/admin', adminRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
