# ShieldComment client — glass design system

Source of truth for values: `client/src/globals.css`. This file explains how the pieces fit; if a number here disagrees with the CSS, the CSS wins.

| Light | Dark |
|---|---|
| ![Light mode](reference/light.png) | ![Dark mode](reference/dark.png) |

Both are full-page screenshots of `/theme-preview` at 1440px wide. The layout comes from a reference dashboard (hence the placeholder "Nextstep" data); the colours are the ShieldComment brand.

## 1. The idea

A soft, tinted page with frosted section cards floating on it. Depth comes from three things only: translucency, a bright top edge on every raised surface, and a soft drop shadow. Colour is used sparingly: one accent (`--primary`) for the main action, status colours for pills, and neutrals everywhere else.

## 2. Layers (back to front)

| Layer | What | How | Light | Dark |
|---|---|---|---|---|
| 0 Page | body background | `--page` (set on `body`, fixed) | cool-to-warm gradient with a blue glow top-left and a pink glow top-right | black with the same glows at 12–14% |
| 1 Section | groups content | `<Card>` (variant `glass`) | 40% white + `backdrop-blur-sm` | 4.5% white |
| 2 Item | one thing inside a section | `<Card variant="inner">` | pure white | `#292929`, brighter than the section |
| 2 Standalone | opaque card not inside a section (auth card, data table shell) | `<Card variant="solid">` | white | `#222222` |
| Feature | hero / promo panels | `<Card variant="dark">`, `<Card variant="ink">` | dark in both themes, white text | same |
| Controls on the page | icon buttons, search | `Button variant="glass"`, `glass-soft` | 20% white | 6% white |

Rules:
- Never nest glass in glass. A section holds `inner` cards, a table, or plain content.
- Titles of a section sit directly on the glass (no inner card around the heading).
- In dark the order of brightness is page < section < item < muted header. Keep that order when adding surfaces.

## 3. Tokens

### Brand and neutrals (shadcn names)

| Token | Light | Dark | Use |
|---|---|---|---|
| `--primary` | Meta blue `oklch(0.51 0.21 258)` | `oklch(0.72 0.14 258)` | main action, links, focus ring |
| `--secondary` | pink `oklch(0.5 0.24 14)` | `oklch(0.74 0.16 14)` | secondary emphasis, impersonation banner |
| `--accent` | cyan | cyan | sparingly; not for neutral tiles |
| `--background` | white | black `oklch(0 0 0)` | flat fallback under `--page` |
| `--card` | white | `oklch(0.25 0 0)` | standalone opaque cards, popovers, outline buttons |
| `--card-inner` | white | `oklch(0.275 0 0)` | item cards inside a section (`bg-card-inner`) |
| `--muted` | `#F8FAFC` | `oklch(0.29 0 0)` | table header rows, quiet fills |
| `--muted-foreground` | slate | `oklch(0.72 0 0)` | secondary text |
| `--border` | `#E2E8F0` | white 8% | hairlines inside opaque cards |

`--primary` and `--secondary` must reach 4.5:1 as a fill, as text on background / card / muted, and as a tinted pill, in both themes. `client/src/lib/contrast.test.ts` enforces it and only parses `oklch(l c h)` values, so keep those tokens in that format.

### Status

`--success` (green), `--warning` (amber, with dark brown `--warning-foreground`), `--pending` (grey). Same in both themes. Classes: `bg-success`, `text-warning-foreground`, …

### Glass

| Token | Meaning | Light | Dark |
|---|---|---|---|
| `--page` | page background image | brand-tinted gradient | flat dark + faint glows |
| `--glass-fill` | section card fill | white 40% | white 4.5% |
| `--glass-edge` | section card border | white 55% | white 7% |
| `--glass-edge-top` | brighter top edge of cards | white 95% | white 14% |
| `--glass-fill-soft` | small controls on the page | white 20% | white 6% |
| `--glass-edge-soft` | ring on small controls | white 20% | white 6% |
| `--glass-soft-top` | top highlight on small controls and inputs | white 55% | white 24% |
| `--glass-shade` | drop shadow colour | foreground 35% | black 60% |
| `--glass-icon` | glyphs and placeholders on glass | muted-foreground | muted-foreground |
| `--ring-pill` | ring around status pills | white 85% | white 14% |

### Feature panels and CTA

- `--panel-dark`: 100° gradient, `oklch(from var(--primary) 0.31 0.09 h)` → neutral → `oklch(from var(--secondary) 0.32 0.09 h)`, darkened towards the bottom. Only the hue follows the brand, so it is the same panel in both themes. Secondary text: `--panel-dark-muted`.
- `--panel-ink`: neutral charcoal gradient. Secondary text: `--panel-ink-muted`.
- `--cta-fill` / `--cta-shadow`: primary button gradient (primary lightened 10% → primary), inner top highlight, coloured drop shadow. Derived from `--primary`.

## 4. Utilities and component classes

| Class | Kind | Gives you |
|---|---|---|
| `glass` | `@utility` | section surface: fill, blur, 1px edge, bright top edge, drop shadow |
| `glass-soft` | `@utility` | small control surface: fill, ring, top highlight (no blur, no drop shadow) |
| `page-title` | `@utility` | page-title (h1): extra-bold gradient text from `--title-fill` (primary tint top-left → foreground; dark fades darker bottom-right; white-based inside `.panel-dark` / `.panel-ink`). Put it on every page `h1` |
| `bg-cta` | `@utility` | primary gradient + shadow; pair with `bg-clip-border` |
| `.panel-dark`, `.panel-ink` | `@layer components` | feature panel background, white text, top highlight, shadow |
| `.panel-tile` | `@layer components` | stat tile inside a feature panel (white 9% + edge) |

