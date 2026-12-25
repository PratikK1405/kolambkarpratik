# Testing, QA & Debugging Guide

**Repository note.** The current repository uses `backend/` for the Express API and `frontend/` for the Vite React app. Paths starting with `apps/` refer to the target monorepo layout in Architecture.md §5.

**Purpose.** This document is the working quality gate for implementation and release. It defines what to test, where to test it, how to diagnose common failures, and what evidence is required before deploying. It does not replace the source documents: when the implementation differs from a documented contract, record the discrepancy and resolve it explicitly rather than silently changing expected behavior.

## 1. Quality Goals

| ID | Goal | Acceptance Signal |
|---|---|---|
| QG-01 | Public pages remain usable when Render is asleep or unavailable | Previously generated public pages render from the Vercel cache without a runtime API dependency |
| QG-02 | Admin and API authorization cannot be bypassed | Every admin API route denies unauthenticated calls; the web admin gate protects the shell and the API independently validates access tokens |
| QG-03 | Content changes are safe | Validation rejects invalid input; optimistic concurrency detects stale edits; project/blog revisions can be restored |
| QG-04 | Visitors cannot retrieve drafts or soft-deleted content | Public queries enforce `status = PUBLISHED` and `deletedAt IS NULL` where applicable |
| QG-05 | Uploads and rich text are handled safely | Server-side type/size validation, sanitization, and media-reference checks are covered by automated tests |
| QG-06 | The site is accessible and responsive | WCAG 2.1 AA-oriented checks, keyboard flows, reduced-motion behavior, and 320px layout checks pass |
| QG-07 | Releases are reproducible | Frozen-lockfile install, lint, type-check, tests, and builds pass in CI |
| QG-08 | Failures are diagnosable | Structured logs contain useful request context and redact credentials, cookies, and tokens |

## 2. Testing Layers and Ownership

| Layer | Tools | What It Covers | Typical Trigger |
|---|---|---|---|
| Static checks | TypeScript, ESLint, formatter | Types, lint rules, formatting, import and package errors | Every pull request |
| Unit tests | Vitest | Pure functions, schemas, token helpers, lockout duration, ordering, sanitizers | Every pull request |
| API integration | Vitest + Supertest + isolated test database | Express middleware, route contracts, Prisma interactions, authentication and rate limiting | Every pull request |
| Web component tests | Vitest + React Testing Library where useful | Admin forms, validation messages, loading/error states, UI interactions | Every pull request |
| End-to-end | Playwright | Login, session restore, CRUD, publish/revalidate, contact, responsive flows | Main branch / release candidate |
| Accessibility | axe-core + Playwright and manual keyboard checks | Semantics, labels, contrast checks, keyboard operability | Every pull request for key routes; full pass before release |
| Build and deployment smoke | Production builds, HTTP checks, manual checklist | Environment configuration, migrations, health checks, ISR resilience | Every deployment |
| Security verification | Automated regression tests, dependency audit, Gitleaks; passive external scan before release | Auth boundaries, CSRF, injection, upload abuse, secrets and headers | CI and each release |

### 2.1 Test Environment Rules

1. **Never run destructive tests against production data.** Use a local PostgreSQL instance or an isolated Neon test branch/database.
2. Automated tests must use synthetic contact messages, test credentials, and test storage paths. Do not copy real messages or credentials into fixtures.
3. Mock Resend for unit/integration tests. For storage integration tests, use a dedicated test bucket or mock the storage service.
4. Do not rely on real Render cold starts in every CI run. Test timeout and retry behavior with controlled mocks; confirm the real deployment behavior during the release smoke test.
5. Keep test secrets separate from development and production. Provide a dedicated test `.env` file that is gitignored.
6. Freeze time only within individual tests and restore real timers after each test to avoid contaminating later tests.

## 3. Proposed Repository Test Layout

```text
portfolio/
├── apps/
│   ├── api/
│   │   └── tests/
│   │       ├── unit/
│   │       │   ├── schemas.test.ts
│   │       │   ├── tokens.test.ts
│   │       │   ├── lockout.test.ts
│   │       │   ├── reorder.test.ts
│   │       │   └── sanitize.test.ts
│   │       ├── integration/
│   │       │   ├── auth.login.test.ts
│   │       │   ├── auth.refresh.test.ts
│   │       │   ├── admin.authorization.test.ts
│   │       │   ├── projects.test.ts
│   │       │   ├── contact.test.ts
│   │       │   └── media.test.ts
│   │       └── helpers/
│   │           ├── test-app.ts
│   │           ├── test-admin.ts
│   │           ├── reset-db.ts
│   │           └── fixtures.ts
│   └── web/
│       ├── tests/
│       │   ├── components/
│       │   └── e2e/
│       │       ├── public-pages.spec.ts
│       │       ├── admin-auth.spec.ts
│       │       ├── project-publishing.spec.ts
│       │       ├── contact-form.spec.ts
│       │       ├── accessibility.spec.ts
│       │       └── responsive.spec.ts
│       └── playwright.config.ts
├── packages/
│   └── shared/
│       └── src/**/*.test.ts
└── .github/workflows/ci.yml
```

