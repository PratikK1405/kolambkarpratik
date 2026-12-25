# Decisions Register

This is the single list of decisions for the portfolio project. A decision is discussed where it arises; its status is recorded here. Items marked **OPEN** need owner sign-off.

Some later documents assume a proposed answer (for example, the security doc assumes Approach A). If you choose differently, update the affected documents.

## Security change requests (AD-1 to AD-9)

Source: [authentication_and_security.md](./authentication_and_security.md). Full impact text is in the original change-request table in the history of this file.

| ID | Decision | Recommended | Status |
|---|---|---|---|
| AD-1 | Add an `admin_gate` cookie (path `/admin`) that Next.js middleware can verify. Fixes a blocking bug: the refresh cookie is path-scoped to `/api/v1/auth` and never reaches `/admin`. Adds `ADMIN_GATE_SECRET`. | Yes (required) | OPEN |
| AD-2 | Remove the readable `csrfToken` cookie. Return the CSRF token in the login and refresh response body, keep it in memory, and bind it to the access token. | Yes | OPEN |
| AD-3 | Refresh tokens are opaque 256-bit random strings stored as SHA-256 hashes, not JWTs. Remove `JWT_REFRESH_SECRET`. | Yes | OPEN |
| AD-4 | Per-account lockout with exponential backoff, in addition to the per-IP limiter. Adds `AdminUser.failedLoginAttempts` and `lockedUntil`; recovery through a CLI. | Yes | OPEN |
| AD-5 | Add `POST /auth/change-password` and `POST /auth/logout-all`. | Yes | OPEN |
| AD-6 | API docs (`/api/v1/docs`) are disabled in production by default. Enable only with `ENABLE_API_DOCS=true` in dev/staging. | Yes | OPEN |
| AD-7 | Public site CSP allows `'unsafe-inline'` for scripts; admin gets a strict nonce-based CSP. | Accept | OPEN |
| AD-8 | TOTP 2FA stays deferred to v1.1; schema fields are added now. | Keep deferred | OPEN |
| AD-9 | Security notification emails (Resend) on account lockout and on password change. | Yes | OPEN |

## Product and stack decisions

| # | Decision | Proposed default | Where discussed | Status |
|---|---|---|---|---|
| 1 | Domain and cookie strategy: Approach A (custom domain, subdomains), or Approach C (same-origin proxy) if no domain. Approach B is a last resort. | Approach A | [PRD.md](./PRD.md) §6.4, [Architecture.md](./Architecture.md) §6 | OPEN |
| 2 | Backend framework: Express + Prisma, NestJS, or FastAPI. | Express + Prisma | [PRD.md](./PRD.md) §6.5 | OPEN |
| 3 | Exact GitHub and LinkedIn URLs for seed data. | Owner to provide | [PRD.md](./PRD.md) §4.2, assumption A2 | OPEN |
| 4 | TOTP 2FA: ship in v1 or defer UI to v1.1. | Deferred (AD-8) | [Decisions.md](#security-change-requests-ad-1-to-ad-9) | OPEN |
| 5 | Sentry error tracking from v1 or deferred. | Deferred | [PRD.md](./PRD.md) §13 | OPEN |
| 6 | reCAPTCHA on the contact form. | Skip for v1 (honeypot + rate limit) | [PRD.md](./PRD.md) §6.2 | OPEN |
| 7 | Phone number visibility. | Private (email + contact form only) | [PRD.md](./PRD.md) §4.1, assumption A8 | OPEN |
| 8 | Blog and testimonials built but hidden/off by default. | Yes | [PRD.md](./PRD.md) §5.1, assumptions A5/A6 | OPEN |
| 9 | Storage vendor: Cloudflare R2, Cloudinary, or Supabase Storage + mandatory keep-alive. | Cloudflare R2 | [PRD.md](./PRD.md) §6.6 | OPEN |
| 10 | Monorepo tooling: pnpm + Turborepo. | Yes | [PRD.md](./PRD.md) §6.3 | OPEN |
| 11 | Persistent Systems entry: exact role title and final end date. | Owner to confirm | [PRD.md](./PRD.md) §4.3 | OPEN |
| 12 | Next.js version pinned to current stable major (v14 is out of support). | Current stable | [PRD.md](./PRD.md) §7 | OPEN |
| 13 | UI state: TanStack Query + react-hook-form + Zod. | Yes | [Architecture.md](./Architecture.md) §19.2 | OPEN |
| 14 | Design: font trio Space Grotesk / Inter / JetBrains Mono; accent `#A3FF4D`; dark default; photo treatment; stats figures. | As listed in Design §17 | [Design.md](./Design.md) §17 | OPEN |
