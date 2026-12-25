## 1. Purpose & Scope
This document is the complete, field-by-field specification of the database layer: every table, column, type, constraint, index, and relationship, plus the exact Prisma schema that implements it and the exact seed script that populates it on first run. Phase 2 implementation copies the code in this document directly into the repository — no new schema decisions should be made during coding that aren't already resolved here.

## 2. Database Design Principles (recap + concrete rules)
| # | Principle | Concrete Rule Applied Below |
| --- | --- | --- |
| 1 | Every table traceable to a PRD requirement | No speculative tables; 21 models total: the 19 core entities in PRD §8 plus 2 join tables (ProjectTag, BlogPostTag) |
| 2 | Consistent primary keys | id String @id @default(cuid()) on every table, no exceptions |
| 3 | Full audit trail on every row | createdAt DateTime @default(now()), updatedAt DateTime @updatedAt on every table |
| 4 | Sortable lists use fractional ordering | order Float column (Architecture.md §8.3/§18.5 algorithm), not sequential integers |
| 5 | Soft delete where content might need recovery | deletedAt DateTime? on Project, BlogPost, Testimonial only — reference/lookup data (Skills, Experience, etc.) is hard-deleted since it has no revision/versioning requirement |
| 6 | Draft/Published workflow | status Status enum on Project, BlogPost, Testimonial only — these are the only entities the PRD specifies a publish workflow for |
| 7 | No orphaned foreign keys | Every relation has an explicit onDelete behavior, chosen deliberately per relation (see §7) |
| 8 | Query-level draft protection | Public-facing Prisma queries always compose { status: "PUBLISHED", deletedAt: null } via a shared publicWhere helper (Architecture.md §12), never relying on route-level discipline alone |
| 9 | Singletons modeled explicitly | Profile and SiteSetting are tables with exactly one row, enforced at the service layer via upsert-by-fixed-id, not a special Prisma construct (Postgres has no native "singleton table") |

## 3. Entity Relationship Diagram
```text

AdminUser ──1:N──> RefreshToken
AdminUser ──1:N──> AuditLog
AdminUser ──1:N──> ContentRevision (createdBy, optional)

Profile ──1:N──> SocialLink
Profile ──N:1──> Media (avatar)        [optional]
Profile ──N:1──> Media (resume)        [optional]

Project ──1:N──> ProjectImage ──N:1──> Media
Project ──N:1──> Media (cover)         [optional]
Project ──N:M──> Tag   (via ProjectTag)
Project ──1:N──> ContentRevision (polymorphic, entityType="PROJECT")

BlogPost ──N:1──> Media (cover)        [optional]
BlogPost ──N:M──> Tag  (via BlogPostTag)
BlogPost ──1:N──> ContentRevision (polymorphic, entityType="BLOG_POST")

Tag ──N:M──> Project (via ProjectTag)
Tag ──N:M──> BlogPost (via BlogPostTag)

SkillCategory ──1:N──> Skill

Testimonial ──N:1──> Media (avatar)    [optional]

SiteSetting ──N:1──> Media (favicon)   [optional]
SiteSetting ──N:1──> Media (OG image)  [optional]

Media ──(referenced by)── Profile, Project, ProjectImage, BlogPost, Testimonial, SiteSetting
             (Media itself has no outgoing FK — it is the "leaf" entity)

ContactMessage                          (standalone, no relations)
Experience                              (standalone, no relations)
Education                               (standalone, no relations)
Certification                           (standalone, no relations)
```

## 4. Enums
| Enum | Values | Used By |
| --- | --- | --- |
| ContentStatus | DRAFT, PUBLISHED | Project.status, BlogPost.status, Testimonial.status |
| ProfileAvailability | OPEN_TO_WORK, NOT_LOOKING, EMPLOYED | Profile.availability |
| SocialPlatform | GITHUB, LINKEDIN, TWITTER, EMAIL, TELEGRAM, INSTAGRAM, FACEBOOK, OTHER | SocialLink.platform |
| MediaType | IMAGE, PDF | Media.type |
| EmailDeliveryStatus | PENDING, SENT, FAILED | ContactMessage.emailStatus |
| ThemeMode | DARK, LIGHT | SiteSetting.defaultTheme |
| RevisionEntityType | PROJECT, BLOG_POST | ContentRevision.entityType |