The exact layout may be adjusted to the repository's final workspace configuration, but the test responsibilities should remain identifiable.

## 4. Required CI Gate

Run the following checks in a stable order. Adapt the package-filter syntax to the final `package.json` scripts, but do not silently omit a gate.

```bash
pnpm install --frozen-lockfile
pnpm lint
pnpm typecheck
pnpm test:unit
pnpm test:integration
pnpm --filter shared build
pnpm --filter api build
pnpm --filter web build
pnpm audit --prod --audit-level=high
```

Security scanning should run in CI as described in `authentication_and_security.md`:

```bash
gitleaks detect --redact
```

### 4.1 Blocking vs. Informational Checks

**Block merge/release:** install, lint, type-check, unit tests, integration tests, production builds, high/critical production dependency audit, secret scan, database migration validation, and required authorization/security regression tests.

**May be scheduled separately, but must be reviewed:** full moderate-severity dependency audit, wider browser matrix, full Lighthouse runs, and passive production security-header scans. Any critical finding blocks release regardless of the nominal schedule.

### 4.2 CI Workflow Expectations

- Run lint, type-check, unit and integration tests, migration validation, and builds on every pull request.
- Run Playwright smoke/E2E tests on merges to the main branch or on a release candidate, depending on runner cost.
- Use a test database created for the job and ensure cleanup runs even after test failure.
- Upload Playwright traces/screenshots only on failure; confirm they contain no credentials or sensitive message content.
- Cache package-manager downloads where safe, but do not reuse mutable production data or secrets in build caches.

## 5. Unit Test Plan

### 5.1 Shared Zod Schemas

| Test Case | Input | Expected Result |
|---|---|---|
| Valid project | Required fields within limits | Parses successfully and applies documented defaults |
| Missing required title | Project without title | `VALIDATION_ERROR` after route middleware maps Zod issues |
| Excessive title/summary | Values exceeding max length | Rejected |
| Unknown server-owned field | Include `viewCount`, `deletedAt`, `order`, `createdAt`, or `updatedAt` in a create payload | Rejected by `.strict()` schema, except fields explicitly allowed by the relevant update schema |
| Safe URL | `https://example.com` | Accepted |
| Unsafe URL | `javascript:alert(1)`, `data:text/html,...`, protocol-relative URL | Rejected by URL schema |
| Optional social URL | Valid `mailto:` for an email link | Accepted by `socialUrl` |
| Pagination bounds | `pageSize=0`, `pageSize=51`, non-integer page | Rejected or normalized only as explicitly defined in the schema |
| Invalid slug | Uppercase, spaces, repeated separators, too-short value | Rejected |
| Contact honeypot | `website` is not empty | Schema or contact service follows the specified bot-handling behavior; route returns fake success and creates no side effects |

Note: test the exact schema behavior used by the final implementation. Some schemas default absent fields and others reject unknown fields; tests must match the actual shared definitions rather than infer behavior from a UI form.

### 5.2 Token Helpers

Test that:

- Access tokens contain the required `sub`, `sid`, `csrf`, `iss`, `aud`, `iat`, `exp`, and `jti` claims.
- Verification pins `HS256`, the expected issuer, and the expected audience.
- Missing claims, invalid signatures, wrong audience, wrong issuer, `alg: none`, and expired tokens fail closed.
- An access token signed with `ADMIN_GATE_SECRET` is not accepted by the API access-token verifier; a gate token is not accepted as an access token.
- Refresh tokens contain 32 random bytes encoded as base64url and only their SHA-256 hashes are persisted.
- `constantTimeEqual` returns false for different values and different lengths without throwing.
- The raw refresh token, access token, gate token, and CSRF value never appear in expected log payloads.

### 5.3 Lockout Algorithm

Cover the expected duration mapping:

| Consecutive Failures | Expected Lock |
|---:|---|
| 1–4 | No lock |
| 5 | 15 minutes |
| 6 | 30 minutes |
| 7 | 60 minutes |
| 8 | 2 hours |
| 9+ | Doubles per failure, capped at 24 hours |

Also test counter reset on successful login and verify failures while a lock is active do not extend the lock indefinitely.

### 5.4 Reordering

Test the fractional-ordering service for:

- Moving an item between two valid neighbors.
- Moving an item to the start and to the end.
- Rejecting or safely handling missing IDs and inconsistent neighbor IDs.
- Reordering within the correct parent scope (for example, project images only within that project; skills only within a category).
- Triggering renormalization when the gap threshold is reached.
- Preserving unique, deterministic ordering after renormalization.
- Handling concurrent reorder requests without corrupting the list.

