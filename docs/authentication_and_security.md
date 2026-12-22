## 1. Purpose & Scope

This document is the binding specification for identity, authentication, session management, authorization, and the security controls that wrap the whole platform. It covers the Express API (`apps/api`), the Next.js app (`apps/web`), the shared validation package (`packages/shared`), and the operational side (secrets, dependencies, logging, incident response).

It does not restate the endpoint table (API.md) or the schema (Database.md). Where those documents define a field or route, this document defines the rules for it.

---

## 2. Change Requests Requiring Your Confirmation

These decisions change architecture, schema, or the API contract. Per the project rule, I am not treating them as settled.

| ID | Change | Why It Is Needed | Recommended | Impact If Accepted |
|---|---|---|---|---|
| **AD-1** | Add a second cookie, `admin_gate`, scoped to path `/admin`. It holds a short-lived signed token that Next.js middleware can verify at the edge. | The refresh cookie is path-scoped to `/api/v1/auth`, so the browser never sends it on `/admin` page requests. Architecture §4 assumed the middleware could read it. As written, middleware cannot see any session. **This is a blocking bug.** | **Yes (required)** | New env var `ADMIN_GATE_SECRET` in both apps. Architecture §7 and §14 update. |
| **AD-2** | Remove the readable `csrfToken` cookie. The CSRF token is returned in the login and refresh response body, kept in memory, and cryptographically bound to the access token (§11). | A readable cookie can be planted by any sibling subdomain (cookie tossing), so it is not a trustworthy CSRF secret. Architecture §13 and §18.3 also disagreed with each other on the CSRF mechanism. | **Yes** | API.md §3 login and refresh bodies gain `csrfToken`. The api-client in Architecture §19.3 reads memory, not `document.cookie`. |
| **AD-3** | Refresh tokens are opaque 256-bit random strings, stored as SHA-256 hashes. They are not JWTs. | Opaque tokens are revoked by a single indexed lookup. A JWT would need extra state anyway. This removes the need for `JWT_REFRESH_SECRET`. | **Yes** | Remove `JWT_REFRESH_SECRET` from Architecture §14.2. |
| **AD-4** | Per-account lockout with exponential backoff (§12), in addition to the per-IP limiter. | Stops distributed guessing against the one account that matters. | **Yes.** Accept the owner-lockout DoS trade-off, with a CLI recovery path (§7.4). | `AdminUser` gains `failedLoginAttempts` and `lockedUntil` (Database.md migration, §24). |
| **AD-5** | Add `POST /auth/change-password` and `POST /auth/logout-all`. | Without them the owner cannot rotate their password or revoke all sessions from the UI. | **Yes** | Two new rows in API.md §3. |
| **AD-6** | API docs (`/api/v1/docs`) are disabled in production by default. They are enabled only when `ENABLE_API_DOCS=true`. | Architecture §18.6 said "admin-only in production", but a browser loading Swagger UI cannot send a Bearer header, so that gate cannot work. | **Yes** | Dev and staging only. OpenAPI JSON is still generated at build time. |
| **AD-7** | Public site CSP allows `'unsafe-inline'` for scripts. The admin dashboard gets a strict nonce-based CSP. | Nonce-based CSP forces every response to be dynamic, which breaks ISR, the core performance requirement (Architecture P1). Public pages render only sanitized content. | **Accept** | Documented in §14.3. |
| **AD-8** | Two-factor authentication (TOTP) stays deferred to v1.1, as the PRD proposed. Its schema fields are added now, and the design is fixed in §21. | Keeps the v1 auth surface smaller and testable first. | **Keep deferred** | Schema fields `totpSecret`, `totpEnabled` already exist. Four more columns are needed in v1.1 (§21.4). |
| **AD-9** | Security notification emails (via Resend) on account lockout and on password change. | The owner needs to know when someone is guessing their password. | **Yes** | One extra Resend call on those two events. Non-blocking. |

**Standing dependency:** Approach A (custom domain, shared apex, `Domain=.<apex>` cookies) from Architecture §6 is assumed. If no domain is purchased, the cookie strategy in §10 changes. I will not build both paths.

---

## 3. Assumptions

| ID | Assumption | If Wrong |
|---|---|---|
| A-S1 | A custom apex domain is owned, and `www.` and `api.` subdomains point to Vercel and Render (Approach A). | Cookie strategy switches to `SameSite=None; Secure` with a stronger CSRF requirement. |
| A-S2 | Exactly one human (the owner) uses the admin. No signup, invite, or multi-role model exists. | Authorization model in §6 would need roles and per-user session isolation. |
| A-S3 | Node.js 20 LTS runs on Render and Vercel. | Argon2 and `jose` APIs may differ. |
| A-S4 | Render sits behind exactly one trusted proxy hop, so `trust proxy` is set to `1`. | Rate limits would key on the proxy IP. Lockouts would then affect everyone. |
| A-S5 | TLS terminates at Vercel and Render. The API and web app never speak plain HTTP to the internet. | HSTS and `Secure` cookies would not hold. |
| A-S6 | The admin dashboard is used only on the production domain. Vercel preview URLs (`*.vercel.app`) cannot log in. | Preview admin would need a staging API with its own cookie domain. |
| A-S7 | All public content (projects, blog, profile) is intentionally public. Only the contact inbox, audit log, and backup export contain sensitive data. | Those routes would need stricter retention and access rules. |
| A-S8 | The Supabase bucket allows public read, because `<img>` and PDF links must work without signing. Writes are possible only with the service-role key. | Would require signed URLs and a change to every media reference. |
| A-S9 | Uploaded PDFs and images are not treated as trusted executable content. They are rendered in browser-sandboxed viewers. | Would need a dedicated malware-scanning step. |
| A-S10 | The owner's browser is current (last two major versions of Chrome, Firefox, Safari, or Edge). | Older browsers may lack `SameSite=Lax` defaults or `Secure` on localhost. |

---

## 4. Security Principles

| ID | Principle | Concrete Consequence |
|---|---|---|
| SP-1 | **The API is the authority.** The edge middleware is a UX and shell gate. | Every admin API route verifies its own access token. Middleware trust is never assumed. |
| SP-2 | **Deny by default.** | Every route is authenticated unless explicitly listed as public. A test enumerates all routes (§22). |
| SP-3 | **Fail closed.** | Any verification error (bad signature, missing claim, unknown algorithm, DB error during auth) results in denial. |
| SP-4 | **Generic failures.** | Login, refresh, and reset errors never reveal which part was wrong or whether an account exists. |
| SP-5 | **Least exposure of secrets.** | Refresh tokens and passwords never appear in logs, responses, or client storage. Access tokens never touch `localStorage`. |
| SP-6 | **Revocable by default.** | Sessions can be ended immediately. Access tokens are the only exception, and they expire in 15 minutes. |
| SP-7 | **Defense in depth on writes.** | Mutations require a valid access token, a bound CSRF token, a schema-validated body, and an audit entry. |
| SP-8 | **Untrusted input everywhere.** | Visitor messages, uploads, and URLs are validated and sanitized on the server, even when the client has already validated them. |

---

## 5. Threat Model

### 5.1 Assets

| Asset | Sensitivity | Where It Lives |
|---|---|---|
| Owner credentials (email + Argon2id hash) | Critical | `AdminUser` |
| Active sessions (refresh token hashes) | Critical | `RefreshToken` |
| Access tokens and CSRF tokens | High (short-lived) | Browser memory, Authorization header |
| Gate token | Medium (shell access only) | `admin_gate` httpOnly cookie |
| Contact messages (names, emails, IPs) | High (personal data) | `ContactMessage` |
| Content integrity (projects, posts, settings) | High | Neon Postgres |
| Uploaded media | Medium (public by design) | Supabase Storage |
| Platform secrets (JWT, gate, revalidate, Supabase, Resend, DB URLs) | Critical | Render and Vercel env vars |
| Public availability | High | Vercel ISR cache, Render API |

### 5.2 Threat Actors

| Actor | Capability | Typical Goal |
|---|---|---|
| Anonymous internet attacker | Scans endpoints, credential-stuffs, floods forms | Gain admin access, deface, or spam |
| Bot / spammer | Automated form submission | Abuse the contact form |
| Opportunistic XSS author | Submits payloads through contact or blog fields | Execute script in the owner's admin browser |
| Malicious sibling-subdomain holder | Controls a subdomain under the apex (e.g., a leftover DNS record) | Plant or read cookies |
| Compromised dependency | Code in `node_modules` or CI | Exfiltrate secrets |
| Insider with repo access | Read access to Git history | Find leaked secrets |
| Out of scope | Full compromise of Vercel, Render, Neon, or the owner's personal device | Residual risk, see §5.4 |

### 5.3 STRIDE Threat Analysis

| Category | Threat | Mitigation | Residual Risk |
|---|---|---|---|
| **S**poofing | Credential stuffing against login | Argon2id, per-IP limit, per-account lockout (AD-4), generic errors, owner notification (AD-9) | Low |
| **S**poofing | Forged access token | HS256 pinned, `iss`/`aud` checked, short TTL (§9.2) | Very low |
| **S**poofing | Cookie tossing from a sibling subdomain | CSRF token bound to access token (AD-2), signed gate token, path-scoped refresh cookie | Low (depends on DNS hygiene) |
| **T**ampering | Stored XSS via blog, case study, or contact text | Server-side HTML and Tiptap sanitization (§15), plain-text contact rendering, CSP (§14.3) | Low |
| **T**ampering | Mass assignment (e.g., setting `viewCount` or `deletedAt` via PUT) | `.strict()` Zod schemas, server-owned fields excluded (§15.1) | Very low |
| **T**ampering | Malicious file upload (polyglot, spoofed MIME, decompression bomb) | Byte sniffing, re-encoding, pixel and size caps (§16) | Low |
| **T**ampering | CSRF on admin mutations | Bearer-only admin auth, bound CSRF header, origin checks (§11) | Very low |
| **R**epudiation | Owner or attacker denies or hides a change | Append-only `AuditLog` with actor, IP, path, timestamp; `ContentRevision` for content | Very low |
| **I**nformation disclosure | Stack traces or SQL errors leaked | Central error handler, generic 500 body (Architecture §18.3) | Very low |
| **I**nformation disclosure | Secrets or tokens in logs | pino redaction list (§19.1) | Low |
| **I**nformation disclosure | Visitor PII retained indefinitely | IP retention job, 365-day message purge option (§19.3) | Low |
| **I**nformation disclosure | Draft content leaked publicly | Query-level `status = PUBLISHED` filter (Database.md §11.1) | Very low |
| **I**nformation disclosure | Secrets committed to Git | `.env` ignored, gitleaks in pre-commit and CI (§18.4) | Low |
| **D**enial of service | Owner locked out by repeated failures | Accepted trade-off (AD-4), CLI recovery (§7.4) | Medium (accepted) |
| **D**enial of service | Contact form flood | Honeypot, 5 per IP per hour, 100 KB body cap | Low |
| **D**enial of service | Refresh endpoint hammered (DB churn) | 30 requests per minute per IP on `/auth/refresh` (§12) | Low |
| **D**enial of service | Upload flood or huge image | Write limiter, size caps, pixel limit | Low |
| **E**levation of privilege | Unauthenticated access to an admin route | Route-level `requireAuth` on the whole `/admin` router, enumeration test (§22) | Very low |
| **E**levation of privilege | Open redirect via `?next=` on login | `safeNext()` allows only same-site `/admin` paths (§14.2) | Very low |
| **E**levation of privilege | Vulnerable dependency | Audit gate in CI, Renovate, frozen lockfile (§20) | Medium (ongoing) |

### 5.4 Accepted Residual Risks

