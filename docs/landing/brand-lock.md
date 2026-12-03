# Brand lock: ShieldComment BD
Status: LOCKED (from the project's own design docs and implemented tokens). Items marked `PROPOSED` are gaps the sources do not cover; they need the user's OK before a build relies on them.
Sources, highest priority first:
1. `docs/design/base.md` (tokens, geometry, fonts), `docs/design/client.md` (landing blueprint, language rules, SEO)
2. `AGENTS.md` / `CLAUDE.md` (token rules: shadcn OKLCH tokens only, no custom CSS variable names; pill buttons/inputs; `rounded-2xl`/`3xl` cards; `content(en, bn)`)
3. `client/src/globals.css` (implemented tokens and utilities), `client/src/components/ui/button.tsx`, `client/src/components/landing/landing-page.tsx`, `.claude/skills/dashboard-design/` (glass system)
4. Live page http://localhost:5174/ and /bn (computed styles read 2026-12-03, dark theme)
5. `docs/design/DESIGN.md` (Apple-inspired philosophy): inspiration only; project tokens and rules win where they conflict (`AGENTS.md` rule 2)

Last updated: 2026-12-03

## Personality
- Adjectives: trustworthy, protective, local (Bangladeshi), plain-spoken, calm-confident.
- The brand is NOT: hacker/cyber-security dark-and-red, corporate-enterprise, hypey "AI magic", playful-cartoon, fear-mongering.
- One-sentence feel: a calm, modern Meta-native tool that quietly guards a shop's ad comments, speaks the seller's own language, and looks as clean as the platforms it plugs into.

## Locked

### Color (exact values + role)
All colors are shadcn tokens in `globals.css` `:root` / `.dark`. Code uses token classes (`bg-primary`, `text-secondary`, `bg-primary/10`) or `color-mix()` of tokens, never literals.

| Token | Light | Dark | Role | Source |
|---|---|---|---|---|
| `--primary` (brand blue) | `oklch(0.51 0.21 258)` #005CDA | `oklch(0.72 0.14 258)` #6BA5FB | THE action color: primary CTAs, links, focus ring, logo glyph, "kept/safe" states (buyer question kept, auto-reply bubble) | globals.css `:root`/`.dark`, base.md §1 |
| `--primary-foreground` | `oklch(0.985 0 0)` white | `oklch(0.145 0.02 260)` dark ink | Text on primary (dark mode uses dark text for 4.5:1) | globals.css |
| `--secondary` (brand pink/fuchsia) | `oklch(0.5 0.24 14)` #C70037 | `oklch(0.74 0.16 14)` #FF7B8C | Threat/blocked semantics (scam, poaching "hidden" verdicts), the one highlighted "popular" plan glow and button, page-glow tint top-right | globals.css, client.md §3.2 |
| `--secondary-foreground` | white | dark ink | Text on pink | globals.css |
| `--accent` (cyan) | `oklch(0.88 0.14 192)` #25F4EE | `oklch(0.82 0.13 192)` | Decorative glow only (footer CTA glow, chart-3). Never text, never a CTA, never a fill behind body text in light mode (fails contrast) | globals.css, client.md §3.9 |
| `--background` | `oklch(1 0 0)` white | `oklch(0 0 0)` black | Page base under `--page` gradient | globals.css |
| `--foreground` | `oklch(0.145 0.02 260)` #0F172A | `oklch(0.97 0 0)` | Body text, headings | globals.css |
| `--muted` / `--muted-foreground` | #F8FAFC / #475569 | `oklch(0.29 0 0)` / `oklch(0.72 0 0)` | Quiet fills, secondary text | globals.css |
| `--card` / `--card-inner` | white / white | `oklch(0.25 0 0)` / `oklch(0.24 0 0)` | Solid cards; items inside glass | globals.css |
| `--border` / `--input` | #E2E8F0 | `oklch(1 0 0 / 8%)` / `14%` | Hairlines, input borders | globals.css |
| `--destructive` | `oklch(0.62 0.24 14)` #FE2C55 | `oklch(0.66 0.22 14)` | Errors only (form validation) | globals.css |
| `--success` / `--warning` | `oklch(0.577 0.124 149.1)` / `oklch(0.872 0.091 78.1)` | same | Status only; not marketing decoration | globals.css |
| `--page` | blue radial glow top-left + pink radial glow top-right over a pale blue-to-blush wash (light) / black (dark) | — | Body background (`background-attachment: fixed`). The brand's ambient signature | globals.css |
| `--cta-fill` + `--cta-shadow` (`bg-cta`) | primary-to-lighter-primary vertical gradient, top highlight, primary-tinted drop shadow | same recipe | The look of every filled primary button (`Button variant="default"`) | globals.css, button.tsx |
| `.panel-dark` | dark blue → near-black → dark pink gradient, white text | same in both themes | Dark feature/contrast panels (e.g. closing CTA band) | globals.css `@layer components` |
| `--glow-*` + `glow-wave` / `glow-secondary` | primary (or pink) U-shaped bottom glow | — | Selected/highlighted cards (popular plan uses `glow-secondary`) | globals.css |

Color rules:
- Blue = act / safe. Pink = threat caught / highlighted plan. This semantic split is part of the brand story (simulator: pink "hidden", blue "kept") and must not be swapped.
- One full-strength primary CTA per viewport. Pink appears as a fill only on the single popular plan button.
- Tints are `/10` of the brand token (verdict pills, icon wells), checked for 4.5:1 by `client/src/lib/contrast.test.ts`.
- `--primary` and `--secondary` values never change to suit a design (dashboard-design skill rule). Trial palettes live in `client/src/glass-demo.css` only, never on the landing.

### Type
- Latin: **Plus Jakarta Sans Variable** (Fontsource, self-hosted). Bangla: **Noto Sans Bengali Variable** (Fontsource). Stack: `'Plus Jakarta Sans Variable', 'Noto Sans Bengali Variable', ui-sans-serif, system-ui, sans-serif` (`--font-sans`, also `--font-heading`). Max families: 2 (one per script).
- Weights: 400 body, 500 labels/buttons/eyebrows, 600 headings (H1, H2, H3, card titles), 800 only via the `page-title` utility (dashboard page titles). Landing headings stay 600.
- Scale (live, Tailwind): H1 `text-4xl` (36px) mobile → `sm:text-5xl` (48px), `leading-none`-ish 1.0, `tracking-tight` (-0.025em = -1.2px at 48px), `text-balance`. H2 `text-3xl` → `sm:text-4xl`, 600, `tracking-tight`. Card title `text-lg` 600. Lead `text-lg` muted. Body 16px/24px. Small `text-sm`, fine print `text-xs`. Numbers in calculators/prices use `tabular-nums`.
- Bangla rendering (`PROPOSED`, sources silent): on `/bn`, headings use `tracking-normal` and line-height ≥ 1.25 (negative tracking and 1.0 leading clip Bengali matras and conjuncts). Bangla body line-height ≥ 1.6. Numerals in Bangla copy use Bangla digits via `formatNumber(n, 'bn')` / `formatTaka(n, 'bn')`, as the current code does.
- Text alignment: section headers centered; body copy and hero text left-aligned (hero) or centered short intros only.

### Shape
- Radius base `--radius: 1rem`, project scale (globals.css `@theme`): `rounded-md` 12.8px, `rounded-lg` 16px, `rounded-xl` 22.4px, `rounded-2xl` 28.8px, `rounded-3xl` 35.2px, `rounded-4xl` 41.6px.
- Buttons, pills, badges, toggles, inputs, avatars, verdict chips: `rounded-full`. Textareas `rounded-xl`.
- Cards, bento tiles, modals, pricing cards, CTA bands: `rounded-2xl` to `rounded-3xl`. Items nested inside a card: concentric (inner radius = outer radius − padding).
- Never glass inside glass. Glass (`glass` utility) holds solid `card-inner` items.
- Borders: 1px `--border` hairlines, or none (glass uses inset ring + top highlight). Shadows: soft and brand-tinted (`--cta-shadow`, `--glass-shade`, `shadow-lg` on the hero simulator). No hard, dark, multi-layer shadows.
- Tap targets ≥ 44px (CTA buttons are `h-11`).

### Imagery and icons
- Hero visual = real product UI: the comment simulator (a Facebook-style ad comment thread with verdict chips and an auto-reply bubble), or real, anonymised dashboard screenshots. Sample comments are realistic BD F-commerce comments in Banglish (bKash scam, rival link, "dress ta XL size e ache?").
- Icons: `lucide-react` line icons (stroke, `size-4`/`size-5`), inside `rounded-full` `bg-primary/10` wells or plain. Platform marks: the project's own `FacebookIcon` / `InstagramIcon` (`components/meta/brand-icons.tsx`), used as "works with" identifiers only.
- Payment marks: bKash, Nagad, Visa, Mastercard, SSLCommerz as text pills today; official marks only if used per each owner's guidelines.
- No stock photos, no people photos without consent, no 3D renders, no AI-generated illustrations, no abstract "shield" art.

### Motion personality
- Personality: calm, precise, functional. Motion explains (a comment being caught and hidden, a buyer getting a reply) or gives feedback (button press, toggle). Built on Animate UI / `motion` and Tailwind transitions; GPU-only (`transform`, `opacity`).
- Easing: ease-out for entrances and state changes (`[0.22, 1, 0.36, 1]`-style or Tailwind `ease-out`); ease-in-out only for loops. Durations: feedback 150–300ms (Tailwind default 150ms on buttons), reveals ≤ 600ms, stagger ≤ 80ms per item.
- Existing signatures to keep: Lenis smooth scrolling (landing only, off under reduced motion); `sheen-sweep` (2.6s ease-in-out loop) on the popular plan's button only; live-dot `animate-pulse` in the simulator (`motion-safe`); button `active:translate-y-px` press.
- Signature moment (one per page): the comment simulator catching comments (scam struck and hidden, buyer reply appears). `client.md` §3.2 already calls for an animated simulator.
- Reduced motion: every animation has a static end-state fallback (`motion-safe:` / `prefers-reduced-motion`). The H1 and hero text render at first paint and never fade in from opacity 0.
- Never: parallax, scroll-jacking beyond Lenis, bounce/elastic springs on content, 3D tilt, auto-playing carousels, typing-effect headlines, confetti, more than one looping effect in a viewport.

### Voice
- Tone: plain, direct, merchant-to-merchant. Names the seller's real problem in their words (scam comments, "cheaper here" links, "price koto?"). Confident, never alarmist. Benefit first, then how, then proof.
- Reading level: simple sentences, one idea each; no jargon in the first line ("AI moderation" is fine as a label, not as the promise).
- Languages: English (default) and Bangla, full parity via `content(en, bn)`. Bangla is natural colloquial-standard Bangla with common loan words in Bangla script (অ্যাড, কমেন্ট, পেজ, সেল, অর্ডার), friendly-respectful register (আপনি). Banglish only inside sample comments.
- Currency `৳` with BD grouping (৳5,00,000); Bangla digits on `/bn`.
- Brand name: "ShieldComment" in running copy, "ShieldComment BD" in the logo/wordmark, titles and legal lines.
- Banned: invented numbers, customers, testimonials or ratings; accuracy or speed numbers that are not measured; "100%", "guaranteed", "never again", "#1", "best in Bangladesh"; hype words ("revolutionary", "cutting-edge", "game-changer", "supercharge", "unleash", "magic"); implying Meta endorsement or partnership ("official Meta partner"); fear tactics ("your business will die"); emojis in UI copy (allowed only inside sample comments).
- Must stay honest: hidden ≠ deleted; only Pages and IG professional accounts can be protected; the ROAS calculator is labelled an estimate.
- Sample line in voice: "ShieldComment hides bKash/Nagad scams, competitor poaching and abuse on your ads within seconds, and keeps real buyer questions visible." (live hero subhead)

### Logo
- Current mark: lucide `ShieldCheck` glyph in `--primary` (`size-6` in nav, `size-7` in the app top bar) + wordmark "ShieldComment BD" in Plus Jakarta Sans 600, `foreground` color. Source: landing `Navbar`, `app-top-bar.tsx`. No logo files or logo guidelines exist.
- `PROPOSED`: clear space ≥ the glyph's height on all sides; minimum glyph size 20px; wordmark never stretched, outlined, gradient-filled or recolored to pink/cyan; on `.panel-dark` the glyph may use white or dark-mode primary.
- Favicon: `client/public/favicon.svg` is a purple (#863bff) template mark, not the brand. It must be replaced with the ShieldCheck-in-primary mark. [PENDING: user OK to replace favicon; it is outside the landing component]

## Tunable for conversion
- CTA emphasis inside the palette: size (`h-11` → `h-12`, `px-5` → `px-6`, `text-base`), weight 500 → 600, isolating whitespace, an objection-killer line under it, arrow icon. Fill stays `bg-cta` primary.
- CTA labels and copy length, headline wording, section titles (as buyer questions), eyebrow text.
- Section order, count and rhythm (vertical padding, alternating `bg-muted/50` bands, glass vs solid cards), density of bento tiles, number of FAQ items shown first.
- Proof placement and format (trust strip position, a proof band styled with brand pills/cards), once real proof exists.
- Hero layout (text/visual split, visual size, simulator animation), mobile order (visual below CTA).
- Use of `.panel-dark`, `glass`, `glow-wave`/`glow-secondary` surfaces where they help hierarchy.
- Nav items (≤ 5) and the nav CTA label.

## Forbidden
- Any color literal or palette class outside the tokens above (`#hex`, `rgb()`, `bg-blue-500`, `text-red-600`, `[#...]`), except the existing white/black alpha values inside the brand's own glass and panel utilities.
- A new CTA hue (orange, green, purple, cyan buttons). The orange in `glass-demo.css` is a test palette, never brand.
- Swapping blue/pink semantics; pink as the main CTA (except the single popular plan button); cyan as text or button.
- Extra font families (Inter, Hind Siliguri, display/serif fonts), weights above 800, all-caps headlines.
- Square or slightly-rounded buttons/inputs; cards with radius below `rounded-2xl`.
- Stock photos, 3D renders, AI illustrations, abstract hero art in place of product UI, glassmorphism on everything, neon/cyber "hacker" styling, red alarm banners.
- Fake proof: invented logos, quotes, ratings, counts, "trusted by" without numbers that exist; fake urgency timers; fake personalization.
- Banned words and claims listed under Voice; English-only strings on `/bn`; machine-literal Bangla.
- Third-party widget looks (review widgets, chat bubbles) that ignore the brand components.

## Conflicts between sources
- **DESIGN.md (Apple) vs project tokens:** DESIGN.md says one accent, no gradients, 8px buttons, max weight 700, no borders. The project uses two brand hues with semantic roles, gradient page glows and `bg-cta`, pill buttons, and weight 800 for page titles. → Project tokens win (`AGENTS.md` rule 2). DESIGN.md is kept for its restraint: one primary action color per viewport, generous whitespace, tight headings, quiet surfaces.
- **base.md radius px vs globals.css:** base.md annotates `rounded-2xl` as 16px and `rounded-3xl` as 24px (Tailwind defaults); globals.css redefines the scale from `--radius: 1rem` (28.8px / 35.2px). → Class names are the contract (both agree); the px values follow globals.css, which is what renders.
- **base.md font options vs implementation:** base.md allows "Plus Jakarta Sans or Inter" and "Hind Siliguri or Noto Sans Bengali". → Implemented Plus Jakarta Sans + Noto Sans Bengali are locked; Inter and Hind Siliguri are now forbidden as extra families.
- **client.md footer CTA vs live code:** client.md §3.9 asks for a dark `#0F172A` surface with primary/accent glows; the live code uses `bg-foreground`, which becomes a near-white panel in dark mode. → client.md intent wins; the brand surface for it is `.panel-dark` (same in both themes).
- **client.md nav CTA "Start Free" vs live "Get started":** copy, tunable; the spec decides based on whether a trial is live.
- **client.md plan names (Starter/Growth/Agency) vs DB seed (Starter/Growth/Pro):** the live API is the source; the landing renders names from `/api/plans`.
- **client.md Lighthouse ≥ 80 Perf vs the user's standing gate ≥ 90:** the stricter user gate applies.
- **`bg-cta` comment in globals.css says "orange gradient":** stale comment; the token is primary blue. No brand impact.