Because database `order` columns are `Float`, test that values sent to Prisma are finite and that the renormalization path restores well-spaced values.

### 5.5 Sanitization

Unit-test the sanitizers with representative malicious inputs:

- HTML `<script>` elements and event-handler attributes are removed.
- `javascript:` and protocol-relative links are removed or rejected.
- Safe headings, paragraphs, lists, code, and links survive according to the allowlist.
- Tiptap documents with unsupported node/mark types, excessive depth, too many nodes, invalid heading levels, or unsafe link URLs are rejected.
- Contact message content is stored/rendered as plain text, not parsed as HTML.
- XML escaping covers `&`, `<`, `>`, single quote, and double quote in RSS content.

## 6. API Integration Test Plan

All integration tests should send requests through the Express app and assert the real status code, response envelope, headers, and database state. Inject or mock external providers at the service boundary.

### 6.1 Common API Contract

For each route group, verify:

- Success responses match `{ success: true, data, meta?, warning? }`.
- Failure responses match `{ success: false, error: { code, message, details? } }`.
- Production responses never expose stack traces, raw Prisma messages, SQL, secrets, token values, or filesystem paths.
- Public GET caching and admin/auth `Cache-Control: no-store, private` behavior match `API.md`.
- Pagination metadata is correct and pages do not duplicate or skip records under a stable dataset.
- Unknown origins receive `403`; allowlisted preflight requests receive the expected CORS headers.
- Rate-limited requests return `429 RATE_LIMITED` and an appropriate `Retry-After` header.

### 6.2 Authentication and Authorization

Use `authentication_and_security.md` §22 as the authoritative detailed security matrix. At minimum, cover:

- Valid login; invalid password; unknown email; generic error body for both failures.
- Exactly one password-hash verification path for real and unknown users, using the dummy Argon2id hash for an unknown email.
- Account lock after five consecutive failures, lock expiry, success reset, and security-notification behavior.
- No access to admin routes without a valid Bearer token.
- Expired access token returns `TOKEN_EXPIRED`; malformed or invalid token returns `UNAUTHORIZED`.
- Missing/wrong bound CSRF token on a mutation returns `403 CSRF_FAILED`.
- Refresh requires `X-Requested-With` and an allowed `Origin`.
- Refresh rotation, absolute 30-day lifetime, multi-tab 10-second race window, late replay detection, family revocation, and correct cookie-clearing behavior.
- Logout revokes the relevant session family and clears the refresh/gate cookies.
- Logout-all revokes all active refresh sessions.
- Password change verifies the current password, rejects an unchanged password, creates a new session for the current device, revokes prior sessions, audits the event, and attempts owner notification.
- Gate verification rejects invalid signatures, wrong audience, and expired tokens.
- Admin API docs stay disabled in production unless `ENABLE_API_DOCS=true`.

### 6.3 Public Content

| Route/Area | Required Tests |
|---|---|
| `GET /health` | Correct envelope and database connectivity status |
| `GET /profile` | Does not serialize the private `phone` field; social links ordered correctly |
| `GET /social-links` | Only intended public fields, stable ordering |
| `GET /projects` | Only published and non-deleted projects; pagination, search, tag filtering, sort behavior |
| `GET /projects/:slug` | Published project returned; draft, missing, and soft-deleted project return 404 |
| `POST /projects/:slug/view` | Increments only the view counter; failure does not block public page rendering |
| `GET /skill-categories` | Categories and nested skills are ordered correctly |
| Experience/education/certifications | Correct public fields and documented ordering |
| `GET /blog-posts` and detail | Published-only filtering, tags, reading time, sanitized content |
| `GET /testimonials` | Returns an empty array when the feature is disabled; otherwise only published and non-deleted records |
| `GET /site-settings` | Public-safe settings only; does not expose private or server-only values |
| `POST /contact` | Valid message stored before attempting email; honeypot has no side effects; rate-limit and validation failures behave as specified |

### 6.4 Admin CRUD and Data Integrity

For each resource group (projects, social links, skills/categories, experience, education, certifications, blog posts, testimonials, media, site settings, and inbox):

1. An unauthenticated request is rejected.
2. An authenticated valid request succeeds with the documented status and envelope.
3. Invalid field values are rejected with field-level validation details.
4. Updates do not allow mass assignment of server-owned columns.
5. Reorder requests update only the intended list and maintain consistent ordering.
6. Soft-deleted records disappear from public endpoints while remaining recoverable if the model supports revisions/soft delete.
7. Every successful admin mutation creates the expected audit event. An audit-write failure must be visible in security logs and must not be silently misrepresented as an audit success.
8. Duplicate slugs and other unique constraints map to a stable `409` or documented validation error, not an unhandled `500`.
9. Stale `updatedAt` values return `409 CONFLICT` and do not overwrite the newer record.
10. Project/blog restore first snapshots the current state, then restores the selected snapshot, allowing the restore itself to be undone.