| Risk | Why Accepted | Compensating Control |
|---|---|---|
| A stolen access token stays usable for up to 15 minutes | Per-request session revocation check would add a DB round trip to every admin call | Short TTL. Logout-all clears refresh tokens immediately. |
| Owner account can be locked by an attacker for up to 24 hours | Lockout is the price of protecting the password against guessing | Lockout is capped and resets on success. The owner gets a notification and can recover through the CLI (§7.4). |
| Compromise of the owner's own device or browser | Outside the platform's control | Session timeout, short access tokens, and reauthentication via password change. Recommend a password manager and 2FA in v1.1. |
| Compromise of Vercel, Render, or Neon accounts | Third-party trust boundary | Enable each provider's 2FA, scope tokens narrowly, rotate on suspicion (§23). |
| Public bucket exposes all uploaded media URLs | Required for `<img>` and PDF links (A-S8) | Nothing sensitive is uploaded. Filenames are random UUIDs. |

---

## 6. Identity & Authorization Model

### 6.1 Identity

- **One identity type:** `AdminUser`. There is no signup, password reset by email, invite, or social login. This is enforced by the absence of any such route, not by a flag.
- **Creation:** only through `prisma/seed.ts` (Database.md §10) or the recovery CLI (§7.4). Neither is reachable over HTTP.
- **Identifier:** the normalized email (lowercased, trimmed) is the login handle. The internal `id` is the `sub` claim.

### 6.2 Authorization

| Level | Meaning | Where Enforced |
|---|---|---|
| Public | Anyone, no credentials | Public router (no auth middleware), with status and `deletedAt` filters in the query builder |
| Owner | The authenticated `AdminUser` | `requireAuth` on the admin router (API), `admin_gate` plus middleware (web) |

There are no roles. Every authenticated request is the owner. This keeps the authorization surface to one question: "is this the owner?" Adding roles later would require a new `role` column and a `requireRole()` middleware, and the enumeration test in §22 would then catch any route that lacks one.

---

## 7. Credential Management

### 7.1 Password Policy

| Rule | Value | Rationale |
|---|---|---|
| Minimum length | 12 characters (the seed enforces this too, per Database.md §10.2) | NIST SP 800-63B favors length over composition rules |
| Maximum length | 200 characters | Prevents Argon2 denial-of-service via huge inputs |
| Composition rules | None imposed | Length and a breached-password check beat complexity rules |
| Breached-password check | Optional. Check the first five characters of the SHA-1 against the Have I Been Pwned range API when the owner sets a password. Skip if the API is unreachable. | Low cost, catches reused passwords |
| Storage | Argon2id hash only | Never logged, never returned, never sent to the client |

### 7.2 Argon2id Parameters

```ts
// apps/api/src/lib/password.ts
import argon2 from "argon2";
import { randomBytes } from "node:crypto";

// OWASP minimum recommendation for Argon2id: m=19 MiB, t=2, p=1.
// Render's free instance has 512 MB RAM, so this stays well inside budget.
export const ARGON2_OPTIONS = {
  type: argon2.argon2id,
  memoryCost: 19_456, // KiB
  timeCost: 2,
  parallelism: 1,
} as const;

export const hashPassword = (plain: string) => argon2.hash(plain, ARGON2_OPTIONS);

export async function verifyPassword(hash: string, plain: string): Promise<boolean> {
  try {
    return await argon2.verify(hash, plain);
  } catch {
    // Malformed hash or internal error: treat as a failed verification, never as success.
    return false;
  }
}

// A real Argon2id hash of random bytes, computed once at boot.
// Used to spend the same CPU time when the email does not exist (§7.3).
export const DUMMY_HASH: Promise<string> = argon2.hash(
  randomBytes(32).toString("hex"),
  ARGON2_OPTIONS
);
```

**Cost:** one Argon2id verification is roughly 50–150 ms on a shared CPU. Login is O(1) in the number of accounts. Memory per verification is about 19 MiB, released after each call.

### 7.3 Timing-Safe Verification

Without precautions, a login for a non-existent email returns in about 1 ms, while a real email takes about 100 ms. That difference enumerates accounts. The login service therefore always runs exactly one Argon2 verification, against either the real hash or `DUMMY_HASH`, before making any decision (§8.1). The same applies to the locked-account path, so a locked account is indistinguishable from a wrong password.

### 7.4 Initial Bootstrap and Recovery

| Scenario | Procedure | Why It Is Safe |
|---|---|---|
| First run | `ADMIN_EMAIL` and `ADMIN_PASSWORD` set in the environment, then `pnpm prisma db seed` (Database.md §10). The seed never overwrites an existing password. | Credentials exist only in the shell session, never in Git |
| Forgotten password, still logged in | Use Settings → Change password (§8.5) | Requires current password |
| Forgotten password, locked out or unable to log in | Run the recovery CLI from a machine with `DIRECT_URL` access (below) | Requires database credentials, which only the owner holds |
| Suspected compromise | Recovery CLI, then Logout-all (§23) | Revokes every session and resets the credential |

**Recovery CLI** (`apps/api/scripts/reset-admin-password.ts`, invoked as `pnpm --filter api admin:reset-password`):

1. Prompts for the new password on stdin with echo disabled. It is never passed as a command-line argument, so it cannot appear in shell history or process listings.
2. Requires `newPassword.length >= 12`.
3. Writes the new Argon2id hash, sets `failedLoginAttempts = 0` and `lockedUntil = null`, and revokes all refresh tokens for that user.
4. Writes an `AuditLog` entry with `action = "auth.password.reset_cli"`.
5. Sends a security notification email (AD-9).

---

## 8. Authentication Flows

### 8.1 Login

```text
Owner Browser               apps/web (/admin/login)         apps/api                       Postgres
     │  submit email+password     │                              │                              │
     │───────────────────────────▶│ POST /api/v1/auth/login      │                              │
     │                            │  X-Requested-With (not needed│                              │
     │                            │  for login; see §11.3)       │                              │
     │                            │─────────────────────────────▶│ rate limit 5/15min/IP        │
     │                            │                              │ findUnique(email)  ─────────▶│
     │                            │                              │◀──────── user | null ────────│
     │                            │                              │ argon2.verify(user.hash     │
     │                            │                              │   ?? DUMMY_HASH, password)  │  always runs
     │                            │                              │ if !user || locked || !ok:  │
     │                            │                              │   record failure (if user)  │
     │                            │                              │   → 401 INVALID_CREDENTIALS │
     │                            │                              │ success: reset counters     │
     │                            │                              │ create RefreshToken(family) │─▶│
     │                            │                              │ sign access (15m) + gate    │
     │                            │◀── 200 {accessToken,csrfToken, expiresIn}                  │
     │                            │◀── Set-Cookie refreshToken (path /api/v1/auth)             │
     │                            │◀── Set-Cookie admin_gate  (path /admin)                    │
     │◀── redirect to /admin      │                              │                              │
```

**Failure response.** One fixed body is returned for every failure: `401 UNAUTHORIZED`, message `"Invalid email or password"`. The lockout state is never exposed in the response.

**Complexity.** One indexed lookup on the unique `email` (O(log n), n = 1 in practice), one Argon2id verification (constant), and one insert.

### 8.2 Session Bootstrap (page load or hard refresh)

Access tokens live only in JavaScript memory, so a full page load has none. On mount, the admin shell calls `/auth/refresh` once. The shell shows "Restoring session…" until the call resolves.

```text
/admin loads ─▶ gate valid? ── no ──▶ redirect /admin/login
                    │ yes
                    ▼
            AuthProvider mounts ─▶ POST /auth/refresh
                    │                    │
                    │     200 ◀──────────┘ store accessToken + csrfToken in memory
                    │     409 ──▶ wait 500 ms, retry once
                    │     401 ──▶ clear gate cookie (server), redirect /admin/login?reason=session_expired
```

### 8.3 Refresh Rotation with Reuse Detection

Every refresh consumes the presented refresh token and issues a successor in the same **family**. Two cases need special handling. A brief race between browser tabs is normal and must not log the owner out. A token replayed long after rotation signals theft and must end the whole family.

```text
Tab A ────── POST /auth/refresh (cookie R1) ────────▶ API
                                                      │ hash(R1) → row R1
                                                      │ if R1.revokedAt is null:
                                                      │   CAS: UPDATE … SET revokedAt=now
                                                      │        WHERE id=R1 AND revokedAt IS NULL
                                                      │   count = 1 → insert R2 (same family,
                                                      │                same expiresAt)
                                                      │   ◀── 200 + Set-Cookie R2
                                                      │
Tab B ────── POST /auth/refresh (cookie R1, stale) ─▶ API
                                                      │ R1.revokedAt set, age ≤ 10 s  (race)
                                                      │   ◀── 409 CONFLICT (cookies NOT cleared)
                                                      │   Tab B waits 500 ms, retries with R2
                                                      │
Attacker replays R1 at t = 5 min ───────────────────▶ API
                                                      │ R1.revokedAt set, age > 10 s  (replay)
                                                      │   UPDATE RefreshToken SET revokedAt=now
                                                      │     WHERE family=F AND revokedAt IS NULL
                                                      │   audit + security log
                                                      │   ◀── 401 (cookies cleared)
```

**Rules encoded above:**

| Rule | Value |
|---|---|
| Reuse grace window | 10 seconds (`REUSE_GRACE_MS`) |
| Within grace, already revoked | `409 CONFLICT`, no cookies cleared, no family revocation |
| Outside grace, already revoked | Revoke the entire family, `401`, clear cookies |
| Absolute lifetime | 30 days from the original login. Rotation does **not** extend it, because the successor inherits `expiresAt`. |
| Race between two requests on the same live token | Resolved by the compare-and-set `UPDATE`. Only one request gets `count = 1`. The loser gets `409`. |

**Why cookies are not cleared on a 409.** The cookie jar is shared by all tabs. If Tab B cleared the cookies after losing the race, it would also destroy the successor Tab A had just received. Clearing happens only on the definitive `401` path.

**Complexity.** Lookup by `tokenHash` is O(log n) on a unique index. Family revocation is O(k) where k is the family size. With one owner and about one login per week, k stays under 100, so this is effectively constant.

### 8.4 Logout and Logout-All

| Endpoint | Auth Requirement | Behavior |
|---|---|---|
| `POST /auth/logout` | Refresh cookie plus `X-Requested-With` and allowed `Origin` (§11.3) | Revokes the presented token's family, clears `refreshToken` and `admin_gate`, responds `200` |
| `POST /auth/logout-all` (AD-5) | Bearer, `X-CSRF-Token`, allowed `Origin` | Revokes every refresh token for the user, clears both cookies, responds `200` and writes `auth.logout_all` to the audit log |

Logout does not require a valid access token, because the access token is usually expired by the time someone clicks logout. The cookie-origin guard covers CSRF for that case.

### 8.5 Change Password (AD-5)

```text
POST /api/v1/auth/change-password
  Auth: Bearer + X-CSRF-Token
  Body: { currentPassword: string, newPassword: string (12–200) }

  1. verifyPassword(currentHash, currentPassword) → false → 401 INVALID_CREDENTIALS (counts as failure)
  2. If newPassword equals currentPassword → 400 VALIDATION_ERROR
  3. Transaction:
       update AdminUser.passwordHash
       updateMany RefreshToken SET revokedAt = now WHERE adminUserId = user AND revokedAt IS NULL
       create new session (new family) for the current device
  4. Set cookies for the new session, return { accessToken, csrfToken, expiresIn }
  5. Audit: auth.password.changed. Notify owner by email (AD-9).
```

The current device stays signed in with a fresh session. Every other device is signed out.