Add single-purpose things as `@utility`, multi-property named things as `@layer components`. Don't use the word "demo" in class names.

## 5. Components (`client/src/components/ui`)

**Card** — `variant`: `glass` (default) · `inner` · `solid` · `dark` · `ink`. The card has its own vertical padding and gap; for section shells use `className="gap-0 rounded-2xl p-2"` and put a heading block (`px-4 pt-3.5 pb-4`) above the items.

**Button** — `default`: CTA gradient, the one primary action per group. `outline`: opaque card-coloured pill with soft shadow (secondary actions, the user pill, the active nav icon). `glass`: translucent icon button on the page. `ghost`, `link`, `secondary`, `destructive` as in shadcn. All are `rounded-full`. Row actions in tables are `h-10 w-full`; small card actions are `size="sm"` with `h-8 px-3`.

**Badge** — status pills: `variant="success" | "warning" | "pending"`. Solid fill, leading 14px icon, 11px semibold text, light ring, soft shadow.

**Input** — opaque `bg-card`, `rounded-full`, soft shadow, top highlight in dark. On the page (not inside a card) use `className="glass-soft border-transparent bg-transparent shadow-none dark:bg-transparent"`.

**Dialog** — opaque popover with a large shadow over a blurred `foreground/20` scrim.

## 6. Shape and spacing

- Radius scale (`--radius: 1rem`): `rounded-md` 12.8 · `rounded-lg` 16 · `rounded-xl` 22.4 · `rounded-2xl` 28.8 · `rounded-3xl` 35.2 px. Buttons, pills and inputs are `rounded-full`.
- **Concentric corners:** inner radius = outer radius − the padding between them. Section `rounded-2xl` (28.8) with `p-2` (8) → items `rounded-xl` (22.4). If you change the padding, change the inner radius with it.
- Page grid at desktop: 24px page padding and 24px gaps; 48px icon rail · fluid main column · 334px right column.
- Items inside a section are separated by 10px (`gap-2.5`). Icon buttons and the search field are 48px tall.

## 7. Type

Plus Jakarta Sans (Latin) + Noto Sans Bengali. Section titles 20px medium; hero title 22px semibold; body and table text 14px; secondary text 12px (11px in dense cards); uppercase micro-labels 10px with wide tracking. Client copy always goes through `content(english, bangla)`.

## 8. Patterns from the preview

- **Hero:** `Card variant="dark"`, title + muted subtitle, then a 4-column grid of `.panel-tile` stat tiles (round icon chip, uppercase label, big number + unit).
- **Table in a section:** glass section → `Card variant="solid"` shell with `overflow-x-auto` → real `<table>`; header row `bg-muted text-muted-foreground`, 44px tall; rows 66px with `border-border` hairlines between rows and columns; last column is the action button.
- **Item list:** glass section → stacked `inner` cards (title 14px medium, sub 11px muted, small outline button).
- **Tinted item cards:** `bg-linear-to-br from-card-inner from-40% to-sky-50 dark:to-sky-400/10` (very light tint in light, 10% tint in dark).
- **Neutral tiles** (icon squares inside cards): `bg-foreground/6`, not `bg-accent`.
- **Notification dot:** `bg-destructive` with `ring-white/70 dark:ring-background`.

## 9. Dark-mode checklist

- Every surface colour comes from a token; search the diff for `white`, `black`, `#` and Tailwind palette colours without a `dark:` partner.
- Inner cards are visibly brighter than their section; muted header rows are brighter than the card they sit in.
- Raised controls (icon buttons, inputs, outline buttons) show the top highlight.
- Text on glass uses `text-foreground` / `text-muted-foreground`, never a fixed grey.
- The primary button text is `text-primary-foreground` (dark on the light-blue dark-mode primary).

## 10. Trying a different palette

`client/src/glass-demo.css` holds the reference design's own colours (orange accent, mint/cream page). It is linked only on `/glass-demo`. To test a palette app-wide, link it after `globals.css` in `routes/__root.tsx`, compare, then unlink it; never paste trial colours into `globals.css`. Its light block is `:root:not(.dark)` and its dark block is `:root.dark` so each wins over the matching block in `globals.css`.

## 11. Known gaps

- Only `/theme-preview` and `/glass-demo` were built and checked against this system. Existing screens still mix older surfaces (`bg-card` panels, `bg-muted` page wrappers) and need a pass each.
- The dark neutrals were matched to the dark reference by eye, not pixel-sampled.
- `docs/design/base.md` predates the glass tokens.

## 12. Selected option cards

A selectable `inner` card (radio option) sets `data-selected={checked}` and styles the chosen state with `data-[selected=true]:` only, the same in both themes:
- the `glow-wave` utility: a U-shaped glow on the plain inner-card colour (near-white along the bottom edge, climbing the left and right edges, with uneven swells in the middle). The glow is capped at 11rem tall, so on tall cards (plan cards) it stays near the bottom edge. Colours are the `--glow-*` tokens (light: soft brand blue on white; dark: primary into deep blue).
- a primary outer glow under the card.
- a 1px highlight on all four edges in `--glass-edge-top`. Put it on a child that fills the card (`rounded-[inherit] group-data-[selected=true]:inset-ring group-data-[selected=true]:inset-ring-(--glass-edge-top)`), because the glow layers paint over the card's own inset shadows.

The popular plan card (the plan's `highlighted` flag, "Popular" in the admin editor) uses the same recipe in the secondary colour: add `glow-secondary` beside `glow-wave`, a secondary outer glow, and `Button variant="secondary"`. It glows at rest and stays pink when picked for checkout.

No ring, outline or real border for selection (a border shifts layout); the ring is reserved for keyboard focus. Example: `client/src/components/moderation/ai-analysis-card.tsx`.