## 5. Complete Prisma Schema
apps/api/prisma/schema.prisma
```prisma

// =============================================================================
// Pratik Kolambkar — Portfolio Platform
// Prisma Schema — PostgreSQL (Neon, pooled connection)
// =============================================================================

generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider  = "postgresql"
  url       = env("DATABASE_URL")   // pooled connection (pgbouncer) — used at runtime
  directUrl = env("DIRECT_URL")     // direct connection — used only by `prisma migrate`
}

// =============================================================================
// ENUMS
// =============================================================================

enum ContentStatus {
  DRAFT
  PUBLISHED
}

enum ProfileAvailability {
  OPEN_TO_WORK
  NOT_LOOKING
  EMPLOYED
}

enum SocialPlatform {
  GITHUB
  LINKEDIN
  TWITTER
  EMAIL
  TELEGRAM
  INSTAGRAM
  FACEBOOK
  OTHER
}

enum MediaType {
  IMAGE
  PDF
}

enum EmailDeliveryStatus {
  PENDING
  SENT
  FAILED
}

enum ThemeMode {
  DARK
  LIGHT
}

enum RevisionEntityType {
  PROJECT
  BLOG_POST
}

// =============================================================================
// AUTH
// =============================================================================

/// The single owner account. Schema technically supports multiple rows
/// (no architectural lock-in to exactly one), but v1 ships with exactly one,
/// created only via the seed script from ADMIN_EMAIL / ADMIN_PASSWORD env vars.
model AdminUser {
  id           String   @id @default(cuid())
  email        String   @unique
  passwordHash String // Argon2id hash — never store plaintext, never log this field

  // Persisted lockout state (AD-4) — must survive Render restarts
  failedLoginAttempts Int       @default(0)
  lockedUntil         DateTime?

  // Reserved for v1.1 TOTP 2FA (PRD §10.2) — nullable so it's a no-op until enabled
  totpSecret  String?
  totpEnabled Boolean @default(false)

  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  refreshTokens     RefreshToken[]
  auditLogs         AuditLog[]
  contentRevisions  ContentRevision[]

  @@index([email])
}

/// Rotating refresh tokens. Only a HASH of the token is stored (same discipline
/// as passwords) so a DB leak alone cannot be used to forge a session.
/// `family` groups all tokens descended from one original login — used to
/// detect and punish replay of an already-rotated token (Architecture.md §7).
model RefreshToken {
  id          String    @id @default(cuid())
  tokenHash   String    @unique
  family      String // shared across the rotation chain from a single login
  adminUserId String
  adminUser   AdminUser @relation(fields: [adminUserId], references: [id], onDelete: Cascade)

  revokedAt DateTime?
  expiresAt DateTime
  createdAt DateTime  @default(now())

  @@index([adminUserId])
  @@index([family])
  @@index([tokenHash])
}

// =============================================================================
// MEDIA (uploaded files — Supabase Storage backed)
// =============================================================================

/// Metadata for every uploaded file. The binary itself lives in Supabase
/// Storage; this table is the sole source of truth for what exists, its
/// alt text, and which entities reference it (referential checks happen
/// at the service layer before hard-delete — see Architecture.md §10).
model Media {
  id          String    @id @default(cuid())
  url         String // public (or signed) URL
  storagePath String    @unique // path within the Supabase bucket, needed for deletion
  altText     String    @default("")
  mimeType    String
  sizeBytes   Int
  width       Int?
  height      Int? // null for PDFs
  type        MediaType

  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  // Reverse relations (for referential-integrity checks before delete)
  profileAvatarOf  Profile[]      @relation("ProfileAvatar")
  profileResumeOf  Profile[]      @relation("ProfileResume")
  projectCoverOf   Project[]      @relation("ProjectCover")
  projectImages    ProjectImage[]
  blogPostCoverOf  BlogPost[]     @relation("BlogPostCover")
  testimonialAvatarOf Testimonial[] @relation("TestimonialAvatar")
  siteSettingFaviconOf SiteSetting[] @relation("SiteSettingFavicon")
  siteSettingOgImageOf SiteSetting[] @relation("SiteSettingOgImage")

  @@index([type])
}

// =============================================================================
// PROFILE (singleton)
// =============================================================================

/// Exactly one row ever exists (enforced at service layer via a fixed,
/// well-known id "profile_singleton" + upsert pattern — Postgres has no
/// native singleton-table constraint).
model Profile {
  id String @id @default("profile_singleton")

  fullName     String
  headline     String
  shortBio     String @db.Text
  longBio      String @db.Text // rich text, sanitized server-side before storage
  location     String
  email        String
  phone        String? // ADMIN-ONLY FIELD — never returned by public /profile endpoint

  availability ProfileAvailability @default(OPEN_TO_WORK)

  avatarMediaId String?
  avatarMedia   Media?  @relation("ProfileAvatar", fields: [avatarMediaId], references: [id], onDelete: SetNull)

  resumeMediaId String?
  resumeMedia   Media?  @relation("ProfileResume", fields: [resumeMediaId], references: [id], onDelete: SetNull)

  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  socialLinks SocialLink[]
}

model SocialLink {
  id        String         @id @default(cuid())
  profileId String         @default("profile_singleton")
  profile   Profile        @relation(fields: [profileId], references: [id], onDelete: Cascade)

  platform SocialPlatform
  url      String
  label    String? // used when platform = OTHER
  order    Float          @default(0)

  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  @@index([profileId, order])
}

// =============================================================================
// PROJECTS
// =============================================================================

model Project {
  id      String @id @default(cuid())
  slug    String @unique
  title   String
  summary String @db.Text

  // Case study sections — rich text (sanitized HTML), each independently optional
  problem    String @default("") @db.Text
  approach   String @default("") @db.Text
  stack      String @default("") @db.Text
  challenges String @default("") @db.Text
  outcome    String @default("") @db.Text

  liveUrl   String?
  githubUrl String?

  coverMediaId String?
  coverMedia   Media?  @relation("ProjectCover", fields: [coverMediaId], references: [id], onDelete: SetNull)

  featured  Boolean       @default(false)
  status    ContentStatus @default(DRAFT)
  order     Float         @default(0)
  viewCount Int           @default(0)

  deletedAt DateTime?
  createdAt DateTime      @default(now())
  updatedAt DateTime      @updatedAt

  images ProjectImage[]
  tags   ProjectTag[]

  @@index([slug])
  @@index([status, order])
  @@index([deletedAt])
}

model ProjectImage {
  id        String  @id @default(cuid())
  projectId String
  project   Project @relation(fields: [projectId], references: [id], onDelete: Cascade)

  mediaId String
  media   Media   @relation(fields: [mediaId], references: [id], onDelete: Restrict)
  // Restrict (not Cascade/SetNull): prevents deleting a Media row that's
  // still attached to a gallery without explicitly removing it from the
  // gallery first — service layer enforces the friendlier UX around this.

  altTextOverride String? // falls back to media.altText if null
  order           Float   @default(0)

  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  @@index([projectId, order])
}

model Tag {
  id   String @id @default(cuid())
  name String @unique
  slug String @unique

  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  projects  ProjectTag[]
  blogPosts BlogPostTag[]

  @@index([slug])
}

/// Explicit join table (rather than Prisma implicit m:n) so we can add
/// ordering or metadata to the relation later without a breaking migration.
model ProjectTag {
  projectId String
  project   Project @relation(fields: [projectId], references: [id], onDelete: Cascade)
  tagId     String
  tag       Tag     @relation(fields: [tagId], references: [id], onDelete: Cascade)

  @@id([projectId, tagId])
  @@index([tagId])
}

// =============================================================================
// SKILLS
// =============================================================================

model SkillCategory {
  id    String @id @default(cuid())
  name  String // e.g. "Backend", "Frontend", "AI/ML"
  order Float  @default(0)

  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  skills Skill[]

  @@index([order])
}

model Skill {
  id         String        @id @default(cuid())
  categoryId String
  category   SkillCategory @relation(fields: [categoryId], references: [id], onDelete: Cascade)

  name        String
  iconSlug    String? // Simple Icons slug, e.g. "react", "postgresql"
  proficiency Int? // 1–5, optional (PRD: "optional proficiency level")
  order       Float @default(0)

  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  @@index([categoryId, order])
}

// =============================================================================
// EXPERIENCE / EDUCATION / CERTIFICATIONS
// =============================================================================

model Experience {
  id           String    @id @default(cuid())
  organization String
  role         String
  startDate    DateTime  @db.Date
  endDate      DateTime? @db.Date
  isCurrent    Boolean   @default(false)
  bullets      String[] // Postgres native text array — one row per bullet point
  order        Float     @default(0)

  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  @@index([order])
}

model Education {
  id          String  @id @default(cuid())
  institution String
  degree      String
  startYear   Int
  endYear     Int?
  detail      String? // e.g. "CGPA: 8.52/10" or "70%"
  order       Float   @default(0)

  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  @@index([order])
}

model Certification {
  id            String  @id @default(cuid())
  name          String
  issuer        String
  year          Int
  credentialUrl String?
  detail        String? // e.g. "Kafka, H2 and REST API backend simulation"
  order         Float   @default(0)

  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  @@index([order])
}

// =============================================================================
// BLOG
// =============================================================================

model BlogPost {
  id      String @id @default(cuid())
  slug    String @unique
  title   String
  excerpt String @db.Text

  contentJson Json // Tiptap/ProseMirror JSON document (structured, safe to sanitize on render)

  coverMediaId String?
  coverMedia   Media?  @relation("BlogPostCover", fields: [coverMediaId], references: [id], onDelete: SetNull)

  status             ContentStatus @default(DRAFT)
  publishedAt        DateTime?
  readingTimeMinutes Int           @default(1) // computed server-side on save from word count
  order              Float?        // null = sort by publishedAt desc (default); set = manual override

  deletedAt DateTime?
  createdAt DateTime      @default(now())
  updatedAt DateTime      @updatedAt

  tags BlogPostTag[]

  @@index([slug])
  @@index([status, publishedAt])
  @@index([deletedAt])
}

model BlogPostTag {
  blogPostId String
  blogPost   BlogPost @relation(fields: [blogPostId], references: [id], onDelete: Cascade)
  tagId      String
  tag        Tag      @relation(fields: [tagId], references: [id], onDelete: Cascade)

  @@id([blogPostId, tagId])
  @@index([tagId])
}

// =============================================================================
// TESTIMONIALS
// =============================================================================

model Testimonial {
  id          String        @id @default(cuid())
  authorName  String
  authorRole  String?
  quote       String        @db.Text

  avatarMediaId String?
  avatarMedia   Media?      @relation("TestimonialAvatar", fields: [avatarMediaId], references: [id], onDelete: SetNull)

  status ContentStatus @default(DRAFT)
  order  Float         @default(0)

  deletedAt DateTime?
  createdAt DateTime      @default(now())
  updatedAt DateTime      @updatedAt

  @@index([status, order])
  @@index([deletedAt])
}

// =============================================================================
// SITE SETTINGS (singleton)
// =============================================================================

model SiteSetting {
  id String @id @default("site_setting_singleton")

  siteTitle   String
  tagline     String
  accentColor String @default("#A3FF4D")
  defaultTheme ThemeMode @default(DARK)

  // JSON blobs for flexible, admin-editable structured config —
  // deliberately not normalized into separate tables since these are
  // small, always-fetched-together, and change shape rarely.
  sectionVisibility Json // { "blog": true, "testimonials": false }
  sectionOrder      Json // ["hero", "projects", "about", "skills", ...]
  navLinks          Json // [{ "label": "Projects", "href": "/projects", "order": 0 }]
  seoDefaults       Json // { metaTitleSuffix, metaDescription, ogImageUrl }

  footerText String @default("")

  faviconMediaId String?
  faviconMedia   Media?  @relation("SiteSettingFavicon", fields: [faviconMediaId], references: [id], onDelete: SetNull)

  ogImageMediaId String?
  ogImageMedia   Media?  @relation("SiteSettingOgImage", fields: [ogImageMediaId], references: [id], onDelete: SetNull)

  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
}

// =============================================================================
// CONTACT
// =============================================================================

model ContactMessage {
  id      String @id @default(cuid())
  name    String
  email   String
  message String @db.Text

  isRead      Boolean             @default(false)
  emailStatus EmailDeliveryStatus @default(PENDING)
  ipAddress   String?

  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  @@index([isRead])
  @@index([createdAt])
}

// =============================================================================
// CONTENT VERSIONING (polymorphic)
// =============================================================================

/// Stores a full JSON snapshot of a Project or BlogPost immediately BEFORE
/// each update, enabling "last N revisions + restore" (PRD requirement).
/// Polymorphic via (entityType, entityId) rather than two separate tables,
/// since the restore/list logic is identical for both entity types.
model ContentRevision {
  id         String             @id @default(cuid())
  entityType RevisionEntityType
  entityId   String
  snapshot   Json // full row state at time of snapshot

  createdByAdminId String?
  createdByAdmin    AdminUser? @relation(fields: [createdByAdminId], references: [id], onDelete: SetNull)

  createdAt DateTime @default(now())

  @@index([entityType, entityId, createdAt])
}

// =============================================================================
// AUDIT LOG
// =============================================================================

/// Immutable record of every admin mutation. No update/delete routes exist
/// for this model — append-only by design.
model AuditLog {
  id          String    @id @default(cuid())
  adminUserId String
  adminUser   AdminUser @relation(fields: [adminUserId], references: [id], onDelete: Cascade)

  action     String // e.g. "project.create", "project.update", "media.delete"
  entityType String?
  entityId   String?
  ipAddress  String?
  metadata   Json?

  createdAt DateTime @default(now())

  @@index([adminUserId, createdAt])
  @@index([action])
}
```