### 6.5 Contact and Email Failure Cases

- Resend success marks the appropriate email status as sent.
- Resend failure after a new contact message is stored leaves the message in the inbox and marks notification status failed/pending as the implementation contract requires.
- A reply can only target the sender address already stored on the selected message; it must not accept an arbitrary recipient from the request body.
- Header-safety helpers remove CR/LF and control characters from any visitor input used in a subject or header.
- Owner notification errors are logged without including the full message body or secret values.

### 6.6 Media and Backup

- Image upload accepts only supported JPEG/PNG/WebP input by byte sniffing and re-encodes to WebP.
- PDF upload accepts only a verified PDF within the 10 MB cap and applies the documented active-content heuristic.
- A declared MIME type is never trusted on its own.
- An image exceeding 5 MB, PDF exceeding 10 MB, invalid bytes, oversized pixel dimensions, or corrupt image returns a controlled validation error.
- Supabase failure creates no dangling `Media` row.
- Media deletion is rejected when the media is referenced; deleting a project gallery item does not delete the underlying media unless explicitly requested through the media deletion flow.
- Backup export includes content data and the documented media references but excludes message inbox, audit log, revision history, and media binaries.
- Backup import validates the full snapshot and applies it atomically: invalid input restores nothing.
- Test export → import round-trip against an isolated test database and compare the relevant content records.

## 7. Frontend and End-to-End QA

### 7.1 Critical Public Journeys

| ID | Journey | Assertions |
|---|---|---|
| E2E-PUB-01 | Open home page | Hero content, main CTA, featured projects, and navigation render without console errors |
| E2E-PUB-02 | Navigate to project list and detail | Filters work; cards lead to correct detail pages; draft project URLs return 404 |
| E2E-PUB-03 | Switch theme | Selected theme persists on reload; first-load system preference is respected; no visible flash of the wrong theme |
| E2E-PUB-04 | Submit contact form | Client and server validation display errors; successful submit gives confirmation; API failure gives a friendly fallback with direct email link |
| E2E-PUB-05 | Open blog | Hidden/disabled blog section is not shown when settings disable it; published posts render sanitized content |
| E2E-PUB-06 | Open unknown route | Branded 404 appears, with a working home link |
| E2E-PUB-07 | Simulate view-counter failure | Page remains usable; network failure is not surfaced as a blocking page error |
| E2E-PUB-08 | API unavailable after a page is generated | Cached public page renders without contacting the live API during the visitor request |

### 7.2 Critical Admin Journeys

| ID | Journey | Assertions |
|---|---|---|
| E2E-ADM-01 | Visit `/admin` signed out | Redirects to `/admin/login`; dashboard data is absent from the DOM |
| E2E-ADM-02 | Log in correctly | Gate and refresh cookies are `httpOnly`; access and CSRF tokens are not in localStorage/sessionStorage |
| E2E-ADM-03 | Reload admin page | Session bootstrap refreshes from the cookie and restores the admin shell |
| E2E-ADM-04 | Create and edit a project | Required fields validate, successful save appears in the list, and stale edit produces a conflict prompt |
| E2E-ADM-05 | Publish project | Database save remains successful even when revalidation fails; the UI offers a retry that only revalidates |
| E2E-ADM-06 | Reorder projects | Pointer and keyboard reorder work; the new order persists after reload |
| E2E-ADM-07 | Upload media | Valid image shows preview; invalid file produces inline error; failed storage upload leaves no DB record |
| E2E-ADM-08 | Change password | Existing sessions are revoked as specified; current session is reissued; owner notification is attempted |
| E2E-ADM-09 | Logout then browser Back | Protected content does not become accessible again; user returns to login |
| E2E-ADM-10 | Export and restore backup | Confirmation is required before destructive import; counts and data match after restore |

### 7.3 Accessibility

Automated axe checks are a regression aid, not proof of WCAG conformance. Combine them with keyboard and visual checks.

- Run axe-core on Home, Projects, project detail, Blog, Contact, Admin Login, Admin Dashboard, and at least one long admin form.
- Confirm every field has an associated label and errors are announced through `aria-describedby`/`role="alert"` as appropriate.
- Confirm icon-only controls have accessible names, focus rings are visible, and keyboard focus order is sensible.
- Test the full create-project flow using only keyboard input, including sortable lists.
- Verify Draft/Published/Featured state is not conveyed by color alone.
- Test `prefers-reduced-motion: reduce`: typing effects become static, non-essential entrance/scroll animations stop, and controls remain understandable.
- Manually check color pairs against WCAG contrast requirements after final accent choices are confirmed.

### 7.4 Responsive QA

