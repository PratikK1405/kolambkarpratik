## 1. Executive Summary

Build a production-grade, fully self-manageable personal portfolio for Pratik Kolambkar (Computer Engineering undergrad, backend/full-stack engineer). Every visible piece of content — profile, experience, projects, skills, certifications, education, blog, testimonials, site settings — lives in a Postgres database (Neon) and is editable through a private `/admin` dashboard. There is exactly one user: the owner. The public site is statically/ISR-rendered on Vercel for speed and resilience; the API runs on Render (Express + Prisma); the admin dashboard lives in the same Next.js app under `/admin`, protected by layered server-side checks (edge middleware as a first gate, plus verification in every server-side data path and again in the API — see §10.1).

The system must survive Render's free-tier cold starts and sleep cycles without making a visitor wait on a live API call for any *read*. The admin, who actively edits content, can tolerate a cold-start delay; the public, who just browses, cannot. The only public write paths (contact form, view counter) are designed so a cold API degrades gracefully (§6.2, §12).

## 2. Goals & Non-Goals

### 2.1 Goals

| ID | Goal | Success Signal |
|---|---|---|
| G1 | A recruiter/visitor can understand Pratik's skills, experience, and projects in under 60 seconds | LCP < 2.5s, clear hero + featured projects above the fold |
| G2 | Owner can update any content without redeploying code | All content fields editable via `/admin` forms, no hardcoded copy in components |
| G3 | Site looks and performs like a professional product, not a template | Lighthouse ≥ 95 across Performance/Accessibility/Best Practices/SEO (mobile). Animated hero must not become the LCP element — see §5.1 |
| G4 | Minimal attack surface: no public signup, no exposed admin routes; the only public write endpoints are the contact form and the view counter, both rate-limited and validated | OWASP-aligned hardening, §10 |
| G5 | Operates reliably on free/low-cost tiers (Vercel, Render free, Neon free, object storage) | Public pages **and their images/resume** render correctly even if the API is asleep/down and even after weeks of zero admin activity (see §6.6 on free-tier pausing) |
| G6 | Content changes are safe and reversible | Versioning + restore for posts/projects, automated and manual JSON export/import backup (§15) |

### 2.2 Non-Goals (v1)

- No multi-user / multi-tenant support. No public registration, ever.
- No e-commerce, payments, or monetization.
- No real-time collaborative editing (single owner, no concurrency between humans — only between browser tabs, handled via optimistic concurrency, see §12).
- No native mobile app. Responsive web only.
- No i18n/multi-language in v1 (structure should not actively block it later — see Assumption A4).

## 3. Personas

| Persona | Description | Primary Needs |
|---|---|---|
| Visitor — Recruiter/Hiring Manager | Scans portfolio in 1–3 minutes on desktop or mobile | Fast load, clear project outcomes, resume download, contact form |
| Visitor — Fellow Developer | Reads blog/case studies, checks GitHub links | Technical depth, code links, RSS |
| Owner — Pratik (Admin) | Sole authenticated user | Fast, low-friction content editing from any device; confidence that a bad edit won't break the live site |

## 4. Owner Profile & Seed Content

This content (extracted from the provided resume) becomes the seed data loaded by the database seed script (Phase 2) and the default content the owner sees on first login — not hardcoded into any component.

### 4.1 Profile

| Field | Value |
|---|---|
| Full Name | Pratik Kolambkar |
| Headline | Computer Engineering Undergrad · Backend & Full-Stack Software Engineer |
| Location | Quepem, Goa, India |
| Email | kolambkarpratik05@gmail.com |
| Phone | +91 77198 72030 (🔲 Decision Needed: publish phone publicly? Proposed: no, keep email + contact form only, phone admin-only) |
| Short Bio (hero) | “Computer Engineering undergrad building multi-tenant APIs and ML-powered services with React, NestJS, FastAPI, and PostgreSQL. AI-assisted backend/full-stack engineer.” |
| Status | “Open to SDE Internships / Full-time roles” (toggle-able) |
| Resume | PDF upload (owner-provided, stored in object storage) |

### 4.2 Social Links

| Platform | Placeholder | Note |
|---|---|---|
| GitHub | `https://github.com/<handle>` | 🔲 Need exact handle |
| LinkedIn | `https://linkedin.com/in/<handle>` | 🔲 Need exact handle |
| Email | `mailto:kolambkarpratik05@gmail.com` | — |

### 4.3 Experience (Timeline)

Dates are stored with **month precision** (a `YYYY-MM` / first-of-month date plus an `isCurrent` flag), not as instants — see §12 and A9.

| Organization | Role | Dates | Bullets (source: resume) |
|---|---|---|---|
| Persistent Systems | Software Engineering Intern | Aug 2026 – Oct 2026 | Designed backend services & RBAC; automated SLA workflows; built React frontend; optimized AI models for CPU inference; worked on privacy/security features |
| S3C Labs | Software Engineering Intern | Feb 2026 – Present | Engineered multi-tenant ERP backend (NestJS, Prisma, PostgreSQL) with tenant isolation, CASL RBAC, dual-token auth, idempotent grading engine; built offline-first React Native fuel-tracking app with resilient sync |

**Seed-data checks (owner to confirm before Phase 2):**
1. The two roles overlap (Aug–Oct 2026). The timeline component must render overlapping entries correctly (sort by start date descending, no assumption of non-overlap).
2. Confirm whether the Persistent Systems end date should read “Oct 2026” or be marked ended/current as of today, and confirm the exact role title.

### 4.4 Projects

