## 1. Purpose & Scope of This Document

This document translates the PRD into a concrete, buildable system architecture: component boundaries, data flow, sequence diagrams for every critical path, failure-mode handling, environment configuration, and folder structure. It is the contract that Phases 2–7 implement against.

## 2. Guiding Architectural Principles

| # | Principle | Why |
|---|---|---|
| P1 | Visitors never wait on a live API call. | Render free tier sleeps; public UX must be decoupled from backend availability. |
| P2 | Publish ≠ Revalidate. | Saving content to the DB and refreshing the public cache are two distinct, independently-retryable operations. A failed revalidation must never lose data. |
| P3 | Single source of validation truth. | Zod schemas live once in `packages/shared`, imported by both apps. No duplicate validation logic. |
| P4 | Server enforces, client suggests. | All auth, validation, and authorization checks are enforced in middleware/API, never trusted from client state alone. |
| P5 | Stateless API processes. | No in-process session storage beyond short-lived rate-limit counters; any instance can serve any request (enables horizontal scaling later). |
| P6 | Fail loud in admin, fail silent-but-safe in public. | Admin sees explicit errors/retries. Public site degrades gracefully (stale cache, hidden broken widgets) rather than showing error states to visitors. |
| P7 | Everything content-related is data, not code. | No copy, ordering, or visibility logic is hardcoded in a component; it is all queried from SiteSetting/content tables. |

## 3. System Context Diagram

```text
 ┌───────────────┐         ┌───────────────┐
 │   Visitor      │         │   Owner        │
 │ (Browser)      │         │ (Browser)      │
 └───────┬────────┘         └───────┬────────┘
         │ HTTPS                    │ HTTPS
         │ (public pages)           │ (/admin/*)
         ▼                          ▼
 ┌──────────────────────────────────────────────┐
 │               VERCEL (apps/web)              │
 │  Next.js 14 App Router                       │
 │  ─ Public routes: ISR + on-demand revalidate │
 │  ─ /admin routes: SSR, auth-gated by middleware │
 │  ─ /api/revalidate (internal, shared-secret) │
 └───────────────┬─────────────────┬────────────┘
                 │ build-time fetch │ runtime fetch (admin only,
                 │ (public ISR)     │ contact form, view counter)
                 ▼                 ▼
 ┌──────────────────────────────────────────────┐
 │               RENDER (apps/api)              │
 │  Express + TypeScript                        │
 │  ─ /api/v1/* (public read / admin write)      │
 │  ─ /health                                   │
 │  ─ Prisma Client                             │
 └───────┬─────────────────┬──────────────┬─────┘
         │                 │              │
         ▼                 ▼              ▼
 ┌──────────────┐  ┌───────────────┐  ┌──────────────┐
 │ Neon Postgres│  │ Supabase      │  │ Resend       │
 │ (pooled)     │  │ Storage       │  │ (email)      │
 └──────────────┘  └───────────────┘  └──────────────┘
```

### Boundary notes

- The browser never talks to Supabase Storage or Resend directly for admin writes — the API is the only writer, keeping service-role keys server-side only.
- Media uploaded by the admin browser is sent to the Express API (`multipart/form-data`), which validates then streams it to Supabase, and returns a public/signed URL stored in `Media`.
- The Next.js app has its own tiny internal `/api/revalidate` route (App Router Route Handler) — distinct from the Express `/api/v1/*`. The Express admin API calls this Next.js endpoint over HTTPS using a shared secret after a successful content write.

## 4. Component Responsibilities

| Component | Responsibility | Does NOT Do |
|---|---|---|
| `apps/web` (Vercel) | Render public pages (ISR), render `/admin` SPA shell, own the revalidation webhook, own cookie-reading middleware for route protection | Does not own business logic, does not talk to DB directly |
| `apps/api` (Render) | All business logic, validation, auth, DB access, file upload handling, email sending, audit logging | Does not render HTML, does not serve static assets |
| `packages/shared` | Zod schemas, inferred TS types, shared constants (enums, error codes) | No framework-specific code (no React, no Express imports) |
| Neon | Durable relational storage | No file storage, no compute logic |
| Supabase Storage | Binary asset storage (images, PDFs) | No metadata authority — DB `Media` table is the source of truth for what exists and its alt text/order |
| Resend | Transactional email delivery (contact notifications, reply-to-sender) | No storage of message content long-term (DB is authoritative) |

## 5. Monorepo Structure

```text
portfolio/
├── apps/
│   ├── web/                      # Next.js 14 (App Router) — public site + /admin UI
│   │   ├── app/
│   │   │   ├── (public)/         # Route group: home, about, projects, blog, contact
│   │   │   ├── admin/            # Route group: protected admin dashboard
│   │   │   ├── api/
│   │   │   │   └── revalidate/   # Internal ISR trigger endpoint
│   │   │   ├── sitemap.ts
│   │   │   ├── robots.ts
│   │   │   └── layout.tsx
│   │   ├── components/
│   │   ├── lib/                  # API client, auth helpers, utils
│   │   ├── middleware.ts         # Admin route protection (server-side)
│   │   └── public/
│   │
│   └── api/                      # Express + TypeScript — Render Web Service
│       ├── src/
│       │   ├── routes/           # v1 route definitions
│       │   ├── controllers/
│       │   ├── services/         # Business logic (reorder algo, revalidation calls, etc.)
│       │   ├── middleware/       # auth, rateLimit, csrf, errorHandler, cors
│       │   ├── validators/       # Re-exports from packages/shared where possible
│       │   ├── lib/              # prisma client, supabase client, resend client, logger (pino)
│       │   ├── jobs/             # (future) scheduled tasks
│       │   └── server.ts
│       ├── prisma/
│       │   ├── schema.prisma
│       │   └── seed.ts
│       └── tests/
│           ├── unit/
│           ├── integration/
│           └── e2e/              # Playwright (may also live at repo root)
│
├── packages/
│   └── shared/                   # Zod schemas + shared TS types + error code enums
│       └── src/
│
├── .github/workflows/            # CI pipelines
├── turbo.json
├── pnpm-workspace.yaml
└── README.md
```

## 6. Domain, CORS & Cookie Architecture [ASSUMED: Approach A]

**Assumed layout:** `pratikkolambkar.dev` (and `www.`) on Vercel; `api.pratikkolambkar.dev` on Render.

**Single owners:** the domain decision and its options are in [PRD.md](./PRD.md) §6.4. The cookie flags (`refreshToken`, `admin_gate`), CORS allowlist and origin checks are in [authentication_and_security.md](./authentication_and_security.md) §10 and §11.4. This document does not repeat them.

## 7. Authentication & Session Sequence

