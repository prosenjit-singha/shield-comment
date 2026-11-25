---
name: dashboard-design
description: Use when building, restyling or reviewing any logged-in client dashboard screen (cards, tables, stat panels, forms, top bar, nav) so it matches the ShieldComment glass design system in light and dark mode. Covers the glass tokens and utilities in client/src/globals.css, the Card / Button / Badge / Input variants, the concentric radius rule and how to verify against the reference screenshots.
---

# Dashboard design (ShieldComment client)

The client app uses a glassmorphism system: a tinted page gradient, translucent **section** cards on top of it, and opaque **item** cards inside those. Brand hues (Meta blue `--primary`, pink `--secondary`) tint everything; no screen hard-codes a colour.

**Read `design.md` in this folder before writing UI.** It has the layer model, every token, the component variants and the rules. Then look at the target:

- `reference/light.png` and `reference/dark.png` — the look to match (full-page shots of `/theme-preview`).
- Live: `client/src/components/theme-preview/theme-preview.tsx`, served at `/theme-preview` (brand colours) and `/glass-demo` (reference orange). Copy patterns from it.

## Workflow

1. Read `design.md`, open both reference images.
2. Build with `components/ui/*` and the existing utilities. Do not invent colours, CSS variable names or one-off shadows; if something is missing, add a token to `globals.css` for **both** `:root` and `.dark`.
3. Check both themes. The page has a theme toggle; in Playwright use `colorScheme: 'light' | 'dark'` (the boot script follows the system scheme).
4. Verify in the browser, not by reading classes: screenshot, compare with the reference images, and sample pixels when a colour matters.
5. Run `cd client && npx tsc -b && npx oxlint && npx vitest run src/lib/contrast.test.ts`.

## Hard rules (the ones that were got wrong before)

- Section card = `<Card>` (glass). Item inside it = `<Card variant="inner">`. Never put glass inside glass.
- Inner radius = outer radius − padding. With the project scale: outer `rounded-2xl` + `p-2` → inner `rounded-xl`.
- In dark, an inner card must be brighter than its section. Don't raise `--glass-fill`; it is low on purpose.
- Primary buttons use the default `Button` variant only. Its fill runs under the border (`bg-clip-border`); a transparent border over a clipped fill shows a pale ring.
- `--primary` / `--secondary` must keep 4.5:1 (`src/lib/contrast.test.ts`). Never change them to match a mock-up; put trial colours in `client/src/glass-demo.css`.
- No hard-coded `white` / `bg-white` / `from-white` surfaces: use `bg-card`, `bg-card-inner`, `from-card-inner`.
- The local site on port 5174 is a Docker production build: `docker compose up -d --build client` after changes.