### 8.6 Cold Start Behavior

Render's free tier sleeps. The first request after sleep takes 20–50 seconds, so the auth client uses the 60-second timeout and single retry from Architecture §7.1. Two rules apply:

- The **refresh call** is the first request on every page load, so the cold-start message "Waking up the server…" appears during session bootstrap, not during a form submit.
- Failed refreshes caused by timeouts are **not** treated as expired sessions. Only an explicit `401` from the API triggers the session-expired redirect.

---

## 9. Tokens

### 9.1 Token Inventory

| Token | Format | Lifetime | Client Storage | Transmitted To | Verified By | Revocable |
|---|---|---|---|---|---|---|
| Access | JWT, HS256 | 15 min | JS memory only | `Authorization` header to `/api/v1/admin/*` and `/auth/me` | API `requireAuth` | Not instantly (≤ 15 min) |
| CSRF | 256-bit random, base64url | Same as access token | JS memory only | `X-CSRF-Token` header on admin mutations | API `requireCsrf` (hash comparison against access token claim) | Yes, with the access token |
| Refresh | Opaque 256-bit random, base64url | 30 days absolute from login | httpOnly cookie `refreshToken` | Only `/api/v1/auth/*` (path-scoped) | API DB lookup by SHA-256 hash | Yes, instantly |
| Gate | JWT, HS256 | 7 days, sliding (reissued on each refresh) | httpOnly cookie `admin_gate` | Only `/admin/*` page requests (path-scoped) | Next.js middleware via `jose` | Not instantly. The token only unlocks the shell, which has no data. |
| MFA challenge (v1.1) | JWT, HS256 | 5 min | Memory only | `/auth/totp/verify` | API | Single use |

### 9.2 Access Token

**Claims:**

| Claim | Value | Purpose |
|---|---|---|
| `sub` | `AdminUser.id` | Identity |
| `email` | Owner email | Logging and display only, never trusted for authorization decisions |
| `sid` | Refresh-token family id | Links the access token to its session (used in logs and recovery) |
| `csrf` | SHA-256 hex of the CSRF token issued with this access token | Binds CSRF to the bearer (AD-2). The raw CSRF value is never in the JWT. |
| `iss` | `portfolio-api` | Issuer check |
| `aud` | `portfolio-admin` | Audience check, so a gate token cannot be used as an access token |
| `iat`, `exp` | Standard | Expiry (15 min) |
| `jti` | 128-bit random | Unique id for log correlation |

**Signing:** HS256 with `JWT_ACCESS_SECRET` (at least 32 bytes). The verifier pins `algorithms: ["HS256"]`. Without that pin, a token with `alg: none` or an asymmetric-algorithm confusion attack could be accepted.

### 9.3 Refresh Token

Generated with `crypto.randomBytes(32)`, encoded as base64url (43 characters). Only `SHA-256(token)` is stored in `RefreshToken.tokenHash` (Database.md §6.2). The raw value exists only in the response that sets the cookie and in the browser cookie jar.

### 9.4 Gate Token

**Claims:** `sub` (user id), `sid` (family id), `iss: portfolio-api`, `aud: portfolio-gate`, `exp` (7 days).

**Signing:** HS256 with `ADMIN_GATE_SECRET`. The same value must be set in the API (Render) and the web app (Vercel). The web app verifies it at the edge with `jose`, which uses the Web Crypto API and runs in Edge middleware.

**What the gate does and does not grant.** It allows the browser to load admin HTML. The HTML contains no data. Every data call still needs a bearer token, which the browser gets only by presenting the httpOnly refresh cookie to `/api/v1/auth/refresh`. Stealing the gate token alone gives an attacker an empty shell.

### 9.5 Token Code

```ts
// apps/api/src/lib/tokens.ts
import jwt from "jsonwebtoken";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { env } from "../config/env";

export const TOKEN_TTL = {
  accessSeconds: 15 * 60,
  refreshMs: 30 * 24 * 60 * 60 * 1000, // absolute, from login
  gateSeconds: 7 * 24 * 60 * 60, // sliding
  reuseGraceMs: 10_000,
} as const;

export const ISSUER = "portfolio-api";
export const AUD_ADMIN = "portfolio-admin";
export const AUD_GATE = "portfolio-gate";

export const sha256 = (value: string) =>
  createHash("sha256").update(value).digest("hex");

export const newOpaqueToken = () => randomBytes(32).toString("base64url");

/** Constant-time string comparison. Returns false on length mismatch without leaking which side is longer. */
export function constantTimeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

export interface AccessClaims {
  sub: string;
  email: string;
  sid: string;
  csrf: string; // sha256 of the CSRF token
}

export function signAccessToken(input: {
  userId: string;
  email: string;
  sid: string;
  csrfToken: string;
}): string {
  return jwt.sign(
    { email: input.email, sid: input.sid, csrf: sha256(input.csrfToken) },
    env.JWT_ACCESS_SECRET,
    {
      subject: input.userId,
      issuer: ISSUER,
      audience: AUD_ADMIN,
      algorithm: "HS256",
      expiresIn: TOKEN_TTL.accessSeconds,
      jwtid: randomBytes(16).toString("hex"),
    }
  );
}

/** Throws jwt.JsonWebTokenError or jwt.TokenExpiredError on any failure. Callers must treat a throw as "unauthenticated". */
export function verifyAccessToken(token: string): AccessClaims {
  const p = jwt.verify(token, env.JWT_ACCESS_SECRET, {
    algorithms: ["HS256"],
    issuer: ISSUER,
    audience: AUD_ADMIN,
  }) as jwt.JwtPayload;

  if (typeof p.sub !== "string" || typeof p.sid !== "string" || typeof p.csrf !== "string") {
    throw new jwt.JsonWebTokenError("Missing required claims");
  }
  return { sub: p.sub, email: String(p.email), sid: p.sid, csrf: p.csrf };
}

export function signGateToken(userId: string, sid: string): string {
  return jwt.sign({ sid }, env.ADMIN_GATE_SECRET, {
    subject: userId,
    issuer: ISSUER,
    audience: AUD_GATE,
    algorithm: "HS256",
    expiresIn: TOKEN_TTL.gateSeconds,
  });
}
```

---

## 10. Cookies & Cross-Origin Session Strategy

### 10.1 Domain Layout

| Origin | Host | Role |
|---|---|---|
| `https://www.<apex>` (and apex redirect) | Vercel | Public site, `/admin` shell |
| `https://api.<apex>` | Render | Express API, sets all cookies |

Both hosts share the registrable domain `<apex>`, so they are **same-site** under the browser's definition. That makes `SameSite=Lax` work. `SameSite=None` and its third-party-cookie restrictions (Safari ITP, Brave) are avoided entirely.

### 10.2 Cookie Specification

| Cookie | Set By | Path | Domain | HttpOnly | Secure | SameSite | Max-Age | Readable by JS | Purpose |
|---|---|---|---|---|---|---|---|---|---|
| `refreshToken` | API | `/api/v1/auth` | `.<apex>` | Yes | Yes | Lax | 30 days | No | Session continuation |
| `admin_gate` | API | `/admin` | `.<apex>` | Yes | Yes | Lax | 7 days (sliding) | No | Edge middleware shell gate |
| `csrfToken` | **Removed (AD-2)** | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |

**Cookie code:**

```ts
// apps/api/src/lib/cookies.ts
import type { Response } from "express";
import { env } from "../config/env";
import { TOKEN_TTL } from "./tokens";

const base = {
  httpOnly: true,
  secure: true, // localhost is treated as a secure context by modern browsers
  sameSite: "lax" as const,
  domain: env.COOKIE_DOMAIN || undefined, // undefined in local dev (see §10.4)
};

export const REFRESH_COOKIE = "refreshToken";
export const GATE_COOKIE = "admin_gate";
export const REFRESH_PATH = "/api/v1/auth";
export const GATE_PATH = "/admin";

export function setSessionCookies(res: Response, s: { refreshToken: string; gateToken: string }) {
  res.cookie(REFRESH_COOKIE, s.refreshToken, {
    ...base,
    path: REFRESH_PATH,
    maxAge: TOKEN_TTL.refreshMs,
  });
  res.cookie(GATE_COOKIE, s.gateToken, {
    ...base,
    path: GATE_PATH,
    maxAge: TOKEN_TTL.gateSeconds * 1000,
  });
}

/** Clearing requires the same name, domain, and path that were used to set the cookie. */
export function clearSessionCookies(res: Response) {
  res.clearCookie(REFRESH_COOKIE, { ...base, path: REFRESH_PATH });
  res.clearCookie(GATE_COOKIE, { ...base, path: GATE_PATH });
}
```

### 10.3 Why the Gate Cookie Exists

| Approach | Edge Middleware Can Verify | Problem |
|---|---|---|
| Architecture v1.1: rely on `refreshToken` | No | Path `/api/v1/auth` is not sent with `/admin` requests |
| Widen refresh cookie path to `/` | Presence only | Refresh token sent on every site request, including the public pages and static assets. It also widens exposure to any Next.js handler that logs cookies. |
| Call the API from middleware on every request | Yes | Adds a Render round trip per page view and reintroduces cold-start latency to the admin shell. |
| **Gate cookie (chosen, AD-1)** | Yes, locally, in microseconds | Small signed token, path-scoped, no secret exposed to the browser |

### 10.4 Local Development

| Setting | Local Value | Reason |
|---|---|---|
| `COOKIE_DOMAIN` | *(empty)* | `Domain=.localhost` is invalid. Omitting `Domain` makes the cookie host-only. |
| API origin | `http://localhost:4000` | |
| Web origin | `http://localhost:3000` | Cookies do not isolate by port. Host-only cookies on `localhost` reach both ports. |
| `Secure` | Still `true` | Chrome, Firefox, and Edge accept `Secure` cookies on `http://localhost`. Safari needs the newer versions. |
| `CORS_ALLOWLIST` | `http://localhost:3000` | |

### 10.5 Preview Deployments

Vercel preview URLs (`<branch>-<project>.vercel.app`) are a different registrable domain from the production apex. Logging into the admin from a preview is therefore not possible. This is intentional. Enabling it would require a staging API with its own cookie domain and CORS allowlist, which is out of scope for v1 (A-S6).

---

## 11. CSRF & Request Forgery Defenses

### 11.1 Layered Defense

| Layer | Mechanism | Protects |
|---|---|---|
| L1 | Admin API authenticates with `Authorization` header only. Browsers never attach that header automatically, so cross-site forms cannot use it. | All admin routes |
| L2 | Bound CSRF token (`X-CSRF-Token`) checked on every admin mutation | Defense in depth if L1 were ever weakened by a future change |
| L3 | Refresh and logout endpoints require `X-Requested-With` and an allowlisted `Origin` | The cookie-authenticated endpoints |
| L4 | `SameSite=Lax` on all cookies | Blocks cookies on cross-site subresource and form POSTs |
| L5 | CORS allowlist with `credentials: true` only for listed origins | Prevents cross-origin reads of responses |
| L6 | Origin enforcement middleware rejects any request carrying a non-allowlisted `Origin` | Stops unknown origins before route logic |

### 11.2 Bound CSRF Token

The CSRF value is random and issued alongside each access token. Its SHA-256 is embedded in the access token. The middleware compares `SHA-256(header)` to that claim. An attacker cannot forge the match because the access token is not readable cross-origin, and cookie tossing cannot set a value the server has bound.

