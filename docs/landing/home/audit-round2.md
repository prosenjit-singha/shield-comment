# Audit round 2: ShieldComment BD homepage (`home`)

Date: 2026-12-03 · Auditor: landing-auditor · Pages: http://localhost:5174/ (en) and http://localhost:5174/bn (bn)
Previous audits (unchanged): `audit.md` (baseline, FAIL), `audit-after.md` (round 1, FAIL)
Build measured: **production build**. The Docker container `shield-comment-client-1` was rebuilt by the builder (created 2026-12-03 15:11 +06, healthy). I did not rebuild or restart it, and I made no code edits or commits.
User decisions applied this round:
- Growth is the popular plan (admin data).
- The favicon (B3) is **deferred** by the user, so it is not counted as a blocker.
- The `৳` glyph must look identical on `/` and `/bn`.

## 1. Verdict: **FAIL**

Every round-2 change the builder claimed works, and nothing regressed. One claim is only partly true: the popular Growth card still has a **blue** drop shadow.

The verdict stays FAIL for one reason only: the Gate 4 performance blocker B1 from round 1 is still open. Lighthouse mobile (simulated) LCP is 3.3 s on `/` and 3.9 s on `/bn`, against a 2.5 s target. `/bn` scores Perf 80–88. Round 2 did not try to fix this, and it got no worse.

If the user accepts B1 as a known gap for now, the page is **PASS WITH FIXES**. The only other item is the Medium finding R2-M1.

## 2. Per-claim verification

