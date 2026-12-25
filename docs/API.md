
Project:        Pratik Kolambkar — Personal Portfolio Platform
Document Type:  API Reference Documentation
Version:        v1 (Base path: /api/v1)
Base URL (Prod):    https://api.pratikkolambkar.dev/api/v1
Base URL (Local):   http://localhost:4000/api/v1
Interactive Docs:   /api/v1/docs (Swagger UI, generated from Zod via zod-to-openapi; disabled in production by default, enable with ENABLE_API_DOCS=true in dev/staging)
Depends On:     PRD.md, Architecture.md v1.1
This document is the human-readable companion to the auto-generated OpenAPI spec served at /api/v1/docs. If the two ever disagree, the OpenAPI spec (generated directly from the Zod schemas that validate real requests) is authoritative — this file is maintained manually and should be updated whenever a route changes.

1. Conventions
1.1 Response Envelope
Every response, success or failure, is JSON and follows one of two shapes.

Success:

JSON

{
  "success": true,
  "data": { },
  "meta": { "page": 1, "pageSize": 12, "total": 42 },
  "warning": null
}
data — always present on success, shape varies per endpoint (object, array, or null for actions like delete).
meta — present only on paginated list endpoints.
warning — present only when a non-fatal issue occurred alongside a successful write (e.g. "REVALIDATION_FAILED", see §7.5).
Failure:

JSON

{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid input",
    "details": [{ "path": "email", "message": "Invalid email" }]
  }
}
1.2 HTTP Status Codes Used
Status	Meaning	When
200	OK	Successful GET/PUT/POST (non-creating)
201	Created	Successful resource creation
400	Bad Request	Zod validation failure
401	Unauthorized	Missing/invalid/expired access token
403	Forbidden	CSRF failure, or authenticated but disallowed action
404	Not Found	Resource doesn't exist or is soft-deleted
409	Conflict	Optimistic concurrency violation (stale updatedAt)
413	Payload Too Large	Body or file exceeds size limit
429	Too Many Requests	Rate limit exceeded
500	Internal Server Error	Unhandled exception
502	Bad Gateway	Upstream failure (Supabase/Resend/revalidation target unreachable)
503	Service Unavailable	DB connection pool exhausted
1.3 Error Codes Reference
Code	HTTP Status	Meaning
VALIDATION_ERROR	400	Request body/query failed Zod schema validation
UNAUTHORIZED	401	No/invalid access token
TOKEN_EXPIRED	401	Access token expired — client should call /auth/refresh
INVALID_CREDENTIALS	401	Wrong email or password at login or change-password (generic message)
CSRF_FAILED	403	CSRF header missing or mismatched
FORBIDDEN	403	Valid session but action not allowed
NOT_FOUND	404	Resource not found
CONFLICT	409	Concurrent edit detected (stale updatedAt)
RATE_LIMITED	429	Too many requests from this IP
UPSTREAM_ERROR	502	Supabase/Resend/revalidation call failed
INTERNAL_ERROR	500	Unexpected server error
PAYLOAD_TOO_LARGE	413	Body or uploaded file exceeds size limit
SERVICE_UNAVAILABLE	503	DB connection pool exhausted
1.4 Authentication
Auth Type	How It Works
Public	No credentials required
Owner	Requires an Authorization: Bearer <accessToken> header (15-min JWT). For any non-GET request, also send X-CSRF-Token equal to the csrfToken returned in the login or refresh response body (bound to the access token; authentication_and_security.md §11.2). Two httpOnly cookies are set: refreshToken (path /api/v1/auth) and admin_gate (path /admin; unlocks the admin shell only). Send all admin requests with credentials: "include". See Architecture.md §7 for the login sequence.

1.5 Pagination
List endpoints accept:

Query Param	Type	Default	Notes
page	integer ≥ 1	1	
pageSize	integer 1–50	12	
sort	newest | oldest | order	order	order = manual admin-defined sort position
search	string (≤200 chars)	—	Case-insensitive substring match on title/summary fields
Response includes meta: { page, pageSize, total }.