```ts
// apps/api/src/middleware/requireCsrf.ts
import type { Response, NextFunction } from "express";
import { ApiError } from "../lib/ApiError";
import { sha256, constantTimeEqual } from "../lib/tokens";
import { ERROR_CODES } from "@portfolio/shared";
import type { AuthenticatedRequest } from "./requireAuth";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * Must run after requireAuth. Reads the bound hash from req.user.csrfHash.
 * Time complexity: O(1). SHA-256 over a 43-character input.
 */
export function requireCsrf(req: AuthenticatedRequest, _res: Response, next: NextFunction) {
  if (SAFE_METHODS.has(req.method)) return next();

  const presented = req.get("x-csrf-token");
  if (!presented || !req.user || !constantTimeEqual(sha256(presented), req.user.csrfHash)) {
    return next(new ApiError(403, ERROR_CODES.CSRF_FAILED, "CSRF validation failed"));
  }
  return next();
}
```

### 11.3 Cookie-Endpoint Guard

`/auth/refresh` and `/auth/logout` are the only endpoints that accept the refresh cookie. They cannot use the bound CSRF token, because the caller may have no valid access token. They use two checks instead:

```ts
// apps/api/src/middleware/requireCookieOrigin.ts
import type { Request, Response, NextFunction } from "express";
import { ApiError } from "../lib/ApiError";
import { ERROR_CODES } from "@portfolio/shared";
import { allowedOrigins } from "../config/cors";

/**
 * Guards cookie-authenticated auth endpoints against cross-site request forgery.
 * - A custom header makes the request non-simple, so browsers preflight it, and
 *   CORS denies the preflight for any origin not on the allowlist.
 * - An explicit Origin allowlist check, because some browsers omit Origin on
 *   same-site navigations and we want a positive signal.
 */
export function requireCookieOrigin(req: Request, _res: Response, next: NextFunction) {
  const origin = req.get("origin");
  if (!req.get("x-requested-with")) {
    return next(new ApiError(403, ERROR_CODES.FORBIDDEN, "Missing request marker"));
  }
  if (!origin || !allowedOrigins.has(origin)) {
    return next(new ApiError(403, ERROR_CODES.FORBIDDEN, "Origin not allowed"));
  }
  return next();
}
```

### 11.4 CORS Configuration

```ts
// apps/api/src/config/cors.ts
import type { CorsOptions } from "cors";
import { env } from "./env";

export const allowedOrigins = new Set(
  env.CORS_ALLOWLIST.split(",").map((s) => s.trim()).filter(Boolean)
);

export const corsOptions: CorsOptions = {
  // cb(null, false) omits the ACAO header, so the browser blocks the read.
  // cb(new Error()) would turn a CORS denial into a 500, which is wrong (see §24, E-3).
  origin: (origin, cb) => cb(null, !!origin && allowedOrigins.has(origin)),
  credentials: true,
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "X-CSRF-Token", "X-Requested-With"],
  exposedHeaders: ["RateLimit-Limit", "RateLimit-Remaining", "RateLimit-Reset", "Retry-After"],
  maxAge: 600,
  optionsSuccessStatus: 204,
};
```

### 11.5 Origin Enforcement Middleware

```ts
// apps/api/src/middleware/rejectUnknownOrigin.ts
import type { Request, Response, NextFunction } from "express";
import { ApiError } from "../lib/ApiError";
import { ERROR_CODES } from "@portfolio/shared";
import { allowedOrigins } from "../config/cors";

/**
 * Applied globally, before routes. Requests with no Origin header (server-to-server,
 * including Next.js server-side fetches and curl) pass through. Browser requests from
 * any other origin are rejected outright, so an unknown site cannot even reach handlers.
 */
export function rejectUnknownOrigin(req: Request, _res: Response, next: NextFunction) {
  const origin = req.get("origin");
  if (origin && !allowedOrigins.has(origin)) {
    return next(new ApiError(403, ERROR_CODES.FORBIDDEN, "Origin not allowed"));
  }
  return next();
}
```

---

## 12. Brute Force, Lockout & Rate Limiting

### 12.1 Layers

| Layer | Key | Limit | Window | Response | Store |
|---|---|---|---|---|---|
| Per-IP login | IP | 5 attempts | 15 min | `429 RATE_LIMITED`, `Retry-After` | In-memory (`express-rate-limit`) |
| Per-account lockout | `AdminUser` row | 5 consecutive failures → lock, with doubling durations | Variable (below) | Generic `401` (silent) | Postgres |
| Per-IP refresh | IP | 30 requests | 1 min | `429 RATE_LIMITED` | In-memory |
| Per-IP contact | IP | 5 messages | 1 hour | `429 RATE_LIMITED` | In-memory |
| Per-IP admin writes | IP | 30 requests | 1 min | `429 RATE_LIMITED` | In-memory |
| Per-IP public reads | IP | 100 requests | 1 min | `429 RATE_LIMITED` | In-memory |

In-memory stores are acceptable while there is one Render instance (Architecture P5). Redis is the documented upgrade at higher scale (Architecture §16).

### 12.2 Lockout Algorithm

| Consecutive Failures | Lock Duration |
|---|---|
| 1–4 | None |
| 5 | 15 min |
| 6 | 30 min |
| 7 | 60 min |
| 8 | 2 h |
| 9 and above | Doubles each time, capped at 24 h |

```ts
// apps/api/src/services/lockout.ts
export const LOCK_THRESHOLD = 5;
const BASE_LOCK_MS = 15 * 60_000;
const MAX_LOCK_MS = 24 * 60 * 60_000;

/** Duration of the lock applied after the Nth consecutive failure (N ≥ LOCK_THRESHOLD). O(1). */
export function lockoutMs(failures: number): number {
  const exponent = Math.max(0, failures - LOCK_THRESHOLD);
  // Clamp the exponent before exponentiating to avoid Infinity for absurd counts.
  return Math.min(BASE_LOCK_MS * 2 ** Math.min(exponent, 20), MAX_LOCK_MS);
}
```

Counters reset to zero on a successful login. Failed attempts made while the account is already locked do **not** increment the counter. That stops an attacker from pushing the lock out indefinitely while the owner waits.

### 12.3 Lockout DoS Trade-off

Per-account lockout lets anyone who knows the owner's email delay the owner's access by up to 24 hours. This is the accepted cost of AD-4. The mitigations are:

- The lock never blocks the recovery CLI (§7.4), which needs database credentials, not the web login.
- The owner receives an email when a lock is applied, so the attack is visible.
- The lock is capped at 24 hours and resets on success.

---

## 13. Authorization Enforcement (Layered)

```text
Request ─▶ [Edge: apps/web middleware]        gate cookie valid?      → else redirect (shell only)
        ─▶ [API: rejectUnknownOrigin]          Origin allowlisted?     → else 403
        ─▶ [API: rate limiter]                 under limit?            → else 429
        ─▶ [API: requireAuth]                  valid bearer JWT?       → else 401
        ─▶ [API: requireCsrf]  (mutations)     bound CSRF matches?     → else 403
        ─▶ [API: validate(zod .strict())]      body well-formed?       → else 400
        ─▶ [Service: query filters]            status/deletedAt for public routes
        ─▶ [Service: optimistic concurrency]   updatedAt matches?      → else 409
        ─▶ [Audit: on 2xx]                     append AuditLog
```

**Router-level enforcement** keeps the deny-by-default rule (SP-2) cheap to verify:

```ts
// apps/api/src/routes/index.ts (excerpt)
import { Router } from "express";
import { requireAuth } from "../middleware/requireAuth";
import { requireCsrf } from "../middleware/requireCsrf";
import { publicRouter } from "./public.routes";
import { authRouter } from "./auth.routes";
import { adminRouter } from "./admin/index";

export const apiRouter = Router();

apiRouter.use("/", publicRouter);
apiRouter.use("/auth", authRouter); // each auth route applies its own guards (§8)

// Every admin route inherits these two guards. A route cannot forget them.
apiRouter.use("/admin", requireAuth, requireCsrf, adminRouter);
```

**Enumeration test (SP-2):** an integration test walks `apiRouter.stack`, collects every path that is neither in the public allowlist nor in the auth allowlist, and asserts that an unauthenticated request returns `401`. Adding a new admin route without auth fails CI.

---

## 14. Frontend Security (`apps/web`)

### 14.1 Edge Gate Middleware

This replaces the sketch in Architecture §4. It handles the admin gate, the nonce-based CSP for admin, and the public CSP for everything else.

```ts
// apps/web/middleware.ts
import { NextResponse, type NextRequest } from "next/server";
import { jwtVerify } from "jose";

const GATE_SECRET = new TextEncoder().encode(process.env.ADMIN_GATE_SECRET!);
const API_ORIGIN = process.env.NEXT_PUBLIC_API_ORIGIN!; // e.g. https://api.pratikkolambkar.dev
const SUPABASE_ORIGIN = process.env.NEXT_PUBLIC_SUPABASE_ORIGIN!; // e.g. https://xxxx.supabase.co

export const config = {
  // Everything except static assets. Static files carry no HTML, so they are skipped.
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};

async function gateIsValid(token: string | undefined): Promise<boolean> {
  if (!token) return false;
  try {
    await jwtVerify(token, GATE_SECRET, {
      algorithms: ["HS256"],
      issuer: "portfolio-api",
      audience: "portfolio-gate",
    });
    return true;
  } catch {
    return false;
  }
}

/** Only same-site /admin paths are accepted as a post-login destination. Blocks open redirects (§14.2). */
function safeNext(path: string | null): string {
  if (!path) return "/admin";
  if (!path.startsWith("/admin")) return "/admin";
  if (path.startsWith("//") || path.includes("\\")) return "/admin";
  return path;
}

export async function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const isAdmin = pathname === "/admin" || pathname.startsWith("/admin/");

  // Public pages: script-src allows 'unsafe-inline' so ISR-cached HTML works (AD-7).
  if (!isAdmin) {
    const res = NextResponse.next();
    res.headers.set("Content-Security-Policy", buildCsp({ nonce: null, supabase: SUPABASE_ORIGIN }));
    return res;
  }

  // Admin: strict nonce-based script policy, generated per request.
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const csp = buildCsp({ nonce, supabase: SUPABASE_ORIGIN });
  const valid = await gateIsValid(req.cookies.get("admin_gate")?.value);

  // Login page: redirect already-authenticated owners, but never when a reason is given.
  // Without the reason check, a dead refresh session would bounce between /admin and /admin/login.
  if (pathname === "/admin/login") {
    if (valid && !req.nextUrl.searchParams.has("reason")) {
      return withAdminHeaders(NextResponse.redirect(new URL("/admin", req.url)), csp, nonce);
    }
    return withAdminHeaders(passThrough(req, nonce), csp, nonce);
  }

  if (!valid) {
    const login = req.nextUrl.clone();
    login.pathname = "/admin/login";
    login.search = "";
    login.searchParams.set("next", safeNext(pathname + search));
    return withAdminHeaders(NextResponse.redirect(login), csp, nonce);
  }

  return withAdminHeaders(passThrough(req, nonce), csp, nonce);
}

/** Forwards the nonce to the rendering pipeline so Next.js stamps it on its own inline scripts. */
function passThrough(req: NextRequest, nonce: string) {
  const headers = new Headers(req.headers);
  headers.set("x-nonce", nonce);
  return NextResponse.next({ request: { headers } });
}

function withAdminHeaders(res: NextResponse, csp: string, nonce: string) {
  res.headers.set("Content-Security-Policy", csp);
  res.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  res.headers.set("Cache-Control", "private, no-store");
  void nonce; // nonce is already forwarded via passThrough
  return res;
}

function buildCsp(opts: { nonce: string | null; supabase: string }): string {
  const script = opts.nonce
    ? `'self' 'nonce-${opts.nonce}' 'strict-dynamic'`
    : `'self' 'unsafe-inline'`;
  return [
    `default-src 'self'`,
    `script-src ${script}`,
    // 'unsafe-inline' for styles is required: Radix, shadcn, and Framer Motion set inline
    // style attributes, which nonces cannot cover. CSS injection cannot run script.
    `style-src 'self' 'unsafe-inline'`,
    `img-src 'self' data: blob: ${opts.supabase}`,
    `font-src 'self'`,
    `connect-src 'self' ${API_ORIGIN}`,
    `object-src 'none'`,
    `base-uri 'self'`,
    `form-action 'self'`,
    `frame-ancestors 'none'`,
    `upgrade-insecure-requests`,
  ].join("; ");
}
```