| Title | Stack (tags) | Summary |
|---|---|---|
| Deskwise | FastAPI, Python, React.js, Tailwind CSS, PostgreSQL, ONNX Runtime, DistilBERT | Privacy-first ticketing platform; multi-role RBAC; quantized 3 DistilBERT models to INT8 ONNX (−75% size, −30% latency); deterministic routing & SLA monitoring |
| IoT-Based Personal Safety Device | Arduino Nano, Embedded C/C++, SIM800L, NEO-6M | Real-time GPS tracking + emergency SMS alerts; optimized firmware; field-tested |
| RideEasy | HTML, CSS, JavaScript, PHP, MySQL | Vehicle-booking platform; inventory workflows; admin dashboard; session auth + RBAC |

Each becomes a full Project record with case-study fields (problem/approach/challenges/outcome) to be filled in by the owner via admin — resume bullets seed the summary only.

### 4.5 Skills

| Category | Skills |
|---|---|
| Frontend | React.js, TypeScript, Tailwind CSS, React Native |
| Backend | Node.js, NestJS, Express.js, FastAPI, PHP |
| Languages | C, C++, Python, JavaScript |
| Databases | PostgreSQL, MySQL, Supabase |
| Concepts | DSA, OOP, DBMS, RBAC, System Design Basics, Unit Testing |
| AI/ML | DistilBERT, ONNX Runtime, Quantization |
| Tools | Git, GitHub, VS Code, Postman, Sentry, Docker |
| AI-assisted Dev | Claude Code, GitHub Copilot |

### 4.6 Education

| Institution | Degree | Dates | Detail |
|---|---|---|---|
| Shree Rayeshwar Institute of Engineering and IT, Shiroda, Goa | B.E. Computer Engineering | 2023 – 2027 | CGPA 8.52/10 |
| Rosary Higher Secondary School, Navelim, Goa | HSSC | 2023 | 70% |
| Our Lady Mother of the Poor High School, Tilamol, Goa | SSC | 2021 | 78% |

### 4.7 Certifications

| Name | Issuer | Year | Note |
|---|---|---|---|
| Software Engineering Virtual Experience | JPMorgan Chase (Forage) | 2026 | Kafka, H2, REST API backend simulation |
| AI & Workflow Automation | Simplilearn SkillUp | 2026 | AI agents, n8n API automation |

**Assumption A1 (revised):** All 2026 dates are valid and are seeded as provided (the earlier “future dates” warning no longer applies). The owner can edit any of them via admin.

## 5. Functional Scope

### 5.1 Public Site Modules

| Module | Included in v1 | Notes |
|---|---|---|
| Home/Hero | ✅ | Animated tagline, CTAs: “View Projects”, “Download Resume”, “Contact Me”. **The full tagline text must be present in the server-rendered HTML** (animation is progressive enhancement, respects `prefers-reduced-motion`); the animated element must not be the LCP candidate. Use lazy-loaded motion features to protect the Lighthouse ≥ 95 target |
| About | ✅ | Long bio, photo, resume download, open-to-work badge |
| Projects (grid + detail) | ✅ | Filter by tag/tech, search, featured + ordering, case study detail page |
| Skills | ✅ | Grouped, optional proficiency bar, icon per skill |
| Experience & Education | ✅ | Unified timeline component, two data sources, supports overlapping entries |
| Certifications | ✅ | Card grid |
| Blog | ✅ (built-in, can be hidden via Site Settings toggle) | Content authored in Tiptap; stored as Tiptap JSON and rendered to sanitized HTML (no MDX — see §7, R-13); tags, reading time, RSS at `/rss.xml` |
| Testimonials | ✅ (toggleable, off by default — no testimonials exist yet) | — |
| Contact | ✅ | Zod-validated form, honeypot, rate limit, email via Resend, stored in DB; cold-API handling per §12 |
| Theme | ✅ | Dark/light, system-default, admin-configurable accent color |
| SEO | ✅ | Per-page metadata, OG images, sitemap, robots.txt, JSON-LD (Person, SoftwareSourceCode) |
| Analytics | ✅ | Vercel Analytics (privacy-friendly, zero-config on Vercel) + per-project view counter in DB (deduplicated, bot-filtered — §13) |

### 5.2 Admin Modules

| Module | CRUD | Reorderable | Draft/Published | Notes |
|---|---|---|---|---|
| Profile | Update (singleton) | — | — | One row, upsert pattern |
| Social Links | ✅ | ✅ | — | — |
| Projects | ✅ | ✅ | ✅ | + featured flag, gallery, revisions, draft preview (Next.js Draft Mode) |
| Skill Categories & Skills | ✅ | ✅ | — | Nested reorder |
| Experience | ✅ | ✅ | — | — |
| Education | ✅ | ✅ | — | — |
| Certifications | ✅ | ✅ | — | — |
| Blog Posts | ✅ | ✅ (optional manual order, default by date) | ✅ | + revisions, Tiptap editor, draft preview |
| Testimonials | ✅ | ✅ | ✅ | — |
| Media Library | Upload/Delete/Alt-text | — | — | Object-storage-backed (§6.6) |
| Resume Manager | Upload/Replace | — | — | Single current PDF + history (tracked via `Media.kind = RESUME` and `Profile.currentResumeId`) |
| Site Settings | Update (singleton) | section order = reorderable list | — | Theme, nav, footer, SEO defaults |
| Contact Inbox | Read/Mark read/Delete/Reply | — | — | Reply triggers outbound email (**requires a verified Resend sending domain**, §7) |
| Dashboard Overview | Read-only | — | — | Counts, recent messages, recent edits, project views |
| Audit Log | Read-only | — | — | Immutable |
| Backup Export/Import | Action | — | — | Full JSON snapshot (manual) + scheduled backup (§15) |
| Revalidation Trigger | Action | — | — | Manual “Publish” button; executed server-side only (§6.2) |

