/** Shared constants. Imported by the API and by the web app. */

export const ERROR_CODES = {
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  UNAUTHORIZED: 'UNAUTHORIZED',
  TOKEN_EXPIRED: 'TOKEN_EXPIRED',
  INVALID_CREDENTIALS: 'INVALID_CREDENTIALS',
  CSRF_FAILED: 'CSRF_FAILED',
  FORBIDDEN: 'FORBIDDEN',
  NOT_FOUND: 'NOT_FOUND',
  CONFLICT: 'CONFLICT',
  RATE_LIMITED: 'RATE_LIMITED',
  UPSTREAM_ERROR: 'UPSTREAM_ERROR',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
  PAYLOAD_TOO_LARGE: 'PAYLOAD_TOO_LARGE',
  SERVICE_UNAVAILABLE: 'SERVICE_UNAVAILABLE',
} as const;

export type ErrorCode = (typeof ERROR_CODES)[keyof typeof ERROR_CODES];

export const LIMITS = {
  passwordMin: 12,
  passwordMax: 200,
  bodyKb: 100,
  searchMax: 200,
  contactNameMax: 100,
  contactMessageMin: 10,
  contactMessageMax: 5000,
  slugMin: 2,
  slugMax: 80,
} as const;

export const SESSION = {
  accessSeconds: 15 * 60,
  refreshMs: 30 * 24 * 60 * 60 * 1000,
  gateSeconds: 7 * 24 * 60 * 60,
  reuseGraceMs: 10_000,
  issuer: 'portfolio-api',
  audAdmin: 'portfolio-admin',
  audGate: 'portfolio-gate',
} as const;

export const AUTH_COOKIES = {
  refresh: 'refreshToken',
  gate: 'admin_gate',
  refreshPath: '/api/v1/auth',
  gatePath: '/admin',
} as const;

export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const DEFAULT_SECTION_ORDER = [
  'hero',
  'projects',
  'about',
  'skills',
  'experience',
  'blog',
  'contact',
] as const;

export const PUBLIC_PROFILE_FIELDS = [
  'fullName',
  'headline',
  'shortBio',
  'longBio',
  'location',
  'email',
  'availability',
] as const;