| # | Builder claim | Result | Evidence |
|---|---|---|---|
| 1 | Pricing matches billing style: one rounded container, Growth with pink bottom glow + filled pink button, old pink outline and outer shadow gone, no card blue | **Partly passes** | One `Card rounded-2xl p-2` (28.8 px) holds 3 `variant="inner"` `rounded-xl` cards. Growth `::before`/`::after` carry the pink gradients. "Choose Growth" is filled `oklch(0.5 0.24 14)` with white text and `sheen-sweep`; Starter and Pro are outline. The `ring-2 ring-secondary` outline is gone. **But Growth's computed `box-shadow` is `oklch(0.51 0.21 258 / 0.6) 0 14px 32px -12px`, a primary-blue drop shadow,** and it shows as a blue haze under the card (`audit3-en-1440-light-pricing.png`, `audit3-bn-1440-dark-pricing.png`). See R2-M1. |
| 2 | `plan-card.tsx` shared with `/billing`: `surface` prop and landing branch removed, billing unchanged | **Pass** (code read, no login) | Before the change, `inner` was used only in the price `<span>` (line 138) and the `Card` branch (line 213). The remaining code is exactly the old `inner` branch: `variant="inner"`, `data-selected={selected \|\| plan.highlighted}`, `data-popular`, `data-[selected=true]:glow-wave`, `data-[popular=true]:glow-secondary`, the same shadows, the inset-ring child, and `text-4xl font-bold tracking-tight`. Both billing call sites only drop `surface="inner"`. **Billing has no visual change.** The blue shadow on the popular card (R2-M1) already existed on billing and is unchanged there. Only the landing changed: it moved from the old ring cards (`text-3xl font-semibold` price) to the billing look. |
| 3 | Theme toggle: correct aria-label en/bn, works, 44 px | **Pass** | 44×44 at 375, 768 and 1440. Labels are "Switch to dark theme" / "Switch to light theme" and "ডার্ক থিমে যান" / "লাইট থিমে যান", matching the state. A click flips `html.dark` (body becomes `oklch(0 0 0)`) and the label; a second click flips back; the choice persists in `localStorage`. No console errors or hydration warnings. Nit: the element renders as `type="submit"` (no form, so harmless). |
| 4 | Mobile bar < md: Log in always on the left; trial CTA on the right only when no other primary is visible; covers no content at page end; never two filled primaries | **Pass** | At 375, Log in (82×44) is always shown. The bar is 69 px tall (743–812). I scrolled the whole page in 120 px steps (71 samples, en, light). **0 samples** had a page primary (`hero-primary`, `how-primary`, `footer-primary`) and the sticky CTA together, and **0** had neither. At max scroll the footer's last link ends at 715 px, above the bar's top at 743 px. S4 now hides the sticky CTA (`audit3-en-375-light-how-cta.png`, M-B fixed); in pricing it shows (`audit3-en-375-light-pricing-sticky.png`). At 768 and above the bar is `display: none`. |
| 5 | `৳` on `/` is Noto Sans Bengali via the 1.3 KB subset; the full 108 KB Noto is not fetched on `/` | **Pass** | `document.fonts` on `/` has "Noto Sans Bengali Taka" (U+9F3) loaded. Lighthouse network on `/` shows the subset as a **1,308-byte data URI inlined in the CSS** (no extra request) and no `noto-sans-bengali-bengali-*.woff2`. On `/bn` the full file (108,538 B) loads as before. **Identical glyph:** ten `৳` at 40 px / 600 measure **240.8125 px on both `/` and `/bn`**. Visually the same bold Noto `৳` (`audit3-en-375-light-fold.png` vs `audit3-bn-375-light-fold.png`); round 1 showed a thin system glyph. |
| 6 | Light-mode closing CTA: label ≥ 4.5:1, fill ≥ 3:1 | **Pass** (computed + pixels) | Computed in a light root: fill `linear-gradient(oklch(0.748 0.126 258), oklch(0.72 0.14 258))` (dark-theme blue), label `oklch(0.145 0.02 260)`, 16 px / 600. Sampled pixels (my own PNG decoder on `audit3-en-375-light-footer-cta.png` at 2× DPR): fill 109,166,251 → 120,174,252, darkest label pixel 6,10,18 → **label 8.0–8.7:1**. Fill against panel pixels beside, above and below the button (including the cyan glow side) → **3.6–5.97:1** (the worst is next to the cyan glow; it still passes). The fix is `:root, .dark { --cta-fill; --cta-shadow }` in `globals.css`. |
| 7 | Lighthouse mobile ×2 on `/` and `/bn`: no regression against audit-after.md | **Pass** (no regression), **targets still missed** | See §3. en Perf 92–93 (was 92–93), LCP 3.3 s (3.3). bn Perf 80–88 (80–81), LCP 3.9 s (3.9), TBT 80–350 ms (330–370). A11y/BP/SEO 100, CLS 0. Observed LCP still equals FCP. |
| 8a | M-A fixed (wordmark one line at 375) | **Pass** | One line box for "ShieldComment BD" on en and bn at 375. Log in moved to the bottom bar below md. |
| 8b | M-B fixed (S4 + sticky) | **Pass** | See claim 4 |
| 8c | L-C fixed (simulator empty space at 1440) | **Pass** | `lg:min-h-[22rem]`: card 364 px, 24 px under the last row (= padding). It was about 75 px |
| 8d | L-D fixed ("instant") | **Pass** | en: "can get an automatic reply from your Page". bn: "অটো-রিপ্লাই পেতে পারে" ("সাথে সাথে" removed) |
| 8e | L-B declined: struck text wraps to two lines | **Reason accepted** | At 375 the scam comment wraps to two lines (round-1 screenshots). A single `::after` `scaleX` bar can strike only one line. `text-decoration` follows each line box, so animating its color is the only faithful way. The cost is one 300 ms repaint of two short paragraphs, played once. Close L-B as won't-fix. |

## 3. Lighthouse 12, mobile (`--form-factor=mobile --screenEmulation.mobile`), production Docker build

| Run | Throttling | Perf | A11y | BP | SEO | FCP | LCP | TBT | CLS | Round 1 |
|---|---|---|---|---|---|---|---|---|---|---|
| `/` #1 | simulated | 92 | 100 | 100 | 100 | 1.0 s | **3.3 s** | 130 ms | 0 | 93 / 3.3 s / 40 ms |
| `/` #2 | simulated | 93 | 100 | 100 | 100 | 1.1 s | **3.3 s** | 50 ms | 0 | 92 / 3.3 s / 110 ms |
| `/bn` #1 | simulated | **80** | 100 | 100 | 100 | 1.0 s | **3.9 s** | **350 ms** | 0 | 80 / 3.9 s / 370 ms |
| `/bn` #2 | simulated | **88** | 100 | 100 | 100 | 1.1 s | **3.9 s** | 80 ms | 0 | 81 / 3.9 s / 330 ms |
| `/` | applied (devtools) | 89 | – | – | – | 2.9 s | **2.9 s** | 110 ms | 0 | 88 / 3.0 s |
| `/bn` | applied (devtools) | **70** | – | – | – | 3.2 s | **3.2 s** | **660 ms** | 0 | 70 / 3.3 s |
| Targets | | ≥ 90 | ≥ 95 | ≥ 90 | ≥ 90 | | ≤ 2.5 s | ≤ 200 ms | ≤ 0.1 | |