## 6. Table-by-Table Reference
### 6.1 AdminUser
| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| id | String (cuid) | PK |  |
| email | String | Unique, indexed | Login identifier |
| passwordHash | String | — | Argon2id, never logged or returned by any endpoint |
| failedLoginAttempts | Int | default 0 | Consecutive failed logins (AD-4); reset on success |
| lockedUntil | DateTime? | — | Login is blocked until this time (AD-4) |
| totpSecret | String? | — | Encrypted at rest (🔲 v1.1, app-level encryption before storage, not DB-level) |
| totpEnabled | Boolean | default false |  |
| createdAt/updatedAt | DateTime | — |  |

Volume: 1 row (or a handful if the schema is ever extended — no UI exists to add more in v1).

### 6.2 RefreshToken
| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| id | String | PK |  |
| tokenHash | String | Unique, indexed | SHA-256 of the raw refresh token |
| family | String | Indexed | Groups a rotation chain; replay of a revoked member revokes the whole family |
| adminUserId | String | FK → AdminUser.id, onDelete: Cascade |  |
| revokedAt | DateTime? | — | Null = still valid |
| expiresAt | DateTime | — | 30 days from issuance |

Growth/cleanup: Rows accumulate with every login/refresh. A scheduled cleanup job (future jobs/ folder, Architecture.md §5) should periodically hard-delete rows where expiresAt < now() - 7 days. Not required for v1 given single-user volume (~dozens of rows/year).