## 6. System Architecture

### 6.1 High-Level Diagram

```text
                                   ┌─────────────────────────────┐
                                   │        Visitors (Web)        │
                                   └───────────────┬──────────────┘
                                                   │ HTTPS
                                                   ▼
                        ┌──────────────────────────────────────────────┐
                        │                 Vercel (Edge/CDN)             │
                        │  Next.js (current stable, see §7)             │
                        │   /            -> ISR (revalidate=3600)       │
                        │   /projects/*  -> ISR + on-demand revalidate  │
                        │   /blog/*      -> ISR + on-demand revalidate  │
                        │   /admin/*     -> SSR, no-cache, noindex      │
                        │   /api/internal/revalidate (server-only)     │
                        └───────────────┬───────────────┬──────────────┘
                                        │ build/ISR      │ runtime (admin
                                        │ data fetch     │ writes, previews,
                                        │ (retrying,     │ contact form,
                                        │  throws on     │ view counter)
                                        │  failure)      │
                                        ▼                ▼
                        ┌──────────────────────────────────────────────┐
                        │             Render Web Service                │
                        │  Node.js + Express + TypeScript (api.*)       │
                        │  /api/v1/*  (public read + admin write)       │
                        │  /health    (uptime check / wake-up ping)     │
                        │  Prisma ORM ──────────────┐   │               │
                        └────────────────────────────┼───┼──────────────┘
                              pooled URL (runtime)   │   │ upload (server-side, sharp)
                              direct URL (migrations)│   ▼
                                                     ▼  ┌──────────────────────────┐
                                        ┌─────────────────────┐ │ Object storage (§6.6)  │
                                        │   Neon Postgres      │ │ public bucket for      │
                                        └─────────────────────┘ │ images + resume PDF    │
                                                                 └──────────────────────────┘
                        ┌──────────────────────────────────────────────┐
                        │   Resend (transactional email)                │
                        └──────────────────────────────────────────────┘
```

### 6.2 Key Architectural Principle: “Public pages never block on a live API call”

All public pages are ISR. Next.js fetches from the API at build time and on revalidation, not on every request.

**Data-fetch contract (applies to every server-side fetch to the API from the public app):**

1. The fetch wrapper uses a bounded timeout and retries with backoff. At **build time** it first sends a wake-up request to `/health` and waits up to ~60s for a 200 before fetching content.
2. The wrapper **throws on any non-2xx, timeout, or malformed response. It never returns an empty or fallback object.** This is what makes Next.js keep serving the last successfully generated page during background revalidation. Returning empty data would cache an empty page.
3. If the build cannot reach the API after retries, the **build fails** (the previous deployment keeps serving). A build must never succeed with missing content.

**On-demand revalidation (publish flow):**

- Revalidation is triggered **only server-side**. Two acceptable triggers, both holding any shared secret on the server only: (a) the Express API calls `POST /api/internal/revalidate` on the web app after the DB transaction commits (secret in an `Authorization` header, constant-time comparison, rate-limited); or (b) an admin Server Action/route handler on the web app verifies the admin session and then calls `revalidateTag`/`revalidatePath` directly. The shared secret is never shipped to the browser. (The route is deliberately **not** under `/api/v1`, which is the Express namespace.)
- Use per-entity cache tags (e.g. `project:<slug>`, `projects`, `profile`, `settings`) rather than path-only revalidation, so list pages, detail pages, sitemap and RSS all refresh together.
- After revalidating a **newly published** slug, the publish action immediately requests the new URL once so it is rendered and cached before any visitor arrives. Otherwise the first visitor to a never-built slug would trigger a live render and a cold-API wait. Unknown slugs return a cached 404 and must not generate unbounded API traffic.
- If the API is cold/asleep/down at revalidation time, Next.js serves the last successfully generated page (stale-while-revalidate semantics) — visitors never see an error or a spinner tied to API latency.

**Runtime calls from the public site to the Render API** are limited to the contact form and the project view counter. Both are designed to tolerate a cold API (§12, §13).

The admin dashboard is SSR/CSR and talks to the live API synchronously — acceptable because only the owner uses it, and a cold-start delay (~30–60s on Render free tier) is a tolerable, explained UX (“Waking up the server…”). Admin pages pre-warm the API (`GET /health`) as soon as the login page loads.

**Draft preview:** previews use Next.js Draft Mode, gated by the admin session, so unpublished content is rendered on demand without ever entering the public ISR cache.

### 6.3 Why Monorepo

`/apps/web` (Next.js), `/apps/api` (Express), `/packages/shared` (Zod schemas + TS types) share validation logic so the frontend form validation and backend validation can never drift. I propose pnpm workspaces + Turborepo for task orchestration and caching.

| Option | Pros | Cons |
|---|---|---|
| pnpm + Turborepo (Proposed) | Fast installs, remote caching, simple `turbo.json` pipelines, first-class Vercel support | One more tool to learn |
| Nx | More powerful generators, enterprise-grade | Heavier, steeper learning curve for a solo project |
| Plain npm workspaces, no task runner | Simplest | No build caching, slower CI |

🔲 **Decision Needed:** Confirm pnpm + Turborepo. **Proposed:** yes.

### 6.4 Domain, CORS & Cookie Strategy (Critical Cross-Origin Decision)

Because frontend (Vercel) and backend (Render) are different origins, this must be fixed before coding auth, since it dictates cookie flags, CORS config, and whether a custom domain is required.