Use Playwright viewport projects or manual device emulation at 320, 375, 480, 768, 1024, 1280, and 1440 px.

Check that:

- No page has horizontal overflow at 320 px.
- Public navigation collapses to the mobile sheet below the configured breakpoint.
- Project/blog grids, timeline, stat bar, contact form, admin sidebar, tables, modals, and media picker adapt appropriately.
- Table-heavy admin modules remain usable on narrow screens, either through an intentional overflow container or stacked key-value layout.
- Touch targets meet the documented 44×44 px minimum where applicable.

## 8. ISR, Cache and Resilience Tests

The main architecture invariant is: **public browsing must not wait on a live Render API call**.

### 8.1 Required Scenarios

| Scenario | How to Test | Expected Behavior |
|---|---|---|
| Render API sleeps during a visitor request | Generate a page successfully, then stop/disable the API and request the cached URL | Last successful static/ISR output is served; no API-coupled loading spinner |
| Render unavailable during revalidation | Save content and force the internal revalidation call to fail | DB save remains successful, warning is shown, retry is available |
| Revalidation secret mismatch | Send internal webhook with an invalid secret | `403`; no tags are revalidated |
| Single project update | Trigger project publish/revalidation | Relevant project and list tags are invalidated; unrelated content is not unnecessarily invalidated |
| First build with unavailable API | Run a clean build while API is unreachable | Build behavior follows the documented policy; explicitly verify rather than assuming an existing ISR cache is available on a brand-new deployment |
| Contact form API failure | Block API call from browser | Friendly failure guidance and direct email link; no false claim that an unsaved message was queued |
| Project view increment fails | Mock network rejection | Main page render is unaffected |

### 8.2 Cache Verification Notes

- ISR only protects a page after a successful generation. A first-ever build or cache miss cannot serve a nonexistent prior snapshot; the implementation must explicitly define how a build behaves if its upstream API is down.
- Confirm tag names used by `fetch()` and the webhook are identical (for example, `projects:list`, `project:<slug>`, `posts:list`, `post:<slug>`).
- The `/api/revalidate` endpoint belongs to Next.js, not the Express `/api/v1` router. Test them independently.
- Public GET HTTP cache headers do not replace Next.js fetch-cache tags; verify both where required.

## 9. Database and Migration QA

### 9.1 Schema Checks

- Run `prisma validate` and generate the Prisma client in CI.
- Apply migrations to a clean test database and confirm expected model tables, enum types, relations, indexes, and unique constraints exist.
- Confirm singleton services use fixed IDs for `Profile` and `SiteSetting` and do not create duplicate singleton rows.
- Confirm `onDelete` behavior for every relation documented in `Database.md`.
- Confirm `Project` and `BlogPost` slugs are unique; joins use composite primary keys to prevent duplicate tag relationships.
- Verify `RefreshToken.tokenHash` is unique and `family`, `expiresAt`, and `revokedAt` are usable for rotation/revocation queries.
- Validate the `AdminUser` migration for `failedLoginAttempts` and `lockedUntil` required by the authentication specification.

### 9.2 Migration Workflow

Local development:

```bash
pnpm --filter api exec prisma validate
pnpm --filter api exec prisma migrate dev --name <descriptive_name>
```

Before merge, inspect the generated SQL for destructive changes and validate migrations against a clean database. Production deployment uses `prisma migrate deploy` against `DIRECT_URL` before the API accepts traffic, according to the finalized deployment topology.

Do not use `migrate dev` against production. Do not change production schema manually in a way that is absent from version control.

### 9.3 Seed Verification

Run the seed twice against an isolated database and verify that the second run does not create duplicates or overwrite an existing admin password.

Minimum assertions:

- Exactly one intended owner account exists with an Argon2id hash; plaintext password is absent from the database.
- Profile and SiteSetting singleton IDs are correct.
- Three project seed records exist with tags attached.
- Expected skill categories and skills, experience entries, education entries, and certification entries exist.
- Blog and testimonial examples remain drafts; testimonials are hidden by default.
- No Media rows are seeded without actual uploaded files.
- Placeholder GitHub/LinkedIn URLs are clearly identified and replaced before launch.

## 10. Security Regression Checklist

Use `authentication_and_security.md` §22 as the source of truth for the full 35-case security matrix. The following checks are mandatory release gates:

- [ ] Unknown-email and wrong-password login responses have the same generic message.
- [ ] Login rate limit and account lockout work, including lock expiry and CLI recovery.
- [ ] Every non-public API route requires the documented authentication controls.
- [ ] Access token validation pins algorithm, issuer, audience, expiry, and required claims.
- [ ] CSRF header binding, `Origin` validation, CORS preflight, and cookie endpoint markers are tested.
- [ ] Refresh race and replay tests verify `409` vs. `401` cookie behavior.
- [ ] No secrets/tokens/passwords leak in logs, API responses, browser storage, URLs, or committed files.
- [ ] Strict schemas reject mass-assignment fields and unsafe URL protocols.
- [ ] HTML/Tiptap sanitization and escaped contact-message rendering are tested.
- [ ] Upload tests cover spoofed MIME, size caps, corrupt image bytes, pixel limit, EXIF stripping, and PDF active-content markers.
- [ ] Admin routes have noindex/no-store protections; admin CSP has a nonce and does not allow `unsafe-inline` in `script-src`.
- [ ] Public pages use the documented ISR-compatible CSP strategy.
- [ ] Backup import is authenticated, schema-validated, confirmed by the UI, and transactional.
- [ ] API docs are off in production unless explicitly enabled.
- [ ] Gitleaks and production dependency audit pass.

Only run passive scanning or authorized tests against the project's own deployment. Avoid destructive scans against production.

## 11. Debugging Runbooks

### 11.1 General Triage Sequence

1. **Classify scope:** public page, admin UI, Express API, database, storage, email, or deployment pipeline.
2. **Reproduce safely:** use local/test environment and a minimal request; avoid using real visitor data.
3. **Capture evidence:** timestamp, route, request ID if available, status code, sanitized error code, relevant deployment identifier, and steps to reproduce.
4. **Inspect logs:** Vercel function logs for web issues; Render JSON logs for API issues; Neon/Prisma diagnostics for database failures; provider dashboards for Supabase/Resend errors.
5. **Check recent changes:** configuration, schema migrations, dependency updates, cache tags, secrets, origin allowlist, and route middleware order.
6. **Add a regression test** before or alongside the fix.
7. **Verify recovery:** test the original failure and a neighboring failure mode, then confirm logs remain redacted.

Never paste unredacted production cookies, bearer tokens, passwords, database URLs, service-role keys, or contact-message bodies into an issue or chat transcript.

### 11.2 Admin Login Stuck on “Waking up the server…”

**Check:**

- Render service status and deploy logs.
- `GET /api/v1/health` after the service wakes.
- `CORS_ALLOWLIST`, API base URL, and correct `Origin`.
- `DATABASE_URL` and Neon connection-pool health.
- Argon2 native dependency availability on the Render runtime.
- Login API timeout is 60 seconds with only the documented retry, not an unbounded retry loop.

**Expected behavior:** timeouts do not automatically mean the session has expired. Only an explicit `401` during refresh should cause the session-expired redirect.

### 11.3 Admin Redirect Loop or Immediate Logout

**Check:**

- `admin_gate` cookie is set with path `/admin`, domain matching the selected apex, `httpOnly`, `Secure`, and `SameSite=Lax`.
- `ADMIN_GATE_SECRET` is identical in Render and Vercel and is not accidentally rotated on only one side.
- Gate token issuer/audience/algorithm/expiry match the verifier (`portfolio-api`, `portfolio-gate`, HS256).
- `/admin/login?reason=session_expired` does not redirect back to `/admin` even if a stale gate cookie remains.
- Session bootstrap refresh request includes credentials, `X-Requested-With`, and an allowed `Origin`.
- Local development omits `COOKIE_DOMAIN` rather than setting `.localhost`.

### 11.4 `401`, `403`, or `409` from Admin API

| Status / Code | Likely Cause | Diagnostic Checks |
|---|---|---|
| `401 UNAUTHORIZED` | Missing/invalid Bearer token, bad signature/audience, or unauthenticated route | Inspect only the error code; validate client token refresh flow and environment secrets without logging token values |
| `401 TOKEN_EXPIRED` | Access token reached its 15-minute expiry | Confirm one refresh attempt succeeds, then original request retries once |
| `403 CSRF_FAILED` | Missing or mismatched in-memory CSRF token | Confirm refresh/login response returns both tokens, CSRF hash claim is present, and the client sends `X-CSRF-Token` on mutations |
| `403 FORBIDDEN` | Unknown Origin or missing `X-Requested-With` on cookie endpoint | Verify exact origin scheme/host/port against `CORS_ALLOWLIST` and request marker |
| `409 CONFLICT` | Stale `updatedAt`, simultaneous refresh race, or referenced media deletion | Identify route and error code; reload the resource or retry refresh after the documented grace delay; do not blindly retry a stale content update |

Never “fix” a 403 by allowing every CORS origin or disabling CSRF. Diagnose the origin/token mismatch.

### 11.5 Published Content Not Visible

1. Confirm the database record has `status = PUBLISHED` and `deletedAt = null`.
2. Confirm the public query returns the record in a direct test request.
3. Verify the admin invoked the correct revalidation tags after save.
4. Check the Next.js `/api/revalidate` URL and matching `REVALIDATE_SECRET`.
5. Check Vercel logs for the webhook response and tag errors.
6. Retry **revalidation only** after confirming the content is already persisted.
7. If the route is newly created and no cached page exists, verify the behavior on a cache miss rather than assuming stale content exists.

