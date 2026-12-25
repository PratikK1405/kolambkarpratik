# Documentation Change Log

This file is the single change log for the documentation set. Section numbers in the tables below refer to the documents as they were when the change was made. Some superseded sections were later removed. Those removals are listed in the overview.

## Overview — deduplication pass

Each fact now has one owner document. The other documents link to it.

| Area | Owner after cleanup | Copies removed |
|---|---|---|
| Auth, tokens, CSRF, CORS, lockout, validation, secrets | authentication_and_security.md | Architecture §6 (CORS code), §13 (layers), §18.2/§18.3/§18.4 (old code), §19.3 (old client); security §18.1 (env table) |
| Endpoints, envelope, error codes, pagination, cache, rate limits | API.md | Architecture §18.1 (route list); PRD §9.1 |
| Failure behavior and edge cases | Architecture §12 | PRD §12 (rows merged into the matrix) |
| Environment variables | Architecture §14 | security §18.1 |
| Schema and seed | Database.md | PRD §8 stays as a short overview only |
| Open decisions | [Decisions.md](./Decisions.md) | PRD §19 list; security §2 AD table |
| Change history | This file | PRD Appendix A, security §24.1 |

Other fixes in the same pass:

- Renamed `testing_QA_dubugging.md` to `testing_QA_debugging.md`.
- Fixed broken relative links in PRD (`./docs/...` became `./...`) and `file:///docs/...` links in Architecture.
- Fixed table count (21 models: 19 core + 2 join) in PRD and Database.
- Aligned API.md with the security doc: `csrfToken` in response bodies, `admin_gate` cookie, refresh 409 and rate limit, `change-password`, `logout-all`, `INVALID_CREDENTIALS`, 12-character password minimum, `/api/internal/revalidate`.
- Added `failedLoginAttempts` and `lockedUntil` to the AdminUser schema in Database.md.
- Removed dead text: the API `204` row, the "66 endpoints / 48 admin" prose claims, and the old `JWT_REFRESH_SECRET` row.

---

## PRD changes (v1.0.0 → v1.1.0)