| Approach | Cookie Config | Requires Custom Domain | CSRF Exposure | Reliability |
|---|---|---|---|---|
| A — Subdomains of one apex domain (`www.pratik.dev` on Vercel, `api.pratik.dev` on Render) | `SameSite=Lax; Secure; Domain=.pratik.dev` (cookie prefix `__Secure-`; `__Host-` **cannot** be used because it forbids the `Domain` attribute) | ✅ Yes | Low (Lax blocks most cross-site POST); still verify `Origin` header + double-submit token on mutations | High — same-site, works in Safari/ITP |
| B — Fully different domains (`*.vercel.app`, `*.onrender.com`) | `SameSite=None; Secure` | ❌ No | Higher — needs explicit CSRF token | **Low — browsers that block third-party cookies (Safari by default, Brave, and increasingly others) will reject the cookie outright, so admin login fails entirely, not merely more often** |
| C — Single origin via proxy: the browser only talks to the Vercel domain; Next.js rewrites `/api/v1/*` to the Render service | `SameSite=Lax; Secure; __Host-` prefix possible (cookie is first-party) | ❌ No | Low | High for cookies. **Caveat:** the proxy hop has its own timeout; the Render cold start (~30–60s) may exceed it, so the admin client must send a direct, credential-less `GET /health` wake-up to Render first (CORS allowlisted) and only then use the proxied API. Verify current Vercel rewrite timeout limits before committing |

🔲 **Decision Needed — this blocks Phase 3 (Auth).**
**Proposed:** Approach A if you own or will buy a domain (e.g., `pratikkolambkar.dev`, typically < $15/yr), with DNS: `www.<domain>` (or apex) → Vercel, `api.<domain>` → Render.
**Fallback if no domain yet:** Approach C (not B). It preserves first-party cookies and avoids the third-party-cookie failure mode, at the cost of the proxy-timeout caveat above. Approach B is kept only as a last resort and is documented as unreliable on Safari/Brave.

Note: a custom domain is also required for the contact-reply feature (§7, Resend), so buying one removes two blockers at once.

**Please tell me:** (1) do you already own a domain or want to buy one, (2) if yes, the domain name, so I can finalize this before Phase 3.

### 6.5 Backend Framework: Express vs NestJS vs FastAPI

Your resume shows strong NestJS (S3C Labs) and FastAPI (Deskwise) experience, so this is a deliberate choice, not a default.

| Criterion | Express + Prisma + TS (Proposed) | NestJS + Prisma + TS | FastAPI + SQLAlchemy |
|---|---|---|---|
| Shared validation with Next.js (Zod) | ✅ Native | ✅ Native (via Zod pipes) | ❌ Pydantic↔Zod duplication or codegen |
| Type-safety across stack | ✅ End-to-end TypeScript | ✅ End-to-end TypeScript | ⚠️ Cross-language boundary |
| Boilerplate / cold-start footprint on a free 512 MB instance | Lowest | Higher (DI container, decorators) | Low |
| Fit for a ~dozens-of-routes, single-owner CRUD API | ✅ Best | Good but heavier than needed | Good |
| Your existing experience | Express listed | ✅ Production experience (S3C Labs) | ✅ Production experience (Deskwise) |
| Render deployment | Standard Node service | Standard Node service | Standard Python service |

**Proposed:** Express + TypeScript + Prisma, for the shared Zod package and the smallest cold-start footprint. NestJS is a legitimate alternative if you prefer its structure (guards/interceptors map neatly onto the auth and audit-log requirements) and accept the extra weight.

🔲 **Decision Needed:** Confirm Express, or choose NestJS or FastAPI (FastAPI turns `/packages/shared` into OpenAPI-generated types instead of literal shared Zod). **Proposed:** Express.

### 6.6 Storage: object storage choice (and the free-tier pause problem)

**Problem found in v1.0:** Supabase free-tier projects are **paused after about a week of inactivity**. A paused project cannot serve its storage bucket, so every public image and the resume PDF would break even though the ISR pages themselves are fine. This contradicts G5 and §6.2.

| Criterion | Supabase Storage | Cloudflare R2 | Cloudinary |
|---|---|---|---|
| Survives weeks of no admin activity on the free tier | ❌ Project pauses unless kept alive | ✅ No pause | ✅ No pause |
| Egress cost for public assets | Limited free egress (verify current quota) | No egress fees | Credit-based, generous free tier |
| On-the-fly image transforms | Limited on free tier | Needs Cloudflare Images/Workers or pre-processing | ✅ Best-in-class |
| Extra vendor | Only if already used | Adds a vendor | Adds a vendor |
| Notes | Needs a scheduled keep-alive (e.g., weekly GitHub Actions request) and the Supabase project is otherwise unused (DB is Neon) | S3-compatible API; use `sharp` server-side for resizing before upload | Simplest for transforms |

**Proposed (changed from v1.0):** Cloudflare R2 (public bucket + custom domain or r2.dev URL) with `sharp` resizing in Express before upload. If you prefer to keep Supabase Storage, a **scheduled keep-alive is mandatory** and must be part of the Phase 6 deployment checklist. Keep the storage layer behind a small `StorageProvider` interface so the vendor can be swapped without touching routes.

Public site images are served through a public bucket and optimized by `next/image`; signed URLs are used only for any private/admin-only files.

🔲 **Decision Needed:** Confirm R2 (proposed), Cloudinary, or Supabase + keep-alive.

### 6.7 Alternative Architectures Considered

| Alternative | Why Not Chosen |
|---|---|
| Full Next.js monolith (API routes instead of separate Express service) | Spec explicitly requires Render-hosted Express backend; also keeps API reusable (e.g., future mobile app) and deploy concerns isolated |
| Headless CMS (Sanity/Strapi) instead of custom admin | Less control over exact UX/schema requested (versioning, audit log, single-owner auth); spec explicitly asks for a custom-built admin |
| Single combined Postgres + file storage via Postgres large objects | Poor practice vs dedicated object storage; violates the “never store uploads on ephemeral disk” spirit |
| GraphQL API instead of REST | Spec explicitly requires REST with OpenAPI; GraphQL adds complexity not needed for a single-consumer API |