### 6.3 Media
| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| id | String | PK |  |
| url | String | — | Public Supabase Storage URL |
| storagePath | String | Unique | Bucket-relative path, needed to issue a delete call to Supabase |
| altText | String | default "" | Accessibility requirement |
| mimeType | String | — | Server-sniffed real MIME, not client-claimed |
| sizeBytes | Int | — | Enforced ≤ 5MB (image) / 10MB (PDF) at upload time |
| width/height | Int? | — | Null for PDFs |
| type | MediaType | — | IMAGE \| PDF |

Deletion rule: Service layer must check all six reverse relations are empty before issuing DELETE (Architecture.md §10). Prisma's onDelete: Restrict/SetNull choices per relation (§7) provide a DB-level backstop even if the service-layer check is ever bypassed.

### 6.4 Profile (singleton)
| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| id | String | PK, fixed value "profile_singleton" | Enforces exactly one row |
| fullName, headline, location, email | String | — |  |
| phone | String? | — | Never serialized in public API responses (enforced in the controller's response mapper, not just by omission) |
| shortBio | Text | — | Hero section |
| longBio | Text | — | About page, sanitized HTML |
| availability | ProfileAvailability | default OPEN_TO_WORK | Drives the "open to work" badge |
| avatarMediaId/resumeMediaId | String? | FK → Media.id, onDelete: SetNull | If the referenced Media is deleted, field just goes null rather than blocking deletion — acceptable since these are optional display fields |

### 6.5 SocialLink
| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| id | String | PK |  |
| profileId | String | FK → Profile.id, default "profile_singleton", onDelete: Cascade |  |
| platform | SocialPlatform | — |  |
| url | String | — | Validated as a URL at the Zod layer, not a DB constraint |
| label | String? | — | Used when platform = OTHER |
| order | Float | default 0 | Fractional ordering |

Index: (profileId, order) — composite, supports the common "fetch all links for the profile, pre-sorted" query in O(log n) via index scan instead of a full table sort.

### 6.6 Project
| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| id | String | PK |  |
| slug | String | Unique, indexed | URL identifier, immutable once published (admin UI should warn on change) |
| title, summary | String/Text | — |  |
| problem, approach, stack, challenges, outcome | Text | default "" | Case study sections, sanitized HTML |
| liveUrl, githubUrl | String? | — |  |
| coverMediaId | String? | FK → Media.id, SetNull |  |
| featured | Boolean | default false |  |
| status | ContentStatus | default DRAFT |  |
| order | Float | default 0 |  |
| viewCount | Int | default 0 | Incremented via dedicated endpoint, not part of the general update flow (avoids triggering updatedAt churn / cache invalidation on mere views) |
| deletedAt | DateTime? | — | Soft delete |

Composite index: (status, order) — the exact shape of the public list query (WHERE status = 'PUBLISHED' ORDER BY order ASC), making it an index-only scan.

### 6.7 ProjectImage
| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| id | String | PK |  |
| projectId | String | FK → Project.id, Cascade | Deleting a project deletes its gallery join rows (but not the underlying Media) |
| mediaId | String | FK → Media.id, Restrict | Prevents accidental orphaning — must explicitly remove from gallery before deleting the Media itself |
| altTextOverride | String? | — | Falls back to media.altText if null |
| order | Float | default 0 |  |

### 6.8 Tag / ProjectTag / BlogPostTag
| Table | Key Columns | Notes |
| --- | --- | --- |
| Tag | id, name (unique), slug (unique) | Shared vocabulary across projects and posts — e.g., "React" tags both a project and a blog post without duplication |
| ProjectTag | composite PK (projectId, tagId) | Explicit join table (not Prisma implicit [] relation) to leave room for future per-tag metadata (e.g., a "primary tag" flag) without a breaking migration |
| BlogPostTag | composite PK (blogPostId, tagId) | Same pattern |

### 6.9 SkillCategory / Skill
| Table | Key Columns | Notes |
| --- | --- | --- |
| SkillCategory | name, order | e.g. "Frontend", "Backend", "AI/ML" |
| Skill | categoryId (FK, Cascade), name, iconSlug, proficiency (1–5, nullable), order | Deleting a category cascades to its skills — acceptable since skills have no independent meaning outside a category |

### 6.10 Experience / Education / Certification
Standalone tables, no relations to other content tables (PRD explicitly scopes these as flat timeline/card data). bullets on Experience uses Postgres's native array type (String[]) rather than a separate join table — appropriate because bullets have no independent identity, are never queried individually, and are always fetched/edited as a whole unit with their parent.

### 6.11 BlogPost / BlogPostTag
| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| contentJson | Json | — | Tiptap/ProseMirror document tree. Stored as structured JSON (not raw HTML) so sanitization and re-rendering are both safer and more flexible than string-based HTML storage |
| readingTimeMinutes | Int | computed | Calculated server-side on every save from word count (≈200 wpm), not editable by the admin |
| order | Float? | nullable | null = default sort by publishedAt DESC; a non-null value signals a manual override, letting the admin "pin" a post out of chronological order if desired |

Composite index: (status, publishedAt) — matches the public list query shape.

### 6.12 Testimonial
Mirrors Project's draft/publish + soft-delete + order pattern exactly, scaled down to its smaller field set (authorName, authorRole, quote, avatarMediaId).

### 6.13 SiteSetting (singleton)
| Column | Type | Notes |
| --- | --- | --- |
| sectionVisibility | Json | { "blog": true, "testimonials": false } — drives which public sections render at all |
| sectionOrder | Json | ["hero", "projects", "about", ...] — drives homepage section sequence |
| navLinks | Json | Admin-editable navigation |
| seoDefaults | Json | Fallback meta title suffix/description/OG image when a page doesn't define its own |

Why JSON instead of normalized tables: These fields are (a) always read together as one object, (b) edited together via one settings form, (c) low cardinality and low write frequency, and (d) their internal shape may evolve (e.g., adding a new section) without wanting a migration each time. This is a deliberate denormalization, not an oversight — contrast with SocialLink/Skill/etc., which genuinely need independent row-level CRUD and thus get real tables.

### 6.14 ContactMessage
| Column | Type | Notes |
| --- | --- | --- |
| emailStatus | EmailDeliveryStatus | Tracks whether the owner-notification email succeeded independently of whether the message itself was saved (Architecture.md §9 failure handling) |
| ipAddress | String? | Stored for rate-limiting/abuse investigation; not displayed prominently in the UI (privacy-conscious), but available to the owner if needed |

No deletedAt: messages are either kept or hard-deleted by the owner — no versioning/recovery requirement for correspondence.

### 6.15 ContentRevision (polymorphic)
| Column | Type | Notes |
| --- | --- | --- |
| entityType | RevisionEntityType | PROJECT \| BLOG_POST |
| entityId | String | Not a DB-level FK (polymorphic associations can't have a single FK target in a relational schema) — integrity enforced at the service layer: a revision is only ever written immediately before a verified update to an existing row |
| snapshot | Json | Full serialized state of the row before the update that triggered this revision |

Index: (entityType, entityId, createdAt) — supports "give me the last N revisions for this project, newest first" as a single index range scan.

Retention: PRD specifies "last N revisions" — enforced at the service layer (keep latest 20 per entity, prune older ones on each new write) rather than an unbounded table, to control storage growth.

### 6.16 AuditLog
Append-only, no update/delete routes. (adminUserId, createdAt) composite index supports the admin dashboard's "recent activity" query; standalone action index supports filtering the full audit log view by action type.

## 7. Relational Integrity: onDelete Decisions
| Relation | onDelete | Rationale |
| --- | --- | --- |
| RefreshToken.adminUserId → AdminUser | Cascade | No reason for a token to outlive its (sole) owner account |
| AuditLog.adminUserId → AdminUser | Cascade | Same — though in practice the single AdminUser row is never deleted |
| ContentRevision.createdByAdminId → AdminUser | SetNull | Preserve revision history even if the authoring admin record is ever removed/recreated |
| Profile.avatarMediaId/resumeMediaId → Media | SetNull | A deleted image shouldn't block itself from deletion by a hard FK constraint — the profile just loses its avatar reference gracefully (admin sees a visual "no avatar" state and re-uploads) |
| SocialLink.profileId → Profile | Cascade | Links have no meaning without the (singleton) profile |
| Project.coverMediaId → Media | SetNull | Same reasoning as Profile avatar |
| ProjectImage.projectId → Project | Cascade | Gallery entries are meaningless without their parent project |
| ProjectImage.mediaId → Media | Restrict | Deliberately stricter — forces an explicit "remove from gallery" action before the underlying file can be deleted, preventing silent gallery holes |
| ProjectTag.projectId/tagId → Project/Tag | Cascade (both) | Pure join table, rows are meaningless once either side is gone |
| Skill.categoryId → SkillCategory | Cascade | Skills have no independent existence outside a category |
| BlogPost.coverMediaId → Media | SetNull | Same as Project cover |
| BlogPostTag.* | Cascade (both) | Same as ProjectTag |
| Testimonial.avatarMediaId → Media | SetNull | Same pattern |
| SiteSetting.faviconMediaId/ogImageMediaId → Media | SetNull | Same pattern |

## 8. Indexing Strategy Summary
| Index | Table(s) | Query It Serves |
| --- | --- | --- |
| @unique on slug | Project, BlogPost | Detail page lookups (GET /projects/:slug) — O(log n) via B-tree |
| (status, order) composite | Project | Public list queries — avoids separate filter + sort passes |
| (status, publishedAt) composite | BlogPost | Public list queries, chronological |
| (categoryId, order) | Skill | "Skills grouped by category, pre-sorted" |
| (profileId, order) | SocialLink | Ordered social link fetch |
| (entityType, entityId, createdAt) | ContentRevision | "Last N revisions for this entity" |
| (adminUserId, createdAt) | AuditLog | "Recent activity for dashboard" |
| (isRead), (createdAt) | ContactMessage | Inbox filtering/sorting |
| @unique on email | AdminUser | Login lookup |
| @unique on tokenHash | RefreshToken | Refresh validation |

General rule applied: every column used in a WHERE or ORDER BY clause on a hot path (public reads, login, dashboard) has a supporting index; write-heavy tables (AuditLog, ContentRevision) are indexed only on their read-query shape, not over-indexed, to keep insert cost low.

## 9. Migration Workflow
| Environment | Command | When |
| --- | --- | --- |
| Local development | pnpm prisma migrate dev --name <description> | Every schema change during development — generates a new migration file + applies it + regenerates client |
| CI | pnpm prisma migrate deploy --dry-run (validation only) | On every PR, to catch migration drift before merge |
| Production (Render) | pnpm prisma migrate deploy | Runs automatically in the Render start command on every deploy (Architecture.md §21.2 Step 4) — applies any pending migrations against DIRECT_URL before the server starts accepting traffic |
| Schema inspection | pnpm prisma studio | Ad-hoc local data browsing/debugging (never run against production without a tunnel + extreme caution) |

Migration safety rule: destructive migrations (dropping a column/table) are never auto-applied without a manual review step — for a single-owner project, this means always reading the generated SQL in prisma/migrations/<timestamp>_<name>/migration.sql before pushing to main.

## 10. Seed Script
### 10.1 Purpose & Design Rules
| Rule | Reason |
| --- | --- |
| Idempotent (upsert, not create) | Running the seed twice must not create duplicates or error — important since Render may be configured to re-run it, and local dev resets happen often |
| Admin credentials from env vars only | ADMIN_EMAIL / ADMIN_PASSWORD — never hardcoded (authentication_and_security.md §7.4) |
| Password hashed before insert | Uses the same Argon2id utility the login flow uses — never a shortcut/plain insert |
| Seeds real resume content | Per PRD §4, uses Pratik's actual profile/projects/skills/experience/education/certifications as the initial content, not Lorem Ipsum — so the first admin login already shows a complete, realistic site |
| One sample blog post + one sample testimonial, both in DRAFT/hidden state | Demonstrates the feature exists without publishing placeholder content publicly (ties to Design.md A5/A6 — Blog built-but-togglable, Testimonials off by default) |
| No Media rows seeded | Avatar/resume/project images require real files uploaded through the admin UI (Supabase-backed) — seed leaves these fields null, and the admin's first task is uploading them |

### 10.2 apps/api/prisma/seed.ts
```typescript

/**
 * Database seed script.
 *
 * Usage:
 *   ADMIN_EMAIL=... ADMIN_PASSWORD=... pnpm prisma db seed
 *
 * Safe to re-run: every write uses `upsert` keyed on a stable identifier
 * (slug, fixed singleton id, or unique name), so repeated runs converge
 * to the same state rather than duplicating rows.
 */

import { PrismaClient } from "@prisma/client";
import argon2 from "argon2";

const prisma = new PrismaClient();

async function main() {
  console.log("🌱 Seeding database...");

  // ---------------------------------------------------------------------
  // 1. Admin User — credentials MUST come from environment, never hardcoded
  // ---------------------------------------------------------------------
  const adminEmail = process.env.ADMIN_EMAIL;
  const adminPassword = process.env.ADMIN_PASSWORD;

  if (!adminEmail || !adminPassword) {
    throw new Error(
      "ADMIN_EMAIL and ADMIN_PASSWORD must be set in the environment before seeding."
    );
  }
  if (adminPassword.length < 12) {
    throw new Error("ADMIN_PASSWORD must be at least 12 characters.");
  }

  const passwordHash = await argon2.hash(adminPassword, { type: argon2.argon2id });

  await prisma.adminUser.upsert({
    where: { email: adminEmail },
    update: {}, // never overwrite an existing password on re-seed
    create: { email: adminEmail, passwordHash },
  });
  console.log(`✅ Admin user ready: ${adminEmail}`);

  // ---------------------------------------------------------------------
  // 2. Site Settings (singleton)
  // ---------------------------------------------------------------------
  await prisma.siteSetting.upsert({
    where: { id: "site_setting_singleton" },
    update: {},
    create: {
      id: "site_setting_singleton",
      siteTitle: "Pratik Kolambkar",
      tagline: "Backend-Leaning Full-Stack Engineer",
      accentColor: "#A3FF4D",
      defaultTheme: "DARK",
      sectionVisibility: { blog: true, testimonials: false },
      sectionOrder: ["hero", "projects", "about", "skills", "experience", "blog", "contact"],
      navLinks: [
        { label: "About", href: "/about", order: 0 },
        { label: "Projects", href: "/projects", order: 1000 },
        { label: "Blog", href: "/blog", order: 2000 },
        { label: "Contact", href: "/contact", order: 3000 },
      ],
      seoDefaults: {
        metaTitleSuffix: " | Pratik Kolambkar",
        metaDescription:
          "Portfolio of Pratik Kolambkar — Computer Engineering undergrad and backend-leaning full-stack engineer.",
        ogImageUrl: "",
      },
      footerText: "© " + new Date().getFullYear() + " Pratik Kolambkar. All rights reserved.",
    },
  });
  console.log("✅ Site settings seeded");

  // ---------------------------------------------------------------------
  // 3. Profile (singleton) + Social Links
  // ---------------------------------------------------------------------
  await prisma.profile.upsert({
    where: { id: "profile_singleton" },
    update: {},
    create: {
      id: "profile_singleton",
      fullName: "Pratik Kolambkar",
      headline: "Computer Engineering Undergrad · Backend & Full-Stack Software Engineer",
      shortBio:
        "I build multi-tenant APIs and ML-powered services with React, NestJS, FastAPI, and PostgreSQL. AI-assisted backend/full-stack engineer.",
      longBio:
        "<p>Computer Engineering undergrad with two internships building multi-tenant APIs and ML-powered services. I care about clean, maintainable backend architecture, practical security, and shipping things that actually work under real constraints — not just in a demo.</p>",
      location: "Quepem, Goa, India",
      email: "kolambkarpratik05@gmail.com",
      phone: "+91 77198 72030", // admin-only, never exposed publicly
      availability: "OPEN_TO_WORK",
    },
  });

  const socialLinks: Array<{ platform: "GITHUB" | "LINKEDIN"; url: string; order: number }> = [
    { platform: "GITHUB", url: "https://github.com/REPLACE_ME", order: 0 },
    { platform: "LINKEDIN", url: "https://linkedin.com/in/REPLACE_ME", order: 1000 },
  ];
  for (const link of socialLinks) {
    const existing = await prisma.socialLink.findFirst({
      where: { profileId: "profile_singleton", platform: link.platform },
    });
    if (!existing) {
      await prisma.socialLink.create({
        data: { profileId: "profile_singleton", ...link },
      });
    }
  }
  console.log("✅ Profile + social links seeded (⚠️ update placeholder GitHub/LinkedIn URLs)");

  // ---------------------------------------------------------------------
  // 4. Tags (shared vocabulary for Projects + Blog)
  // ---------------------------------------------------------------------
  const tagNames = [
    "FastAPI", "Python", "React", "Tailwind CSS", "PostgreSQL", "ONNX Runtime",
    "DistilBERT", "Arduino", "Embedded C++", "PHP", "MySQL", "NestJS", "Prisma",
    "React Native", "TypeScript", "Node.js", "Machine Learning",
  ];
  const tagMap = new Map<string, string>(); // name -> id
  for (const name of tagNames) {
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
    const tag = await prisma.tag.upsert({
      where: { slug },
      update: {},
      create: { name, slug },
    });
    tagMap.set(name, tag.id);
  }
  console.log(`✅ ${tagNames.length} tags seeded`);

  // ---------------------------------------------------------------------
  // 5. Projects
  // ---------------------------------------------------------------------
  const projects = [
    {
      slug: "deskwise",
      title: "Deskwise",
      summary:
        "A privacy-first ticketing platform with multi-role RBAC and quantized ML models for fast, low-cost inference.",
      approach:
        "<p>Built with FastAPI and React, Deskwise implements deterministic ticket routing and SLA monitoring. Three DistilBERT models were quantized to INT8 ONNX format, reducing model size by 75% and inference latency by 30%, enabling fast CPU-only inference without GPU costs.</p>",
      stack: "FastAPI, Python, React.js, Tailwind CSS, PostgreSQL, ONNX Runtime, DistilBERT",
      liveUrl: "",
      githubUrl: "",
      featured: true,
      status: "PUBLISHED" as const,
      order: 0,
      tags: ["FastAPI", "Python", "React", "Tailwind CSS", "PostgreSQL", "ONNX Runtime", "DistilBERT"],
    },
    {
      slug: "iot-personal-safety-device",
      title: "IoT-Based Personal Safety Device",
      summary:
        "An Arduino-based safety device with real-time GPS tracking and emergency SMS alerts, field-tested for reliability.",
      approach:
        "<p>Built on an Arduino Nano with a SIM800L GSM module and NEO-6M GPS module. The firmware was optimized for power efficiency and validated through real-world field testing to ensure reliable emergency alerting.</p>",
      stack: "Arduino Nano, Embedded C/C++, SIM800L (GSM), NEO-6M (GPS)",
      liveUrl: "",
      githubUrl: "",
      featured: true,
      status: "PUBLISHED" as const,
      order: 1000,
      tags: ["Arduino", "Embedded C++"],
    },
    {
      slug: "rideeasy",
      title: "RideEasy",
      summary:
        "A PHP/MySQL vehicle-booking platform with inventory workflows, an admin dashboard, and session-based RBAC.",
      approach:
        "<p>RideEasy handles end-to-end vehicle booking with inventory management, a dedicated admin dashboard, and role-based access control built on PHP sessions.</p>",
      stack: "HTML, CSS, JavaScript, PHP, MySQL",
      liveUrl: "",
      githubUrl: "",
      featured: false,
      status: "PUBLISHED" as const,
      order: 2000,
      tags: ["PHP", "MySQL"],
    },
  ];

  for (const p of projects) {
    const { tags, ...projectData } = p;
    const project = await prisma.project.upsert({
      where: { slug: p.slug },
      update: {},
      create: projectData,
    });
    for (const tagName of tags) {
      const tagId = tagMap.get(tagName);
      if (!tagId) continue;
      await prisma.projectTag.upsert({
        where: { projectId_tagId: { projectId: project.id, tagId } },
        update: {},
        create: { projectId: project.id, tagId },
      });
    }
  }
  console.log(`✅ ${projects.length} projects seeded`);

  // ---------------------------------------------------------------------
  // 6. Skill Categories + Skills
  // ---------------------------------------------------------------------
  const skillData: Record<string, string[]> = {
    Frontend: ["React.js", "TypeScript", "Tailwind CSS", "React Native"],
    Backend: ["Node.js", "NestJS", "Express.js", "FastAPI", "PHP"],
    Languages: ["C", "C++", "Python", "JavaScript"],
    Databases: ["PostgreSQL", "MySQL", "Supabase"],
    Concepts: ["DSA", "OOP", "DBMS", "RBAC", "System Design Basics", "Unit Testing"],
    "AI/ML": ["DistilBERT", "ONNX Runtime", "Quantization"],
    Tools: ["Git", "GitHub", "VS Code", "Postman", "Sentry", "Docker"],
  };

  let categoryOrder = 0;
  for (const [categoryName, skills] of Object.entries(skillData)) {
    let category = await prisma.skillCategory.findFirst({ where: { name: categoryName } });
    if (!category) {
      category = await prisma.skillCategory.create({
        data: { name: categoryName, order: categoryOrder },
      });
    }
    let skillOrder = 0;
    for (const skillName of skills) {
      const existing = await prisma.skill.findFirst({
        where: { categoryId: category.id, name: skillName },
      });
      if (!existing) {
        await prisma.skill.create({
          data: { categoryId: category.id, name: skillName, order: skillOrder },
        });
      }
      skillOrder += 1000;
    }
    categoryOrder += 1000;
  }
  console.log("✅ Skill categories + skills seeded");

  // ---------------------------------------------------------------------
  // 7. Experience
  // ---------------------------------------------------------------------
  const experiences = [
    {
      organization: "S3C Labs",
      role: "Software Engineering Intern",
      startDate: new Date("2026-02-01"),
      endDate: null,
      isCurrent: true,
      bullets: [
        "Engineered a multi-tenant ERP backend (NestJS, Prisma, PostgreSQL) with tenant isolation, CASL RBAC, and dual-token auth.",
        "Built an idempotent grading engine to prevent duplicate/conflicting grade submissions.",
        "Built an offline-first React Native (TypeScript) fuel-tracking app with resilient sync, eliminating duplicate telemetry.",
      ],
      order: 0,
    },
    {
      organization: "Persistent Systems",
      role: "Software Engineering Intern",
      startDate: new Date("2026-08-01"),
      endDate: new Date("2026-10-31"),
      isCurrent: false,
      bullets: [
        "Designed and developed backend services, role-based access control, and automated SLA workflows.",
        "Built the React frontend for the internal tooling platform.",
        "Optimized AI models for fast, low-cost CPU inference.",
        "Worked on privacy and security features for the platform.",
      ],
      order: 1000,
    },
  ];
  for (const exp of experiences) {
    const existing = await prisma.experience.findFirst({
      where: { organization: exp.organization, role: exp.role },
    });
    if (!existing) await prisma.experience.create({ data: exp });
  }
  console.log("✅ Experience seeded");

  // ---------------------------------------------------------------------
  // 8. Education
  // ---------------------------------------------------------------------
  const education = [
    {
      institution: "Shree Rayeshwar Institute of Engineering and Information Technology, Shiroda, Goa",
      degree: "B.E. Computer Engineering",
      startYear: 2023,
      endYear: 2027,
      detail: "CGPA: 8.52/10",
      order: 0,
    },
    {
      institution: "Rosary Higher Secondary School, Navelim, Goa",
      degree: "HSSC",
      startYear: 2021,
      endYear: 2023,
      detail: "70%",
      order: 1000,
    },
    {
      institution: "Our Lady Mother of the Poor High School, Tilamol, Goa",
      degree: "SSC",
      startYear: 2019,
      endYear: 2021,
      detail: "78%",
      order: 2000,
    },
  ];
  for (const edu of education) {
    const existing = await prisma.education.findFirst({
      where: { institution: edu.institution, degree: edu.degree },
    });
    if (!existing) await prisma.education.create({ data: edu });
  }
  console.log("✅ Education seeded");

  // ---------------------------------------------------------------------
  // 9. Certifications
  // ---------------------------------------------------------------------
  const certifications = [
    {
      name: "Software Engineering Virtual Experience",
      issuer: "JPMorgan Chase (Forage)",
      year: 2026,
      detail: "Kafka, H2 and REST API backend simulation.",
      order: 0,
    },
    {
      name: "AI & Workflow Automation",
      issuer: "Simplilearn SkillUp",
      year: 2026,
      detail: "AI agents and n8n API automation.",
      order: 1000,
    },
  ];
  for (const cert of certifications) {
    const existing = await prisma.certification.findFirst({
      where: { name: cert.name, issuer: cert.issuer },
    });
    if (!existing) await prisma.certification.create({ data: cert });
  }
  console.log("✅ Certifications seeded");

  // ---------------------------------------------------------------------
  // 10. Sample Blog Post (DRAFT — demonstrates the feature without
  //     publishing placeholder content publicly)
  // ---------------------------------------------------------------------
  await prisma.blogPost.upsert({
    where: { slug: "welcome-to-my-blog" },
    update: {},
    create: {
      slug: "welcome-to-my-blog",
      title: "Welcome to My Blog",
      excerpt: "An introduction to what I'll be writing about here.",
      contentJson: {
        type: "doc",
        content: [
          {
            type: "paragraph",
            content: [{ type: "text", text: "This is a sample draft post. Edit or publish it from the admin dashboard." }],
          },
        ],
      },
      status: "DRAFT",
      readingTimeMinutes: 1,
    },
  });
  console.log("✅ Sample draft blog post seeded");

  // ---------------------------------------------------------------------
  // 11. Sample Testimonial (DRAFT — feature toggled off by default)
  // ---------------------------------------------------------------------
  await prisma.testimonial.upsert({
    where: { id: "sample_testimonial" },
    update: {},
    create: {
      id: "sample_testimonial",
      authorName: "Sample Reviewer",
      authorRole: "Engineering Manager",
      quote: "Replace this with a real testimonial, or delete it from the admin dashboard.",
      status: "DRAFT",
      order: 0,
    },
  });
  console.log("✅ Sample draft testimonial seeded");

  console.log("🌱 Seeding complete.");
}

main()
  .catch((err) => {
    console.error("❌ Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
```

### 10.3 package.json Seed Registration
```json

{
  "prisma": {
    "seed": "ts-node --transpile-only prisma/seed.ts"
  }
}
```

### 10.4 Post-Seed Manual Checklist (owner action required)
| # | Task | Why Not Automated |
| --- | --- | --- |
| 1 | Replace placeholder GitHub/LinkedIn URLs | Real handles weren't provided at seed-authoring time (PRD §18 Assumption A2) |
| 2 | Upload avatar photo via Admin → Profile | Binary files aren't seeded (§10.1 rule) |
| 3 | Upload resume PDF via Admin → Resume Manager | Same reason |
| 4 | Upload project cover images/galleries | Same reason |
| 5 | Review and correct 2026 dates on Experience/Certifications if they were typos (PRD Assumption A1) | Seed preserves resume data exactly as given, doesn't "correct" assumed typos |
| 6 | Decide whether to publish or delete the sample blog post/testimonial | Seeded as drafts intentionally, left as an owner decision |

## 11. Query Pattern Examples (Service-Layer Conventions)
### 11.1 Public "Draft Protection" Helper
```typescript

// apps/api/src/lib/publicWhere.ts
/**
 * Ensures every public-facing query enforces the same two filters,
 * rather than relying on each route author to remember both conditions
 * independently (Architecture.md §12 "draft leak" failure mode).
 */
export const publicProjectWhere = { status: "PUBLISHED" as const, deletedAt: null };
export const publicBlogPostWhere = { status: "PUBLISHED" as const, deletedAt: null };
export const publicTestimonialWhere = { status: "PUBLISHED" as const, deletedAt: null };
```

### 11.2 Composite Index Utilization Example
```typescript

// Leverages the (status, order) composite index — single index scan,
// no separate filter + sort steps. O(log n + k) where k = page size.
await prisma.project.findMany({
  where: publicProjectWhere,
  orderBy: { order: "asc" },
  skip: (page - 1) * pageSize,
  take: pageSize,
});
```

## 12. Summary & Next Step
Built in this phase: Database.md — the complete database design: 19 Prisma models (including the BlogPostTag join table identified during design) with every column, type, and constraint specified; 7 enums; a full ERD; a table-by-table reference documenting the purpose and rationale of every field; a complete onDelete decision table for all 14 foreign-key relations; an indexing strategy mapped directly to real query patterns; the migration workflow for local/CI/production; and a complete, idempotent, production-ready seed script populating the database with Pratik's real resume content (profile, 3 projects, 7 skill categories, 2 experience entries, 3 education entries, 2 certifications) plus a draft sample blog post and testimonial.

Files created:

Database.md (this file)
Contains the full source for apps/api/prisma/schema.prisma and apps/api/prisma/seed.ts, ready to be copied into the repository in Phase 2
How to run and test this phase:

```bash

cd apps/api
pnpm install
# Point DATABASE_URL and DIRECT_URL (Neon) in apps/api/.env
pnpm prisma migrate dev --name init
ADMIN_EMAIL="kolambkarpratik05@gmail.com" ADMIN_PASSWORD="<strong-password>" pnpm prisma db seed
pnpm prisma studio   # visually confirm all tables populated as expected
```

Verify: AdminUser has 1 row with a hashed password; Project has 3 rows with correct tags attached; SkillCategory/Skill reflect the 7 categories; re-running the seed command produces no duplicates (idempotency check).