| ID | Severity | Section | Problem in v1.0 | Fix in v1.1 |
|---|---|---|---|---|
| R-01 | Critical | §1, §10.1 | Admin protection relied on edge middleware alone; middleware bypass bugs have existed | Layered checks: middleware + per-route verification + API enforcement; security test added (§14) |
| R-02 | Critical | §6.2 | Revalidation called “by the admin UI” with a shared secret (secret would reach the browser); route name `/api/v1/revalidate` collided with the Express namespace | Server-side-only triggers; route moved to `/api/internal/revalidate` |
| R-03 | Critical | §6.2 | No rule for build/ISR when the API is asleep; a fallback/empty return would cache empty pages or fail the first deploy | Fetch contract: wake-up, retry, throw on failure, fail the build instead of shipping empty content |
| R-04 | Critical | §6.6, G5 | Supabase free projects pause after inactivity, breaking all public images and the resume while pages still render | Storage re-evaluated; R2 proposed; keep-alive mandatory if Supabase is kept; new acceptance test |
| R-05 | Critical | §15 | `prisma migrate deploy` in a pooled (PgBouncer) context; “before start” step not available on Render free | Separate `directUrl` for migrations; run in build command |
| R-06 | Major | §12 | Contact form would block a visitor for up to ~50s on a cold API, contradicting the core principle; “we'll get back to you” wording for a solo owner | Pre-warm, long timeout, Resend fallback route, `mailto` last resort |
| R-07 | Critical | §6.4 | Approach B text contradicted itself (said Safari blocks cookies entirely, then called it “more frequent re-logins”); no cookie-free alternative offered; `__Host-` prefix incompatible with `Domain` | Corrected risk statement; added Approach C (same-origin proxy); cookie prefix guidance |
| R-08 | Major | §5.2, §7 | Contact “Reply” cannot email arbitrary recipients without a verified Resend domain | Documented dependency; tied to domain decision |
| R-09 | Major | §10.1, §11.1 | In-memory lockout/rate limits reset on Render sleep/restart; no `trust proxy` (all clients share the proxy IP) | Persist lockout in DB; configure `trust proxy` |
| R-10 | Major | §10.2, §16, §19 | §10.2 (TOTP) referenced but missing | Section added |
| R-11 | Minor | §2.2, A-log | Wrong cross-references (`§13` for concurrency, `A9` for i18n) | Corrected to §12 and A4 |
| R-12 | Major | §8 | “19 entities” count wrong; `BlogPost`↔`Tag` join table missing; resume “history” had no data model | 20 tables incl. `BlogPostTag`; resume tracked via `Media.kind` + `Profile.currentResumeId` |
| R-13 | Major | §5.1, §7, §8 | Blog format contradictory (Markdown vs MDX vs Tiptap JSON); MDX executes code | Tiptap JSON source + sanitized HTML; MDX rejected |
| R-14 | Major | A9, §12 | “Display dates in visitor's local time” conflicts with static/ISR rendering | Fixed-timezone rendering; month-precision dates for timeline |
| R-15 | Minor | §4.3, A1 | A1 claimed 2026 dates are “in the future” (stale); overlapping roles not noted | A1 revised; overlap and title/end-date checks added |
| R-16 | Major | §6.1, §7 | Next.js 14 is outdated and has different caching semantics from current majors | “Current stable major, pinned and verified” |
| R-17 | Major | §6.2 | First request to a newly published slug triggers a live render against a cold API; previews lacked a mechanism | Post-revalidate warm request; Draft Mode for previews |
| R-18 | Minor | G4 | “Zero public attack surface” overclaimed (contact form and view counter are public writes) | Goal reworded accurately |
| R-19 | Minor | §8–§10 | `file:///docs/...` links are broken outside one machine; referenced docs don't exist yet at Phase 0 | Relative links; phase plan states which phase produces each doc |
| R-20 | Minor | G3, §5.1 | Animated typewriter hero risks LCP and Lighthouse ≥ 95 | Full text server-rendered; lazy motion features; not the LCP element |
| R-21 | Minor | §6.5 | NestJS (owner's production stack) missing from the comparison; Prisma-py is not a good FastAPI default | NestJS column added; SQLAlchemy only |
| R-22 | Major | §15 | Backups were manual only; Neon free restore window is short, weakening G6 | Scheduled backup job added |
| R-23 | Minor | §7 | Neon free compute auto-suspends, adding latency not mentioned | Noted; confined to admin paths |
| R-24 | Minor | §13 | View counter could be inflated by bots/refreshes and could wake the API unnecessarily | Dedupe, bot filter, throttle |
| R-25 | Minor | §7 | DB row text was muddled (“would conflict… also fine”) | Rewritten around the real trade-off |
| R-26 | Minor | §8 | Contact data had no retention rule | 12-month default retention |

---

## Security errata (E-1 to E-15)

| ID | Document and Location | Issue | Correction |
|---|---|---|---|
| E-1 | Architecture §13 Layer 6 vs §18.3 | CSRF described two different ways | Replaced by bound CSRF (§11.2, AD-2) |
| E-2 | Architecture §18.3 `requireAuth` | `jwt.verify` had no `algorithms`, `issuer`, or `audience`, which allows algorithm-confusion and cross-token reuse | Corrected in §9.5 |
| E-3 | Architecture §6 and §18.2 CORS | `cb(new Error(...))` turns a CORS denial into a `500` and leaks a stack in logs | `cb(null, false)` (§11.4) |
| E-4 | Architecture §18.2 helmet | API CSP included `imgSrc` and `styleSrc` for an API that returns only JSON | `default-src 'none'` (§17.1) |
| E-5 | Architecture §4, §7, §14 | Next.js middleware assumed it could read the refresh cookie, which is path-scoped away from `/admin` | `admin_gate` cookie added (§10.3, AD-1) |
| E-6 | Architecture §14.2 | `JWT_REFRESH_SECRET` listed, but refresh tokens are opaque | Removed (AD-3) |
| E-7 | Architecture §20.3 | `/api/revalidate` compared secrets with `!==` | `timingSafeEqual` required (SEC-32) |
| E-8 | Architecture §19.3 api-client | Read the CSRF value from `document.cookie` | Read from memory (AD-2, §14.4) |
| E-9 | API.md §1.4, §3 | Login and refresh set a readable `csrfToken` cookie | Token returned in the response body (AD-2) |
| E-10 | API.md §4, §6.1 | `z.string().url()` accepts `javascript:` URLs | `safeHttpUrl` (§15.2) |
| E-11 | API.md §6.1 and Architecture §18.4 | Update schemas were not `.strict()`, allowing mass assignment | `.strict()` added (§15.1) |
| E-12 | Architecture §18.6, API.md §9 | Docs described as admin-only in production, which cannot work for a browser | Disabled in production by default (AD-6) |
| E-13 | Architecture §18.2 | `express.urlencoded({ extended: true })` used | `extended: false` (§17.1) |
| E-14 | Architecture §18.2 | No `trust proxy` setting, so rate limits would key on the proxy | `trust proxy = 1` (§17.1, A-S4) |
| E-15 | Architecture §12 | Refresh failures during a multi-tab race would clear the shared cookie jar | 409 for races, cookies cleared only on 401 (§8.3) |