Observed (unthrottled) FCP = LCP in all four simulated runs: en 913–920 ms, bn 907–1,023 ms. The LCP element is still the hero subhead, and 2.8 s (en) / 3.4 s (bn) of the simulated LCP is render delay. The diagnosis and fix plan for B1 in `audit-after.md` §7 still apply: page parse and layout before first paint, plus render-blocking CSS. Unused JS is 44 KiB (45 before).

## 4. Gate table

| Gate | Round 1 | Round 2 | Note |
|---|---|---|---|
| 1. Screenshots | PASS | **PASS** | 375/768/1440, light and dark, en and bn. No horizontal overflow at 375 or 768. Wordmark on one line. The bar covers nothing at the page end. Reduced motion is unchanged from round 1 (the simulator CSS is the same; not re-run). |
| 2. Conversion + Orbix | PASS WITH FIXES | **PASS WITH FIXES** | Orbix #22 Pricing now passes (a popular plan is marked). Count: 13 pass / 7 fail / 6 not verifiable. Above the fold 5/8, page checks 6/8, same as round 1. |
| 3. Brand fidelity | PASS WITH FIXES | **PASS WITH FIXES** | `৳` matches `/bn`. Pink appears only on the popular plan's glow and button. R2-M1: a blue shadow on the pink card mixes the blue (act / current) and pink (popular) roles. Favicon deferred by the user. |
| 4. Lighthouse + a11y | FAIL | **FAIL** | Light-mode CTA contrast fixed (B-new-1 closed). B1 performance still open (§3). |

## 5. Findings

### Blockers
**B1 (open since baseline, no regression). Mobile LCP 3.3 s (`/`) and 3.9 s (`/bn`). `/bn` Perf 80–88 and TBT up to 350 ms (simulated) or 660 ms (devtools).** The fix plan is unchanged from `audit-after.md` §7 and the fix list below.

### Deferred (not counted)
- **B3 favicon:** `client/public/favicon.svg` is still the template mark. Deferred by the user.

### Medium
**R2-M1. The popular (Growth) card has a blue drop shadow under its pink glow, on the landing and on `/billing`.**
- Location: `client/src/components/plans/plan-card.tsx`, the `Card` className. `data-selected={selected || plan.highlighted || undefined}` also marks the popular plan as selected. Both `data-[selected=true]:shadow-[…var(--primary)…]` and `data-[popular=true]:shadow-[…var(--secondary)…]` then match, and the primary one wins the cascade.
- Evidence: Growth's computed `box-shadow` is `oklch(0.51 0.21 258 / 0.6) 0 14px 32px -12px`. A blue haze shows under the card (`audit3-en-1440-light-pricing.png`; fainter in dark, `audit3-bn-1440-dark-pricing.png`). This contradicts "no card is blue". The user asked for blue to mean the visitor's current plan, which the landing never knows.
- Fix: keep the edge highlight but let popular own its shadow. Either change the primary shadow variant to `data-[selected=true]:not-data-[popular=true]:shadow-[…primary…]`, or reorder or raise the specificity so the `data-[popular=true]` shadow wins. Check that `glow-wave` is not also painting under `glow-secondary` (computed `::before`/`::after` are pink today, so the glow is right; only the shadow is wrong). This changes `/billing` too (the popular card loses its blue shadow), which matches the documented rule "the popular plan always glows pink".
- Expected impact: one clear pink "popular" signal, and blue kept for "current plan", as the user asked.