```text
Owner Browser                 Next.js (apps/web)            Express API (apps/api)            Neon
     │                               │                              │                           │
     │  POST /admin/login (form)     │                              │                           │
     │──────────────────────────────▶│                              │                           │
     │                               │ fetch POST /api/v1/auth/login│                           │
     │                               │─────────────────────────────▶│                           │
     │                               │                              │ verify email+Argon2id hash │
     │                               │                              │──────────────────────────▶│
     │                               │                              │◀──────────────────────────│
     │                               │                              │ issue access JWT (15m)     │
     │                               │                              │ issue refresh token (30d)  │
     │                               │                              │ store refresh hash in DB   │
     │                               │◀── Set-Cookie: refreshToken ─│                           │
     │                               │    body: { accessToken }     │                           │
     │◀── Set-Cookie (via browser) ──│                              │                           │
     │◀── accessToken (in memory) ───│                              │                           │
     │                               │                              │                           │
     │  [Owner navigates admin, access token attached as Bearer]   │                           │
     │  Admin SPA stores accessToken in memory (NOT localStorage)   │                           │
     │                               │                              │                           │
     │  Access token expires (15m)   │                              │                           │
     │  Next admin API call → 401    │                              │                           │
     │               Admin lib auto-calls POST /api/v1/auth/refresh │                           │
     │               (cookie sent automatically by browser)         │                           │
     │                               │                              │ verify refresh token hash  │
     │                               │                              │ rotate: issue new refresh, │
     │                               │                              │ revoke old, issue new access│
     │                               │◀── new accessToken + cookie ─│                           │
     │  Original request retried transparently                      │                           │
```

### Design decisions

- Access token stored in-memory only (React context/module state), never `localStorage`, to minimize XSS exfiltration risk.
- Refresh tokens are rotated on every use and the old one is invalidated server-side (`RefreshToken.revokedAt`) — detects token replay (if an old, already-rotated token is presented, the whole token family is revoked and the owner is forced to re-login, signaling possible theft).
- `RefreshToken` table stores a hash of the token (not the raw value), same pattern as password storage, so a DB leak doesn't directly yield usable sessions.

### 7.1 Cold-Start Handling for Admin Login

```text
Owner clicks "Login" → Next.js calls Render API
   │
   ├─ If Render instance is asleep: first request takes 20–50s
   │     Admin UI shows: "Waking up the server… this can take up to a minute on first load."
   │     with a spinner + elapsed-time counter, NOT a blank screen or generic error.
   │     Client uses a fetch timeout of 60s (not the default, which would be too short)
   │     and a single automatic retry on timeout.
   │
   └─ If still failing after 60s + 1 retry: show "Server unavailable, try again shortly"
         with a manual retry button. No silent infinite retry loop (resource/battery concern).
```

This is the only place in the system where a user is allowed to see backend latency — by design (P6).

## 8. Content Publish & ISR Revalidation Sequence

This is the most architecturally important flow: it enforces P2 (Publish ≠ Revalidate).

```text
Owner Browser          Admin UI (apps/web)        Express API              Next.js /api/revalidate    Neon
     │                        │                          │                           │                  │
     │ Edit project, Save     │                          │                           │                  │
     │───────────────────────▶│                          │                           │                  │
     │                        │ PUT /api/v1/admin/projects/:id                       │                  │
     │                        │─────────────────────────▶│                           │                  │
     │                        │                          │ validate (Zod)            │                  │
     │                        │                          │ write ContentRevision     │                  │
     │                        │                          │ (snapshot of old version) │                  │
     │                        │                          │───────────────────────────────────────────▶│
     │                        │                          │ update Project row         │                  │
     │                        │                          │───────────────────────────────────────────▶│
     │                        │                          │ write AuditLog entry       │                  │
     │                        │                          │───────────────────────────────────────────▶│
     │                        │◀── 200 { success: true, data: project } ─│           │                  │
     │◀── toast: "Saved" ─────│                          │                           │                  │
     │                        │                          │                           │                  │
     │ Clicks "Publish"       │                          │                           │                  │
     │ (separate explicit action, or auto-fires if status=PUBLISHED on save)          │                  │
     │───────────────────────▶│                          │                           │                  │
     │                        │ POST /api/v1/admin/revalidate { paths: [...] }        │                  │
     │                        │─────────────────────────▶│                           │                  │
     │                        │                          │ POST https://web.../api/revalidate            │
     │                        │                          │   header: x-revalidate-secret                 │
     │                        │                          │──────────────────────────▶│                  │
     │                        │                          │                           │ revalidatePath/   │
     │                        │                          │                           │ revalidateTag     │
     │                        │                          │◀── 200 OK ────────────────│                  │
     │                        │◀── 200 { revalidated: true } ─│                      │                  │
     │◀── toast: "Published, live in a few seconds" ──────│                          │                  │
```

**Critical property:** The DB write (top half) always succeeds or fails independently of the revalidation call (bottom half). If the revalidation call fails (Next.js app down, network blip, wrong secret), the API returns `{ success: true, data: {...}, warning: "REVALIDATION_FAILED" }` — not a hard error — because the content is safely persisted regardless. The admin UI surfaces a "Retry publish" button that re-fires only the revalidation step, with no risk of double-writing content.

**Revalidation granularity:** Using Next.js `revalidateTag` (preferred over `revalidatePath` wholesale) so that editing one project only invalidates tag: `project:<slug>` and `projects:list`, not the entire site.

## 9. Contact Form Sequence (Public, Runtime API Call)

```text
Visitor               apps/web (public page)        apps/api                Resend         Neon
   │                         │                            │                     │             │
   │ Submit form             │                            │                     │             │
   │────────────────────────▶│                            │                     │             │
   │                         │ POST /api/v1/contact        │                     │             │
   │                         │ (honeypot field included,   │                     │             │
   │                         │  empty if human)            │                     │             │
   │                         │────────────────────────────▶│                     │             │
   │                         │                            │ reject if honeypot filled           │
   │                         │                            │ (return fake 200 to not tip bots)    │
   │                         │                            │ rate-limit check (IP, 5/hr)          │
   │                         │                            │ Zod validate            │             │
   │                         │                            │ store ContactMessage   │             │
   │                         │                            │────────────────────────────────────▶│
   │                         │                            │ send email notification │             │
   │                         │                            │────────────────────────▶│             │
   │                         │◀── 200 { success: true } ──│                     │             │
   │◀── success toast ───────│                            │                     │             │
```

Failure handling [see §12]: If Resend send fails, the `ContactMessage` row is still persisted (DB write happens before the email call, not after) — the owner sees it in the admin inbox even if email notification failed. An `emailStatus` field (`SENT` | `FAILED` | `PENDING`) on `ContactMessage` lets the admin know and allows a manual "resend notification" action later.

## 10. Media Upload Sequence

```text
Admin Browser          apps/web (admin UI)        apps/api                     Supabase Storage      Neon
     │                       │                         │                             │                │
     │ Select file           │                         │                             │                │
     │──────────────────────▶│                         │                             │                │
     │                       │ POST /api/v1/admin/media │                             │                │
     │                       │  multipart/form-data     │                             │                │
     │                       │────────────────────────▶│                             │                │
     │                       │                         │ check Content-Length vs cap │                │
     │                       │                         │ sniff real MIME (file-type) │                │
     │                       │                         │ reject if mismatch/oversize │                │
     │                       │                         │ resize/optimize via sharp   │                │
     │                       │                         │ randomize filename (uuid)   │                │
     │                       │                         │────────────────────────────▶│                │
     │                       │                         │◀── public/signed URL ───────│                │
     │                       │                         │ insert Media row             │                │
     │                       │                         │─────────────────────────────────────────────▶│
     │                       │◀── 201 { data: media } ─│                             │                │
     │◀── preview shown ──────│                         │                             │                │
```

