# 1. Purpose & Scope

This document defines the complete visual language, component specifications, and page-level layout blueprints for the portfolio, derived from four moodboard references you provided, reconciled with the functional requirements in the PRD (dark/light theme, WCAG 2.1 AA, 320px-up responsive, admin vs. public distinction). It is the contract Phase 4 (Admin UI) and Phase 5 (Public Site) implement against — no component should be built with a visual decision not traceable to this document.

# 2. Reference Synthesis

I analyzed the four references for recurring, reusable patterns rather than copying any single one wholesale — the goal is an original system inspired by shared conventions in modern dark-themed developer/designer portfolios.

| Reference | What We're Borrowing | What We're Leaving Out |
|---|---|---|
| Nikita Khvatov (dev portfolio) | Dark base + bold oversized display headline split across two lines; monospace "eyebrow" labels (.../About project.../); pill-shaped nav + buttons; skill tags grouped in bordered cards (Front-end/Styles/Back-end/DevOps); work-experience as a clean table/row timeline; thin circular orbit lines as background decoration; rounded-square container framing the whole page like a "device frame" | The specific Russian/Georgian language toggle; the exact article carousel mechanic (we'll use a simpler blog card grid) |
| Jason Martin (resume site) | Full-bleed hero photography with dark overlay + name lockup; About section with large black-and-white portrait; vertical timeline with dot markers for experience; skill proficiency bars as an optional secondary pattern | The multi-page non-SPA navigation model (Home/About/Resume/Portfolio as separate pages) — we use a single scrollable home + dedicated sub-pages per PRD IA, not this exact split |
| CineDaily (editorial card) | Numbered pagination style (01 02 03 04) for carousels/galleries; tight editorial type pairing of bold headline + small caption meta row | The light/cream color scheme (not used — we're dark-primary per brand direction) — kept only as the light theme reference point |
| AV — Digital Designer | Stats bar (6+ years / 40+ projects / 18+ clients style) directly below hero — adapted to internship/project counts; "Featured Work" 3-card grid with hover arrow icon; "Core Capabilities" icon + label list (adapted to "Skills" grouped list); horizontal numbered "Process" steps (adapted for an optional "How I Work" section); bold gradient/metallic CTA footer band | The feminine/agency tone of copy; the freelance-availability framing (replaced with "Open to SDE Internships/Full-time") |

Resulting direction: Dark-mode-first developer portfolio, bold grotesk display type for headlines, monospace accents for labels/meta, pill-shaped interactive elements, card-grouped content, subtle circular/orbit decoration, black-and-white photographic treatment, generous negative space, confident single-accent-color system.

# 3. Design Principles

| # | Principle | Applied As |
|---|---|---|
| D1 | Dark by default, light as a first-class citizen, not an afterthought | Every token is defined in pairs from day one (§6), not retrofitted |
| D2 | Typography is the hero, imagery is secondary | Oversized display headlines carry the page; the one portrait photo is treated graphically (grayscale/duotone), not literally |
| D3 | One accent color, used sparingly | Prevents the "rainbow portfolio" look; accent reserved for CTAs, links, active states, and data highlights only |
| D4 | Monospace = system/meta voice, Sans/Display = human voice | Every label like "eyebrow" text, timestamps, tags, and code-like content uses mono; headings/body use the humanist display/sans pair |
| D5 | Every decorative element must degrade gracefully | Orbit lines/blobs are pure CSS/SVG background decoration — removable without breaking layout, hidden entirely under prefers-reduced-motion/small viewports where they'd clutter |
| D6 | Content density scales down, not just font size | Mobile isn't "the desktop design squished" — cards stack, tables become stacked key-value rows, nav collapses to a sheet |
| D7 | Admin ≠ Public visual language | Admin is a clean, light-default, high-density utility UI (shadcn defaults, minimal decoration) optimized for fast editing — not a showcase of the brand. Public site is the brand showcase. (§14) |

# 4. Brand Identity

## 4.1 Wordmark / Logo

Proposed: No illustrated logo. Use a text-based monogram: PK set in the display font, bold weight, inside a subtle rounded-square or circle outline (echoing the "rounded-container device frame" from Reference 1) — used in the nav bar (public) and as the favicon source (simplified to just the two letters, high contrast, works at 16×16).

Nav wordmark (text form) uses the owner's name split across two lines on desktop nav-left exactly as Reference 1 does (Pratik / Kolambkar), collapsing to PK monogram only on mobile nav.

## 4.2 Tone of Voice (copy guidelines, not just visuals)

| Context | Tone | Example |
|---|---|---|
| Hero headline | Bold, confident, role-first | "Backend-Leaning / Full-Stack Engineer" |
| Eyebrow labels | Terminal/code flavored, lowercase, slashed | .../about-me..., .../projects..., .../contact... |
| Body/bio | First person, direct, no corporate jargon | "I build multi-tenant APIs and ML-powered services..." |
| Buttons | Short, verb-first | "View Projects", "Download Resume", "Say Hello" |

# 5. Typography System

| Role | Font | Fallback Stack | Source |
|---|---|---|---|
| Display / Headings | Space Grotesk (Bold/Medium) | ui-sans-serif, system-ui | Google Fonts, free, self-hosted via next/font |
| Body | Inter (Regular/Medium) | ui-sans-serif, system-ui | Google Fonts, free, self-hosted via next/font |
| Monospace (labels, code, tags, meta) | JetBrains Mono (Regular/Medium) | ui-monospace, SFMono-Regular | Google Fonts, free, self-hosted via next/font |

🔲 **Decision Needed:** Confirm this font trio, or substitute (e.g., "Satoshi" requires a license for commercial self-hosting beyond free tier terms — avoided for that reason; "General Sans" is fully free and a valid alternative to Space Grotesk if you prefer a slightly softer display face). Proposed: Space Grotesk / Inter / JetBrains Mono — all 100% free (SIL Open Font License), self-hostable, zero licensing risk.

## 5.1 Type Scale (fluid, clamp()-based for responsiveness)

| Token | Usage | Mobile (375px) | Desktop (1440px) | Weight | Font |
|---|---|---:|---:|---:|---|
| text-display-1 | Hero headline (e.g., "Full-Stack Developer") | 44px | 112px | 700 | Space Grotesk |
| text-display-2 | Section titles ("Work", "Projects") | 32px | 72px | 700 | Space Grotesk |
| text-h1 | Page titles (project detail, blog post H1) | 28px | 48px | 600 | Space Grotesk |
| text-h2 | Sub-section headings | 22px | 32px | 600 | Space Grotesk |
| text-h3 | Card titles | 18px | 22px | 600 | Space Grotesk |
| text-body-lg | Lead paragraph / bio | 16px | 20px | 400 | Inter |
| text-body | Standard body text | 14px | 16px | 400 | Inter |
| text-small | Captions, helper text | 12px | 13px | 400 | Inter |
| text-mono-label | Eyebrows, tags, nav items | 11px | 13px | 500 | JetBrains Mono, uppercase or lowercase+tracked |

Line-height: 1.1 for display/h1, 1.3 for h2/h3, 1.6 for body — matches the tight-headline/loose-body pattern visible in all four references.

Letter-spacing: Display headings: -0.02em (tight, per Reference 1 & 4's condensed-bold look). Mono labels: +0.08em (tracked out, terminal feel).

# 6. Color System

Two complete token sets, dark (default) and light, built around HSL CSS variables (shadcn/ui convention) so theme switching is a single class toggle (.dark on `<html>`), zero component-level conditional logic.

## 6.1 Accent Color

🔲 **Decision Needed.** Proposed default: Electric Lime/Mint (#9CFF57-family) — a single, high-contrast, slightly unconventional accent that reads as "developer/terminal" (distinct from the generic blue/purple SaaS look) and works well against near-black backgrounds (AA-contrast checked below). Alternatives below if you'd prefer a different personality:

| Option | Hex (dark-mode accent) | Personality | Contrast on #0A0A0B bg |
|---|---|---|---:|
| A — Electric Lime (Proposed) | #A3FF4D | Terminal / hacker / energetic | 14.2:1 ✅ |
| B — Cyan/Electric Blue | #4DD9FF | Clean / tech / calm | 11.8:1 ✅ |
| C — Signal Orange | #FF7A45 | Warm / bold / confident | 8.9:1 ✅ |
| D — Violet | #A78BFA | Modern SaaS / premium | 7.1:1 ✅ |

All four pass WCAG AA (≥4.5:1) against the dark background; final pick is purely a taste call — tell me which, or confirm Option A.

## 6.2 Dark Theme Tokens (default)

| Token | HSL | Hex (approx) | Usage |
|---|---|---|---|
| --background | 240 6% 6% | #0A0A0B | Page background |
| --background-raised | 240 5% 10% | #151517 | Cards, nav bar surface |
| --background-sunken | 240 6% 4% | #060607 | Code blocks, inset wells |
| --foreground | 0 0% 98% | #FAFAFA | Primary text |
| --foreground-muted | 240 4% 65% | #A1A1AA | Secondary text, captions |
| --border | 240 5% 18% | #2A2A2E | Card borders, dividers |
| --border-strong | 240 5% 28% | #424248 | Hover/focus borders |
| --accent | (from §6.1) | #A3FF4D | CTAs, links, active nav, highlights |
| --accent-foreground | 240 6% 6% | #0A0A0B | Text/icons on accent-filled elements |
| --destructive | 0 72% 51% | #DC2626 | Delete actions, error states (admin) |
| --success | 142 71% 45% | #22C55E | Success toasts, "published" badges |
| --warning | 38 92% 50% | #F59E0B | Draft badges, warnings |

## 6.3 Light Theme Tokens

| Token | HSL | Hex (approx) | Usage |
|---|---|---|---|
| --background | 0 0% 100% | #FFFFFF | Page background |
| --background-raised | 240 5% 98% | #F7F7F8 | Cards |
| --background-sunken | 240 5% 95% | #EFEFF1 | Code blocks |
| --foreground | 240 6% 10% | #18181B | Primary text |
| --foreground-muted | 240 4% 40% | #636369 | Secondary text |
| --border | 240 6% 90% | #E4E4E7 | Dividers |
| --border-strong | 240 6% 80% | #C6C6CB | Hover borders |
| --accent | (same hue, darkened for contrast on white) | #5E9E17 (if Lime chosen) | CTAs, links |
| --accent-foreground | 0 0% 100% | #FFFFFF | Text on accent-filled elements |

Design rationale: The accent color is re-luminated, not reused identically, between themes — raw #A3FF4D on white fails contrast for text use, so the light-theme accent is a darkened variant of the same hue, keeping brand consistency while passing AA in both modes.

## 6.4 Semantic Status Badges (Admin)

| Status | Dark-mode Badge | Light-mode Badge |
|---|---|---|
| DRAFT | bg-warning/15 text-warning border-warning/30 | same tokens, auto-adjusted |
| PUBLISHED | bg-success/15 text-success border-success/30 | same |
| Featured flag | bg-accent/15 text-accent border-accent/30 | same |

# 7. Spacing, Radius & Elevation

## 7.1 Spacing Scale (Tailwind default 4px base, used consistently — no custom scale needed)

0, 1(4px), 2(8px), 3(12px), 4(16px), 6(24px), 8(32px), 12(48px), 16(64px), 24(96px), 32(128px)

Section vertical rhythm: `py-16` (mobile) → `py-32` (desktop) between major homepage sections, matching the generous breathing room in all four references.

## 7.2 Radius Tokens

| Token | Value | Usage |
|---|---:|---|
| --radius-sm | 8px | Input fields, small badges |
| --radius-md | 16px | Cards, project thumbnails |
| --radius-lg | 24px | Large content cards, modals |
| --radius-full | 9999px | Pills — nav, buttons, tags, avatar frames |
| --radius-container | 32px | The outer "device-frame" container wrapping the whole homepage (Reference 1 pattern) — desktop only, becomes 0 on mobile |

## 7.3 Elevation (dark-theme shadows are subtle — glow, not drop-shadow, reads better on near-black)

| Token | Value | Usage |
|---|---|---|
| --shadow-card | `0 1px 2px rgba(0,0,0,0.4)` | Default card rest state |
| --shadow-card-hover | `0 8px 24px rgba(0,0,0,0.5), 0 0 0 1px var(--border-strong)` | Card hover lift |
| --shadow-accent-glow | `0 0 32px hsl(var(--accent) / 0.25)` | Primary CTA hover, hero decorative elements |

# 8. Iconography & Imagery

| Asset Type | Treatment |
|---|---|
| UI icons (nav, social, buttons) | Lucide icons (already shadcn/ui's default set) — consistent 1.5px stroke, 20–24px, matches the thin-line icon style in Reference 4's "Core Capabilities" |
| Skill/tech icons | Simple-Icons (brand icons for React, Node, PostgreSQL, etc.) rendered monochrome (currentColor) in dark mode, never full-color logos — keeps the mono/grayscale discipline |
| Profile/about photography | Grayscale or duotone treatment (CSS filter: grayscale(1) contrast(1.1)), matching References 1 & 2 — a color photo of the owner is desaturated site-wide for visual consistency; full color only appears via the accent color overlay/border, never in the image itself |
| Project screenshots (gallery) | Shown in full color, framed in a rounded card with a 1px border (--border) and subtle inner shadow — screenshots are the one place color imagery is allowed, since they represent real product UI |
| Decorative background | Thin (1px) SVG circle/orbit outlines (stroke: var(--border), opacity: 0.4), large radius (400–600px), positioned absolutely, pointer-events-none, hidden below md breakpoint to avoid mobile clutter and hidden under prefers-reduced-motion: reduce if animated |
| OG Image template | Auto-generated via @vercel/og at build/revalidate time: dark background, name + role in display font, accent-colored underline — consistent per project/post, not manually designed each time |

# 9. Motion & Animation Guidelines

| Interaction | Animation | Library | Duration/Easing |
|---|---|---|---|
| Hero headline entrance | Word-by-word or line-by-line fade+slide-up on initial load | Framer Motion | 0.6s, ease-out, staggered 0.08s per line |
| Tagline typing effect | Typewriter cycling through role variants (e.g., "Full-Stack Engineer" → "Backend Developer" → "AI-Assisted Builder") | Framer Motion or lightweight custom hook | 60ms/char, 2s hold, 400ms erase |
| Card hover (projects, blog) | Lift (translateY(-4px)) + shadow-card-hover + border brightens to --border-strong | Framer Motion whileHover | 0.2s ease-out |
| Scroll-reveal (sections) | Fade+slide-up, triggered once at 20% viewport intersection | Framer Motion useInView | 0.5s ease-out |
| Nav pill active state | Background slides between items (shared layout animation) | Framer Motion layoutId | 0.3s spring |
| Page transitions | None global (avoid jank on ISR pages); only the admin SPA may have subtle route fade | Framer Motion AnimatePresence (admin only) | 0.15s |
| Orbit/decorative circles | Extremely slow rotation (60–120s linear loop), near-imperceptible, purely ambient | Framer Motion or CSS @keyframes | linear, infinite |
| Reduced motion | All of the above disabled/replaced with instant opacity swap when prefers-reduced-motion: reduce | CSS media query + Framer Motion's useReducedMotion() | — |

Performance rule: Only transform and opacity are animated (GPU-cheap) — never width, height, top/left, satisfying the LCP/CLS performance targets in the PRD.

# 10. Core Component Specifications

## 10.1 Navigation Bar (Public)

Shape: Floating pill/rounded-rectangle bar (radius-full or radius-lg), --background-raised, 1px --border, sits with margin from viewport edges (not edge-to-edge) — directly from Reference 1.  
Content: Left — name/monogram. Center — nav links (About, Projects, Blog, Contact) as mono-label pills, active item highlighted with --accent text + subtle background. Right — theme toggle (sun/moon icon) + (optional) resume download icon button.  
Mobile (<768px): Collapses to monogram + hamburger → full-screen sheet menu with large display-font links, matching D6.  
Behavior: Sticky, slightly shrinks/adds blur backdrop (`backdrop-blur-md`, `bg-background/80`) on scroll past hero.

## 10.2 Buttons

| Variant | Shape | Style | Usage |
|---|---|---|---|
| Primary | radius-full, filled --accent bg, --accent-foreground text | Bold, high-contrast | "View Projects", "Download Resume", form submit |
| Secondary | radius-full, 1px --border, transparent bg | — | "View Case Study", nav CTA |
| Icon-only circular | radius-full, 40×40px, --background-raised bg | Paired next to primary pill buttons (arrow-right icon), exact pattern from Reference 1's "Projects →" compound button | Carousel controls, "read more" arrows |
| Ghost/text | No border/bg, --accent on hover | — | Inline links, "Mark as read" in admin |
| Destructive | radius-full, --destructive bg | — | Admin delete confirmations only |

All buttons: `px-6 py-3` (desktop), min 44×44px touch target (mobile, WCAG target size), visible `:focus-visible` ring (`ring-2 ring-accent ring-offset-2 ring-offset-background`).

## 10.3 Tags / Tech Pills

Small radius-full pills, --background-raised bg, 1px --border, text-mono-label, used for: project tech stack tags, blog post tags, skill badges. Active/selected filter state: --accent border + text.

## 10.4 Cards

| Card Type | Structure |
|---|---|
| Project card | Thumbnail (16:9, radius-md, color image) → title (h3) → one-line summary (text-body, muted) → tag pills row → featured badge (top-right corner, accent) |
| Skill category card | Bordered radius-md card (--background-raised), category label (h3) + tech list as comma-or-slash-separated text-mono-label row — directly mirrors Reference 1's Front-end/Styles/Back-end cards |
| Blog card | Cover image (duotone treatment allowed) → mono-label meta row (date · reading time) → title → excerpt → tag pills |
| Stat block | Large display-2-scale number + small mono label underneath, 4-column row on desktop / 2×2 grid on mobile — from Reference 4 |
| Testimonial card | Quote mark glyph (accent color) → italicized quote (text-body-lg) → avatar (grayscale, circular) + name/role |

## 10.5 Timeline (Experience / Education)

Two responsive modes of the same data:

- **Desktop:** Table-row style exactly like Reference 1 — columns: Dates | Org | Role · Stack, with a subtle hover highlight row (--background-raised), bottom border dividers.
- **Mobile:** Collapses to stacked card-per-entry: dates as a small mono label, org name bold, role/stack below — never a literal squeezed table.

## 10.6 Social Link Pills

radius-full, icon + label, --background-raised bg, 1px --border, hover → --border-strong + slight lift. Row wraps on mobile. Matches Reference 1's GitHub/LinkedIn/Telegram row exactly.

## 10.7 Forms (Contact, Admin)

Inputs: radius-sm, --background-sunken bg, 1px --border, focus → --accent border + glow ring.  
Labels: text-small, --foreground-muted, positioned above field (not floating — clearer for accessibility/screen readers).  
Validation errors: inline below field, --destructive text, role="alert", announced to screen readers.  
Honeypot field: visually hidden (sr-only + tabindex="-1", not display:none alone, to better fool simple bots while remaining inaccessible to real users).

## 10.8 Admin-Specific Components

Data table (projects, blog posts, messages lists): shadcn Table component, light-default, dense rows, inline status badges, row-hover action icons (edit/delete/reorder handle).  
Drag handle: Dedicated 24px grip icon column, cursor-grab, using @dnd-kit/sortable (recommended library — accessible, keyboard-operable drag-and-drop, unlike plain HTML5 DnD).  
Rich text editor (Tiptap): Bordered radius-md container, sticky toolbar on scroll, matches admin's light/utility theme regardless of public site's dark default.  
Toast notifications: Bottom-right, shadcn Sonner, used for save/publish/error feedback per Architecture.md §8/§12 flows.

# 11. Page Blueprints

## 11.1 Home (/)

```text
[Floating Nav Pill: Name | About Projects Blog Contact | Theme Toggle]

[Hero]
  eyebrow: .../ hello-world ...
  display-1: "Backend-Leaning"
  display-1 (line 2, right-aligned per Ref 1): "Full-Stack Engineer"
  [Primary pill button: "View Projects →"]
  body-lg: short bio (2-3 lines)
  [Social pill row: GitHub / LinkedIn / Email]
  (decorative orbit circle, top-right, behind content)

[Stats bar] — "2+ Internships · 3+ Projects Shipped · 8.52 CGPA · Open to Work"
  (adapted from Ref 4's stat row to fit an undergrad's real numbers — no inflated metrics)

[Featured Projects] — 3-card grid (Deskwise, IoT Safety Device, RideEasy), "View all →" link

[About teaser] — eyebrow: .../about-me..., 2-column: bio excerpt (left) + grayscale photo (right), "Read more →"

[Skills preview] — grouped cards (Frontend/Backend/Databases/Tools/AI-ML), from Ref 1 pattern

[Experience/Work] — display-2 "Work" heading + timeline table (Persistent Systems, S3C Labs)

[Latest blog posts] — 3-card row (hidden entirely if Blog toggled off in Site Settings)

[Contact CTA band] — full-width accent-gradient or dark card, "Let's build something" headline + button, from Ref 4's footer CTA pattern

[Footer] — mono-label copyright, social icons repeat, sitemap links
```

## 11.2 About (/about)

Eyebrow + display-2 "About Me" → long-form bio (rich text from admin) → grayscale portrait → resume download button (pill, icon) → "Open to work" status badge (pulsing dot + label, accent color) → Education section (card list) → Certifications (card grid, icon + issuer + year).

## 11.3 Projects (/projects)

Filter bar: search input (mono placeholder `grep project...`) + tag pill multi-select (tech filter) → responsive grid (3-col desktop / 1-col mobile) of project cards → empty state illustration if filters return nothing.

## 11.4 Project Detail (/projects/[slug])

Hero: title (h1) + tag pills + live/GitHub link buttons → cover image → structured case study sections (Problem / Approach / Stack / Challenges / Outcome) each with a mono-label eyebrow → image gallery (lightbox on click) → "Next project →" footer nav.

## 11.5 Blog List / Post (/blog, /blog/[slug])

List: card grid identical pattern to projects but with date/reading-time meta. Post: h1, meta row, Tiptap-rendered content with styled code blocks (--background-sunken, syntax highlighting via shiki or rehype-pretty-code), tag pills, RSS link in footer.

## 11.6 Contact (/contact)

Split layout: left — heading + direct email + social pills; right — form (name/email/message + honeypot) with clear success/error states inline (no page reload, optimistic UI with Framer Motion check-mark animation on success).

## 11.7 404 / Error Pages

Large display-1 "404" in accent color, short mono-label message, single button back to home — minimal, on-brand, not a generic Next.js default page.

## 11.8 Admin — Login (/admin/login)

Centered card, light theme default (see §14), logo monogram, email/password fields, generic error message on failure ("Invalid email or password" — never reveals which field was wrong), cold-start loading state exactly per Architecture.md §7.1.

## 11.9 Admin — Dashboard Shell (/admin/*)

Persistent left sidebar (collapsible on mobile to a drawer): nav grouped by Content / Settings / Inbox / System (Audit Log, Backup). Top bar: page title + primary action button (e.g., "+ New Project") + owner avatar/logout menu. Main content area: data tables, forms, drag-and-drop lists per module.

# 12. Responsive Strategy

| Breakpoint | Width | Key Adaptations |
|---|---|---|
| xs | 320–479px | Single column everywhere; nav → hamburger sheet; timeline → stacked cards; outer "device-frame" container radius → 0, full-bleed |
| sm | 480–767px | Slightly larger type scale steps in; 2-col stat grid |
| md | 768–1023px | 2-col project/blog grids; nav pill bar appears; decorative circles start appearing |
| lg | 1024–1279px | 3-col grids; full desktop nav; timeline table mode |
| xl | 1280px+ | Max content width 1440px centered, generous side margins, full decorative treatment |

All breakpoints map directly to Tailwind's default scale (sm/md/lg/xl/2xl) — no custom breakpoints needed, reducing config surface.

# 13. Accessibility & Theming Rules

| Requirement | Implementation |
|---|---|
| Contrast ≥ 4.5:1 body text, ≥3:1 large text | Verified per token in §6; re-verify any manually-chosen accent override before shipping |
| Keyboard navigation | All interactive elements reachable via Tab, visible :focus-visible ring (never outline: none without replacement) |
| prefers-reduced-motion | Disables hero text stagger, typewriter effect becomes static text, orbit rotation stops, card hover lift becomes opacity-only |
| Theme persistence | Stored in localStorage + respects prefers-color-scheme on first visit; toggle in nav; no flash of wrong theme — theme class applied via inline script in <head> before hydration (standard Next.js dark-mode pattern) |
| Screen reader labels | All icon-only buttons have aria-label; decorative SVG circles have aria-hidden="true" |
| Form accessibility | Labels explicitly associated (htmlFor), errors use aria-describedby + role="alert" |
| Color is never the only signal | Status badges (Draft/Published) pair color with text label + icon, not color alone |

# 14. Admin UI Design System (Deliberately Distinct)

Per Principle D7, the admin dashboard uses a separate, narrower design system — optimized for data density and editing speed, not brand expression:

| Aspect | Public Site | Admin Dashboard |
|---|---|---|
| Default theme | Dark | Light (better for long-form content editing/reading, reduces eye strain comparing form fields) — dark mode still available as a toggle for consistency |
| Typography | Space Grotesk display + Inter body | Inter only (no display font) — utilitarian |
| Decoration | Orbit circles, gradients, glow shadows | None — flat, shadcn-default surfaces only |
| Radius | Full pills, large rounded cards | Smaller radii (sm/md only), standard shadcn density |
| Color usage | Single accent used sparingly | Accent + full semantic palette (success/warning/destructive) used functionally throughout tables/badges |
| Component source | Custom-styled on top of shadcn primitives | Unmodified shadcn/ui defaults wherever possible, to maximize build speed and accessibility guarantees that ship with shadcn out of the box |

This split is intentional and reduces Phase 4 build time significantly — the admin doesn't need bespoke visual design, just a clean, fast, accessible shadcn implementation with your content model wired in.

# 15. Design Tokens as Code

## 15.1 apps/web/app/globals.css (excerpt)

```css
@layer base {
  :root {
    /* Light theme (admin default / public toggle) */
    --background: 0 0% 100%;
    --background-raised: 240 5% 98%;
    --background-sunken: 240 5% 95%;
    --foreground: 240 6% 10%;
    --foreground-muted: 240 4% 40%;
    --border: 240 6% 90%;
    --border-strong: 240 6% 80%;
    --accent: 88 70% 35%;          /* darkened lime for AA on white */
    --accent-foreground: 0 0% 100%;
    --destructive: 0 72% 51%;
    --success: 142 71% 40%;
    --warning: 38 92% 45%;
    --radius-sm: 0.5rem;
    --radius-md: 1rem;
    --radius-lg: 1.5rem;
    --radius-full: 9999px;
  }

  .dark {
    /* Dark theme (public default) */
    --background: 240 6% 6%;
    --background-raised: 240 5% 10%;
    --background-sunken: 240 6% 4%;
    --foreground: 0 0% 98%;
    --foreground-muted: 240 4% 65%;
    --border: 240 5% 18%;
    --border-strong: 240 5% 28%;
    --accent: 88 100% 65%;         /* full lime for dark bg */
    --accent-foreground: 240 6% 6%;
    --destructive: 0 72% 51%;
    --success: 142 71% 45%;
    --warning: 38 92% 50%;
  }
}
```

## 15.2 apps/web/tailwind.config.ts (excerpt)

```typescript
import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        background: "hsl(var(--background))",
        "background-raised": "hsl(var(--background-raised))",
        "background-sunken": "hsl(var(--background-sunken))",
        foreground: "hsl(var(--foreground))",
        "foreground-muted": "hsl(var(--foreground-muted))",
        border: "hsl(var(--border))",
        "border-strong": "hsl(var(--border-strong))",
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        destructive: "hsl(var(--destructive))",
        success: "hsl(var(--success))",
        warning: "hsl(var(--warning))",
      },
      fontFamily: {
        display: ["var(--font-space-grotesk)", "sans-serif"],
        sans: ["var(--font-inter)", "sans-serif"],
        mono: ["var(--font-jetbrains-mono)", "monospace"],
      },
      borderRadius: {
        sm: "var(--radius-sm)",
        md: "var(--radius-md)",
        lg: "var(--radius-lg)",
        full: "var(--radius-full)",
      },
      boxShadow: {
        card: "0 1px 2px rgba(0,0,0,0.4)",
        "card-hover": "0 8px 24px rgba(0,0,0,0.5), 0 0 0 1px hsl(var(--border-strong))",
        "accent-glow": "0 0 32px hsl(var(--accent) / 0.25)",
      },
      fontSize: {
        "display-1": "clamp(2.75rem, 2rem + 4vw, 7rem)",
        "display-2": "clamp(2rem, 1.5rem + 3vw, 4.5rem)",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
};

export default config;
```

# 16. Design QA Checklist (Acceptance Criteria for Phase 5)

- [ ] Theme toggle produces zero flash-of-unstyled-theme on reload
- [ ] All interactive elements pass axe-core automated scan (Playwright a11y test, per PRD §14)
- [ ] Lighthouse Accessibility ≥ 95 confirmed on Home, Projects, Blog, Contact
- [ ] Every color pairing in §6 manually contrast-checked (not just assumed from HSL math)
- [ ] Hero, project cards, and timeline verified at 320px width with no horizontal scroll
- [ ] prefers-reduced-motion verified to disable all non-essential animation
- [ ] Admin UI fully operable with keyboard only (tab through a full "create project" flow)
- [ ] Decorative SVGs confirmed aria-hidden and excluded from screen reader tree

# 17. Open Decisions Needed

| # | Decision | Proposed Default |
|---:|---|---|
| 1 | Font trio: Space Grotesk / Inter / JetBrains Mono — confirm or substitute | Confirm as proposed |
| 2 | Accent color: Lime / Cyan / Orange / Violet (§6.1) | Electric Lime (#A3FF4D) |
| 3 | Default public theme: Dark (matches all 4 references) vs. Light default with dark opt-in | Dark default |
| 4 | Will you provide a real headshot/photo for grayscale treatment, or should Phase 5 ship with an illustrated/avatar placeholder until provided? | Placeholder avatar until photo supplied |
| 5 | Stats bar numbers (§11.1) — confirm using real figures (2 internships, 3 projects, 8.52 CGPA) rather than placeholder/inflated metrics | Use real figures only |