## 7. Tech Stack Decision Table

| Layer | Choice | Why Optimal | Alternative & Trade-off |
|---|---|---|---|
| Frontend framework | Next.js, App Router — **current stable major at project start (verify; v14 is out of support)** | Native ISR + on-demand revalidation solves the cold-start requirement directly; RSC reduces client JS; first-class Vercel deploy. Pin the version and read the caching-semantics notes for that major (default `fetch` caching and `revalidateTag` signatures changed after v14) | Remix — excellent DX but weaker static ISR story for this exact use case |
| UI kit | Tailwind CSS + shadcn/ui | Accessible primitives (Radix) + fast iteration; fits “many forms” admin | MUI — heavier bundle, harder to fully re-theme per Site Settings |
| Animation | Motion (formerly Framer Motion), with lazy-loaded features | Declarative, good a11y support (respects `prefers-reduced-motion`) | GSAP — more powerful timeline control, heavier API surface |
| Backend | Node.js + Express + TypeScript | Shared types/validation with frontend (see §6.5) | NestJS / FastAPI (see §6.5) |
| ORM | Prisma | Type-safe queries, excellent migration story, works with Neon. **Runtime uses the pooled URL; migrations use a separate direct (non-pooled) URL** | Drizzle ORM — lighter, more SQL-like, smaller ecosystem for admin tooling |
| Validation | Zod (shared package) | One schema, two consumers (client + server), prevents drift | Yup — less TS-native inference |
| DB | Neon (Postgres) | Serverless Postgres, branching for safe migrations, generous free tier. Note: free compute auto-suspends when idle, so the first query after idle adds latency on top of a Render cold start; tolerated on admin paths only | Supabase Postgres — viable, but it would tie DB availability to the same free-tier pause behavior described in §6.6 |
| Rich text | Tiptap (ProseMirror) | Structured JSON output, easy to sanitize, extensible toolbar. **Stored as Tiptap JSON (source of truth); rendered server-side to HTML and sanitized** (e.g., sanitize-html/DOMPurify with an allowlist) | MDX — rejected: MDX compiles to executable JS, which is an XSS/RCE-class risk for stored content |
| Email | Resend | Simple API, generous free tier, good deliverability. **Sending to arbitrary recipients (contact replies) requires a verified domain**; without one, Resend only delivers to the account owner's own address, which is enough for “notify me of a new message” but not for “reply to visitor” | Nodemailer + SMTP — more config, no built-in deliverability/analytics |
| Auth | Custom JWT (access) + rotating refresh cookie; password hashing with Argon2id; JWT verification in Next.js middleware uses an Edge-compatible library (e.g., `jose`) | Full control, no vendor lock-in for a single-user system | Clerk/Auth0 — overkill and recurring cost for exactly one user |
| Analytics | Vercel Analytics | Zero-config on Vercel, privacy-friendly (no cookies) | Plausible — self-host/paid, unnecessary cost for v1 |
| Monorepo tooling | pnpm + Turborepo | Fast, cache-aware builds; Vercel native support | Nx — more power, more complexity than needed |
| Testing | Vitest (unit) + Supertest (integration) + Playwright (E2E) | Modern, fast, TS-native | Jest — also fine |
| Observability | Pino (structured logs) + optional Sentry | Lightweight JSON logs; Sentry free tier covers both apps | Winston — heavier, less performant |

## 8. Data Model Overview

The business domain comprises **20 tables**: 18 core entities, plus 2 join tables (`ProjectTag`, `BlogPostTag`). It supports the portfolio, admin CMS, content versioning, and analytics.

> **Authoritative Specification:** For complete Prisma schemas, column definitions, foreign key constraints, indexes, and the fractional reordering algorithm, see [Database.md](./docs/Database.md). *(Phase 2 deliverable; if the file is not yet present, this table is the working definition. Links are relative, not `file://`.)*

### 8.1 Core Entities

| Entity | Purpose | Key Relations |
|---|---|---|
| AdminUser | The single owner account (includes persisted lockout fields: `failedAttempts`, `lockedUntil`) | 1–many RefreshToken, AuditLog |
| RefreshToken | Rotating session tokens (httpOnly cookie reference) | belongs to AdminUser |
| Profile | Singleton — hero/about content, status toggle, `currentResumeId` | has many SocialLink; references Media |
| SocialLink | GitHub/LinkedIn/etc, ordered | belongs to Profile |
| Project | Portfolio project + case study, `viewCount` | many ProjectImage, many-to-many Tag via ProjectTag |
| ProjectImage | Gallery images | belongs to Project, references Media |
| Tag | Reusable tech/tag labels | many-to-many with Project (ProjectTag) and BlogPost (BlogPostTag) |
| SkillCategory | e.g. “Frontend”, ordered | has many Skill |
| Skill | Name, icon, proficiency, ordered | belongs to SkillCategory |
| Experience | Work history timeline item; month-precision dates, `isCurrent`; bullets as string array/JSON | ordered |
| Education | Education timeline item | ordered |
| Certification | Cert/achievement card | ordered |
| BlogPost | Tiptap JSON source + cached sanitized HTML, tags, status | many-to-many Tag via BlogPostTag |
| Testimonial | Name, role, quote, avatar, status | ordered |
| Media | Uploaded file metadata (storage key, alt text, size, mime, `kind`: IMAGE / RESUME) | referenced by Profile (avatar, resume), ProjectImage, BlogPost cover, SiteSetting OG image/favicon |
| SiteSetting | Singleton — theme, nav, footer, SEO defaults, section visibility/order | — |
| ContactMessage | Inbound contact form submissions (status: NEW/READ/REPLIED, `repliedAt`; retention policy below) | — |
| ContentRevision | Snapshot of Project/BlogPost before each update | polymorphic via `entityType` + `entityId` |
| AuditLog | Who/what/when/IP for every admin mutation | belongs to AdminUser |