### Low
- **R2-L1.** `ThemeToggle` renders `type="submit"` (`client/src/components/theme-toggle.tsx`). Pass `type="button"`.
- **R2-L2.** The sticky-bar observer counts a page CTA as visible even when it sits only under the 69 px bar (bottom 69 px of the viewport). For a moment while scrolling, the only primary on screen can be hidden behind the bar. Give the observer `rootMargin: '0px 0px -72px 0px'`.
- **R2-L3 (pre-existing, not in this round's scope).** The EN/বাং language pill segments are 44×32 px. That meets WCAG 2.2's 24 px minimum but not the brand lock's 44 px tap target.
- **L-B:** closed as won't-fix (reason accepted, claim 8e).

## 6. Diff scope (round 2)
- `git diff --stat -- client/src`: 17 files (+917 / −265). New since round 1:
  - `client/src/components/theme-toggle.tsx` (new);
  - `client/src/assets/fonts/noto-sans-bengali-taka-wght.woff2` (1,308 B, OFL subset, made with `pyftsubset` per the CSS comment);
  - `routes/_app/billing.tsx` (only the `surface="inner"` props removed);
  - `plan-card.tsx` (landing branch removed);
  - `globals.css` (`Noto Sans Bengali Taka` `@font-face`, `--font-latin` now includes it, `--cta-fill`/`--cta-shadow` also declared on `.dark`);
  - `landing-page.tsx` (nav toggle, Log in moved to the bar below md, pricing container, observer target, copy and min-h tweaks).
- No color literals or palette classes were added. The only new raw values are Tailwind shadow/size arbitraries that use tokens.
- `favicon.svg` and `register.tsx` remain untouched (the favicon is deferred, H5 excluded).

## 7. What I ran
- Lighthouse CLI (`npx -y lighthouse@12 … --form-factor=mobile --screenEmulation.mobile`): 2 simulated runs + 1 `--throttling-method=devtools` run per page, sequential, nothing else running. JSON is in the session scratchpad.
- Chrome DevTools MCP in an isolated context on its own tab (closed afterwards):
  - 375×812, 768×1024 (mobile, touch) and 1440×900, light and dark, en and bn;
  - computed styles, `document.fonts`, glyph-advance measurement, theme toggle clicks;
  - a 71-step scroll sweep of the mobile bar;
  - console errors and warnings (none).
- A small node PNG decoder for the pixel contrast sample: `C:\Users\PROSEN~1\AppData\Local\Temp\claude\8b7f9d09e8407d33\f2ca944e-9daa-49cc-8060-6b9470627ae7\scratchpad\png-sample.js`.
- `git diff` of `plan-card.tsx` and `billing.tsx`, plus `git show HEAD:` of `plan-card.tsx`, to prove billing is unchanged.
- Screenshots: `docs/landing/home/screenshots/audit3-*.png`, 11 files:
  - en: `375-light-fold`, `375-light-how-cta`, `375-light-pricing-sticky`, `375-light-footer-cta`, `1440-light-fold`, `1440-light-full`, `1440-light-pricing`;
  - bn: `375-light-fold`, `375-light-full`, `768-light-fold`, `1440-dark-pricing`.

## 8. Not verifiable here
- `/billing` rendering (needs a login; verified by code only).
- Field data, Search Console, GA4, real devices, `/register` submission: same as round 1.
- A separate axe or WAVE run: Lighthouse's axe checks pass. The gradient CTA was checked by hand (claim 6).

## Fix list for landing-builder
1. **B1 (blocker, perf), unchanged from round 1:**
   - (a) `content-visibility: auto` + `contain-intrinsic-size` on S2–S8;
   - (b) inline or split the critical CSS;
   - (c) initial JS from 198 KB to 150 KB gzip or less (why are `auth-client` and `createServerFn` preloaded on `/`?);
   - (d) `/bn` SSR HTML to 90 KB or less.

   Target: LCP ≤ 2.5 s, Perf ≥ 90, TBT ≤ 200 ms on `/` and `/bn` (Lighthouse mobile, 2 runs each, Docker production build).
2. **R2-M1:** in `plan-card.tsx`, make the popular card's shadow pink, not blue. Scope the primary shadow to `data-[selected=true]:not-data-[popular=true]`, or let `data-[popular=true]` win. Recheck `/billing` by code and the landing visually.
3. **R2-L1:** `type="button"` on `ThemeToggle`.
4. **R2-L2:** add `rootMargin: '0px 0px -72px 0px'` to the `MobileCtaBar` IntersectionObserver.