On delete: API checks no other table (`ProjectImage`, `Profile.avatarMediaId`, etc.) still references the `Media` row before issuing a hard delete from Supabase + DB (referential-integrity guard at the service layer, since cross-table "is this referenced anywhere" isn't a single FK constraint).

## 11. Caching & Rendering Strategy

| Page Type | Strategy | Revalidation Trigger |
|---|---|---|
| `/` (home) | ISR, revalidate: 3600 fallback + tag-based on-demand | Profile/SiteSettings save |
| `/projects` (list) | ISR + tag `projects:list` | Any project create/update/delete/reorder |
| `/projects/[slug]` | ISR + tag `project:<slug>` | That project's update |
| `/blog` (list) | ISR + tag `posts:list` | Any post publish |
| `/blog/[slug]` | ISR + tag `post:<slug>` | That post's update |
| `/about`, `/skills`, `/experience` | ISR + relevant tags | Respective section saves |
| `/admin/*` | `dynamic = "force-dynamic"`, `Cache-Control: no-store` | N/A — always fresh, always live API |
| `sitemap.xml`, `rss.xml` | ISR, revalidate: 86400 | Not tag-triggered; daily is sufficient |

### API-level caching (Express → browser/CDN)

- Public GET endpoints: `Cache-Control: public, max-age=60, stale-while-revalidate=300` + ETag (computed from `updatedAt` of the underlying resource) so that even the build-time fetch itself benefits from HTTP caching if Vercel's fetch cache is cold but a CDN/proxy layer has a copy.
- Admin endpoints: `Cache-Control: no-store, private`.

## 12. Failure Modes & Resilience Matrix

| Failure | Detection | System Behavior | User-Visible Impact |
|---|---|---|---|
| Render API asleep when Vercel build/ISR revalidation runs | Fetch timeout/connection refused during revalidation | Next.js keeps serving last successfully cached page (stale-while-revalidate); background revalidation retried on next trigger | None for visitors; admin sees "Revalidation pending" state |
| Render API fully down during visitor browsing | N/A — public pages don't call API at request time | No impact — pages already statically generated | None |
| Access token expired during admin action | API returns `401 TOKEN_EXPIRED` | Admin HTTP client intercepts 401 once, calls `/auth/refresh`, retries original request transparently | Invisible to owner unless refresh also fails |
| Refresh token expired/revoked | API returns 401 on refresh attempt | Redirect to `/admin/login` with message: "Session expired, please log in again" | Owner must re-login |
| File upload exceeds size/type | Server-side validation before storage write | `400 VALIDATION_ERROR` with field-level detail | Inline form error, no partial upload left behind |
| Supabase Storage unreachable during upload | Upstream error caught in service layer | `502 UPSTREAM_ERROR`, no DB row created (transactional: DB insert only after storage confirms) | "Upload failed, try again" toast |
| Concurrent edit (two tabs, same project) | `updatedAt` mismatch on PUT (optimistic concurrency token) | `409 CONFLICT` returned, original save rejected | "This was edited elsewhere — reload to see latest, then reapply your changes" |
| ISR revalidation call fails after successful DB save | Non-2xx from Next.js `/api/revalidate` | Content save still reports success; warning: `REVALIDATION_FAILED` returned | Toast: "Saved, but live site update failed — click to retry" with manual retry button |
| Contact email send fails | Resend API error | `ContactMessage.emailStatus = FAILED`, row still saved | Visitor still sees success (message is safely stored); owner sees it in inbox regardless, with a "failed to notify by email" badge |
| Database connection pool exhausted | Prisma throws pool timeout error | Centralized error handler returns `503 SERVICE_UNAVAILABLE`; Pino logs the event | Admin sees retryable error; public pages unaffected (no runtime DB calls) |
| Malicious/oversized request body | `express.json({ limit })` + Zod | `413`/`400` before reaching business logic | N/A (public contact form has small payload, well within limit) |
| Contact form submitted while API is asleep | No response within the client timeout | Pre-warm `/health` on form focus; fallback Next.js route sends the email via Resend (no DB); `mailto:` link always shown | Visitor sees success or a mailto link; message is not lost |
| Draft or soft-deleted content requested | Query-builder filter | Public queries always filter `status = PUBLISHED` and `deletedAt = null` | `404` |
| Storage vendor idle on free tier | Reliability check (§11) | Vendor choice or scheduled keep-alive (PRD §6.6) | Images and resume still load |
| Two roles overlap in time | Timeline sorted by start date descending | Renders concurrent roles without assuming a sequence | None |
| Date rendered in the visitor's timezone during SSR | Review of rendering code | Month-precision dates; blog dates fixed to one timezone (e.g. `Asia/Kolkata`) at build time | No hydration mismatch |
| Contact form spam | Honeypot filled or rate limit hit | Fake `200` for honeypot; `429` for rate limit; reCAPTCHA is a deferred decision | Spam is not stored |

## 13. Security Architecture Layers

**Single owner:** [authentication_and_security.md](./authentication_and_security.md). It defines the security principles, threat model and every control (auth, tokens, CSRF, CORS, rate limits, headers, validation). The layer list that used to be here disagreed with that document and was removed. See [CHANGELOG.md](./CHANGELOG.md) (E-1, E-2).

## 14. Environment Variables

### 14.1 `apps/web` (Vercel)

| Variable | Example | Purpose |
|---|---|---|
| `NEXT_PUBLIC_API_BASE_URL` | `https://api.pratikkolambkar.dev/api/v1` | Public base URL for client-side fetches |
| `API_INTERNAL_URL` | `https://api.pratikkolambkar.dev/api/v1` | Server-side (RSC/build-time) fetch base |
| `REVALIDATE_SECRET` | (random 32+ char string) | Shared secret the Express API presents when calling `/api/internal/revalidate` |
| `NEXT_PUBLIC_SITE_URL` | `https://pratikkolambkar.dev` | Used for canonical URLs, sitemap, OG tags |
| `NEXT_PUBLIC_VERCEL_ANALYTICS_ID` | (auto, if applicable) | Analytics |
| `COOKIE_DOMAIN` | `.pratikkolambkar.dev` | Used by middleware if it needs to reason about cookie scope |

### 14.2 `apps/api` (Render)

| Variable | Example | Purpose |
|---|---|---|
| `DATABASE_URL` | `postgresql://...neon.tech/...?pgbouncer=true` | Pooled Neon connection string |
| `DIRECT_URL` | `postgresql://...neon.tech/...` | Direct (non-pooled) connection, used only by Prisma Migrate |
| `JWT_ACCESS_SECRET` | (random 32+ char string) | Signs 15-min access tokens |
| `ADMIN_GATE_SECRET` | (random 32+ char string, same value in both apps) | Signs the `admin_gate` cookie (security doc §10.3) |
| `ADMIN_EMAIL` | `kolambkarpratik05@gmail.com` | Seed script creates admin user with this |
| `ADMIN_PASSWORD` | (strong password, set once, not reused anywhere) | Seed-time only; hashed immediately, never stored plain |
| `CORS_ALLOWLIST` | `https://pratikkolambkar.dev,https://www.pratikkolambkar.dev` | CORS origin allowlist |
| `COOKIE_DOMAIN` | `.pratikkolambkar.dev` | Sets refresh cookie Domain attribute |
| `SUPABASE_URL` | `https://xxxx.supabase.co` | Storage client init |
| `SUPABASE_SERVICE_ROLE_KEY` | (secret) | Server-only, never exposed to frontend |
| `SUPABASE_BUCKET_NAME` | `portfolio-media` | Target bucket |
| `RESEND_API_KEY` | (secret) | Email sending |
| `ENABLE_API_DOCS` | `false` | Enables `/api/v1/docs` (dev/staging only, AD-6) |
| `CONTACT_NOTIFY_EMAIL` | `kolambkarpratik05@gmail.com` | Where contact form notifications are sent |
| `NEXTJS_REVALIDATE_URL` | `https://pratikkolambkar.dev/api/internal/revalidate` | Target for publish-triggered revalidation |
| `REVALIDATE_SECRET` | (same value as web's) | Must match `apps/web`'s secret |
| `NODE_ENV` | `production` | Standard |
| `PORT` | `10000` (Render-assigned) | Express listen port |
| `LOG_LEVEL` | `info` | Pino log level |
| `SENTRY_DSN` | (optional, deferred per A-defer) | Error tracking, only if enabled later |

**Secrets hygiene:** `.env.example` files (no real values) are committed for both apps. Actual values are entered directly into Vercel/Render environment variable UIs. Pre-commit hook includes a basic secret-pattern scanner as an extra guard.

## 15. Observability Architecture

```text
apps/api (Render)
  └─ pino logger → stdout (structured JSON)
        └─ Render's built-in log viewer / log stream
  └─ (optional, deferred) Sentry SDK → error events with request context

apps/web (Vercel)
  └─ Vercel's built-in function logs for /api/internal/revalidate and SSR errors
  └─ Vercel Analytics → Web Vitals + page views
  └─ (optional, deferred) Sentry SDK (client + server)

Health Monitoring
  └─ GET /health on apps/api → { status: "ok", uptime, dbConnected: boolean }
  └─ Optional external uptime pinger (e.g., UptimeRobot, cron-job.org) hitting
     /health every 10–14 minutes to reduce (not eliminate) Render free-tier sleep —
     documented in Deployment Guide as opt-in, not required given ISR safety net (P1)
```

## 16. Scalability Notes

The 100x-traffic plan is owned by [PRD.md](./PRD.md) §11.1. The architecture needs no rewrite at higher traffic because the API is stateless (P5) and the public site never depends on a live API call (P1).

## 17. Open Risks Carried Forward

Assumptions and open risks are tracked in [PRD.md](./PRD.md) §18 (Assumptions Log) and [Decisions.md](./Decisions.md). No separate risk list is kept here.

## 18. Backend API Architecture (Phase 3 Detail)

### 18.1 API Routes & Endpoint Catalog

**Single owner:** [API.md](./API.md). It lists every endpoint, request and response shape, error code and query parameter. This document does not repeat the route list.

### 18.2 Middleware Stack & Execution Order

Order of middleware in `apps/api` (the implementation of each is owned by [authentication_and_security.md](./authentication_and_security.md) §17.1):

1. Request logging (`pino-http`)
2. Security headers (`helmet`; JSON-only CSP `default-src 'none'`)
3. CORS allowlist (`credentials: true`)
4. `trust proxy = 1`
5. Body parsers: `express.json` and `express.urlencoded({ extended: false })`, 100 KB limit
6. Cookie parser
7. `/api/v1` routes. Each admin write is composed as: `requireAuth` → `requireCsrf` → rate limit → Zod `validate` → `auditLog` → controller
8. 404 handler
9. Centralized error handler (last)

### 18.3 Middleware Implementations

**Removed.** The old implementations here disagreed with the security spec (errata E-1, E-2, E-4). The corrected token, CSRF, rate-limit, CORS, header and validation code is owned by [authentication_and_security.md](./authentication_and_security.md) §9.5, §11, §12 and §17.

### 18.4 Zod Schema Architecture (packages/shared)

Zod schemas live once in `packages/shared` and are imported by both apps (P3). The rules for these schemas — `.strict()` objects, server-owned fields excluded, safe URL schema, HTML and Tiptap sanitization — are owned by [authentication_and_security.md](./authentication_and_security.md) §15, and the field shapes are in [API.md](./API.md) §6.

### 18.5 Controller / Service Layering Pattern

```text
```

Route  →  Middleware chain  →  Controller (thin, HTTP-only)  →  Service (business logic)  →  Prisma

**`apps/api/src/services/projects.service.ts`**

```typescript
import { prisma } from "../lib/prisma";
import { ApiError } from "../lib/ApiError";
import { ERROR_CODES } from "@portfolio/shared";
import { CreateProjectInput, UpdateProjectInput } from "@portfolio/shared";
import { snapshotRevision } from "./revisions.service";
import { reorderItem } from "./reorder.service";

const PAGE_SIZE_DEFAULT = 12;

export const projectsService = {
  async listPublic({ tag, search, page = 1, pageSize = PAGE_SIZE_DEFAULT }: {
    tag?: string; search?: string; page?: number; pageSize?: number;
  }) {
    const where = {
      status: "PUBLISHED" as const,
      deletedAt: null,
      ...(tag && { tags: { some: { tag: { slug: tag } } } }),
      ...(search && {
        OR: [
          { title: { contains: search, mode: "insensitive" as const } },
          { summary: { contains: search, mode: "insensitive" as const } },
        ],
      }),
    };

    const [items, total] = await Promise.all([
      prisma.project.findMany({
        where,
        orderBy: { order: "asc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: { tags: { include: { tag: true } }, coverMedia: true },
      }),
      prisma.project.count({ where }),
    ]);

    return { items, total };
  },

  async getBySlug(slug: string, includeDraft = false) {
    const project = await prisma.project.findFirst({
      where: {
        slug,
        deletedAt: null,
        ...(includeDraft ? {} : { status: "PUBLISHED" }),
      },
      include: {
        tags: { include: { tag: true } },
        images: { orderBy: { order: "asc" } },
        coverMedia: true,
      },
    });
    if (!project) {
      throw new ApiError(404, ERROR_CODES.NOT_FOUND, "Project not found");
    }
    return project;
  },

  async create(input: CreateProjectInput, actorId: string) {
    const maxOrder = await prisma.project.aggregate({ _max: { order: true } });
    return prisma.project.create({
      data: {
        ...input,
        order: (maxOrder._max.order ?? 0) + 1000, // fractional ordering seed (§8.3)
        tags: { create: input.tagIds.map((tagId) => ({ tagId })) },
      },
    });
  },

  /**
   * Update with optimistic concurrency control:
   * rejects the write if the record was modified since the client last read it.
   */
  async update(id: string, input: UpdateProjectInput, actorId: string) {
    const existing = await prisma.project.findUniqueOrThrow({ where: { id } });

    if (existing.updatedAt.toISOString() !== input.updatedAt) {
      throw new ApiError(
        409,
        ERROR_CODES.CONFLICT,
        "This project was edited elsewhere. Reload to see the latest version."
      );
    }

    await snapshotRevision({ entityType: "PROJECT", entityId: id, snapshot: existing });

    const { tagIds, updatedAt, ...rest } = input;
    return prisma.project.update({
      where: { id },
      data: {
        ...rest,
        ...(tagIds && {
          tags: { deleteMany: {}, create: tagIds.map((tagId) => ({ tagId })) },
        }),
      },
    });
  },

  async softDelete(id: string) {
    return prisma.project.update({ where: { id }, data: { deletedAt: new Date() } });
  },

  /**
   * Reorder — delegates to the shared fractional-ordering service.
   * O(1) typical case, O(n) amortized on renormalization (Architecture.md §8.3).
   */
  async reorder(payload: { id: string; beforeId: string | null; afterId: string | null }) {
    return reorderItem(prisma.project, payload);
  },
};
```

**`apps/api/src/services/reorder.service.ts`**

```typescript
import { PrismaClient } from "@prisma/client";

const GAP = 1000;
const MIN_GAP_THRESHOLD = 1; // below this, renormalize

/**
 * Generic fractional-ordering reorder, usable by any model with an
 * `order: Int` column and a `findMany`/`update` Prisma delegate shape.
 *
 * Time complexity: O(1) typical (one read of 2 neighbors + one update).
 * Space complexity: O(1) typical.
 * Degrades to O(n) only during the rare renormalization pass.
 */
export async function reorderItem(
  delegate: any,
  { id, beforeId, afterId }: { id: string; beforeId: string | null; afterId: string | null }
) {
  const [before, after] = await Promise.all([
    beforeId ? delegate.findUnique({ where: { id: beforeId } }) : null,
    afterId ? delegate.findUnique({ where: { id: afterId } }) : null,
  ]);

  const beforeOrder = before?.order ?? 0;
  const afterOrder = after?.order ?? beforeOrder + GAP * 2;
  const newOrder = (beforeOrder + afterOrder) / 2;

  if (afterOrder - beforeOrder < MIN_GAP_THRESHOLD) {
    return renormalize(delegate); // O(n) fallback, rare
  }

  return delegate.update({ where: { id }, data: { order: newOrder } });
}

async function renormalize(delegate: any) {
  const all = await delegate.findMany({ orderBy: { order: "asc" } });
  await Promise.all(
    all.map((item: any, idx: number) =>
      delegate.update({ where: { id: item.id }, data: { order: idx * GAP } })
    )
  );
}
```

### 18.6 OpenAPI Documentation

The OpenAPI spec is generated from the shared Zod schemas through `zod-to-openapi` and served at `/api/v1/docs`. It is disabled in production by default and enabled only with `ENABLE_API_DOCS=true` in dev or staging (AD-6). See [API.md](./API.md) header and §9.

## 19. Admin UI Architecture (Phase 4 Detail)

### 19.1 Component Tree

```text
apps/web/app/admin/
├── layout.tsx                     # Sidebar shell, auth guard (SSR check)
├── login/
│   └── page.tsx
├── (dashboard)/
│   ├── page.tsx                   # Overview: counts, recent messages, views
│   ├── profile/
│   │   └── page.tsx
│   ├── social-links/
│   │   └── page.tsx
│   ├── projects/
│   │   ├── page.tsx                # List + reorder
│   │   ├── new/page.tsx
│   │   └── [id]/
│   │       ├── page.tsx            # Edit form
│   │       └── revisions/page.tsx
│   ├── skills/
│   │   └── page.tsx                # Categories + nested skills, DnD
│   ├── experience/page.tsx
│   ├── education/page.tsx
│   ├── certifications/page.tsx
│   ├── blog/
│   │   ├── page.tsx
│   │   ├── new/page.tsx
│   │   └── [id]/page.tsx
│   ├── testimonials/page.tsx
│   ├── media/page.tsx              # Library grid, upload dropzone
│   ├── inbox/
│   │   ├── page.tsx
│   │   └── [id]/page.tsx
│   ├── settings/page.tsx           # Site settings, theme, nav, SEO defaults
│   ├── audit-log/page.tsx
│   └── backup/page.tsx

apps/web/components/admin/
├── layout/
│   ├── Sidebar.tsx
│   ├── Topbar.tsx
│   └── MobileDrawer.tsx
├── data-table/
│   ├── DataTable.tsx                # Generic shadcn table wrapper
│   ├── StatusBadge.tsx
│   └── RowActions.tsx
├── forms/
│   ├── ProjectForm.tsx
│   ├── BlogPostForm.tsx
│   ├── ProfileForm.tsx
│   ├── SiteSettingsForm.tsx
│   └── fields/                      # Reusable RHF-bound field components
│       ├── TextField.tsx
│       ├── TextareaField.tsx
│       ├── RichTextField.tsx        # Tiptap wrapper
│       ├── TagMultiSelect.tsx
│       ├── MediaPickerField.tsx
│       └── StatusToggleField.tsx
├── dnd/
│   ├── SortableList.tsx             # @dnd-kit wrapper, generic
│   └── SortableItem.tsx
├── media/
│   ├── MediaLibraryGrid.tsx
│   ├── MediaUploadDropzone.tsx
│   └── MediaPickerDialog.tsx
├── inbox/
│   ├── MessageList.tsx
│   └── MessageDetail.tsx
└── providers/
    ├── AuthProvider.tsx              # Access token in memory, refresh logic
    └── QueryProvider.tsx             # TanStack Query client

apps/web/lib/admin/
├── api-client.ts                    # fetch wrapper w/ auto-refresh-on-401
├── auth-context.tsx
├── hooks/
│   ├── use-projects.ts
│   ├── use-blog-posts.ts
│   ├── use-media.ts
│   ├── use-contact-messages.ts
│   └── use-revalidate.ts
└── schemas/                          # Re-exported from @portfolio/shared
```

### 19.2 State Management Decision

| Concern | Choice | Why | Alternative Considered |
| --- | --- | --- | --- |
| Server state (all DB-backed data: projects, posts, messages, etc.) | TanStack Query (React Query) v5 | Built-in caching, background refetch, mutation/optimistic-update primitives, automatic retry-on-401-then-refresh via a custom queryFn wrapper, devtools for debugging a content-heavy admin | Plain useEffect + fetch — no caching/dedup, far more boilerplate for the admin endpoints |
| Form state | react-hook-form + @hookform/resolvers/zod | Uncontrolled-input performance (important for long project/blog forms with rich text), schema validation reuses the exact same Zod schema as the backend (packages/shared), minimal re-renders | Formik — more re-renders, less active maintenance, weaker TS inference |
| Global UI state (sidebar collapsed, active theme) | React Context (no external lib) | State is tiny and low-frequency; a full state library is unjustified overhead | Zustand — fine alternative, but unnecessary given the small surface area |
| Auth state (access token) | React Context, token held in a module-level variable (not even useState, to avoid any render-triggered leakage path), never localStorage | Matches Architecture.md §7 security decision (in-memory only) | Redux/Zustand-persisted token — explicitly rejected, persistence to any browser storage increases XSS exfiltration risk |

### 19.3 API Client with Auto-Refresh

Contract (code and rules are owned by [authentication_and_security.md](./authentication_and_security.md) §8.2, §8.3 and §14.4):

- The access token and CSRF token live in JavaScript memory only. Never `localStorage`, never a readable cookie.
- On page load the admin shell calls `/auth/refresh` once (cookie sent by the browser) and stores both tokens from the response body.
- On `401 TOKEN_EXPIRED`, the client refreshes once and retries the original request. A `409 CONFLICT` from two tabs racing means wait and retry with the successor token. Only an explicit `401` clears the session and redirects to `/admin/login`.

### 19.4 TanStack Query Hook Example

```typescript
// apps/web/lib/admin/hooks/use-projects.ts
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "../api-client";
import { CreateProjectInput, UpdateProjectInput } from "@portfolio/shared";

export function useAdminProjects() {
  return useQuery({
    queryKey: ["admin", "projects"],
    queryFn: () => apiFetch<Project[]>("/admin/projects"),
  });
}

export function useCreateProject() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateProjectInput) =>
      apiFetch<Project>("/admin/projects", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "projects"] }),
  });
}

export function useUpdateProject(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateProjectInput) =>
      apiFetch<Project>(`/admin/projects/${id}`, {
        method: "PUT",
        body: JSON.stringify(input),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "projects"] });
      qc.invalidateQueries({ queryKey: ["admin", "projects", id] });
    },
    // Surfaces 409 CONFLICT from optimistic concurrency check (Architecture.md §12)
    onError: (err: ApiClientError) => {
      if (err.code === "CONFLICT") {
        toast.error("This was edited elsewhere. Reload to see the latest version.");
      }
    },
  });
}
```

### 19.5 Form Example (react-hook-form + Zod)

```tsx
// apps/web/components/admin/forms/ProjectForm.tsx
"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { createProjectSchema, CreateProjectInput } from "@portfolio/shared";
import { useCreateProject } from "@/lib/admin/hooks/use-projects";
import { Form, FormField, FormItem, FormLabel, FormControl, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { RichTextField } from "./fields/RichTextField";
import { TagMultiSelect } from "./fields/TagMultiSelect";
import { Button } from "@/components/ui/button";

export function ProjectForm() {
  const form = useForm<CreateProjectInput>({
    resolver: zodResolver(createProjectSchema), // SAME schema the API validates with
    defaultValues: {
      title: "", slug: "", summary: "", featured: false, status: "DRAFT", tagIds: [],
    },
  });

  const createProject = useCreateProject();

  function onSubmit(values: CreateProjectInput) {
    createProject.mutate(values, {
      onSuccess: () => toast.success("Project created"),
      onError: (err: ApiClientError) => toast.error(err.message),
    });
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <FormField
          control={form.control}
          name="title"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Title</FormLabel>
              <FormControl><Input {...field} /></FormControl>
              <FormMessage /> {/* auto-renders Zod error for this field */}
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="approach"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Approach</FormLabel>
              <FormControl><RichTextField {...field} /></FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="tagIds"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Tech Tags</FormLabel>
              <FormControl><TagMultiSelect {...field} /></FormControl>
            </FormItem>
          )}
        />
        <Button type="submit" disabled={createProject.isPending}>
          {createProject.isPending ? "Saving..." : "Save Project"}
        </Button>
      </form>
    </Form>
  );
}
```

### 19.6 Drag-and-Drop Reordering (Admin)

Library: @dnd-kit/core + @dnd-kit/sortable — chosen over react-beautiful-dnd (unmaintained) because it's actively maintained, fully keyboard-accessible out of the box (arrow keys + space to pick up/drop — satisfies WCAG 2.1 AA), and has a small bundle footprint.

```tsx
// apps/web/components/admin/dnd/SortableList.tsx
"use client";

import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors } from "@dnd-kit/core";
import { arrayMove, SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy } from "@dnd-kit/sortable";

interface SortableListProps<T extends { id: string }> {
  items: T[];
  onReorder: (payload: { id: string; beforeId: string | null; afterId: string | null }) => void;
  renderItem: (item: T) => React.ReactNode;
}

export function SortableList<T extends { id: string }>({ items, onReorder, renderItem }: SortableListProps<T>) {
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  function handleDragEnd(event: any) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = items.findIndex((i) => i.id === active.id);
    const newIndex = items.findIndex((i) => i.id === over.id);
    const reordered = arrayMove(items, oldIndex, newIndex);

    const movedId = active.id as string;
    const idx = reordered.findIndex((i) => i.id === movedId);
    onReorder({
      id: movedId,
      beforeId: reordered[idx - 1]?.id ?? null,
      afterId: reordered[idx + 1]?.id ?? null,
    });
  }

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
      <SortableContext items={items.map((i) => i.id)} strategy={verticalListSortingStrategy}>
        {items.map(renderItem)}
      </SortableContext>
    </DndContext>
  );
}
```

## 20. Public Site Architecture (Phase 5 Detail)

### 20.1 Component Tree

```text
apps/web/app/(public)/
├── layout.tsx                      # Nav, footer, theme provider
├── page.tsx                        # Home
├── about/page.tsx
├── projects/
│   ├── page.tsx                    # Grid + filters
│   └── [slug]/page.tsx             # Case study detail
├── blog/
│   ├── page.tsx
│   └── [slug]/page.tsx
├── contact/page.tsx
├── not-found.tsx                   # Custom 404
├── error.tsx                       # Custom error boundary
├── sitemap.ts
├── robots.ts
└── rss.xml/route.ts

apps/web/app/api/
├── revalidate/route.ts             # Internal ISR webhook (shared-secret protected)
└── og/route.tsx                    # Dynamic OG image generator (@vercel/og)

apps/web/components/public/
├── layout/
│   ├── NavBar.tsx
│   ├── Footer.tsx
│   └── ThemeToggle.tsx
├── home/
│   ├── Hero.tsx
│   ├── AnimatedTagline.tsx
│   ├── StatsBar.tsx
│   ├── FeaturedProjects.tsx
│   ├── AboutTeaser.tsx
│   ├── SkillsPreview.tsx
│   ├── ExperienceTimeline.tsx
│   └── ContactCta.tsx
├── projects/
│   ├── ProjectCard.tsx
│   ├── ProjectFilterBar.tsx
│   ├── ProjectGrid.tsx
│   └── CaseStudySection.tsx
├── blog/
│   ├── BlogCard.tsx
│   ├── BlogList.tsx
│   └── MdxRenderer.tsx
├── shared/
│   ├── TagPill.tsx
│   ├── SocialLinks.tsx
│   ├── StatusBadge.tsx
│   └── SectionHeading.tsx
└── seo/
    ├── JsonLd.tsx                   # generic <script> injector
    └── jsonld-builders.ts           # Person, Project, BlogPosting builders

apps/web/lib/public/
├── api.ts                           # Server-side fetch wrapper (tagged, cached)
└── site-settings.ts                 # Fetches + caches SiteSetting singleton
```

### 20.2 Data Fetching Pattern (RSC + Tag-Based ISR)

```typescript
// apps/web/lib/public/api.ts
const API_BASE = process.env.API_INTERNAL_URL!;

/**
 * Server-side fetch used inside React Server Components.
 * `next.tags` enables surgical on-demand revalidation (Architecture.md §11):
 * editing one project only busts `project:<slug>` + `projects:list`,
 * not the whole site.
 */
export async function getPublicProjects(params?: { tag?: string; search?: string }) {
  const qs = new URLSearchParams(params as Record<string, string>).toString();
  const res = await fetch(`${API_BASE}/projects?${qs}`, {
    next: { tags: ["projects:list"], revalidate: 3600 },
  });
  if (!res.ok) return { items: [], total: 0 }; // graceful degradation, never throws to the page
  const body = await res.json();
  return body.data;
}

export async function getProjectBySlug(slug: string) {
  const res = await fetch(`${API_BASE}/projects/${slug}`, {
    next: { tags: [`project:${slug}`], revalidate: 3600 },
  });
  if (res.status === 404) return null;
  if (!res.ok) return null; // let the page render a "temporarily unavailable" state, not crash
  const body = await res.json();
  return body.data;
}
```

### 20.3 Internal Revalidation Route

The web app exposes `POST /api/internal/revalidate`, called only server-to-server by the Express API with the shared secret in a header. The secret is compared in constant time (`timingSafeEqual`). The route name and flow are owned by [PRD.md](./PRD.md) §6.2 and the request/response contract by [API.md](./API.md) §8.

### 20.4 generateMetadata Implementation

```tsx
// apps/web/app/(public)/projects/[slug]/page.tsx
import { Metadata } from "next";
import { getProjectBySlug } from "@/lib/public/api";
import { getSiteSettings } from "@/lib/public/site-settings";

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const project = await getProjectBySlug(params.slug);
  const settings = await getSiteSettings();
  if (!project) return { title: "Project not found" };

  const title = `${project.title} | ${settings.siteTitle}`;
  const description = project.summary;
  const ogImageUrl = `${settings.siteUrl}/api/og?title=${encodeURIComponent(project.title)}&type=project`;

  return {
    title,
    description,
    alternates: { canonical: `${settings.siteUrl}/projects/${project.slug}` },
    openGraph: {
      title,
      description,
      url: `${settings.siteUrl}/projects/${project.slug}`,
      siteName: settings.siteTitle,
      images: [{ url: ogImageUrl, width: 1200, height: 630 }],
      type: "article",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImageUrl],
    },
    robots: { index: true, follow: true },
  };
}
```

### 20.5 JSON-LD Implementation

```tsx
// apps/web/components/public/seo/JsonLd.tsx
export function JsonLd({ data }: { data: Record<string, unknown> }) {
  return (
    <script
      type="application/ld+json"
      // JSON.stringify output is safe here — structured data, not user HTML
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
    />
  );
}
```

```typescript
// apps/web/components/public/seo/jsonld-builders.ts
export function buildPersonJsonLd(profile: Profile, siteUrl: string) {
  return {
    "@context": "https://schema.org",
    "@type": "Person",
    name: profile.fullName,
    jobTitle: profile.headline,
    url: siteUrl,
    email: `mailto:${profile.email}`,
    sameAs: profile.socialLinks.map((s: SocialLink) => s.url),
    image: profile.avatarUrl,
  };
}

export function buildProjectJsonLd(project: Project, siteUrl: string) {
  return {
    "@context": "https://schema.org",
    "@type": "CreativeWork",
    name: project.title,
    description: project.summary,
    url: `${siteUrl}/projects/${project.slug}`,
    image: project.coverMedia?.url,
    keywords: project.tags.map((t: any) => t.tag.name).join(", "),
    ...(project.githubUrl && { codeRepository: project.githubUrl }),
  };
}

export function buildBlogPostingJsonLd(post: BlogPost, siteUrl: string) {
  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.excerpt,
    datePublished: post.publishedAt,
    dateModified: post.updatedAt,
    author: { "@type": "Person", name: "Pratik Kolambkar" },
    url: `${siteUrl}/blog/${post.slug}`,
    image: post.coverMedia?.url,
  };
}
```

Usage in page component:

```tsx
// apps/web/app/(public)/projects/[slug]/page.tsx (excerpt)
<JsonLd data={buildProjectJsonLd(project, settings.siteUrl)} />
```

### 20.6 Sitemap & Robots

```typescript
// apps/web/app/(public)/sitemap.ts
import { MetadataRoute } from "next";
import { getPublicProjects, getPublicBlogPosts } from "@/lib/public/api";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL!;
  const [{ items: projects }, { items: posts }] = await Promise.all([
    getPublicProjects(), getPublicBlogPosts(),
  ]);

  const staticRoutes = ["", "/about", "/projects", "/blog", "/contact"].map((path) => ({
    url: `${siteUrl}${path}`,
    lastModified: new Date(),
    changeFrequency: "weekly" as const,
    priority: path === "" ? 1 : 0.8,
  }));

  const projectRoutes = projects.map((p: Project) => ({
    url: `${siteUrl}/projects/${p.slug}`,
    lastModified: p.updatedAt,
    changeFrequency: "monthly" as const,
    priority: 0.7,
  }));

  const postRoutes = posts.map((p: BlogPost) => ({
    url: `${siteUrl}/blog/${p.slug}`,
    lastModified: p.updatedAt,
    changeFrequency: "monthly" as const,
    priority: 0.6,
  }));

  return [...staticRoutes, ...projectRoutes, ...postRoutes];
}
```

```typescript
// apps/web/app/(public)/robots.ts
import { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: "/admin" },
    ],
    sitemap: `${process.env.NEXT_PUBLIC_SITE_URL}/sitemap.xml`,
  };
}
```

Admin noindex enforcement (belt-and-suspenders with robots.ts disallow):

```tsx
// apps/web/app/admin/layout.tsx (excerpt)
export const metadata: Metadata = {
  robots: { index: false, follow: false, nocache: true },
};
```

### 20.7 Dynamic OG Image Generation

```tsx
// apps/web/app/api/og/route.tsx
import { ImageResponse } from "next/og";

export const runtime = "edge";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const title = searchParams.get("title") ?? "Pratik Kolambkar";

  return new ImageResponse(
    (
      <div style={{
        width: "100%", height: "100%", display: "flex", flexDirection: "column",
        justifyContent: "center", padding: "80px", background: "#0A0A0B", color: "#FAFAFA",
      }}>
        <div style={{ fontSize: 24, color: "#A3FF4D", fontFamily: "monospace" }}>pratikkolambkar.dev</div>
        <div style={{ fontSize: 64, fontWeight: 700, marginTop: 24 }}>{title}</div>
      </div>
    ),
    { width: 1200, height: 630 }
  );
}
```

### 20.8 RSS Feed

```typescript
// apps/web/app/(public)/rss.xml/route.ts
import { getPublicBlogPosts } from "@/lib/public/api";

export async function GET() {
  const { items: posts } = await getPublicBlogPosts();
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL!;

  const itemsXml = posts.map((p: BlogPost) => `
    <item>
      <title>${escapeXml(p.title)}</title>
      <link>${siteUrl}/blog/${p.slug}</link>
      <description>${escapeXml(p.excerpt)}</description>
      <pubDate>${new Date(p.publishedAt).toUTCString()}</pubDate>
      <guid>${siteUrl}/blog/${p.slug}</guid>
    </item>`).join("");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
    <rss version="2.0"><channel>
      <title>Pratik Kolambkar — Blog</title>
      <link>${siteUrl}</link>
      <description>Engineering notes and project write-ups</description>
      ${itemsXml}
    </channel></rss>`;

  return new Response(xml, { headers: { "Content-Type": "application/rss+xml" } });
}

function escapeXml(s: string) {
  return s.replace(/[<>&'"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" }[c]!));
}
```

## 21. Deployment Architecture (Phase 6 Detail)

### 21.1 Prerequisites Checklist

| # | Item | Notes |
| --- | --- | --- |
| 1 | GitHub repository created, monorepo pushed | apps/web, apps/api, packages/shared |
| 2 | Neon account + project created | Note both pooled and direct connection strings |
| 3 | Supabase account + project created | Create a Storage bucket (portfolio-media), set public read policy |
| 4 | Resend account + sender domain verified (or use onboarding@resend.dev for testing) | Needed for contact form emails |
| 5 | Vercel account, connected to GitHub | — |
| 6 | Render account, connected to GitHub | — |
| 7 | Domain purchased (if Approach A chosen per Architecture.md §6) | e.g., Namecheap, Google Domains, Cloudflare Registrar |

### 21.2 Step-by-Step Deployment

#### Step 1 — Neon (Database)

Create a Neon project → region closest to Render's region (reduces latency).
Copy two connection strings from the Neon dashboard:
DATABASE_URL — pooled (...neon.tech/db?pgbouncer=true&connection_limit=1)
DIRECT_URL — direct (used only by prisma migrate)
In apps/api/prisma/schema.prisma, confirm:
```prisma
datasource db {
  provider  = "postgresql"
  url       = env("DATABASE_URL")
  directUrl = env("DIRECT_URL")
}
```

#### Step 2 — Supabase (Storage)

Create a new Supabase project.
Storage → create bucket portfolio-media, set to public (read-only public access; writes only via service-role key from the API).
Copy SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (Project Settings → API) — service role key is server-only, never shipped to the frontend.

#### Step 3 — Resend (Email)

Create account, verify a sending domain (or use the sandbox domain for initial testing).
Copy RESEND_API_KEY.

#### Step 4 — Render (Backend API)

New → Web Service → connect GitHub repo, root directory apps/api.
Build Command:
```bash
```

pnpm install --frozen-lockfile && pnpm --filter api build
Start Command:
```bash
```

pnpm --filter api prisma migrate deploy && pnpm --filter api start
Running migrate deploy in the start command (not build command) ensures migrations run against the live DIRECT_URL each deploy, applied before the server begins accepting traffic.

Add all environment variables from Architecture.md §14.2 in the Render dashboard.
Set Health Check Path to /api/v1/health.
Deploy, confirm build logs show successful migration + server start.

#### Step 5 — Vercel (Frontend)

Import project → root directory apps/web, framework preset "Next.js".
Add all environment variables from Architecture.md §14.1 in Vercel's dashboard (set for Production, Preview, and Development as appropriate — API_INTERNAL_URL should point to the Render service URL even in Preview, or a staging API if you later add one).
Build command (default is fine): pnpm --filter web build — configure via vercel.json if using Turborepo remote filtering.
Deploy.

#### Step 6 — Domain & DNS (Approach A)

| Record Type | Host | Value | Purpose |
| --- | --- | --- | --- |
| CNAME | www | cname.vercel-dns.com | Vercel frontend |
| A | @ (apex) | 76.76.21.21 (Vercel's current apex IP — confirm in Vercel dashboard at setup time) | Apex domain → Vercel |
| CNAME | api | <your-service>.onrender.com | Render backend |
| TXT | @ | (Vercel domain verification value, shown in Vercel UI) | Domain ownership proof |

After DNS propagates (minutes to ~24h):

In Vercel → Project → Settings → Domains, add pratikkolambkar.dev and www.pratikkolambkar.dev.
In Render → Service → Settings → Custom Domain, add api.pratikkolambkar.dev.
Both platforms auto-provision SSL (Let's Encrypt) once DNS resolves correctly.

#### Step 7 — Seed the Database (One-Time)

```bash
```

# From local machine, pointed at the PRODUCTION DIRECT_URL via a temporary .env
cd apps/api
ADMIN_EMAIL=kolambkarpratik05@gmail.com \
ADMIN_PASSWORD="<strong-password-set-once>" \
DATABASE_URL="<neon-pooled-url>" \
DIRECT_URL="<neon-direct-url>" \
pnpm prisma db seed
Never commit ADMIN_PASSWORD anywhere. Run this command once, locally, using a temporary shell export or a local-only .env.production.local file (gitignored), then delete it.

#### Step 8 — Optional Uptime Ping

Configure a free uptime monitor (UptimeRobot, cron-job.org) to GET https://api.pratikkolambkar.dev/api/v1/health every 10–14 minutes — reduces (not eliminates) Render free-tier sleep frequency. Documented as optional per PRD since public pages don't depend on API liveness (Architecture.md P1).

### 21.3 First-Run Checklist

| # | Check | How to Verify |
| --- | --- | --- |
| 1 | API health check green | curl https://api.pratikkolambkar.dev/api/v1/health → 200 { status: "ok" } |
| 2 | DB migrated + seeded | Admin login succeeds with seeded credentials |
| 3 | CORS correctly configured | Admin login from https://pratikkolambkar.dev succeeds; a request from an unlisted origin (test via curl with Origin header) is rejected |
| 4 | Cookies set correctly | DevTools → Application → Cookies shows refreshToken as HttpOnly, Secure, SameSite=Lax, domain .pratikkolambkar.dev |
| 5 | Revalidation secret matches | Publish a test project in admin, confirm it appears on /projects within seconds without a redeploy |
| 6 | Contact form end-to-end | Submit test message → appears in Admin Inbox AND arrives via email |
| 7 | Media upload works | Upload an image in admin, confirm it's reachable via its Supabase public URL |
| 8 | Resume download works | /about → download button returns the seeded/uploaded PDF |
| 9 | Public pages render with API "asleep" | Manually stop/suspend Render service, reload homepage → still renders from ISR cache |
| 10 | Lighthouse ≥ 95 all categories | Run Lighthouse (mobile) against the production homepage, projects list, and a project detail page |
| 11 | Sitemap & robots reachable | /sitemap.xml and /robots.txt return valid content |
| 12 | /admin unreachable when logged out | Incognito window → /admin redirects to /admin/login, never shows dashboard content |
| 13 | JSON-LD validates | Paste homepage and a project page URL into Google's Rich Results Test |
| 14 | Backup export/import round-trip | Export JSON from admin, wipe a test field, import, confirm restore |

### 21.4 Rollback Procedure

| Failure | Rollback Action |
| --- | --- |
| Bad frontend deploy | Vercel → Deployments → "Promote to Production" on the last known-good deployment (instant, no rebuild) |
| Bad backend deploy / migration | Render → Manual Deploy → redeploy previous commit; if migration is destructive, restore from the most recent pg_dump/Neon branch snapshot before reapplying |
| Bad content edit | Admin → Project/Post → Revisions tab → Restore previous revision (Architecture.md content versioning) |
| Full content corruption | Admin → Backup → Import last known-good JSON export |