**Join tables:** `ProjectTag(projectId, tagId)`, `BlogPostTag(postId, tagId)`.

**Contact retention:** contact messages are personal data; default retention is 12 months, with an admin “delete” action and an optional scheduled purge.

## 9. API Design Overview

The API follows RESTful principles under the `/api/v1` namespace with standard JSON response envelopes, pagination, and caching headers.

> **Authoritative Specification:** The complete endpoint catalog, request/response JSON schemas, error codes, and query parameters are maintained in [API.md](./docs/API.md).

### 9.1 Conventions Summary

| Convention | Decision | Authoritative Details |
|---|---|---|
| Base path | `/api/v1` | See [API.md §1](./docs/API.md#1-conventions) |
| Response envelope | Standard `{ success, data, error, meta, warning }` shape | See [API.md §1.1](./docs/API.md#11-response-envelope) |
| Pagination | Offset-based (`page`, `pageSize`, `sort`, `search`) | See [API.md §1.5](./docs/API.md#15-pagination) |
| Caching | Public GETs cached; admin/auth `no-store` | See [API.md §1.6](./docs/API.md#16-caching-headers) |
| Rate Limits | IP-based limits for login, contact, writes, reads | See [API.md §1.7](./docs/API.md#17-rate-limits) |

## 10. Security Requirements & Threat Model

The platform enforces defense-in-depth across authentication, input validation, CSRF protection, and data access.

> **Authoritative Specification:** For cryptographic algorithms, token rotation sequences, cookie attributes, account lockout mechanics, and CSP policies, refer to [authentication_and_security.md](./docs/authentication_and_security.md).

### 10.1 High-Level Security Acceptance Criteria

- [ ] Argon2id password hashing for admin credentials with zero hardcoded secrets.
- [ ] 15-minute access token, rotating refresh token, and an edge-verified admin gate cookie.
- [ ] **Layered admin authorization (no single point of failure).** Edge middleware is only a first, cheap gate. Every admin Server Component, Server Action and route handler **re-verifies the session itself** through one shared data-access function, and the Express API independently enforces auth on every mutation. Rationale: framework middleware has had bypass vulnerabilities (e.g., the 2025 Next.js middleware authorization bypass), so middleware alone must never be the only barrier. Keep Next.js on a patched version.
- [ ] Double-submit CSRF token plus `Origin`/`Referer` check on all state-mutating requests.
- [ ] Lockout counters and login-attempt state **persisted in the database**, not in process memory (Render sleeps/restarts would otherwise reset them). IP-based rate limiting may stay in-memory on a single instance but resets on restart; document this.
- [ ] Express `trust proxy` configured for Render's proxy so rate limits and audit-log IPs use the real client IP (otherwise every request appears to come from the proxy and limits either never fire or lock out everyone).
- [ ] Strict CORS allowlist, Helmet security headers, and cookie attributes per §6.4.
- [ ] Server-side input validation via Zod and allowlist-based HTML sanitization for rich text.
- [ ] Unauthenticated requests to `/admin/*` blocked server-side (middleware + per-route verification) and `/admin` marked `noindex`.
- [ ] Revalidation endpoint callable only server-to-server with a secret that is never exposed to the browser (§6.2).
- [ ] Automated dependency security audit and secret scanning in CI/CD.

### 10.2 Optional TOTP 2FA

*(This section was referenced by §16 and §19 in v1.0 but did not exist.)*

- **Schema-ready in v1:** `AdminUser` carries nullable `totpSecretEnc` (encrypted at rest), `totpEnabledAt`, and a hashed `recoveryCodes` list.
- **UI:** 🔲 **Decision Needed:** ship the enrollment/verify UI in v1, or defer to v1.1. **Proposed:** ship in v1 — for a single-user admin that controls the whole public site, a second factor is the highest-value hardening item, and the cost is small. Recovery codes are mandatory if enabled, so the owner cannot lock themselves out.

## 11. Non-Functional Requirements

| Category | Requirement | Target |
|---|---|---|
| Performance | LCP, ISR caching, image optimization | LCP < 2.5s, Lighthouse ≥ 95 (mobile) |
| Accessibility | WCAG 2.1 AA | Keyboard nav, semantic HTML, color contrast ≥ 4.5:1, `prefers-reduced-motion` respected |
| Reliability | Public site (pages, images, resume) unaffected by API sleep/downtime and by storage-vendor inactivity | Verified via an “API down” test and a “storage idle” check; run the API-down test **during Phase 5** (public site) and again in Phase 6 (deployed) rather than only at the end |
| Scalability | Stateless API, pooled DB connections | Documented 100x-traffic plan (see §11.1) |
| Maintainability | Strict TS, lint, format, pre-commit, conventional commits | CI gate blocks merge on failures |
| Testing | Unit + integration + E2E | Coverage targets: ≥ 80% on `services/` and `validators/`; E2E covers login, create project, public render |
| Observability | Structured logs, optional error tracking | Pino JSON logs on Render; Sentry optional, env-flag controlled |

### 11.1 What Changes at 100x Traffic

| Concern | At current scale | At 100x |
|---|---|---|
| API hosting | Render free/starter web service | Upgrade to paid Render instance, add horizontal scaling (stateless design already supports this) |
| DB connections | Neon pooled connection (pgbouncer) | Same, but monitor pool size, consider read replicas for heavy list queries |
| Rate limiting | In-memory per-instance | Move to Redis-backed rate limiter (shared state across instances) |
| Caching | ISR + browser cache | Add CDN-level caching rules, consider edge caching for API GETs |
| Media | Free object-storage tier | Upgrade storage/bandwidth tier or migrate to S3+CloudFront |
| Analytics | Vercel Analytics free tier | Paid tier or self-hosted Plausible for higher event volume |

## 12. Edge Cases & Failure Scenarios (to be handled explicitly in code, Phase 1 deliverable expands this)

| Scenario | Required Behavior |
|---|---|
| Render API cold start while admin logs in | Pre-warm `/health` on login page load; show “Waking up the server, this may take up to 60s” state with retry/backoff, not a generic error |
| Render API asleep when a visitor submits the contact form | Pre-warm: fire `GET /health` when the contact section scrolls into view or the form receives focus. Submit with a long timeout (~60s) and a visible “Sending…” state. **Message must not be lost:** primary path posts to the API; if it fails or times out, fall back to a Next.js route handler that sends the notification email directly via Resend (no DB dependency) and shows a success state, and a `mailto:` link is always shown as a last resort. No client-side queue (disproportionate complexity) |
| Render API fully down during visitor browsing | Public pages render from last ISR snapshot; images/resume served from object storage independent of the API |
| Build or revalidation reaches API while it is down | Fetch wrapper throws; build fails or ISR keeps last good page (§6.2). Never cache empty data |
| Storage vendor pauses/idles (free tier) | Prevented by vendor choice or scheduled keep-alive (§6.6); monitored by the reliability check in §11 |
| Access token expired mid-admin-session | Silent refresh via refresh-token cookie; if refresh also invalid, redirect to `/admin/login` with session-expired message |
| Image upload exceeds size limit or wrong type | Server rejects with `VALIDATION_ERROR` before hitting storage; validate magic bytes, not just the extension/MIME header; client shows inline field error |
| Two browser tabs editing the same project | Optimistic concurrency via `updatedAt`/version check (`If-Match` style): second save detects stale version, prompts “this was edited elsewhere, reload?” rather than silently overwriting |
| ISR revalidation call fails | Admin UI shows failure with manual “retry revalidation” button; content is still saved in DB regardless (publish ≠ revalidate — decoupled) |
| Contact form spam | Honeypot field + rate limit by IP + optional reCAPTCHA v3 (🔲 **Decision Needed:** include reCAPTCHA? **Proposed:** skip for v1; honeypot + rate limit is usually sufficient at this traffic scale) |
| Draft content accidentally exposed | Public API/queries always filter `status = PUBLISHED` and `deletedAt IS NULL` at the query-builder level (e.g., a Prisma client extension), not per-route, to prevent a missed filter leaking drafts; previews use Draft Mode only |
| Date display mismatch between server render and visitor timezone | Experience/education use month-precision dates formatted identically everywhere. Blog dates are stored in UTC but **rendered in a fixed locale/timezone at build time** (e.g., `en-IN`, `Asia/Kolkata` or UTC). Do not format instants with the visitor's locale during SSR/ISR, which causes hydration mismatches and wrong cached dates |
| Overlapping experience entries | Timeline sorts by start date descending and renders concurrent roles without assuming sequence |

## 13. Analytics & Observability

- Vercel Analytics on the frontend for page views/Web Vitals (no cookies, privacy-friendly).
- Project view counter: lightweight `POST /api/v1/projects/:slug/view`, fire-and-forget, non-blocking, failure swallowed. Deduplicate (e.g., once per project per browser session via `sessionStorage`, plus server-side per-IP throttle), ignore obvious bots (user-agent check), and never let it block render or surface an error. View counts are indicative, not exact.
- Pino structured JSON logs on the Express API, shipped to Render's log stream.
- Sentry (🔲 **Decision Needed:** include from v1 or defer? **Proposed:** defer to post-launch).

## 14. Testing Strategy

| Layer | Tool | Scope |
|---|---|---|
| Unit | Vitest | Zod validators, reorder algorithm, slug generation, auth token utils, fetch-wrapper “throws on failure” contract |
| Integration | Supertest + test DB (Neon branch or local Postgres via Docker) | All admin CRUD routes, auth flow, lockout persistence, rate limiting, draft-leak filters |
| E2E | Playwright | Owner login → create project → verify it appears on public site after revalidation; contact form (including cold/failed API path); 404 page; theme toggle persistence |
| Accessibility | axe-core via Playwright | Automated a11y checks on key public pages |
| Security | Playwright/curl | Direct requests to `/admin/*` and admin server actions without a session are rejected even if middleware is bypassed (spoofed internal headers) |
| CI Gate | GitHub Actions | lint → type-check → unit → integration → build, on every PR; E2E on main merge |

## 15. CI/CD & Deployment Topology

| Stage | Tool | Trigger |
|---|---|---|
| Lint/Typecheck/Test | GitHub Actions | Every PR |
| Frontend deploy | Vercel (auto) | Push to main → production; PR → preview deploy |
| Backend deploy | Render (auto) | Push to main. **Render's free tier has no pre-deploy hook, so run `prisma migrate deploy` in the build command, using the direct (non-pooled) Neon URL** (`directUrl` in the Prisma datasource). Running migrations through the pooled PgBouncer URL can fail on advisory locks. Start command: `node dist/server.js` |
| DB migrations | Prisma Migrate | Applied via the Render build step; never run manually against prod from a laptop. Prefer backward-compatible (expand/contract) migrations because the web app and API deploy independently |
| Seed | `pnpm --filter api seed` | One-time first-run, documented in deployment guide, not run automatically on every deploy |
| Backups | GitHub Actions cron | Scheduled (e.g., weekly) full JSON export/`pg_dump` to private storage, in addition to the manual admin export. Neon's free-tier point-in-time restore window is short, so it is not a sufficient backup |
| Storage keep-alive | GitHub Actions cron | Only if Supabase Storage is chosen (§6.6) |

## 16. Milestone / Phase Plan

| Phase | Deliverable | Gate Before Proceeding |
|---|---|---|
| 0 (this doc) | `PRD.md` | Your sign-off on 🔲 Decision Needed items (§6.3–6.6, §10.2 TOTP, §12 reCAPTCHA, §13 Sentry) |
| 1 | Architecture doc: diagrams, assumptions, trade-offs, failure scenarios (expands §6, §12) | Your review |
| 2 | Prisma schema + seed script (produces `docs/Database.md`) | Your review of schema before migrations are “locked in” |
| 3 | Backend API: structure, auth, middleware, routes, validation, tests (produces `docs/API.md`, `docs/authentication_and_security.md`) | Domain/cookie decision must be finalized first |
| 4 | Admin dashboard UI (all modules) | — |
| 5 | Public site (all sections, theming, SEO) + “API down” reliability test | — |
| 6 | Deployment guide + live deploy to Vercel/Render/Neon/storage | Requires your actual accounts/domain |
| 7 | Documentation: README, API docs, content management guide | Final |

## 17. Success Metrics / Acceptance Criteria

| Metric | Target |
|---|---|
| Lighthouse (mobile) — Performance/Accessibility/Best Practices/SEO | ≥ 95 each |
| Time to first meaningful content with API cold | Public page unaffected (served from cache); admin tolerates ≤ 60s wake |
| Admin can publish a new project end-to-end without a code deploy | ✅ Must be demonstrably true in Phase 6, including that the new page is live without a visitor-triggered cold render |
| Zero hardcoded content strings in public page components | ✅ Verified via code review checklist |
| All admin mutation routes reject unauthenticated requests (curl test), including with middleware bypassed | ✅ Verified in integration tests |
| Full content backup/restore round-trip | ✅ Verified in Phase 4 testing |
| Images and resume still load after the API has been asleep and the admin idle for > 2 weeks | ✅ Verified before launch |

## 18. Assumptions Log

| ID | Assumption | Impact if Wrong |
|---|---|---|
| A1 | All resume dates (including 2026) are correct and seeded as provided; owner edits via admin if needed | None — purely seed data, editable |
| A2 | Owner will provide actual GitHub/LinkedIn URLs before Phase 2 seed | Seed uses placeholders otherwise |
| A3 | Single admin user forever (no future “add a second admin” requirement) | If wrong, AdminUser table already supports multiple rows at schema level, just no UI for managing multiple in v1 — low migration cost |
| A4 | No i18n needed in v1 | Content model stores plain strings, not translation maps — adding i18n later would require schema migration |
| A5 | Blog is wanted even though marked “optional” in spec — built in, hideable via Site Settings | If unwanted, hide via visibility toggle, zero cost |
| A6 | Testimonials toggle defaults to OFF since no testimonials exist yet | Owner turns on once content exists |
| A7 | Offset pagination is sufficient (dozens, not thousands, of items) | If content scales, migrate to cursor pagination |
| A8 | Owner's phone number stays private (not shown publicly), only email + contact form public | Easy one-field toggle to change |
| A9 | Single currency N/A. Timeline dates are month-precision; blog instants are stored in UTC and rendered in a fixed locale/timezone at build time (not in the visitor's locale), because pages are statically generated | Visitor-locale formatting during SSR would produce hydration mismatches and inconsistent cached dates |
| A10 | Free tiers (Vercel Hobby, Render Free, Neon Free, free object storage, Resend Free) are acceptable for launch; no budget for paid tiers yet. Vercel Hobby is for non-commercial use, which fits a personal portfolio | If a paid tier is wanted (e.g., Render Starter to avoid sleep entirely), architecture still works unchanged |
| A11 | Quotas and limits of free tiers (Render sleep timing, Neon suspend, storage egress, Resend limits, Vercel rewrite timeouts) change over time and must be re-verified at Phase 6 | Wrong limit could break a reliability assumption |

## 19. Open Questions — Please Answer Before Phase 1 Architecture Doc

1. **Domain (§6.4):** Do you own a domain, or should we design for Approach C (proxy) as the fallback? If you own/plan to buy one, what's the name? (Also unlocks Resend replies.)
2. **Backend framework (§6.5):** Confirm Express + Prisma (recommended), or choose NestJS/FastAPI.
3. **GitHub/LinkedIn URLs (A2):** Exact handles for seed data.
4. **TOTP 2FA (§10.2):** Ship in v1 (proposed) or schema-ready but UI deferred to v1.1?
5. **Sentry (§13):** Include from day one, or defer?
6. **reCAPTCHA on contact form (§12):** Include, or rely on honeypot + rate limit only?
7. **Phone number visibility (A8):** Keep private, or display publicly?
8. **Blog & Testimonials (A5/A6):** Confirm these should be built but initially hidden/off via Site Settings, rather than omitted entirely?
9. **Storage vendor (§6.6):** Cloudflare R2 (proposed), Cloudinary, or Supabase Storage + mandatory keep-alive?
10. **Monorepo tooling (§6.3):** Confirm pnpm + Turborepo?
11. **Persistent Systems entry (§4.3):** Confirm exact role title and whether the end date is final.

## Appendix A — Review Change Log (v1.0.0 → v1.1.0)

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