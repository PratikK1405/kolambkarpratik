# Portfolio Design Specification

**Owner:** Pratik Kolambkar · **Version:** 2.0 · **Date:** 24 December 2026

This is the visual and interaction contract for the portfolio. It replaces the earlier lime-accent design: the palette, type, hero and component language are new, while the content model, page map, admin split and accessibility targets carry over.

## 1. Assumptions

1. The app is in `frontend/` and uses Next.js (App Router), TypeScript and Tailwind CSS v4. If `frontend/` is Vite or Tailwind v3, sections 6 and 9 need adapting.
2. The public site is dark by default with a light toggle. The admin is light by default.
3. The goal is SDE internship and full-time hiring, so a recruiter should find role, proof of work and contact within one screen or one click.
4. All figures and claims on the site are real.

## 2. References and what each contributes

| Reference | Borrow | Reject, and why |
|---|---|---|
| [rbp-portfolio](https://github.com/DavidHDev/rbp-portfolio) (code template) | Floating pill nav with sliding indicator, rounded site frame, WebGL flow backdrop, 24–32px card radii, soft hover lift, circular theme reveal, contact card | Black-and-white palette; Dribbble mockup images; physics "stack chips" (weight, little hiring value) |
| [Figma A: developer portfolio](https://www.figma.com/design/1lCs30VgVzVwePY2Koxt8C/Portfoloio--Community-) | Grayscale cut-out portrait with oversized headline across it; 2×2 work grid; skills bento; large circular "Get in touch" button; oversized name footer | Icon-only dock (destinations are guesswork); publishing a phone number; other companies' logos as project covers |
| [Figma B: product designer portfolio](https://www.figma.com/design/tC9QEp0UOsplclK4tLrJAF/Portfolio---Product-Designer-Portfolio-Website--Community-) | "Hello" badge, shape behind the portrait, paired CTA pill, dotted experience timeline, tag chips under projects | Star ratings, large vanity counts, placeholder testimonials, carousels (they hide work) |

**Direction:** an editorial dark-blue developer portfolio. One signature moment (the hero), calm everywhere else.

### 2.1 Licensing and attribution

- The repo's README allows personal and commercial use and forbids reselling or redistributing the template itself. Keep a credit line. If your repository will be public, ask the author whether a customised copy is acceptable.
- Treat the Figma files as inspiration. Check the licence on each Community page and credit the author if you reuse assets.
- Replace all demo content: the "Josh" images and copy, Dribbble mockups and the "By React Bits Pro" footer byline.

## 3. Design principles

1. **Work before decoration.** Effects never delay or cover content.
2. **Blue carries the brand, red marks one action.** Red is for the primary "hire or contact" moment and small highlights.
3. **One expensive effect per viewport.** Shader, marquee type and hover effects do not compete.
4. **Every effect has a static form** for reduced motion, no WebGL and touch.
5. **No invented credibility.** No ratings, testimonials or inflated counts.

## 4. Color system

### 4.1 Your palette (verified: HSV matches HEX)

| Role | HSV | HEX | On background `#1D1E1F` | Allowed use |
|---|---|---|---:|---|
| Primary | 220°, 89%, 55% | `#0F398C` | **1.58:1** | Fills, bands, shapes. **Never text or thin lines on dark** |
| Text | 220°, 55%, 89% | `#6690E3` | 5.30:1 | Body and UI text (passes AA) |
| Background | 220°, 5%, 12% | `#1D1E1F` | — | Page |
| Accent | 4°, 89%, 55% | `#8C180F` | **1.79:1** | Fills only. **Never text or thin lines on dark** |

WCAG AA needs 4.5:1 for normal text, and 3:1 for large text and essential UI graphics. Primary and Accent fail both as foregrounds. They work very well as fills under light text.

Primary and Accent also have almost equal lightness (1.14:1 against each other). Never place them edge to edge to convey meaning, and never rely on blue versus red alone.

### 4.2 Derived tokens (needed to make the palette work)

| Token | Dark | Light | Use | Contrast (dark / light, on page) |
|---|---|---|---|---|
| `--background` | `#1D1E1F` | `#F7F8FA` | Page | — |
| `--raised` | `#252628` | `#FFFFFF` | Cards, nav | — |
| `--sunken` | `#161718` | `#EDEFF3` | Inputs, code | — |
| `--foreground` | `#6690E3` | `#1D1E1F` | Body text | 5.30 / 15.71 |
| `--heading` | `#E6EBF5` | `#1D1E1F` | Headings, button labels | 13.97 / 15.71 |
| `--meta` | `#8F97A8` | `#5A6272` | Dates, captions | 5.69 / 5.77 |
| `--link` | `#8AACF0` | `#0F398C` | Links, active state | 7.35 / 9.96 |
| `--primary` | `#0F398C` | `#0F398C` | Fill | — |
| `--primary-hover` | `#1649AE` | `#1649AE` | Fill hover | — |
| `--accent` | `#8C180F` | `#8C180F` | Fill | — |
| `--accent-hover` | `#A81D12` | `#A81D12` | Fill hover | — |
| `--danger-text` | `#F0776C` | `#8C180F` | Errors | 6.01 / 8.77 |
| `--border` | `#35373B` | `#DDE1E8` | Decorative dividers only | — |
| `--border-strong` | `#6B7280` | `#7A8294` | Input and control outlines | 3.45 / 3.63 |

On raised cards in dark mode, body text is 4.81:1. It passes, with little margin, so never lower its opacity.

### 4.3 Usage rules

- **Primary button:** `--primary` fill, `#E6EBF5` label (8.85:1), 1px `#6690E3` border so the shape reads on dark.
- **Accent button:** `--accent` fill, `#E6EBF5` label (7.80:1). One per viewport.
- **Never** put `#6690E3` text on Primary (3.36:1) or Accent (2.96:1).
- **Links in body copy are underlined.** Link and body blues differ by only 1.39:1.
- **Errors** use an icon and words, because red is also a brand color here.
- **Suggested ratio:** 70% background and neutrals, 20% blue, under 5% red.

### 4.4 Recommendation on body color

`#6690E3` is the default, as you specified. I recommend `#E6EBF5` for long paragraphs (13.97:1 against 5.30:1) and keeping `#6690E3` for subheads and highlights. Blue paragraphs on charcoal pass AA but tire the eye in case studies. To switch, set `--foreground` to `#E6EBF5`.

## 5. Typography

| Role | Font | Notes |
|---|---|---|
| Display, headings, body | **Geist Sans** | From the template; matches the large clean sans in Figma A |
| Labels, dates, tags | **Geist Mono** | Developer voice |

The template also uses Fraunces, a serif, for section headings. I recommend dropping it: it clashes with the Figma direction and adds a font download.

| Token | Size (fluid) | Weight | Line height | Tracking |
|---|---|---:|---:|---|
| `display-marquee` | `clamp(4rem, 14vw, 13rem)` | 500 | 0.95 | -0.03em |
| `display` | `clamp(2.5rem, 1.6rem + 4vw, 4.5rem)` | 500 | 1.05 | -0.02em |
| `h2` | `clamp(2rem, 1.5rem + 2vw, 3.5rem)` | 500 | 1.1 | -0.02em |
| `h3` | `clamp(1.25rem, 1.1rem + .6vw, 1.5rem)` | 600 | 1.25 | -0.01em |
| `body-lg` | `1.125rem` → `1.25rem` | 400 | 1.55 | 0 |
| `body` | `1rem` | 400 | 1.65 | 0 |
| `meta` | `0.8125rem` | 500 | 1.4 | +0.04em |

Body text is never below 16px. Reading width is at most 68 characters. There is one `<h1>` per page.

## 6. Tokens as code

`frontend/app/globals.css`. Keep these as **HEX**: the template's shader reads `--background` and cannot parse bare HSL triplets.

```css
@import "tailwindcss";
@custom-variant dark (&:where(.dark, .dark *));

:root {
  --background: #f7f8fa;   --raised: #ffffff;        --sunken: #edeff3;
  --foreground: #1d1e1f;   --heading: #1d1e1f;       --meta: #5a6272;
  --link: #0f398c;         --danger-text: #8c180f;
  --primary: #0f398c;      --primary-hover: #1649ae;
  --accent: #8c180f;       --accent-hover: #a81d12;  --on-fill: #e6ebf5;
  --border: #dde1e8;       --border-strong: #7a8294;
  --ring: #0f398c;
}

.dark {
  --background: #1d1e1f;   --raised: #252628;        --sunken: #161718;
  --foreground: #6690e3;   --heading: #e6ebf5;       --meta: #8f97a8;
  --link: #8aacf0;         --danger-text: #f0776c;
  --border: #35373b;       --border-strong: #6b7280;
  --ring: #8aacf0;
}

@theme inline {
  --color-background: var(--background);
  --color-raised: var(--raised);
  --color-sunken: var(--sunken);
  --color-foreground: var(--foreground);
  --color-heading: var(--heading);
  --color-meta: var(--meta);
  --color-link: var(--link);
  --color-danger: var(--danger-text);
  --color-primary: var(--primary);
  --color-primary-hover: var(--primary-hover);
  --color-accent: var(--accent);
  --color-accent-hover: var(--accent-hover);
  --color-on-fill: var(--on-fill);
  --color-border: var(--border);
  --color-border-strong: var(--border-strong);
  --color-ring: var(--ring);
  --font-sans: var(--font-geist-sans), system-ui, sans-serif;
  --font-mono: var(--font-geist-mono), ui-monospace, monospace;
}

@layer base {
  body { background: var(--background); color: var(--foreground); }
  h1, h2, h3 { color: var(--heading); }
  :focus-visible { outline: 2px solid var(--ring); outline-offset: 3px; }
  /* Light ring on brand-filled surfaces, where the blue ring would vanish. */
  .on-fill :focus-visible { outline-color: var(--on-fill); }
}

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: .01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: .01ms !important;
    scroll-behavior: auto !important;
  }
}
```

## 7. Layout, spacing and shape

- **Container:** 1100px for content, 1248px for hero and footer. Gutters 24px on mobile, 40px from `sm`.
- **Spacing:** 4px base. Sections are 80px apart on mobile and 112–128px on desktop.
- **Radius:** inputs 8px, buttons 12px, cards 24px, hero and contact panels 32px, pills and nav fully round.
- **Site frame:** 10px rails with rounded inner top corners (from the template), hidden below 850px.
- **Elevation:** 1px border first. Shadow only on hover: `0 10px 24px -8px rgb(0 0 0 / .6)`.

## 8. Hero (signature element)

```text
┌───────────────────────────────────────────────────────────┐
│              [ Home  Work  About  Blog  Contact  ☾ ]      │
│  (flow shader: blue to red, fading into background)       │
│                                                           │
│  Hello, I'm Pratik                        ┌────────┐      │
│  Full-Stack & Applied-ML                  │ PHOTO  │      │
│  Developer                             ╭──┤cut-out ├──╮   │
│  One or two lines of proof.           ╱   │        │   ╲  │
│  [ View work → ] [ Resume ↓ ]        ╱  blue half-disc  ╲ │
│  GitHub · LinkedIn · Email                                │
│ ════ DEVELOPER · BUILDER · DEVELOPER ═══ (decorative) ═══ │
└───────────────────────────────────────────────────────────┘
```

- **Desktop:** two columns, text left and portrait right.
- **Mobile:** name, headline and primary CTA first, then the portrait at no more than 70vw wide.
- **Headline:** "Full-Stack & Applied-ML Developer". The earlier "Backend-Leaning" reads as a caveat and leaves out your ML work.
- **Giant word band:** crosses the lower third of the portrait, clear of the face. It is `aria-hidden`, and moves only with scroll. A looping marquee would need a pause control.
- **CTAs:** "View work" (accent), "Resume" (outlined).
- No typewriter effect: it hides your role while it types.

### 8.1 Your photo

**Source file on your machine:**

```text
C:\Users\kolam\Desktop\Projects\kolambkarpratik\frontend\public\1798090395356-bd5ad07c-7f90-4032-a3db-b83a562d8f48-01a2a686-aed6-7d42-8702-d921a3275149-Photoroom.png
```

Make a copy with a readable name (PowerShell):

```powershell
cd C:\Users\kolam\Desktop\Projects\kolambkarpratik\frontend\public
Copy-Item ".\1798090395356-bd5ad07c-7f90-4032-a3db-b83a562d8f48-01a2a686-aed6-7d42-8702-d921a3275149-Photoroom.png" ".\pratik.png"
```

Files in `public/` are served from the root, so the path in code is `/pratik.png`. Never use the `C:\` path in code.

**Check before shipping.** This spec was written without viewing the image.
- The background is truly transparent, with clean edges around the hair.
- There is no Photoroom watermark.
- The longest side is at least 1200px.
- Hair and clothing stay distinct from both the blue disc and the dark page.

**Treatment:** grayscale by default, full color on hover. It also appears, smaller, on `/about`. The template's two-image WebGL morph needs a second pose, so this spec uses a CSS transition instead.

```tsx
// frontend/components/hero/portrait.tsx
"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";

export function Portrait() {
  const [failed, setFailed] = useState(false);
  const ref = useRef<HTMLImageElement>(null);

  // Catches a load error that happened before React hydrated.
  useEffect(() => {
    const img = ref.current;
    if (img?.complete && img.naturalWidth === 0) setFailed(true);
  }, []);

  return (
    <div className="group relative mx-auto aspect-[4/5] w-full max-w-[420px]">
      {/* Decorative shape behind the cut-out */}
      <div aria-hidden="true" className="absolute inset-x-0 bottom-0 aspect-square rounded-t-full bg-primary" />
      {failed ? (
        <span className="absolute inset-0 grid place-items-center text-6xl text-on-fill" role="img" aria-label="Pratik Kolambkar">
          PK
        </span>
      ) : (
        <Image
          ref={ref}
          src="/pratik.png"
          alt="Portrait of Pratik Kolambkar"
          fill
          sizes="(min-width: 768px) 420px, 70vw"
          loading="eager"
          fetchPriority="high"
          onError={() => setFailed(true)}
          className="object-contain object-bottom grayscale transition-[filter] duration-500 group-hover:grayscale-0"
        />
      )}
    </div>
  );
}
```

### 8.2 Backdrop shader

Reuse `ShaderFlow` from the template with your colors:

```tsx
<div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[56rem] overflow-hidden opacity-10 dark:opacity-40">
  <ShaderFlow
    colorLowA={[0.059, 0.224, 0.549]}  // #0F398C
    colorHighA={[0.549, 0.094, 0.059]} // #8C180F
    brightness={1}                     // template passes 3, which washes these colors out
    iterations={10}
    flowSpeed={[0, 0.1]}
  />
</div>
```

- **Keep opacity at or below 0.40 in dark and 0.10 in light.** At these values text over the brightest area stays at 4.5:1 or better. Much above 0.42 in dark, body text fails.
- Cost grows with pixels × iterations per frame. The template caps this canvas's pixel ratio at 1.
- Without WebGL, the plain background remains.

## 9. Motion

| Interaction | Behaviour | Timing | Reduced motion |
|---|---|---|---|
| Entrance | Fade and 12px rise, once | 500ms, `cubic-bezier(.22,1,.36,1)` | Instant |
| Nav indicator | Slides to active item | Spring 380 / 32 | Instant |
| Project card hover | 4px lift, image scale 1.04 | 400ms | Border change only |
| Portrait | Grayscale to color | 500ms | Instant |
| Giant word band | Horizontal shift tied to scroll | Scroll-linked | Static |
| Theme switch | Circular reveal | 700ms | Instant |
| Smooth scroll | Lenis (optional) | — | Off |

Use `motion/react`. Animate `transform` and `opacity`; the portrait filter is the one exception.

## 10. Components

| Component | Specification |
|---|---|
| **Nav** | Fixed pill, 24px from top, `--raised`, 1px border. Active item gets the sliding indicator and `aria-current="page"`. Below 640px, collapse to "PK" plus a menu sheet; five labels and a toggle will not fit at 320px |
| **Buttons** | 44px minimum height, 12px radius. Accent, primary, outline (`--border-strong`), text |
| **Project card** | 16:10 real screenshot, title, one-line outcome, stack chips, role and year. The whole card is one link, with visible focus |
| **Skills bento** | Frontend, Backend, Data, AI/ML, Tools. Monochrome icons with text names. No skill percentage bars |
| **Timeline** | Two columns with a dotted spine on desktop, stacked cards on mobile. Do not collapse two entries |
| **Stat strip** | Small and factual, for example "2 industry roles · 8.52 CGPA · Open to work" |
| **Contact panel** | 32px radius, faint shader, copy-email button with a polite live-region "Copied", fallback `mailto:` if the clipboard fails |
| **Circular CTA** | 160px accent circle, "Get in touch". A normal full-width button on mobile |
| **Footer** | `--primary` band with `.on-fill`, oversized "Pratik" in `#E6EBF5`, social links, sitemap, template credit |
| **Forms** | Label above, `--sunken` fill, `--border-strong` outline, inline errors linked with `aria-describedby`, honeypot, server-side validation and rate limit |

## 11. Page blueprints

### 11.1 Home `/`

1. Hero
2. Stat strip
3. Featured work (2×2 grid, or 3 across if only three are ready)
4. About statement with "More about me"
5. Skills bento
6. Experience
7. Latest posts (hidden when the blog is off or empty)
8. Contact panel with circular CTA
9. Footer

Use a CSS **grid** for projects. The template uses CSS columns, which orders cards down each column rather than across.

### 11.2 Other pages

| Route | Content |
|---|---|
| `/projects` | Search and tag filters, 2-column grid, clear empty state with "Reset filters" |
| `/projects/[slug]` | Title, stack, live and code links, cover, then Problem, Role, Architecture, Trade-offs, Results, and next project |
| `/about` | Bio, portrait, experience, education, certifications, skills, resume |
| `/blog`, `/blog/[slug]` | List with date and reading time; readable article column; highlighted code; RSS |
| `/contact` | Email and socials beside a form with sending, success and failure states that keep the typed text |
| 404 and error | Short message and a way home; the error page offers retry |

Starting projects: **Deskwise, IoT Safety Device, RideEasy**. If your RAG cost router is ready to demo, give it a slot; it best supports the applied-ML headline.

## 12. Admin

The admin is a utility tool, not a showcase: light default, shadcn/ui components, Geist Sans, radius 8–12px, no shader or marquee.

- **Shell:** sidebar (Content, Settings, Inbox, System), drawer on mobile, page title with one primary action.
- **Lists:** dense tables with status shown as icon plus text; keyboard-operable reordering with `@dnd-kit/sortable`.
- **Editing:** Tiptap editor, unsaved-changes warning, confirm before delete, toasts for save and failure.
- **Login:** one generic failure message, rate limiting, and authorization enforced on the server.

## 13. Accessibility and performance targets

- WCAG 2.1 AA in both themes; full keyboard operation; skip link; 320px width with no horizontal scroll.
- Theme follows the stored choice, otherwise dark, with no flash on load.
- Targets on a mid-range phone: LCP under 2.5s, CLS under 0.1, INP under 200ms, Lighthouse accessibility at least 95.
- Load the shader after the main content and pause it off screen.

## 14. Template issues to fix when adapting

Found by reading the template source:

1. Project cards show a pointer cursor but contain no link.
2. Backdrop and contact shaders use `brightness` 3, which distorts your colors.
3. The portrait's animation loop has no off-screen pause (moot if you use the component above).
4. Project images are Dribbble placeholders owned by others.

## 15. Edge cases

| Case | Expected behaviour |
|---|---|
| Photo missing | "PK" monogram |
| WebGL or JavaScript effects unavailable | Content and links still readable |
| Long project title or many tags | Wraps; show up to 4 tags, then "+N" |
| No projects, posts or experience | Section hidden on public pages; guidance in admin |
| Touch device | Nothing essential depends on hover |
| 200% zoom | Columns stack; nav switches to the menu |
| Resume file missing | Hide the button; never ship a dead link |

## 16. Build order

1. Tokens, fonts and theme toggle
2. Frame, nav and footer
3. Hero with photo, without effects
4. Project cards and case-study page
5. About, skills, experience, contact
6. Shader, word band and hover effects
7. Admin, then the QA below

## 17. Acceptance checklist

- [ ] `/pratik.png` loads in production and was checked for edges and watermark
- [ ] No Primary or Accent text on dark surfaces
- [ ] axe scan clean in both themes; keyboard pass done
- [ ] Verified at 320, 768, 1280 and 1920px
- [ ] Reduced-motion and no-WebGL passes done
- [ ] No template demo content remains; credit present
- [ ] Every number and claim on the site is true and current

## 18. Open decisions

| Decision | Recommendation |
|---|---|
| Body text color (section 4.4) | `#E6EBF5` for paragraphs |
| Headline | "Full-Stack & Applied-ML Developer" |
| Featured projects | Include the RAG router if demo-ready |
| Blog at launch | Off until there are at least 3 posts |
| Phone number on the site | Leave it off; email and LinkedIn are enough |