Content save and public-cache revalidation are independent operations. Do not create a duplicate record to fix a cache problem.

### 11.6 Database Connection or Prisma Errors

**Symptoms:** `503 SERVICE_UNAVAILABLE`, connection timeout, pool exhaustion, migration failure.

- Check that runtime `DATABASE_URL` uses the intended pooled Neon connection string and the migration `DIRECT_URL` is direct.
- Confirm the query uses `DATABASE_URL` at runtime and that `DIRECT_URL` is only used where required for migration tooling.
- Inspect Prisma error code and operation in server logs; keep raw SQL/provider error details out of responses.
- Check for unclosed transactions, excessive parallel requests, or accidental Prisma Client construction per request.
- Validate pending migrations and generated Prisma client version match the deployed code.
- Avoid increasing connection limits blindly; Neon/PgBouncer limits must be understood first.

### 11.7 Media Upload Fails

- Check file size before and after transformation; remember WebP re-encoding can change size.
- Confirm MIME comes from byte sniffing, not the browser's declared `Content-Type`.
- Confirm `SUPABASE_URL`, service-role key, bucket name, and bucket upload policy on the API service only.
- Verify image dimensions against `MAX_PIXELS` and inspect sharp decode errors server-side without echoing them to users.
- Confirm upload to storage succeeds before inserting a `Media` row; failed uploads should not leave metadata-only rows.
- For deletion conflicts, inspect the service's reference check and foreign-key behavior instead of removing constraints.

### 11.8 Contact Message Stored but Notification Email Missing

- Check the persisted `ContactMessage.emailStatus` first; the database is the source of truth for receipt.
- Check Render logs for Resend response/error and verify `RESEND_API_KEY`, sender-domain verification, and notification recipient.
- Confirm the DB insert happens before the email call.
- Retry sending only through an explicitly supported retry action; do not resubmit the public contact form just to resend a notification.
- Redact message bodies and addresses from diagnostic logs where possible.

### 11.9 Build, Type-Check, or Workspace Failures

- Run `pnpm install --frozen-lockfile`; a failure often indicates `package.json` and `pnpm-lock.yaml` are out of sync.
- Verify the package name filters (`api`, `web`, `shared`) match the actual workspace package names.
- Build `packages/shared` before consumers if the monorepo task graph requires generated output.
- Check that the selected Node.js version matches `.nvmrc` and each package's `engines` field.
- Confirm runtime-only environment variables are not incorrectly required at build time by statically evaluated modules.
- Do not solve a type mismatch by replacing shared inferred types with `any` without a tracked reason.

### 11.10 Public Page Performance Regression

- Run Lighthouse with a consistent mobile profile and production build.
- Inspect LCP element, image sizes, font loading, layout shifts, third-party scripts, and hydration/client bundle weight.
- Verify project images use responsive sizes and optimized formats; self-host the selected font trio as designed.
- Check that animation uses transform/opacity and respects reduced motion.
- Verify no server component makes a request to Render on every visitor page request.
- Compare cache-hit and cache-miss behavior separately; ISR revalidation may have different latency from a served cached page.

## 12. Observability and Debugging Requirements

### 12.1 Structured Logs

API logs should include, where available:

- Timestamp, log level, event name, request ID, HTTP method, path, status code, duration, and sanitized client IP.
- Stable error code and high-level dependency name for failed database/storage/email/revalidation operations.
- Security event names from `authentication_and_security.md` (for example, `auth.login.failed`, `auth.refresh.replay_detected`, and `csrf.failed`).

Logs must redact `Authorization`, cookies, `Set-Cookie`, passwords, password hashes, TOTP codes/secrets, refresh tokens, access tokens, gate tokens, and CSRF values. Do not log complete contact messages or upload contents.

### 12.2 Health Endpoint

For `GET /api/v1/health`, assert the documented fields are present and the database check accurately reflects database availability. Do not make health checks disclose connection strings, hostnames beyond what is necessary, SQL errors, or secrets.

### 12.3 Error Reporting

Sentry is deferred by the current PRD proposal. If added later, ensure request scrubbing is configured before enabling production capture and verify no credential, cookie, token, contact body, or uploaded bytes enter event payloads.

## 13. Release Readiness Checklist

### Code and CI
- [ ] Frozen-lockfile install passes.
- [ ] Lint, formatting check, type-check, unit and integration tests pass.
- [ ] Production web and API builds pass.
- [ ] High/critical production dependency audit passes; Gitleaks reports no secrets.
- [ ] Migrations validate and have been reviewed for destructive SQL.
- [ ] Shared schemas and API route behavior agree.