1.6 Caching Headers
Endpoint Type	Cache-Control	ETag
Public GET	public, max-age=60, stale-while-revalidate=300	Yes, derived from resource updatedAt
Admin (any method)	no-store, private	No
Auth endpoints	no-store, private	No
1.7 Rate Limits
Scope	Window	Max Requests	Applies To
Login	15 min	5 / IP	POST /auth/login
Refresh	1 min	30 / IP	POST /auth/refresh
Contact form	1 hour	5 / IP	POST /contact
General write (admin)	1 min	30 / IP	All POST/PUT/DELETE /admin/*
General read (public)	1 min	100 / IP	All public GET routes
Exceeding a limit returns 429 RATE_LIMITED with a Retry-After header.

2. Health
GET /health
Auth	Public
Rate limit	None
Cache	no-store
Response 200:

JSON

{
  "success": true,
  "data": {
    "status": "ok",
    "uptimeSeconds": 134221,
    "dbConnected": true,
    "timestamp": "2025-01-15T10:30:00.000Z"
  }
}
Used for Render health checks and optional external uptime pings (Architecture.md §15).

3. Authentication
POST /auth/login
Auth	Public
Rate limit	5 / 15 min / IP
Request body:

JSON

{ "email": "kolambkarpratik05@gmail.com", "password": "••••••••", "totpCode": null }
Field	Type	Required	Notes
email	string, valid email	✅	
password	string, 12–200 chars	✅	
totpCode	string, 6 digits	❌	Reserved for v1.1 2FA — ignored until TOTP is enabled
Response 200:

JSON

{
  "success": true,
  "data": { "accessToken": "eyJhbGciOi...", "csrfToken": "...", "expiresIn": 900 }
}
Also sets two httpOnly cookies: refreshToken (Secure, SameSite=Lax, path /api/v1/auth, 30 days) and admin_gate (Secure, SameSite=Lax, path /admin, 7 days, sliding). No readable CSRF cookie is set (AD-2; authentication_and_security.md §10.2).

Errors: 401 INVALID_CREDENTIALS — generic message ("Invalid email or password") regardless of whether the email or password was wrong, to prevent user enumeration. 429 RATE_LIMITED after 5 failed attempts. Account lockout: authentication_and_security.md §12.

POST /auth/refresh
Auth	Cookie (refreshToken)
Rate limit	30 / min / IP
Headers	X-Requested-With and an allowlisted Origin are required (authentication_and_security.md §11.3)
No request body — refresh token read from cookie.

Response 200:

JSON

{ "success": true, "data": { "accessToken": "eyJhbGciOi...", "csrfToken": "...", "expiresIn": 900 } }
Rotates the refresh cookie and issues a new access token plus a new csrfToken. A token that was already rotated within the last 10 seconds is a multi-tab race and returns 409 CONFLICT (cookies are not cleared). A presented token revoked longer ago is a replay: all tokens in that session family are revoked, cookies are cleared, and 401 UNAUTHORIZED is returned. Full rules: authentication_and_security.md §8.3.

POST /auth/logout
Auth	Cookie, plus X-Requested-With and an allowlisted Origin
Response 200: { "success": true, "data": null } — revokes the refresh token family and clears both cookies (refreshToken, admin_gate).

GET /auth/me
Auth	Owner
Response 200:

JSON

{ "success": true, "data": { "id": "clx...", "email": "kolambkarpratik05@gmail.com" } }

POST /auth/change-password
Auth	Owner (Bearer + X-CSRF-Token)
Request body: { "currentPassword": "...", "newPassword": "..." (12–200 chars) }
Verifies the current password, rejects an unchanged password, revokes all other sessions, and starts a new session for this device. Response 200: { "accessToken", "csrfToken", "expiresIn" }, new cookies set. Errors: 400 VALIDATION_ERROR, 401 INVALID_CREDENTIALS. Full rules: authentication_and_security.md §8.5.

POST /auth/logout-all
Auth	Owner (Bearer + X-CSRF-Token)
Revokes every refresh token for the user and clears both cookies. Response 200: { "success": true, "data": null }.
4. Public Content Endpoints
GET /profile
Response 200:

JSON

{
  "success": true,
  "data": {
    "fullName": "Pratik Kolambkar",
    "headline": "Computer Engineering Undergrad · Backend & Full-Stack Software Engineer",
    "shortBio": "I build multi-tenant APIs and ML-powered services with React, NestJS, FastAPI, and PostgreSQL.",
    "longBio": "<p>...rich text...</p>",
    "location": "Quepem, Goa, India",
    "email": "kolambkarpratik05@gmail.com",
    "status": "OPEN_TO_WORK",
    "avatarUrl": "https://xxxx.supabase.co/storage/v1/object/public/portfolio-media/avatar-abc123.jpg",
    "resumeUrl": "https://xxxx.supabase.co/storage/v1/object/public/portfolio-media/resume-xyz789.pdf",
    "socialLinks": [
      { "id": "clx1", "platform": "GITHUB", "url": "https://github.com/...", "order": 0 },
      { "id": "clx2", "platform": "LINKEDIN", "url": "https://linkedin.com/in/...", "order": 1000 }
    ]
  }
}
Note: phone is intentionally never included in this public response (PRD §4.1 decision — admin-only field).

GET /social-links
Returns the array shown nested above, standalone, ordered by order ascending.

GET /projects
Query params: tag, search, page, pageSize, sort (see §1.5).

Response 200:

JSON

{
  "success": true,
  "data": [
    {
      "id": "clx...",
      "slug": "deskwise",
      "title": "Deskwise",
      "summary": "Privacy-first ticketing platform with FastAPI, React and multi-role RBAC.",
      "coverImageUrl": "https://.../deskwise-cover.png",
      "tags": [{ "id": "t1", "name": "FastAPI", "slug": "fastapi" }, { "id": "t2", "name": "React", "slug": "react" }],
      "featured": true,
      "liveUrl": "https://deskwise.example.com",
      "githubUrl": "https://github.com/pratik/deskwise",
      "viewCount": 214,
      "updatedAt": "2025-01-10T08:00:00.000Z"
    }
  ],
  "meta": { "page": 1, "pageSize": 12, "total": 3 }
}
Only status = PUBLISHED and deletedAt = null records are ever returned on this public route — enforced at the query-builder level (Architecture.md §12).

GET /projects/:slug
Response 200:

JSON

{
  "success": true,
  "data": {
    "id": "clx...",
    "slug": "deskwise",
    "title": "Deskwise",
    "summary": "...",
    "problem": "<p>...</p>",
    "approach": "<p>...</p>",
    "stack": "FastAPI, Python, React.js, Tailwind CSS, PostgreSQL, ONNX Runtime, DistilBERT",
    "challenges": "<p>...</p>",
    "outcome": "<p>...</p>",
    "liveUrl": "https://deskwise.example.com",
    "githubUrl": "https://github.com/pratik/deskwise",
    "images": [
      { "id": "img1", "url": "https://.../1.png", "altText": "Dashboard view", "order": 0 },
      { "id": "img2", "url": "https://.../2.png", "altText": "Ticket detail", "order": 1000 }
    ],
    "tags": [{ "id": "t1", "name": "FastAPI", "slug": "fastapi" }],
    "viewCount": 214,
    "createdAt": "2024-11-01T00:00:00.000Z",
    "updatedAt": "2025-01-10T08:00:00.000Z"
  }
}
Errors: 404 NOT_FOUND if slug doesn't exist, is a draft, or is soft-deleted.

POST /projects/:slug/view
Fire-and-forget view counter increment, called by the public project page on mount.

Auth	Public
Body	None
Response 200: { "success": true, "data": { "viewCount": 215 } }
Client should not block render on this call and should swallow failures silently (Architecture.md §12).

GET /skill-categories
Response 200:

JSON

{
  "success": true,
  "data": [
    {
      "id": "cat1",
      "name": "Backend",
      "order": 0,
      "skills": [
        { "id": "s1", "name": "Node.js", "iconSlug": "nodedotjs", "proficiency": 4, "order": 0 },
        { "id": "s2", "name": "NestJS", "iconSlug": "nestjs", "proficiency": 4, "order": 1000 }
      ]
    }
  ]
}
GET /experience / GET /education / GET /certifications
All three share one response shape — ordered array of timeline items.

JSON

{
  "success": true,
  "data": [
    {
      "id": "exp1",
      "organization": "S3C Labs",
      "role": "Software Engineering Intern",
      "startDate": "2026-02-01",
      "endDate": null,
      "isCurrent": true,
      "bullets": [
        "Engineered a multi-tenant ERP backend (NestJS, Prisma, PostgreSQL) with tenant isolation, CASL RBAC, dual-token auth and an idempotent grading engine.",
        "Built an offline-first React Native fuel-tracking app with resilient sync, eliminating duplicate telemetry."
      ],
      "order": 0
    }
  ]
}
(Education/Certification use analogous fields: institution/degree/detail and name/issuer/year/credentialUrl respectively — exact field lists finalized against the Phase 2 Prisma schema.)

GET /blog-posts
Query params: tag, search, page, pageSize.

JSON

{
  "success": true,
  "data": [
    {
      "id": "post1",
      "slug": "quantizing-distilbert-for-cpu-inference",
      "title": "Quantizing DistilBERT for Fast CPU Inference",
      "excerpt": "How I reduced model size by 75% and latency by 30% using INT8 ONNX quantization.",
      "coverImageUrl": "https://.../cover.png",
      "tags": [{ "id": "t1", "name": "Machine Learning", "slug": "ml" }],
      "readingTimeMinutes": 6,
      "publishedAt": "2025-01-05T00:00:00.000Z"
    }
  ],
  "meta": { "page": 1, "pageSize": 12, "total": 4 }
}
GET /blog-posts/:slug
Same shape as project detail, with contentHtml (sanitized Tiptap output) instead of case-study sections.

GET /testimonials
Returns [] if the feature is toggled off in Site Settings (public route still responds 200, never 404, so the frontend doesn't need special-case error handling — it just renders nothing).

GET /site-settings
JSON

{
  "success": true,
  "data": {
    "siteTitle": "Pratik Kolambkar",
    "tagline": "Backend-Leaning Full-Stack Engineer",
    "accentColor": "#A3FF4D",
    "defaultTheme": "dark",
    "sectionVisibility": { "blog": true, "testimonials": false },
    "sectionOrder": ["hero", "projects", "about", "skills", "experience", "blog", "contact"],
    "navLinks": [{ "label": "Projects", "href": "/projects", "order": 0 }],
    "footerText": "© 2025 Pratik Kolambkar. Built with Next.js & Express.",
    "seoDefaults": {
      "metaTitleSuffix": " | Pratik Kolambkar",
      "metaDescription": "Portfolio of Pratik Kolambkar, backend-leaning full-stack engineer.",
      "ogImageUrl": "https://.../default-og.png"
    },
    "faviconUrl": "https://.../favicon.ico"
  }
}
POST /contact
Auth	Public
Rate limit	5 / hour / IP
Request body:

JSON

{ "name": "Jane Recruiter", "email": "jane@company.com", "message": "I'd love to chat about an opportunity.", "website": "" }
website is the honeypot field — must be empty. If filled, the API returns a fake success response (200) without storing or emailing anything, to avoid tipping off bots.

Response 200: { "success": true, "data": { "received": true } }

Errors: 400 VALIDATION_ERROR, 429 RATE_LIMITED.

5. Admin — Dashboard
GET /admin/dashboard
Auth	Owner
JSON

{
  "success": true,
  "data": {
    "counts": { "projects": 3, "blogPosts": 4, "unreadMessages": 2, "mediaFiles": 18 },
    "recentMessages": [{ "id": "msg1", "name": "Jane Recruiter", "createdAt": "..." }],
    "recentAuditEntries": [{ "action": "project.update", "entityId": "clx...", "createdAt": "..." }],
    "topViewedProjects": [{ "slug": "deskwise", "title": "Deskwise", "viewCount": 214 }]
  }
}
6. Admin — Content CRUD
All CRUD groups below follow an identical pattern. To avoid repeating 48 near-identical blocks, this section documents the pattern once in full (using Projects as the worked example) and then gives a compact reference table for the remaining resources, which differ only in field names (defined by their respective Zod schemas in packages/shared).

6.1 Worked Example: Projects
GET /admin/projects
Same as public list but includes drafts and accepts status filter. Auth: Owner.

POST /admin/projects
Auth	Owner
Validation	createProjectSchema (packages/shared; strict schema rules in authentication_and_security.md §15.1)
Request body:

JSON

{
  "title": "Deskwise",
  "slug": "deskwise",
  "summary": "Privacy-first ticketing platform with FastAPI, React and multi-role RBAC.",
  "problem": "", "approach": "", "stack": "", "challenges": "", "outcome": "",
  "liveUrl": "", "githubUrl": "https://github.com/pratik/deskwise",
  "coverMediaId": "media_abc123",
  "featured": true,
  "status": "DRAFT",
  "tagIds": ["tag_fastapi", "tag_react"]
}
Response 201: full project object (same shape as GET /projects/:slug but with status included).

Errors: 400 VALIDATION_ERROR (e.g., duplicate slug — enforced by unique index, surfaced as a field-level error).

GET /admin/projects/:id
Returns one project (draft or published) by ID, full field set, for populating the edit form.

PUT /admin/projects/:id
Request body — updateProjectSchema — all fields optional except updatedAt, which is required for optimistic concurrency:

JSON

{ "title": "Deskwise (Updated)", "updatedAt": "2025-01-10T08:00:00.000Z" }
Response 200: updated project object. If the admin also published a revalidation action via the UI, warning may be present (see §7.5).

Errors:

409 CONFLICT — the updatedAt sent doesn't match the current DB row (someone/something else edited it since the form was loaded). Client should prompt the owner to reload.
400 VALIDATION_ERROR
DELETE /admin/projects/:id
Soft-delete (deletedAt set). Response 200: { "success": true, "data": null }.

POST /admin/projects/reorder
Request body: (fractional ordering payload, Architecture.md §18.5)

JSON

{ "id": "clx_moved", "beforeId": "clx_a", "afterId": "clx_b" }
beforeId/afterId are null to indicate "move to start"/"move to end" respectively.

Response 200: { "success": true, "data": { "id": "clx_moved", "order": 1500.0 } }

Complexity: O(1) typical, amortized O(n) on rare renormalization (documented fully in Architecture.md §18.5).

POST /admin/projects/:id/images
Multipart upload or { "mediaId": "..." } reference to an already-uploaded Media item, appended to the project's gallery.

DELETE /admin/projects/:id/images/:imageId
Removes the image from the gallery (does not necessarily delete the underlying Media row — see §7.1 Media Library).

POST /admin/projects/:id/images/reorder
Same fractional-ordering pattern, scoped to that project's images.

6.2 Compact Reference — Remaining Resource Groups
All follow the exact pattern in §6.1 (GET list → POST create → GET/PUT/DELETE :id → POST reorder where applicable). Fields differ per Zod schema.

Resource	Base Path	Key Fields (beyond id/order/timestamps)	Reorder?	Soft Delete?
Social Links	/admin/social-links	platform (enum), url	✅	❌ (hard delete)
Skill Categories	/admin/skill-categories	name	✅	❌
Skills	/admin/skills	categoryId, name, iconSlug, proficiency (1–5)	✅ (within category)	❌
Experience	/admin/experience	organization, role, startDate, endDate, isCurrent, bullets[]	✅	❌
Education	/admin/education	institution, degree, startYear, endYear, detail	✅	❌
Certifications	/admin/certifications	name, issuer, year, credentialUrl	✅	❌
Tags	/admin/tags	name, slug	❌ (alphabetical)	❌
Testimonials	/admin/testimonials	authorName, authorRole, quote, avatarMediaId, status	✅	✅
Blog Posts	/admin/blog-posts	title, slug, excerpt, contentJson (Tiptap), coverMediaId, tagIds[], status, publishedAt	— (sorted by date, optional manual override)	✅
Blog Posts also expose two extra endpoints (versioning, per PRD requirement):

GET /admin/blog-posts/:id/revisions — returns last N (default 10) ContentRevision snapshots: [{ id, snapshot, createdAt }]
POST /admin/blog-posts/:id/revisions/:revisionId/restore — overwrites the current post with the chosen snapshot, itself creating a new revision first (so restoring is also undoable)
Projects share this same revision pattern (GET /admin/projects/:id/revisions, .../restore) — omitted from §6.1 above for brevity but functionally identical.

7. Admin — Media, Resume, Settings, Inbox, System
7.1 Media Library
GET /admin/media
Paginated list of all uploaded files. Query: page, pageSize, type (IMAGE|PDF).

JSON

{
  "success": true,
  "data": [
    { "id": "media1", "url": "https://.../abc123.jpg", "altText": "Pratik headshot", "mimeType": "image/jpeg", "sizeBytes": 184320, "width": 1200, "height": 1200, "createdAt": "..." }
  ],
  "meta": { "page": 1, "pageSize": 24, "total": 18 }
}
POST /admin/media
Content-Type	multipart/form-data
Field name	file
Size cap	5 MB (images), 10 MB (PDF)
Allowed MIME (server-sniffed, not trusted from client header)	image/jpeg, image/png, image/webp, application/pdf
Response 201:

JSON

{ "success": true, "data": { "id": "media_new", "url": "https://.../randomized-filename.webp", "altText": "", "mimeType": "image/webp", "sizeBytes": 92310 } }
Processing pipeline: server-side sharp resize/re-encode to WebP (images only) → randomized filename → upload to Supabase → insert Media row.

Errors: 400 VALIDATION_ERROR (wrong type/oversized — rejected before any storage write), 502 UPSTREAM_ERROR (Supabase unreachable).

PUT /admin/media/:id
Body: { "altText": "Updated description" } — metadata-only update.

DELETE /admin/media/:id
Checks referential usage (ProjectImage, Profile.avatarMediaId, BlogPost.coverMediaId, etc.) before hard-deleting from both Supabase and the DB.
Errors: 409 CONFLICT with details: { referencedBy: ["Project:deskwise"] } if still in use.

7.2 Resume
POST /admin/resume
Multipart upload, file field, PDF only, 10MB cap. Replaces Profile.resumeUrl and archives the previous file's Media record (not deleted, kept for history/rollback).

Response 200: { "success": true, "data": { "resumeUrl": "https://.../resume-new.pdf" } }

7.3 Site Settings
PUT /admin/site-settings
Partial update accepted — body shape mirrors GET /site-settings response (§4). No id param since this is a singleton (upsert pattern server-side).

Response 200: full updated settings object.

7.4 Contact Inbox
GET /admin/contact-messages
Query: page, pageSize, isRead (optional boolean filter).

JSON

{
  "success": true,
  "data": [
    { "id": "msg1", "name": "Jane Recruiter", "email": "jane@company.com", "message": "...", "isRead": false, "emailStatus": "SENT", "createdAt": "..." }
  ],
  "meta": { "page": 1, "pageSize": 20, "total": 7 }
}
PUT /admin/contact-messages/:id
Body: { "isRead": true }.

DELETE /admin/contact-messages/:id
Hard delete (no case for keeping deleted spam messages).

POST /admin/contact-messages/:id/reply
Body: { "message": "Thanks for reaching out, let's schedule a call." } — sends a reply via Resend to the original sender's email, logs the reply in AuditLog.

Response 200: { "success": true, "data": { "sent": true } }
Errors: 502 UPSTREAM_ERROR if Resend fails — message remains marked unread so owner knows to retry manually.

7.5 Revalidation
POST /admin/revalidate
Request body:

JSON

{ "tags": ["project:deskwise", "projects:list"] }
Response 200 (success):

JSON

{ "success": true, "data": { "revalidated": true, "tags": ["project:deskwise", "projects:list"] } }
Response 200 (DB write succeeded but revalidation failed — see Architecture.md §8 "Publish ≠ Revalidate" principle):

JSON

{
  "success": true,
  "data": { "revalidated": false },
  "warning": "REVALIDATION_FAILED"
}
This endpoint never returns the content-save operation's own success/failure — it is called after a content save already succeeded, purely to refresh the public cache. A failure here is always non-fatal and retryable via the same endpoint.

7.6 Audit Log
GET /admin/audit-log
Query: page, pageSize, action (optional filter, e.g. project.update).

JSON

{
  "success": true,
  "data": [
    { "id": "log1", "adminUserId": "u1", "action": "project.update", "entityId": "clx...", "ipAddress": "203.0.113.4", "metadata": { "method": "PUT", "path": "/admin/projects/clx..." }, "createdAt": "..." }
  ],
  "meta": { "page": 1, "pageSize": 50, "total": 312 }
}
Read-only — no create/update/delete routes exist for this resource; entries are written exclusively by the audit-log middleware (authentication_and_security.md §19.2).

7.7 Backup Export / Import
GET /admin/backup/export
Response 200: Content-Type: application/json, Content-Disposition: attachment; filename="portfolio-backup-2025-01-15.json"

JSON

{
  "exportedAt": "2025-01-15T10:00:00.000Z",
  "version": "1.0",
  "data": {
    "profile": { ... },
    "socialLinks": [ ... ],
    "projects": [ ... ],
    "skillCategories": [ ... ],
    "experience": [ ... ],
    "education": [ ... ],
    "certifications": [ ... ],
    "blogPosts": [ ... ],
    "testimonials": [ ... ],
    "siteSettings": { ... }
  }
}
Excludes: Media binary files (not re-exportable as JSON — the export references existing Supabase URLs, which remain valid since Storage is untouched by this operation), AuditLog, ContentRevision history, ContactMessage inbox (considered private correspondence, not "content").

POST /admin/backup/import
Request body: the exact JSON shape from export, wrapped as { "data": { ... } }.

Behavior: Runs inside a single DB transaction — either all records are restored or none are (atomic). Existing records are replaced, not merged (destructive by design — a confirmation dialog is required client-side before calling this).

Response 200: { "success": true, "data": { "restored": { "projects": 3, "blogPosts": 4, "...": "..." } } }
Errors: 400 VALIDATION_ERROR if the JSON doesn't match the expected export schema (validated via a dedicated backupImportSchema in packages/shared).

8. Internal / Non-/api/v1 Endpoints
These live on the Next.js app (apps/web), not the Express API, and are documented here for completeness since the Express admin API calls them internally.

POST /api/internal/revalidate (on apps/web, not apps/api)
Host	https://pratikkolambkar.dev/api/internal/revalidate
Auth	Shared secret header, not a user session
Headers: x-revalidate-secret: <REVALIDATE_SECRET>

Request body: { "tags": ["project:deskwise"] }

Response 200: { "success": true, "revalidated": ["project:deskwise"] }
Response 403: { "success": false, "error": { "code": "FORBIDDEN" } } if secret mismatches.

This is the endpoint the Express /admin/revalidate handler calls under the hood (full sequence in Architecture.md §8).

9. Versioning Policy
Rule	Detail
URL versioning	/api/v1 — a breaking change ships as /api/v2, with v1 kept running until the frontend fully migrates
Non-breaking changes	New optional fields, new endpoints — ship directly into v1, no version bump
Deprecation	Deprecated fields marked in OpenAPI spec with deprecated: true for at least one release before removal
10. Changelog
Version	Date	Change
v1.0	Phase 3	Initial API surface documented above (the endpoint counts are maintained in the route blocks, not in prose)
v1.1	Current	Aligned auth with authentication_and_security.md: csrfToken in login/refresh bodies, admin_gate cookie, refresh rate limit and 409 race, change-password, logout-all, INVALID_CREDENTIALS, 12-character password minimum, internal route /api/internal/revalidate
11. Summary & Next Step
Built in this phase: API.md — the complete human-readable API reference covering the planned public, auth and admin endpoint surface, response envelope conventions, full error code table, pagination/caching/rate-limit rules, worked request/response examples for every resource group, the internal ISR revalidation contract between apps/api and apps/web, and the backup export/import schema.

Files created:

API.md (this file)
How to use this document: This is the reference contract for Phase 3 implementation — every route built in apps/api/src/routes/** must match a block in this document exactly (status codes, field names, error codes). Once Phase 3 code exists, the /api/v1/docs Swagger UI becomes the live, always-in-sync version; this file should be diffed against it periodically to catch drift.

Next step: Proceed to Phase 3 implementation — write the actual apps/api source files (routes/, controllers/, services/, middleware/, validators/) against this contract, plus Supertest integration tests asserting each endpoint matches the request/response shapes defined here.