**Complexity.** `jwtVerify` is one HMAC-SHA256 over under 500 bytes, O(1). Middleware runs once per request at the edge, so the gate adds microseconds, not a network hop.

**Note on `API_ORIGIN`.** `NEXT_PUBLIC_API_ORIGIN` is the origin only (no path). `connect-src` matches origins, not paths.

### 14.2 `safeNext` Rules

| Input | Result |
|---|---|
| `/admin/projects` | `/admin/projects` |
| `https://evil.example` | `/admin` |
| `//evil.example` | `/admin` |
| `/\evil.example` | `/admin` |
| `/projects` (not under `/admin`) | `/admin` |
| `null` | `/admin` |

### 14.3 Content Security Policy Summary

| Directive | Public Site | Admin Dashboard | Why |
|---|---|---|---|
| `default-src` | `'self'` | `'self'` | Deny everything not listed |
| `script-src` | `'self' 'unsafe-inline'` | `'self' 'nonce-…' 'strict-dynamic'` | Admin blocks inline script. Public allows it (AD-7). |
| `style-src` | `'self' 'unsafe-inline'` | `'self' 'unsafe-inline'` | Inline style attributes from component libraries |
| `img-src` | `'self' data: blob:` + Supabase origin | same | Media is on Supabase |
| `connect-src` | `'self'` + API origin | same | Browser calls API directly |
| `frame-ancestors` | `'none'` | `'none'` | Clickjacking |
| `object-src` | `'none'` | `'none'` | No plugins |
| `form-action` | `'self'` | `'self'` | Forms cannot post to foreign origins |

**Why the public site accepts `'unsafe-inline'`.** Strict nonce CSP forces dynamic rendering, which would remove ISR and put every visitor's page load behind the Render API. The mitigation is server-side sanitization (§15). CSP still blocks `eval`, remote scripts, and all non-allowlisted origins. A future upgrade is hash-based CSP for the few inline scripts Next.js emits for ISR pages.

### 14.4 Token Storage Rules

| Value | Allowed Storage | Forbidden Storage |
|---|---|---|
| Access token | Module-scope JS variable | `localStorage`, `sessionStorage`, `IndexedDB`, cookies, URL |
| CSRF token | Module-scope JS variable | Same as above |
| Refresh token | Browser-managed httpOnly cookie only | Anything JS can read |
| Gate token | Browser-managed httpOnly cookie only | Anything JS can read |

A module-scope variable is cleared on tab close and on hard reload. This is intentional. The refresh cookie restores the session on the next load (§8.2).

```ts
// apps/web/lib/admin/session-store.ts (illustrative)
// Module scope, never persisted. Cross-tab sharing is done only by the cookie jar.
let accessToken: string | null = null;
let csrfToken: string | null = null;

export const getAccessToken = () => accessToken;
export const getCsrfToken = () => csrfToken;
export function setSession(s: { accessToken: string; csrfToken: string }) {
  accessToken = s.accessToken;
  csrfToken = s.csrfToken;
}
export function clearSession() {
  accessToken = null;
  csrfToken = null;
}
```

### 14.5 XSS Rules for Rendering

| Rule | Implementation |
|---|---|
| Never render server HTML without sanitization | Rich-text fields pass through `sanitize-html` on write (§15.3) and again on read in the public renderer |
| Never use `dangerouslySetInnerHTML` for user content | Only the JSON-LD helper (Architecture §20.5) uses it, and it serializes with `JSON.stringify`, which cannot produce markup |
| Contact messages render as text | React escapes text children by default. Admin inbox never uses HTML rendering for `message`. |
| Link targets | External links use `rel="noopener noreferrer"` |
| URL attributes | Only `https:`, `http:`, and `mailto:` are rendered as `href` (§15.2) |

---

## 15. Input Validation, Sanitization & Output Encoding

### 15.1 Strict Schemas and Mass Assignment

Every request body schema in `packages/shared` uses `.strict()`. Unknown keys are rejected, not ignored. This closes mass assignment: a client cannot set `viewCount`, `deletedAt`, `order`, `createdAt`, or `updatedAt` through a create or update call, because those fields are not in the schema.

```ts
// packages/shared/src/schemas/project.schema.ts (corrected from Architecture §18.4)
import { z } from "zod";
import { cuidSchema, slugSchema, statusEnum } from "./common.schema";
import { safeHttpUrl, optionalSafeHttpUrl } from "./url.schema";

export const projectBaseSchema = z
  .object({
    title: z.string().trim().min(2).max(120),
    slug: slugSchema,
    summary: z.string().trim().min(10).max(300),
    problem: z.string().max(5000).default(""),
    approach: z.string().max(5000).default(""),
    stack: z.string().max(2000).default(""),
    challenges: z.string().max(5000).default(""),
    outcome: z.string().max(5000).default(""),
    liveUrl: optionalSafeHttpUrl,
    githubUrl: optionalSafeHttpUrl,
    coverMediaId: cuidSchema.nullable(),
    featured: z.boolean().default(false),
    status: statusEnum.default("DRAFT"),
    tagIds: z.array(cuidSchema).max(15).default([]),
  })
  .strict(); // rejects viewCount, deletedAt, order, and any other unknown key

export const createProjectSchema = projectBaseSchema;

export const updateProjectSchema = projectBaseSchema
  .partial()
  .extend({ updatedAt: z.string().datetime() }) // optimistic concurrency token (API.md §6.1)
  .strict();
```

### 15.2 Safe URL Schema

`z.string().url()` accepts `javascript:alert(1)`, because the WHATWG URL parser treats it as valid. Rendering that as an `href` executes script on click. The corrected schema allowlists protocols explicitly:

```ts
// packages/shared/src/schemas/url.schema.ts
import { z } from "zod";

const HTTP_PROTOCOLS = new Set(["https:", "http:"]);

export const safeHttpUrl = z
  .string()
  .trim()
  .max(2048)
  .refine((value) => {
    try {
      return HTTP_PROTOCOLS.has(new URL(value).protocol);
    } catch {
      return false;
    }
  }, "Must be an http(s) URL");

export const optionalSafeHttpUrl = safeHttpUrl.or(z.literal("")).default("");

/** Social links also allow mailto: for the EMAIL platform. */
export const socialUrl = z
  .string()
  .trim()
  .max(2048)
  .refine((value) => {
    try {
      const p = new URL(value).protocol;
      return p === "https:" || p === "http:" || p === "mailto:";
    } catch {
      return false;
    }
  }, "Must be an http(s) or mailto URL");
```

### 15.3 HTML Sanitization (Case Study Fields and Bio)

Fields such as `Profile.longBio` and the `Project` case-study sections store sanitized HTML (Database.md §6.4, §6.6).

```ts
// apps/api/src/lib/sanitize.ts
import sanitizeHtml from "sanitize-html";

export const RICH_TEXT_OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: ["p", "br", "strong", "em", "code", "pre", "ul", "ol", "li", "h2", "h3", "h4", "blockquote", "a"],
  allowedAttributes: { a: ["href", "title", "rel", "target"] },
  allowedSchemes: ["https", "http", "mailto"],
  allowProtocolRelative: false,
  disallowedTagsMode: "discard",
  transformTags: {
    a: sanitizeHtml.simpleTransform("a", {
      rel: "noopener noreferrer nofollow",
      target: "_blank",
    }),
  },
};

export const sanitizeRichText = (html: string) => sanitizeHtml(html, RICH_TEXT_OPTIONS);
```

**Complexity.** `sanitize-html` is a single pass over the parsed token stream, O(n) in input length. Inputs are capped at 5,000 characters by the schema, so the cost is bounded.

**Sanitize on write and on read.** The write path (service layer) stores sanitized output, so the database never holds unsafe markup. The public renderer sanitizes again before output. That second pass protects against rows written before a tightening of the rules, or by an out-of-band import (`POST /admin/backup/import`).

### 15.4 Tiptap JSON Sanitization (Blog Posts)

Blog content is stored as a ProseMirror document (`BlogPost.contentJson`, Database.md §6.11). Because it is structured data, sanitization is an allowlist walk over node and mark types. Unknown types are rejected, not dropped, so the owner sees an error in the editor instead of silent content loss.

```ts
// apps/api/src/lib/tiptap-sanitize.ts
import { safeHttpUrl } from "@portfolio/shared";

const NODE_ALLOW = new Set([
  "doc", "paragraph", "heading", "bulletList", "orderedList", "listItem",
  "blockquote", "codeBlock", "hardBreak", "horizontalRule", "text",
]);
const MARK_ALLOW = new Set(["bold", "italic", "code", "link"]);
const MAX_DEPTH = 20;
const MAX_NODES = 5_000;

interface TipNode {
  type: string;
  attrs?: Record<string, unknown>;
  marks?: { type: string; attrs?: Record<string, unknown> }[];
  content?: TipNode[];
  text?: string;
}

export class UnsafeDocumentError extends Error {}

/**
 * Validates a Tiptap document. Returns a cleaned copy.
 * Time complexity: O(N) in node count, where N ≤ MAX_NODES.
 * Space complexity: O(D) recursion depth, where D ≤ MAX_DEPTH.
 */
export function sanitizeTiptapDoc(input: unknown): TipNode {
  let count = 0;

  const walk = (node: TipNode, depth: number): TipNode => {
    if (depth > MAX_DEPTH) throw new UnsafeDocumentError("Document nested too deeply");
    if (++count > MAX_NODES) throw new UnsafeDocumentError("Document too large");
    if (!NODE_ALLOW.has(node.type)) throw new UnsafeDocumentError(`Disallowed node: ${node.type}`);

    const clean: TipNode = { type: node.type };

    if (node.type === "heading") {
      const level = Number(node.attrs?.level);
      if (![1, 2, 3].includes(level)) throw new UnsafeDocumentError("Invalid heading level");
      clean.attrs = { level };
    }
    if (node.type === "codeBlock") {
      const lang = typeof node.attrs?.language === "string" ? node.attrs.language : null;
      if (lang && !/^[a-z0-9+#-]{1,20}$/i.test(lang)) throw new UnsafeDocumentError("Invalid code language");
      clean.attrs = { language: lang };
    }
    if (node.type === "text") {
      if (typeof node.text !== "string") throw new UnsafeDocumentError("Text node without text");
      clean.text = node.text;
    }
    if (node.marks?.length) {
      clean.marks = node.marks.map((m) => {
        if (!MARK_ALLOW.has(m.type)) throw new UnsafeDocumentError(`Disallowed mark: ${m.type}`);
        if (m.type === "link") {
          const href = String(m.attrs?.href ?? "");
          const parsed = safeHttpUrl.safeParse(href);
          if (!parsed.success) throw new UnsafeDocumentError("Link must be http(s)");
          return { type: "link", attrs: { href: parsed.data, target: "_blank", rel: "noopener noreferrer nofollow" } };
        }
        return { type: m.type };
      });
    }
    if (node.content) clean.content = node.content.map((c) => walk(c, depth + 1));
    return clean;
  };

  if (typeof input !== "object" || input === null) throw new UnsafeDocumentError("Not a document");
  return walk(input as TipNode, 0);
}
```

