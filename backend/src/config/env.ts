import crypto from 'crypto';
import dotenv from 'dotenv';

dotenv.config();

interface Env {
  NODE_ENV: string;
  PORT: number;
  DATABASE_URL: string;
  JWT_ACCESS_SECRET: string;
  ADMIN_GATE_SECRET: string;
  ADMIN_EMAIL: string;
  ADMIN_PASSWORD: string;
  CORS_ALLOWLIST: string;
  COOKIE_DOMAIN: string | undefined;
  ENABLE_API_DOCS: boolean;
  RESEND_API_KEY: string;
  CONTACT_NOTIFICATION_EMAIL: string;
  CONTACT_FROM_EMAIL: string;
  SITE_URL: string;
  FRONTEND_URL: string;
}

function readSecret(name: string): string {
  const value = process.env[name];
  if (value && value.trim().length >= 32) return value.trim();
  if (process.env.NODE_ENV === 'production') {
    throw new Error(`${name} must be set to at least 32 characters in production`);
  }
  // Development only: an ephemeral secret keeps the process secure and
  // restarts sessions instead of falling back to a fixed, guessable value.
  // eslint-disable-next-line no-console
  console.warn(`[env] ${name} missing or too short; using an ephemeral development secret`);
  return crypto.randomBytes(48).toString('base64url');
}

if (process.env.NODE_ENV === 'production' && !process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL is required in production');
}

export const env: Env = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: Number(process.env.PORT || 4000),
  DATABASE_URL: process.env.DATABASE_URL || '',
  JWT_ACCESS_SECRET: readSecret('JWT_ACCESS_SECRET'),
  ADMIN_GATE_SECRET: readSecret('ADMIN_GATE_SECRET'),
  ADMIN_EMAIL: (process.env.ADMIN_EMAIL || 'kolambkarpratik05@gmail.com').trim().toLowerCase(),
  ADMIN_PASSWORD: process.env.ADMIN_PASSWORD || '',
  CORS_ALLOWLIST:
    process.env.CORS_ALLOWLIST || 'http://localhost:5173,http://localhost:4173,http://localhost:3000',
  COOKIE_DOMAIN: process.env.COOKIE_DOMAIN?.trim() || undefined,
  ENABLE_API_DOCS: process.env.ENABLE_API_DOCS === 'true',
  RESEND_API_KEY: process.env.RESEND_API_KEY || '',
  CONTACT_NOTIFICATION_EMAIL:
    process.env.CONTACT_NOTIFICATION_EMAIL || process.env.ADMIN_EMAIL || '',
  CONTACT_FROM_EMAIL: process.env.CONTACT_FROM_EMAIL || '',
  SITE_URL: (process.env.SITE_URL || process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/$/, ''),
  FRONTEND_URL: (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/$/, ''),
};

export const allowedOrigins = new Set(
  env.CORS_ALLOWLIST.split(',')
    .map((item) => item.trim())
    .filter(Boolean),
);