### Security
- [ ] Admin API route-enumeration test passes.
- [ ] Login/refresh/logout/password-change tests pass.
- [ ] Lockout and recovery CLI are tested in a non-production database.
- [ ] CSRF, origin, CORS, gate cookie, and token audience tests pass.
- [ ] Rich-text, URL, contact, and upload sanitization tests pass.
- [ ] Logs are redacted and admin responses use no-store.
- [ ] Production docs endpoint is disabled unless explicitly enabled.

### Public Site and UX
- [ ] Home, About, Projects, project details, Blog, Contact, 404, sitemap, robots, and RSS are checked.
- [ ] Theme persistence and no-flash behavior are checked.
- [ ] Mobile widths from 320 px and up show no unintentional horizontal scrolling.
- [ ] Keyboard-only admin create-project workflow succeeds.
- [ ] axe-core findings are triaged and serious/critical violations resolved.
- [ ] Reduced-motion behavior is verified.

### Deployment and Data
- [ ] Production environment variables are set in provider dashboards, not committed.
- [ ] API health returns expected response after deployment.
- [ ] Seed has been run once and verified; the admin password is not stored in plaintext or overwritten by reseeding.
- [ ] Content backup export and transactional import round-trip have passed on test data.
- [ ] New content can be saved and then made visible by revalidation without redeploying.
- [ ] Simulated API downtime does not break already-generated public pages.
- [ ] Contact message persists when Resend is unavailable.
- [ ] Recovery and incident-response steps are accessible to the owner.

## 14. QA Evidence to Record

For each release candidate, retain the following non-sensitive evidence in the pull request or release record:

| Evidence | What to Record |
|---|---|
| CI | Commit SHA and all required workflow results |
| Test coverage | Coverage percentage for service logic and validators; the PRD target is at least 80% for these areas |
| E2E | Playwright pass/fail summary and traces for failures only |
| Accessibility | axe summary and manual keyboard-check result |
| Performance | Lighthouse scores for the agreed key public pages and device profile |
| Migration | Migration names applied and confirmation that generated SQL was reviewed |
| Security | Dependency audit result, secret scan result, security-matrix pass/fail, outstanding exceptions with owners |
| Resilience | Results of API-down, failed revalidation, failed email, and failed storage simulations |
| Release | Deploy IDs, health-check status, smoke-test result, rollback decision if applicable |

Do not include production tokens, full environment dumps, actual contact-message text, or raw cookies in evidence.

## 15. Rollback and Data-Recovery Checks

1. Keep the previous successful deployment identifiable so Vercel/Render rollback can be initiated if a release causes an outage.
2. Before any destructive schema migration, verify a recent backup or export exists and test the rollback strategy against a staging database.
3. Treat schema rollback separately from application rollback. A previous application version may not work against a new schema after a destructive migration; prefer forward-fix or expand/contract migrations where feasible.
4. For accidental content changes, inspect `AuditLog` and restore from `ContentRevision` if available. For broader damage, validate a JSON backup on a non-production database before production import.
5. After rollback or restore, verify health, login, a public project page, contact persistence, and ISR revalidation.

## 16. Known Constraints and Items to Confirm During Implementation

- The exact npm scripts and workspace filters must match the repository's final `package.json` files; this guide specifies required checks, not guaranteed existing script names.
- The final API route count and middleware enumeration test must be generated from the implemented router, since endpoints may evolve during Phase 3.
- Account lockout requires `AdminUser.failedLoginAttempts` and `AdminUser.lockedUntil`, defined in `Database.md` §5 and §6.1.
- Session behavior depends on the owner confirming the custom-domain Approach A. Preview-domain admin login is intentionally unsupported under the current assumption.
- TOTP is a v1.1 feature. Tests for enrollment and verification should be introduced when that feature is enabled, not treated as a v1 release blocker.
- Sentry and reCAPTCHA are deferred under the proposed PRD defaults; the baseline guide does not require either to launch.
- Lighthouse ≥95 for Performance, Accessibility, Best Practices, and SEO is the PRD target, but performance scores may vary by runtime and test conditions. Record the same profile and conditions each time.
- Do not assume a cached ISR snapshot exists on a first deployment or fresh cache. Test cache-hit and cache-miss paths separately.

## 17. Definition of Done

A feature is test-complete when:

1. Its normal path, validation failures, authorization failures, and relevant upstream failures have automated coverage.
2. Its API contract and shared Zod schemas agree.
3. Its security-sensitive behavior has a regression test.
4. Its user-visible loading, success, empty, conflict, and error states are implemented and tested as relevant.
5. Logs and telemetry contain enough redacted context to diagnose failures.
6. The related CI gates pass.
7. Documentation is updated if routes, fields, environment variables, security decisions, or operator procedures changed.

A release is ready only when the release readiness checklist (§13) passes or each exception is explicitly documented, reviewed, and accepted by the owner.