### 15.5 Untrusted Contact Message Content

Visitor messages are the most likely vector for stored XSS, because the owner reads them in the admin browser.

| Field | Server Handling | Admin Rendering |
|---|---|---|
| `name` | Trim, strip control characters (`[\u0000-\u001F\u007F]`), max 100 | Text node |
| `email` | Zod `.email()`, lowercased | Text node, `mailto:` link built from validated value only |
| `message` | Trim, strip control characters except `\n`, max 3,000, stored as plain text | Text node with `white-space: pre-wrap`. Never HTML. |
| `website` (honeypot) | Must be empty. If filled, return a fake `200` and store nothing. | Not shown |

### 15.6 Email Header Injection

Resend subjects and reply headers are built from visitor input. A name containing `\r\n` could inject headers.

```ts
// apps/api/src/lib/email-safe.ts
/** Removes CR, LF, and other control characters from any value placed in an email header. */
export const headerSafe = (value: string) =>
  value.replace(/[\u0000-\u001F\u007F]+/g, " ").trim().slice(0, 150);
```

The reply endpoint (API.md §7.4) sends to the stored `ContactMessage.email`, never to a client-supplied address, so a client cannot redirect replies.

---

## 16. File Upload Security

### 16.1 Pipeline

| Step | Check | Failure |
|---|---|---|
| 1 | Multer limits: 1 file, field size cap, `fileSize` set to the larger cap (10 MB) | `413` before buffering completes |
| 2 | Per-type size cap: images ≤ 5 MB, PDF ≤ 10 MB | `400 VALIDATION_ERROR` |
| 3 | **Byte sniffing** with `file-type`. The client-declared `Content-Type` is ignored. | `400` if the detected type is not allowlisted or does not match the requested kind |
| 4 | Images: **re-encode** with `sharp` to WebP. This drops EXIF, ICC, comments, and any appended payload. | `400` on decode failure or pixel limit |
| 5 | PDFs: magic-byte check, plus a heuristic scan for active-content keywords | `400` if matched |
| 6 | Random storage name: `media/<uuid>.<ext>`. The original filename is discarded. | n/a |
| 7 | Upload to Supabase with the service-role key, server-side only | `502 UPSTREAM_ERROR`, no DB row created |
| 8 | Insert `Media` row, write `AuditLog` | n/a |

**Rejected outright:** SVG (scriptable), HTML, JavaScript, archives, and any type not in the allowlist.

### 16.2 Upload Validation Code

```ts
// apps/api/src/services/media-validation.service.ts
import sharp from "sharp";
import { fileTypeFromBuffer } from "file-type"; // pin a CJS-compatible major, see §20.3
import { ApiError } from "../lib/ApiError";
import { ERROR_CODES } from "@portfolio/shared";

export const IMAGE_MAX_BYTES = 5 * 1024 * 1024;
export const PDF_MAX_BYTES = 10 * 1024 * 1024;
const IMAGE_MIMES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_PIXELS = 40_000_000; // ~ 8000 × 5000. Blocks decompression bombs.

const reject = (message: string) => new ApiError(400, ERROR_CODES.VALIDATION_ERROR, message);

export async function processImage(buf: Buffer) {
  if (buf.length > IMAGE_MAX_BYTES) throw reject("Image exceeds 5 MB");

  const detected = await fileTypeFromBuffer(buf);
  if (!detected || !IMAGE_MIMES.has(detected.mime)) throw reject("Only JPEG, PNG, or WebP images are allowed");

  try {
    // .rotate() applies EXIF orientation, then withMetadata is NOT called, so all metadata is stripped.
    // Re-encoding means the stored bytes are ours, not the client's.
    const { data, info } = await sharp(buf, { limitInputPixels: MAX_PIXELS, failOn: "error" })
      .rotate()
      .webp({ quality: 82 })
      .toBuffer({ resolveWithObject: true });

    return { data, mimeType: "image/webp", width: info.width, height: info.height, sizeBytes: data.length };
  } catch {
    throw reject("Image could not be processed");
  }
}

// Heuristic: a PDF containing these names may carry active content. Not a substitute for
// a malware scanner. The browser's PDF viewer is sandboxed (A-S9).
const ACTIVE_PDF_MARKERS = /\/(JavaScript|JS|Launch|EmbeddedFile|OpenAction)\b/;

export async function processPdf(buf: Buffer) {
  if (buf.length > PDF_MAX_BYTES) throw reject("PDF exceeds 10 MB");

  const detected = await fileTypeFromBuffer(buf);
  if (detected?.mime !== "application/pdf") throw reject("Only PDF files are allowed");

  if (ACTIVE_PDF_MARKERS.test(buf.toString("latin1"))) {
    throw reject("PDF contains active content and was rejected");
  }
  return { data: buf, mimeType: "application/pdf", width: null, height: null, sizeBytes: buf.length };
}
```

**Complexity.** Sniffing reads the first few kilobytes, O(1) in file size. Re-encoding is O(P) in pixel count, bounded by `MAX_PIXELS`. The regex scan over a 10 MB PDF is O(B) in bytes with a fixed pattern, acceptable for a rare admin action.

**Multer configuration:**

```ts
// apps/api/src/middleware/upload.ts
import multer from "multer";
import { PDF_MAX_BYTES } from "../services/media-validation.service";

export const upload = multer({
  storage: multer.memoryStorage(), // never touches the Render disk (Architecture constraints)
  limits: { fileSize: PDF_MAX_BYTES, files: 1, fields: 5, parts: 10 },
});
```

---

## 17. HTTP Security Headers & Transport

### 17.1 API (Express + Helmet)

The API only returns JSON, so its CSP is the strictest possible. The `imgSrc` and `styleSrc` directives in Architecture §18.2 are removed because the API serves no HTML or media.

```ts
// apps/api/src/server.ts (security section)
import helmet from "helmet";
import express from "express";

const app = express();
app.set("trust proxy", 1); // Render sits behind one proxy hop (A-S4). Required for correct req.ip.

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'none'"],
        frameAncestors: ["'none'"],
      },
    },
    crossOriginResourcePolicy: { policy: "same-site" },
    crossOriginOpenerPolicy: { policy: "same-origin" },
    hsts: { maxAge: 63_072_000, includeSubDomains: true, preload: false },
    referrerPolicy: { policy: "no-referrer" },
    noSniff: true,
    frameguard: { action: "deny" },
  })
);

app.use(express.json({ limit: "100kb" }));
app.use(express.urlencoded({ extended: false, limit: "100kb" })); // extended:false avoids prototype-pollution-prone parsing
```

**Why `trust proxy` matters.** Without it, `req.ip` is Render's load balancer address. Every visitor would then share one rate-limit bucket, which means one attacker could lock out the whole site, and the login limiter would stop protecting anything.

**Plain HTTP redirect.** Render redirects HTTP to HTTPS at its edge. As defense in depth, the API also refuses any request whose `x-forwarded-proto` header is `http`:

```ts
app.use((req, res, next) => {
  if (env.NODE_ENV === "production" && req.get("x-forwarded-proto") === "http") {
    return res.status(403).json({ success: false, error: { code: "FORBIDDEN", message: "HTTPS required" } });
  }
  next();
});
```

### 17.2 Web (Vercel)

Headers that are not CSP are set in `next.config.ts`. CSP is set in middleware (§14.1), so admin and public policies are never stacked.

```ts
// apps/web/next.config.ts (security headers)
const securityHeaders = [
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
];

export default {
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};
```

**HSTS preload:** not enabled. Preloading is hard to reverse, and the apex domain is new. Revisit after six months of stable HTTPS.

### 17.3 Summary Table

| Header | API | Web | Value Rationale |
|---|---|---|---|
| `Strict-Transport-Security` | ✅ | ✅ | Forces HTTPS for two years, including subdomains |
| `Content-Security-Policy` | ✅ `default-src 'none'` | ✅ per-section (§14.3) | Blocks injected script and foreign resources |
| `X-Content-Type-Options` | ✅ | ✅ | Stops MIME sniffing |
| `X-Frame-Options` / `frame-ancestors` | ✅ | ✅ | Clickjacking |
| `Referrer-Policy` | `no-referrer` | `strict-origin-when-cross-origin` | API has no reason to leak referrers. Web keeps analytics useful. |
| `Permissions-Policy` | n/a | ✅ | Disables sensors the site never uses |
| `Cross-Origin-Resource-Policy` | `same-site` | default | Stops other sites embedding API JSON |
| `Cache-Control` (admin/auth) | `no-store, private` | `private, no-store` on `/admin` | Tokens and admin data never cached |
| `X-Robots-Tag` (admin) | n/a | `noindex, nofollow, noarchive` | Keeps the dashboard out of search (PRD §11) |

### 17.4 API Documentation Exposure (AD-6)

```ts
// apps/api/src/routes/docs.routes.ts
import { Router } from "express";
import { env } from "../config/env";

export const docsRouter = Router();

// Disabled unless explicitly enabled. In production the OpenAPI JSON is still generated
// at build time and attached to the Render deploy as a static artifact for the owner.
if (env.ENABLE_API_DOCS) {
  // Mount swagger-ui-express here, with its own relaxed CSP applied to this router only.
}
```

---

## 18. Secrets Management

### 18.1 Inventory

| Secret | Used By | Min Strength | Storage | Rotation Effect |
|---|---|---|---|---|
| `JWT_ACCESS_SECRET` | API | 32 bytes random | Render env | All access tokens invalid. Clients silently refresh. Low impact. |
| `ADMIN_GATE_SECRET` | API, Web | 32 bytes random | Render env **and** Vercel env (same value) | Gate cookies invalid. User is sent to login once, then the new gate is issued. Low impact. |
| `REVALIDATE_SECRET` | API, Web | 32 bytes random | Render env **and** Vercel env (same value) | Publish-triggered revalidation fails until both sides match. Redeploy both. |
| `DATABASE_URL`, `DIRECT_URL` | API | Provider-generated | Render env | Rotate in Neon, update Render, redeploy |
| `SUPABASE_SERVICE_ROLE_KEY` | API | Provider-generated | Render env | Rotate in Supabase, update Render |
| `RESEND_API_KEY` | API | Provider-generated | Render env | Rotate in Resend, update Render |
| `ADMIN_PASSWORD` | Seed script only | 12+ characters | Shell session only, never saved | Not used after first seed. Change via §7.4 or §8.5. |
| `TOTP_ENCRYPTION_KEY` (v1.1) | API | 32 bytes random | Render env | Re-encrypts all TOTP secrets. Requires a migration script. |
| `SENTRY_DSN` (deferred) | Both | Not secret, but scoped | Env | Revoke in Sentry if abused |

### 18.2 Generation

```bash
# 32 bytes, base64. Run once per secret. Never reuse across secrets.
openssl rand -base64 32
```

Each secret is generated independently. Reusing `JWT_ACCESS_SECRET` as the `ADMIN_GATE_SECRET` would let a gate token be replayed as an access token if the audience check were ever removed. Separate values keep the failure isolated.

### 18.3 Rotation Procedures

| Scenario | Procedure |
|---|---|
| Routine, every 6 months | Generate new `JWT_ACCESS_SECRET` and `ADMIN_GATE_SECRET`. Update Render first, then Vercel. Redeploy both. Sessions survive via refresh. |
| Suspected leak of `JWT_ACCESS_SECRET` | Rotate it, then run Logout-all (§8.4) so no refresh token survives |
| Suspected leak of `REVALIDATE_SECRET` | Rotate on both sides within the same deploy window. A brief revalidation outage is acceptable. |
| Leak of Supabase service-role key | Rotate immediately in Supabase. Old key is revoked instantly. Check the bucket for unexpected objects. |
| Leak of `DIRECT_URL` | Rotate the Neon password. Review `AuditLog` for the period. |
| Rotate `REVALIDATE_SECRET` safely | Deploy the Vercel change first with a temporary dual-secret check (accept old or new), then update Render, then remove the old value. |

### 18.4 Repository Hygiene

| Control | Implementation |
|---|---|
| Ignored files | `.env`, `.env.*.local`, `*.pem`, `*.key` in `.gitignore` |
| Committed templates | `apps/api/.env.example`, `apps/web/.env.example`, with placeholder values only |
| Pre-commit scan | Husky runs `gitleaks protect --staged` |
| CI scan | GitHub Actions runs `gitleaks detect` on every push and pull request |
| Secret-shaped strings in code | Tests fail if the literal string `REPLACE_ME` survives in a production build artifact (the seed placeholders in Database.md §10.2 are the only allowed exception, and they live in the seed file only) |
| Env validation at boot | `apps/api/src/config/env.ts` parses every variable with Zod and refuses to start if a secret is missing or shorter than 32 characters |

```ts
// apps/api/src/config/env.ts (excerpt)
import { z } from "zod";

const secret = z.string().min(32, "Must be at least 32 characters");

export const env = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    JWT_ACCESS_SECRET: secret,
    ADMIN_GATE_SECRET: secret,
    REVALIDATE_SECRET: secret,
    CORS_ALLOWLIST: z.string().min(1),
    COOKIE_DOMAIN: z.string().optional().default(""),
    ENABLE_API_DOCS: z.enum(["true", "false"]).default("false").transform((v) => v === "true"),
    // ...remaining variables from Architecture §14.2
  })
  .parse(process.env);
```

---

## 19. Logging, Audit & Privacy

### 19.1 Log Redaction

pino logs go to Render's log stream, which the owner can read and which may be retained by Render. Anything sensitive must be removed at the logger, not trusted to developers.

```ts
// apps/api/src/lib/logger.ts
import pino from "pino";

export const logger = pino({
  level: process.env.LOG_LEVEL ?? "info",
  redact: {
    paths: [
      "req.headers.authorization",
      "req.headers.cookie",
      "req.headers[\"x-csrf-token\"]",
      "res.headers[\"set-cookie\"]",
      "req.body.password",
      "req.body.currentPassword",
      "req.body.newPassword",
      "req.body.totpCode",
      "*.password",
      "*.passwordHash",
      "*.totpSecret",
      "*.tokenHash",
      "*.refreshToken",
      "*.accessToken",
      "*.csrfToken",
      "*.gateToken",
    ],
    censor: "[REDACTED]",
    remove: false,
  },
});

/** Security events go to the same log stream with a fixed `event` key, so they are filterable. */
export const securityLog = logger.child({ channel: "security" });
```

**Test:** a unit test logs an object containing each redacted path and asserts that the serialized output contains `[REDACTED]` and none of the original values.

### 19.2 Security Event Catalogue

Failed logins for an unknown email cannot be written to `AuditLog`, because that table requires a valid `adminUserId`. Security events are therefore split by destination:

| Event | Destination | Level | Fields |
|---|---|---|---|
| `auth.login.success` | `AuditLog` + security log | info | userId, ip |
| `auth.login.failed` | security log only | warn | ip, emailHash (SHA-256, never the email) |
| `auth.account.locked` | `AuditLog` + security log + email (AD-9) | warn | userId, lockedUntil, failures |
| `auth.refresh.success` | security log only | debug | userId, sid |
| `auth.refresh.race` (409) | security log only | debug | sid |
| `auth.refresh.replay_detected` | `AuditLog` + security log + email (AD-9) | error | userId, sid |
| `auth.logout` | `AuditLog` | info | userId, sid |
| `auth.logout_all` | `AuditLog` | warn | userId, count revoked |
| `auth.password.changed` | `AuditLog` + email (AD-9) | warn | userId |
| `auth.password.reset_cli` | `AuditLog` + email (AD-9) | warn | userId |
| `upload.rejected` | security log only | warn | ip, declaredMime, reason |
| `csrf.failed` | security log only | warn | ip, path |
| `origin.rejected` | security log only | warn | ip, origin |

**Email address in logs.** Failed-login logs record `emailHash`, not the email. Even a typo'd email may be someone else's real address.

### 19.3 Data Retention

| Data | Retention | Mechanism |
|---|---|---|
| `ContactMessage.ipAddress` | 90 days, then set to `NULL` | Scheduled job in `apps/api/src/jobs/` (Architecture §5). Message text kept. |
| `ContactMessage` (whole row) | Indefinite by default. Owner can enable a 365-day purge. | Optional job, default off |
| `AuditLog` | 2 years | Scheduled job. Not user-editable. |
| `RefreshToken` (expired or revoked) | 30 days after `expiresAt` | Scheduled hard delete |
| `ContentRevision` | Latest 20 per entity (Database.md §6.15) | Enforced on write |
| Pino logs | Render's retention (typically 7 days on free tier) | Platform setting |
| Vercel Analytics | Cookieless, aggregated | No personal data stored (PRD §5.1) |

**Privacy notes.** No third-party trackers, no advertising pixels, and no analytics cookies. Visitor IP addresses are stored only for abuse response and are pruned as above. This keeps the platform's personal-data footprint small. Owners in India should also review obligations under the Digital Personal Data Protection Act, 2023, because contact messages contain personal data. This document does not provide legal advice.

---

## 20. Dependency & Supply-Chain Security

### 20.1 Audit Gate

| Check | Command | When | Blocks Merge? |
|---|---|---|---|
| Production dependency audit, high and critical | `pnpm audit --prod --audit-level=high` | Every pull request and nightly | ✅ Yes |
| Full audit, all severities | `pnpm audit --audit-level=moderate` | Nightly, reported only | ❌ No |
| Secret scan | `gitleaks detect --redact` | Every push | ✅ Yes |
| Lockfile integrity | `pnpm install --frozen-lockfile` | Every CI and Render build | ✅ Yes |
| License policy | `pnpm dlx license-checker --failOn "GPL-3.0;AGPL-3.0"` | Every pull request | ✅ Yes (this is a private site, but copyleft in a server dependency would still be a problem to resolve) |
| Automated updates | Renovate, grouped weekly PRs, security PRs immediate | Continuous | n/a |

### 20.2 Dependency Policy

| Rule | Reason |
|---|---|
| No new runtime dependency without a one-line justification in the PR description | Each package is attack surface |
| Prefer packages with a recent release, more than 1,000 weekly downloads, and a named maintainer | Abandoned packages do not get security fixes |
| Pin Node via `engines` in each `package.json` and `.nvmrc` | Reproducible builds on Render and Vercel |
| Do not run install scripts from unknown packages | Use `pnpm`'s default: install scripts are disabled unless allowlisted in `pnpm.onlyBuiltDependencies` |
| `argon2` and `sharp` ship native binaries | Verify both install on Render's build image in Phase 6. Keep their versions pinned. |

### 20.3 Notable Dependency Constraints

| Package | Constraint | Reason |
|---|---|---|
| `file-type` | Pin to the last CommonJS-compatible major (v16 line) unless `apps/api` is migrated to ESM | Later majors are ESM-only and fail under `"module": "commonjs"` |
| `jsonwebtoken` | Keep on v9+ | Earlier versions have known signature-validation issues |
| `express` | Keep on v4.19+ or v5 | Earlier v4 releases have known path-traversal and body-parsing issues |
| `sanitize-html` | Keep current | Sanitizer bypasses are fixed regularly |
| `jose` (web) | Keep current | Edge-compatible JWT library, used for the gate |

---

## 21. Two-Factor Authentication (v1.1 Design)

The v1 build does not include the TOTP UI (AD-8). This section fixes the design so that v1.1 is implementation only, with no new decisions. The schema fields already exist in Database.md, and §24 lists the additions.

### 21.1 Enrollment

| Step | Request | Server Behavior |
|---|---|---|
| 1 | `POST /admin/security/totp/enroll` (Bearer, CSRF) | Generate a 160-bit secret. Encrypt it with AES-256-GCM using `TOTP_ENCRYPTION_KEY`. Store the ciphertext in `totpSecret` with `totpEnabled = false`. Return the `otpauth://` URI for QR display. |
| 2 | `POST /admin/security/totp/confirm` with `{ code }` | Verify the 6-digit code against the pending secret (±1 step). On success: set `totpEnabled = true`, generate 10 recovery codes, store their hashes, return the codes **once**. |
| 3 | Owner saves recovery codes | Codes are shown once and never retrievable again |

### 21.2 Login with TOTP

```text
POST /auth/login { email, password }
  ├─ wrong password → 401 INVALID_CREDENTIALS (same as today)
  └─ correct password AND totpEnabled:
       → 401 { code: "MFA_REQUIRED" }   (only reachable after password is verified, so it reveals nothing to an attacker who lacks the password)
     POST /auth/login { email, password, totpCode }
       → verify TOTP (±1 step, replay check, §21.3) or a recovery code
       → on success: normal session issuance
```

Returning `MFA_REQUIRED` after the password check is acceptable. An attacker who has the password has already passed the hardest barrier, and the response tells them only what the next step is.

### 21.3 TOTP Verification Rules

| Rule | Value |
|---|---|
| Algorithm | RFC 6238, SHA-1, 6 digits, 30-second step (authenticator-app default) |
| Window | ±1 step (±30 seconds) for clock drift |
| Replay protection | Store `totpLastUsedStep`. Reject any code whose step is ≤ the stored value. |
| Brute force | Counts against the same per-account lockout as passwords (§12) |
| Recovery codes | 10 codes, each 80 bits, stored as SHA-256 hashes, each usable once, consumed from `recoveryCodeHashes` |
| Disable | Requires password and a valid TOTP or recovery code. Triggers Logout-all. |

### 21.4 Schema Additions for v1.1

| Table | Column | Type | Purpose |
|---|---|---|---|
| `AdminUser` | `recoveryCodeHashes` | `String[] @default([])` | Hashed one-time recovery codes |
| `AdminUser` | `totpLastUsedStep` | `Int?` | Replay protection |

Encryption format for `totpSecret`: `base64(iv[12] || authTag[16] || ciphertext)`. The key lives only in env, so a database dump alone cannot yield TOTP secrets.

---

## 22. Security Verification Plan

### 22.1 Test Matrix

| ID | Layer | Test | Expected |
|---|---|---|---|
| SEC-01 | Auth | Login with wrong password for a real email | `401`, body identical to unknown-email case |
| SEC-02 | Auth | Login with unknown email | `401`, body identical to wrong password, response time within the same order of magnitude |
| SEC-03 | Auth | Five wrong passwords, then the correct one | `401` on the correct password during lock (silent) |
| SEC-04 | Auth | Lock expiry, then correct password | `200`, counters reset |
| SEC-05 | Auth | Replay of a rotated refresh token after 11 seconds | `401`, family revoked, cookies cleared, security event logged |
| SEC-06 | Auth | Two concurrent refreshes with the same token | One `200`, one `409`, cookies from the `200` survive |
| SEC-07 | Auth | Access token with `alg: none` | `401` |
| SEC-08 | Auth | Access token signed with `ADMIN_GATE_SECRET` | `401` (audience and secret both wrong) |
| SEC-09 | Auth | Expired access token | `401 TOKEN_EXPIRED` |
| SEC-10 | CSRF | Admin POST with valid bearer, missing `X-CSRF-Token` | `403 CSRF_FAILED` |
| SEC-11 | CSRF | Admin POST with bearer, wrong CSRF value | `403 CSRF_FAILED` |
| SEC-12 | CSRF | `/auth/refresh` without `X-Requested-With` | `403` |
| SEC-13 | CORS | Request with `Origin: https://evil.example` | `403` from `rejectUnknownOrigin` |
| SEC-14 | CORS | Preflight from allowlisted origin | `204` with correct `Access-Control-Allow-Origin` and `Allow-Credentials` |
| SEC-15 | Enumeration | Every admin route without a token | `401` (generated from `apiRouter.stack`, §13) |
| SEC-16 | Validation | Create project with `viewCount: 999999` | `400 VALIDATION_ERROR` (strict schema) |
| SEC-17 | Validation | Project with `liveUrl: "javascript:alert(1)"` | `400` |
| SEC-18 | Sanitization | Case study HTML containing `<script>` and `onerror` | Stripped on write and on read |
| SEC-19 | Sanitization | Tiptap doc with a `link` mark of `javascript:` | `400 VALIDATION_ERROR` |
| SEC-20 | Contact | Message containing `<img onerror=…>` | Stored as text, rendered as escaped text in admin |
| SEC-21 | Contact | Honeypot filled | `200` fake success, no row created, no email sent |
| SEC-22 | Upload | PNG extension, actual PHP content | `400` |
| SEC-23 | Upload | JPEG with embedded EXIF GPS | Stored WebP has no EXIF |
| SEC-24 | Upload | Image with 50 MP | `400` (pixel limit) |
| SEC-25 | Upload | PDF with `/JavaScript` marker | `400` |
| SEC-26 | Gate | `/admin` without `admin_gate` | `307` to `/admin/login?next=/admin` |
| SEC-27 | Gate | `/admin/login?next=https://evil.example` | Redirect target sanitized to `/admin` |
| SEC-28 | Gate | Forged gate token signed with another key | Redirect to login |
| SEC-29 | Gate | Login page with valid gate and `reason` param | Page renders, no redirect loop |
| SEC-30 | Headers | `/admin` response | Contains nonce CSP, `X-Robots-Tag: noindex`, no `unsafe-inline` in `script-src` |
| SEC-31 | Headers | Public page response | Contains public CSP, HSTS, `nosniff` |
| SEC-32 | Revalidate | POST `/api/revalidate` with wrong secret | `403`, comparison uses `timingSafeEqual` |
| SEC-33 | Logs | Log a request with `Authorization` and `password` fields | Output contains `[REDACTED]` only |
| SEC-34 | Lockout | Change password, then old refresh token | `401`, all families revoked |
| SEC-35 | Recovery | CLI reset with stdin input | Password changed, lock cleared, all sessions revoked, no password in process args |

### 22.2 Example Test

```ts
// apps/api/tests/integration/auth.refresh-replay.test.ts (SEC-05)
import request from "supertest";
import { app } from "../../src/server";
import { seedTestAdmin, resetDb } from "../helpers";

describe("refresh token replay detection", () => {
  beforeEach(resetDb);

  it("revokes the whole family when a rotated token is replayed after the grace window", async () => {
    const agent = request.agent(app);
    const { refreshCookie } = await seedTestAdmin(agent); // logs in, captures cookie

    // First rotation succeeds
    const first = await agent.post("/api/v1/auth/refresh")
      .set("Origin", "http://localhost:3000")
      .set("X-Requested-With", "fetch")
      .set("Cookie", refreshCookie);
    expect(first.status).toBe(200);

    // Simulate time passing beyond the 10 s grace window
    jest.useFakeTimers({ advanceTimers: true });
    jest.advanceTimersByTime(11_000);

    // Replay the old token
    const replay = await request(app).post("/api/v1/auth/refresh")
      .set("Origin", "http://localhost:3000")
      .set("X-Requested-With", "fetch")
      .set("Cookie", refreshCookie);
    expect(replay.status).toBe(401);

    // The successor issued by the first rotation must now also be dead
    const successorCookie = first.headers["set-cookie"].find((c: string) => c.startsWith("refreshToken="))!;
    const successor = await request(app).post("/api/v1/auth/refresh")
      .set("Origin", "http://localhost:3000")
      .set("X-Requested-With", "fetch")
      .set("Cookie", successorCookie);
    expect(successor.status).toBe(401);
    jest.useRealTimers();
  });
});
```

### 22.3 End-to-End (Playwright) Security Checks

| Flow | Assertion |
|---|---|
| Visit `/admin` in a fresh context | Redirected to `/admin/login`. Dashboard content absent from the DOM. |
| Log in, reload `/admin` | Session restored from the refresh cookie. No credentials prompt. |
| Log in, log out, press Back | Dashboard does not render. Redirected to login. |
| Log in, wait for access-token expiry (time-travel), perform an action | Silent refresh, action succeeds. |
| Lock the account with five wrong passwords | Owner's login shows the generic error. Notification email sent (mocked). |
| Run `axe-core` on `/admin/login` and `/admin` | No serious or critical violations |
| Check `document.cookie` after login | Does not include `refreshToken` or `admin_gate` (both httpOnly) |
| Check `localStorage` after login | Contains no token-shaped strings |

### 22.4 Manual and Periodic Checks

| Frequency | Check |
|---|---|
| Each release | Run the OWASP ZAP baseline scan against the production URL (passive, non-intrusive). Review findings. |
| Each release | Verify headers with `securityheaders.com` and `observatory.mozilla.org`. Target grade A or above. |
| Quarterly | Review the `AuditLog` for unexpected admin actions |
| Quarterly | Review Renovate and audit findings backlog |
| Every 6 months | Rotate secrets (§18.3). Test the recovery CLI on a staging database. |
| Yearly | Review this document against the actual code. Update the threat model. |

---

## 23. Incident Response Runbook

| Signal | Triage (first 15 minutes) | Containment | Recovery | Follow-up |
|---|---|---|---|---|
| Replay-detected email (§19.2) | Check `AuditLog` and security log for the `sid` and IP | Logout-all (§8.4). If the owner did not log in from that IP, rotate `JWT_ACCESS_SECRET` and `ADMIN_GATE_SECRET` | Log in with a new password (§8.5) | Review every admin action in the window; restore any suspicious content from `ContentRevision` |
| Lockout email, owner did not try to log in | Expect guessing traffic. Check per-IP limiter logs. | None required. The lock expires automatically. | Owner logs in when the lock clears, or uses the CLI | Consider adding a second factor (§21) earlier |
| Unexpected content change (defacement) | Compare `AuditLog` actions and timestamps against `ContentRevision` | Logout-all, rotate the password | Restore affected entities from revisions, or import last-known-good backup (Database.md §10, API.md §7.7) | Confirm the change came through the API, not a leaked script |
| Supabase key exposed | Check the bucket listing and recent `Media` rows | Rotate the service-role key in Supabase immediately | Update Render, redeploy | Delete unreferenced objects |
| Resend key exposed | Check Resend send logs | Rotate in Resend | Update Render | Review sent contact replies |
| Repository secret found by gitleaks | Determine whether the commit was pushed | Rotate the exposed secret before any other step. Rewrite history if needed. | Redeploy | Add the pattern to the gitleaks config |
| Public site down | Check Vercel status, then Render `/health`, then Neon status | Public pages are served from ISR cache (Architecture P1) | Redeploy or restart the Render service | Review error logs |
| Dependency advisory (critical) | Check whether the vulnerable code path is reachable | Patch or pin, or disable the feature | Redeploy | Record in the changelog |

**Communication.** This is a personal site with one visitor-facing audience, so there is no public status page. The owner is the only notified party. If visitor personal data is exposed, the owner must assess notification duties under applicable law.

---

## 24. Errata & Schema / API Impact

### 24.1 Errata in Earlier Documents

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

### 24.2 Schema Changes (Database.md Addendum)

| Model | Field | Type | Phase | Reason |
|---|---|---|---|---|
| `AdminUser` | `failedLoginAttempts` | `Int @default(0)` | v1 (AD-4) | Lockout counter |
| `AdminUser` | `lockedUntil` | `DateTime?` | v1 (AD-4) | Lockout expiry |
| `AdminUser` | `recoveryCodeHashes` | `String[] @default([])` | v1.1 | TOTP recovery codes |
| `AdminUser` | `totpLastUsedStep` | `Int?` | v1.1 | TOTP replay protection |

No changes to `RefreshToken`. Its existing `family`, `expiresAt`, `revokedAt`, and `tokenHash` fields support §8.3 exactly.

### 24.3 API Changes (API.md Addendum)

| Area | Change |
|---|---|
| `POST /auth/login` | Response adds `csrfToken`. Remove the `csrfToken` cookie. |
| `POST /auth/refresh` | Response adds `csrfToken`. Requires `X-Requested-With`. Returns `409 CONFLICT` for races. Clears cookies on `401`. |
| `POST /auth/logout` | Requires `X-Requested-With` and allowlisted `Origin`. |
| `POST /auth/change-password` | **New** (AD-5). Bearer and CSRF required. |
| `POST /auth/logout-all` | **New** (AD-5). Bearer and CSRF required. |
| `POST /admin/security/totp/*` | **New** (v1.1, §21). |
| `POST /auth/login` (v1.1) | May return `401 MFA_REQUIRED`. |
| Error codes | No new codes required in v1. `MFA_REQUIRED` added in v1.1. |
| `/api/v1/docs` | Disabled in production by default (AD-6). |
| Rate limits | Adds 30/min per IP on `/auth/refresh` (§12.1). |

---

## 25. Summary & Next Step

**Built in this phase:** `authentication_and_security.md`, the complete authentication and security specification. It contains:

- **Nine change requests** (AD-1 to AD-9). Two of them (AD-1, the gate cookie, and E-5) fix a bug that would have broken the admin in production.
- **A threat model** with assets, actors, a STRIDE analysis, and accepted residual risks.
- **Credential handling:** Argon2id parameters, timing-safe verification, bootstrap, and a recovery CLI.
- **Eight authentication flows**, including refresh rotation with reuse detection, a grace window for multi-tab races, and logout-all.
- **Token and cookie specifications** with exact claims, lifetimes, and attributes, plus the reasoning behind each.
- **Layered CSRF and origin defenses**, CORS, and brute-force lockout with a stated DoS trade-off.
- **Frontend controls:** an edge gate middleware, safe redirects, per-section CSP, token storage rules, and XSS rules.
- **Input and output controls:** strict schemas against mass assignment, a safe URL schema, HTML and Tiptap sanitizers, and handling of untrusted contact messages.
- **Upload security:** byte sniffing, re-encoding, pixel limits, and PDF active-content checks.
- **Headers, secrets management, logging and redaction, retention, supply-chain controls, a v1.1 TOTP design, a 35-item verification matrix, and an incident runbook.**
- **Fifteen errata** against earlier documents, and the schema and API changes they require.

**Files created:**
- `authentication_and_security.md` (this file)

**How to verify this phase:**
1. Confirm or override AD-1 through AD-9 in §2. AD-1 and AD-2 are required for the admin to work.
2. Walk through the sequence diagrams in §8.1 and §8.3 against the errata in §24.1.
3. Check that every schema change in §24.2 is acceptable before the Database.md migration is written.
4. Once Phase 3 code exists, run the verification matrix (§22.1). The SEC-05 example test shows the expected format.

**Next step:** Reply with your decisions on §2. Phase 3 will then implement the auth module (`apps/api/src/modules/auth/`, `lib/tokens.ts`, `lib/cookies.ts`, `middleware/`), the gate middleware in `apps/web/middleware.ts`, and the integration tests in §22, alongside the content routes from API.md.
