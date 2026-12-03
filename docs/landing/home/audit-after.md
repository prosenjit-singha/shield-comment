# Audit: ShieldComment BD homepage, after the redesign (`home`)

Date: 2026-12-03 · Auditor: landing-auditor · Pages: http://localhost:5174/ (en) and http://localhost:5174/bn (bn)
Inputs: `docs/landing/home/spec.md` (H1 variant A), `docs/landing/brand-lock.md`, `docs/landing/home/brief.md` §7, baseline `docs/landing/home/audit.md` (FAIL, unchanged)
Build measured: **production build**. The Docker container `shield-comment-client-1` (`runtime` stage, created 2026-12-03 10:59 +06, healthy), as the builder left it. I did not rebuild or restart it and started no Vite server. Live pricing rendered (`/api/plans` 200).
Code reviewed: the uncommitted diff under `client/src` (16 files, +820 / −217, plus the new `client/src/lib/legal-meta.ts`).

## 1. Verdict: **FAIL**

The redesign is a large step forward. LCP no longer jumps after hydration. The dark footer is fixed, the CTA now mentions the trial, and 9 of the baseline's 18 findings are closed. It still fails 2 gates:
- **Gate 4, performance.** Lighthouse mobile (simulated) LCP is 3.3 s on `/` and 3.9 s on `/bn`, against a 2.5 s target. `/bn` scores Perf 80–81 and TBT 330–370 ms. The builder's own numbers are confirmed, and they miss the spec's own guardrail.
- **Gate 4, accessibility (new in this build).** In **light mode** the closing CTA button has a dark label on the light-theme blue: 3.4–4.1:1, below the 4.5:1 AA minimum. Its fill also sits at only 2.2–2.9:1 against the dark panel (3:1 needed). Lighthouse reports A11y 100 because axe cannot score text on a gradient background, so its contrast check skips this button. The builder's contrast test assumes the dark-theme fill, which is not what the browser renders.

The favicon blocker (B3) is still open, but it is on hold for the user's OK and is not a builder defect.

## 2. Gate table

| Gate | Baseline | Now | Evidence |
|---|---|---|---|
| 1. Screenshot review (375/768/1440, light + dark, reduced motion) | PASS (medium notes) | **PASS** (medium notes) | 20 new screenshots `screenshots/audit2-*.png`. At 375: H1 141–292 px, CTA 452–500 px, trust row 600–676 px, all above the 812 px fold. `scrollWidth` = viewport at 375 and 768 (no overflow). CLS 0 in every run. With reduced motion there are 0 running animations, all chips are at opacity 1 and Lenis does not load. Without it the simulator finishes in under 2.5 s and ends with every chip at opacity 1. The sticky bar is SSR-hidden (`aria-hidden`, `inert`, `translate-y-full`). Notes: the wordmark wraps at 375, and two primaries share one viewport at the S4 CTA (M-A, M-B). |
| 2. Conversion + Orbix | FAIL (no blockers) | **PASS WITH FIXES** (no blockers) | Above the fold 5/8 (was 4/8). Orbix 12 pass / 8 fail / 6 not verifiable (was 10/10/6). Page checks 6/8 (was 3/8). The remaining fails are perf, missing proof that does not exist yet, and the excluded H4/H5 items. |
| 3. Brand fidelity | FAIL (2 blockers) | **PASS WITH FIXES** (B3 on hold) | B2 fixed: in dark mode the panel is the `panel-dark` gradient with white text (`audit2-en-375-dark-footer-cta.png`). No color literals or palette classes were added. Type, radius, imagery, voice and motion all match the lock (table §3.3). B3: `favicon.svg` is still `#863bff` (excluded on purpose, waiting for the user's OK). |
| 4. Lighthouse + a11y | FAIL | **FAIL** | Perf: en 92–93, bn 80–81 (simulated). LCP: en 3.3 s, bn 3.9 s. TBT: bn 330–370 ms. A11y/BP/SEO 100. A manual contrast check found the light-mode closing CTA at 3.35–4.14:1 (serious, missed by axe). |

## 3. Scores

### 3.1 Lighthouse 12, mobile (`--form-factor=mobile --screenEmulation.mobile`), production Docker build
| Run | Throttling | Perf | A11y | BP | SEO | FCP | LCP | TBT | CLS | SI | Baseline LCP |
|---|---|---|---|---|---|---|---|---|---|---|---|
| `/` #1 | simulated | 93 | 100 | 100 | 100 | 1.1 s | **3.3 s** | 40 ms | 0 | 1.6 s | 5.0 s |
| `/` #2 | simulated | 92 | 100 | 100 | 100 | 1.0 s | **3.3 s** | 110 ms | 0 | 1.6 s | 5.1 s |
| `/bn` #1 | simulated | **80** | 100 | 100 | 100 | 1.0 s | **3.9 s** | **370 ms** | 0 | 1.9 s | 5.2 s |
| `/bn` #2 | simulated | **81** | 100 | 100 | 100 | 1.0 s | **3.9 s** | **330 ms** | 0 | 1.9 s | 5.1 s |
| `/` | applied (devtools) | 88 | – | – | – | 3.0 s | **3.0 s** | 110 ms | 0 | 3.0 s | 7.0 s |
| `/bn` | applied (devtools) | **70** | – | – | – | 3.3 s | **3.3 s** | **650 ms** | 0 | 3.3 s | 3.1 s |
| Targets | | ≥ 90 | ≥ 95 | ≥ 90 | ≥ 90 | | ≤ 2.5 s | ≤ 200 ms | ≤ 0.1 | | |

Builder's claim vs measured: en Perf 90–92 / LCP 3.26 s → **confirmed** (92–93 / 3.3 s). bn Perf 81–87 / LCP 3.86 s / TBT 149–317 ms → **confirmed or slightly worse** (80–81 / 3.9 s / 330–370 ms). A11y/BP/SEO 100 and CLS 0 → **confirmed**.

Diagnosis (evidence):
- **The late-LCP bug from B1 is fixed.** In every Lighthouse run the observed LCP equals the observed FCP (en 833 ms, bn 996 ms unthrottled). A DevTools trace (412 px, 4× CPU, Slow 4G, cache off) and a `PerformanceObserver` both recorded **one** LCP entry, at 2,390 ms, which is also the FCP. OverlayScrollbars is gone from `/` (`data-overlayscrollbars-initialize` absent, no viewport wrapper), and the FB SDK is not injected.
- **What is left is render delay before first paint** (en 2.8 s, bn 3.4 s simulated; 1.8 s in the trace). Two causes:
  1. The render-blocking `globals-*.css` (26 KB gzip; the trace estimates 473 ms of savings).
  2. The root document task, i.e. HTML parse, style and layout: 674 ms on en and **1,073 ms on bn** in the unthrottled bootup, and 2,046 ms on bn with devtools throttling (long tasks of 966 + 435 + 435 ms). Bengali shaping and layout over the whole 107 KB page makes `/bn` the heavier one.
- Budgets (spec §4): landing chunk 10 KB gzip (≤ 35 ✓), CSS 26 KB (≤ 30 ✓), fonts on `/` = Jakarta latin only (✓, Noto Bengali no longer fetched on `/`), third-party scripts 0 (✓). **Initial JS 198 KB gzip** across 27 module preloads, over the 150 KB budget (`index` alone is 102 KB). **SSR HTML on `/bn` is 107 KB**, over the 90 KB budget (`/` is 89 KB). Unused JS is down to 45 KiB (from 111 KiB). `motion` and Animate UI are no longer in the landing graph (only a lazy preload-map entry in `index`).

### 3.2 Checklists, before → after
| Checklist | Baseline | Now |
|---|---|---|
| Above-the-fold self-check | 4 / 8 | **5 / 8** |
| Orbix 26 | 10 pass / 10 fail / 6 NV | **12 pass / 8 fail / 6 NV** |
| Page conversion checks | 3 / 8 | **6 / 8** (1 not verified) |

#### Above the fold
| Check | Baseline | Now | Evidence |
|---|---|---|---|
| Outcome headline | Pass | Pass | "Stop bKash scam comments from stealing your ad sales" (variant A) |
| Subhead says who it's for | Pass (weak) | **Pass** | Eyebrow "For F-commerce shops in Bangladesh" + "your Facebook and Instagram ads" |
| Exactly one primary CTA | Fail | **Pass** | 375 fold: hero CTA only (sticky bar hidden while the hero CTA is visible). 768/1440: nav CTA is `outline`, "See plans and prices" is a text link (`audit2-en-768-light-fold.png`, `audit2-en-1440-light-fold.png`) |
| Friction-free CTA | Fail | Fail (excluded) | The label and microcopy now say "No payment needed", but `/register` still has 4 fields (SIGNUP-1/2 not approved, excluded on purpose) |
| Name+number trust before first feature | Fail | Fail (accepted trade-off T1) | A 4-fact trust row is above the fold at 375 (600–676 px). No real number exists (brief §7). Nothing was invented, which is correct. |
| Real product visual | Pass | Pass | Coded simulator, now labelled "Example" |
| Mobile CTA visible or sticky | Pass | Pass | Hero CTA at 452–500 px; sticky bar after it scrolls out |
| LCP < 2.5 s | Fail | **Fail** | 3.3 / 3.9 s simulated (trace: 2.39 s) |

#### Page conversion
| Check | Baseline | Now | Evidence |
|---|---|---|---|
| ≥ 3 CTA touchpoints | Pass | Pass | nav, hero, S4, 3 plan buttons, agency link, footer, sticky (10 `data-cta` hooks in SSR) |
| Section order | Fail | Fail (no proof exists) | The S5 comparison was added. A proof section still can't exist (brief §7). |
| Headings answer buyer questions | Pass | Pass | "What are bad comments costing your ads?", "How do I set it up?", "Why not just hide them yourself?", "How much does it cost?" |
| ≤ 5 nav, pricing one click away | Pass (desktop) | **Pass** | "Pricing" link at 768–1023 (M4 fixed). 375 uses the hero text link. |
| Forms success/error states | Not verified | Not verified | No form on the landing; `/register` not submitted |
| Pricing transparent | Pass | Pass | Live ৳, list price, promo, yearly, trial terms |
| Proof at moments of doubt | Fail | **Pass** | Reassurance row under the plans: "Trial needs no payment · Invoice for every payment · Refund policy · Official Meta login" + agency line |
| No invented proof | Pass | Pass | §5 below |

#### Orbix 26 (changes only; the rest are as in the baseline)
| # | Check | Baseline | Now | Evidence |
|---|---|---|---|---|
| 5 | Broken links | Pass | Pass | New links `/bn/refund-policy`, `/register?plan=pro&interval=month` → 200, 0 redirects |
| 6 | Branded 404 | Fail | **Pass** | `/nope-404` → 404 with "Back to home", "See pricing" (`/#pricing`), "Sign up free" |
| 7 | Schema | Fail (partial) | **Pass** | `SoftwareApplication` + `Offer` + `Organization` + `FAQPage` (10 Q&A). `Organization.logo` is held until B3. Rich Results Test is still not verifiable here. |
| 12 | LCP | Fail | Fail | 3.3 / 3.9 s simulated |
| 13 | INP (lab) | Fail | Fail | en TBT 40–110 ms ✓, bn 330–370 ms ✗ |
| 15 | Assets | Fail | Fail (improved) | Bengali font off `/` ✓, unused JS 45 KiB (was 111). Initial JS 198 KB gzip vs a 150 KB budget; 27 module requests on HTTP/1.1 |
| 16 | Full speed pass | Fail | Fail | en 92–93 ✓, bn 80–81 ✗ |
| 18 | Testimonials | Fail | Fail | None exist (PENDING) |
| 20 | Accessibility | Pass | **Fail (new)** | Light-mode closing CTA contrast (B-new-1) |
| 22 | Pricing | Fail | Fail (excluded) | `/api/plans`: all `highlighted: false`, `description: null` (H4, admin data) |
| 23 | Signup | Fail | Fail (excluded) | 4 fields (H5 / SIGNUP-1/2) |
| 24 | CTAs | Fail | **Pass** | Trial-aware labels everywhere ("Start your free 7-day trial" / "৭ দিনের ফ্রি ট্রায়াল শুরু করুন", short "Start free trial"), one primary per viewport except the S4 + sticky case (M-B) |
| 8–11, 25, 26 | | NV | NV | Unchanged: Search Console, Screaming Frog, ad message match, e2e form submit |

### 3.3 Brand fidelity (brand-lock check)
| # | Check | Result | Evidence |
|---|---|---|---|
| 1 | Color | **Pass** | Added lines grep: no `#hex`, `rgb(`, `oklch(` or palette classes in the landing code. The only `oklch` literals are in `contrast.test.ts`. Pink is used only for "hidden" chips and the X icons; blue for act/kept. The closing CTA's light-mode color mix is a token-scoping bug, filed under a11y (B-new-1). |
| 2 | Type | Pass (Low note) | Plus Jakarta 600 headings, Noto Sans Bengali on `/bn`. Spec T6 allowed the system font only for the "বাং" pill on `/`. The build gives the whole English page a `font-latin` stack, so every `৳` on `/` also renders in the OS font (L-A). |
| 3 | Radius | Pass | Pills/CTA/chips `rounded-full`, cards `rounded-3xl`, rows and bubble `rounded-2xl` |
| 4 | Imagery/icons | Pass | lucide icons in `bg-primary/10` wells; no images |
| 5 | Motion | Pass (Low note) | CSS-only, plays once, reduced-motion verified, H1 and CTA static. The strike animates `text-decoration-color` (a paint, not GPU-only) instead of the spec's `scaleX` bar (L-B). Lenis loads on first input instead of in idle time (stricter than T7, fine). |
| 6 | Voice | Pass | "within seconds" is gone (H3 fixed). The banned-word grep matches only "instant" (S3 tile 3, spec-approved copy, no number). bn parity: no English-only strings on `/bn` besides brand, plan, payment names and sample comments. |
| 7 | Logo | Pass with note | Glyph + wordmark unchanged. At 375 the wordmark wraps onto two lines (M-A). Favicon still template purple (B3, on hold). |
| 8 | Recognisable in 2 s | Pass | Same blue/pink page glow, glass-light cards, pill CTAs. The dark closing band now matches both themes (`audit2-en-1440-*-full.png`). |

## 4. Baseline findings: fixed / still failing / excluded

| ID | Baseline finding | Status | Evidence |
|---|---|---|---|
| B1 | Mobile LCP 5.0–5.2 s | **Still failing (improved)** | 3.3 s en / 3.9 s bn simulated. Late LCP entry fixed; render delay remains |
| B2 | Dark footer turns into a white slab | **Fixed** | `panel-dark` in both themes (`audit2-en-375-dark-footer-cta.png`). Introduced B-new-1 in light mode |
| B3 | Purple template favicon | **Excluded (on hold)** | `favicon.svg` still `fill="#863bff"`, not in the diff. Waits for the user's OK |
| H1 | CTA hides the trial | **Fixed** | Trial-aware label + "No payment needed" + price line, from loader data (SSR, CLS 0) |
| H2 | No trust signal near CTA | **Fixed (within T1)** | 4 verifiable facts under the CTA, above the fold at 375. No number invented |
| H3 | Unmeasured "within seconds" | **Fixed** | "as soon as they're posted" / "পোস্ট হওয়ার সাথে সাথেই" |
| H4 | No popular plan, no descriptions | **Excluded (admin data)** | `/api/plans` unchanged (`highlighted: false`, `description: null`) |
| H5 | 4-field sign-up | **Excluded** | `client/src/routes/register.tsx` not in the diff |
| M1 | Bangla H1 lines overlap | **Fixed** | bn H1 30 px / 37.5 px, `tracking-normal`. Line boxes 140–178 / 178–216, no overlap |
| M2 | Two primaries per viewport | **Partly fixed** | Hero, nav and fold fixed. New case at S4 (M-B) |
| M3 | Bengali font on `/` | **Fixed** | Lighthouse network: only `plus-jakarta-sans-latin` on `/` |
| M4 | No section links below 1024 | **Fixed** | "Pricing" link at 768–1023 |
| M5 | No Organization schema | **Fixed** | `Organization` JSON-LD present (logo pending B3) |
| L1 | "Live" pulse on sample comments | **Fixed** | "Example" / "উদাহরণ", no pulse, `role="figure"` with an "Example:" label |
| L2 | 404 links home only | **Fixed** | Pricing + sign-up added |
| L3 | "Watch ROAS climb" | **Fixed** | "Buyers see a clean comment section" |
| L4 | `text-[11px]` chips | **Fixed** | `text-xs` |
| L5 | `h3` inside `summary` | Still present (accepted Low) | `landing-page.tsx:727` |

## 5. Proof honesty
Every number and proof item on the page traces to a source:
- ৳499 / ৳1,499 / ৳3,999, the promo labels, "7-day", "300 comments", the Pro plan's 25 Pages and 10 seats: live `/api/plans`.
- 3× ROAS and 8%: labelled "Estimate".
- "৳0 in fees", "Free" and "A monthly salary per shift": no figures invented (spec T8).
- Trust facts: brief §7.

No testimonials, logos, ratings or counts. **Pass.**

## 6. Scope check of the diff (`git diff --stat` / `git diff -- client/src`)
- **In spec:** `landing-page.tsx` (all sections), `globals.css` (`--font-latin` + simulator keyframes only, no token changes), `landing.ts` (`trialPlan`, `agencyPlan`, `lowestMonthlyPrice`, font preloads), `seo.ts` (FAQ reorder + new item, `Organization`, `isLandingPath`), `__root.tsx` (OverlayScrollbars lazy and skipped on `/` and `/bn`, FB SDK skipped there, 404 links), `index.tsx` / `bn.tsx` (preloads), tests.
- **Outside the landing component, justified by spec §4 step 4 ("keep motion / Animate UI out of what `/` loads"):**
  - `app-providers.tsx`: the root `Toaster` and `TooltipProvider` were removed.
  - `_app.tsx`: the `Toaster` moved there.
  - `plan-card.tsx`: the default `IntervalSwitch` is now a plain CSS switch (the `rail` variant used by `/billing` is unchanged).
  - `legal-meta.ts`, `legal.ts`, `legal-links.tsx`: titles split out of the large legal texts.

  Regression check: `toast` is only used by `plan-banner.tsx` inside `_app`, and `ui/tooltip` has no users (the Recharts `Tooltip` is unrelated). I found no break. A product owner should know that the root no longer provides toasts outside `_app`.
- **Excluded items are really excluded:** no diff to `client/public/favicon.svg`, `client/src/routes/register.tsx`, `backend/` or `admin/`.
- Tests: `npx vitest run` on `-landing`, `-app`, `seo` and `contrast` → **111/111 pass**. The new contrast test passes but asserts the wrong pair for light mode (see B-new-1).

## 7. Findings by severity

### Blockers
**B1 (still failing). Mobile LCP 3.3 s (`/`) and 3.9 s (`/bn`). `/bn` Perf 80–81 and TBT 330–370 ms.** *Gate 4.*
- Location: page-wide. The LCP element is the hero subhead `<p>` (`landing-page.tsx:257`) on both pages.
- Evidence: §3.1. Render delay is 2.8 s (en) and 3.4 s (bn) of LCP. The root document task is 674 ms (en) and 1,073 ms (bn) unthrottled, plus the render-blocking CSS (473 ms estimated). The late-LCP cause is fixed.
- Fix, in order:
  1. Add `content-visibility: auto` with `contain-intrinsic-size` to the below-the-fold sections (S2–S8, plus the plan cards and FAQ). This lets Chrome skip style and layout for about 80% of the DOM before first paint. It is the cheapest lever for the long bn layout task.
  2. Spec step 8: inline the critical above-the-fold CSS, or move the dashboard-only utilities out of `globals.css`.
  3. Cut the initial JS from 198 KB to the 150 KB budget. Check why `auth-client` (15 KB) and `createServerFn` (12 KB) are preloaded on the landing.
  4. Trim the `/bn` SSR HTML to 90 KB or less. The 72 inline SVGs are 25 KB: dedupe the repeated plan-card check icons with an SVG `<use>` sprite.
  
  Re-measure 2× per page after each step.
- Expected impact: LCP 2.5 s or less and Perf 90 or more on `/bn`. Bangla visitors from Facebook on 4G (the core audience) are the ones losing the most time today.

**B-new-1 (new). In light mode the closing CTA label fails contrast: dark ink on the light-theme blue, 3.35–4.14:1. The button fill is 2.24–2.87:1 against the panel.** *Gate 4 (serious, WCAG 1.4.3 and 1.4.11).*
- Location: `landing-page.tsx:744` (`className="dark panel-dark …"`) together with `globals.css:133` (`--cta-fill` is declared in `:root`).
- Evidence: computed styles in light theme give `[data-cta="footer-primary"]` the background `linear-gradient(oklch(0.559 0.189 258), oklch(0.51 0.21 258))`, which is the **light** primary, and the color `oklch(0.145 0.02 260)`, the **dark** ink. The `dark` class re-scopes `--primary-foreground`, but `--cta-fill` was already resolved at `:root` with the light `--primary`, so the fill does not follow. Screenshots: `audit2-en-375-light-footer-cta.png`, `audit2-en-1440-light-full.png`. Dark mode is correct (`audit2-en-375-dark-footer-cta.png`). Lighthouse a11y does not catch it because axe skips text on gradient backgrounds. `contrast.test.ts` checks `dark('primary-foreground')` against the dark `ctaTop`, which is not what renders.
- Fix (token-level, no new color): also declare `--cta-fill` and `--cta-shadow` inside the `.dark` block of `globals.css` (or use `:root, .dark { --cta-fill: …; --cta-shadow: … }`), so any `.dark` subtree re-resolves them with the dark `--primary`. Then the panel CTA is the dark-theme blue with dark ink in both themes: 4.0–6.8:1 against the panel by my computation. Add a test that reads the computed fill under a `.dark`-scoped element, or a Playwright check in light theme.
- Expected impact: the last CTA on the page becomes readable for low-vision users in light mode, which is the default theme for most visitors.

**B3 (on hold, not a builder defect). The favicon is still the purple template mark.** Waits for the user's OK (spec §6). It stays a brand-lock blocker until it is approved and shipped or explicitly waived.

### High
None new. H4 and H5 remain open, excluded on purpose. They still cost conversion (no "Most popular" plan, 4-field sign-up), and they depend on the user's admin data change and approval of SIGNUP-1/2.

### Medium
**M-A (new). The wordmark wraps onto two lines at 375 px.**
- Location: `landing-page.tsx:189–208`. "Log in" is a `ghost size="lg" h-11 px-3` button. The spec asked for a `text-sm` text link at 375.
- Evidence: `audit2-en-375-light-fold.png` shows "ShieldComment / BD" on two lines. The baseline fit on one line.
- Fix: at under 640 px make "Log in" `text-sm px-2` (keep the 44 px height) and add `whitespace-nowrap` to the wordmark, or shrink the gap.
- Expected impact: a cleaner logo lockup on the first screen mobile visitors see.

**M-B (M2 partly fixed). At 375 the S4 "Start your free 7-day trial" button and the sticky bar are both visible.**
- Location: `landing-page.tsx:788` observes only `hero-primary` and `footer-primary`.
- Evidence: `audit2-en-375-light-how-cta-plus-sticky.png`: `how-primary` at 382–430 px and the bar shown (`aria-hidden="false"`).
- Fix: add `[data-cta="how-primary"]` to the observed targets.
- Expected impact: one full-strength action per viewport, as the brand lock requires.

### Low
- **L-A.** `font-latin` on the whole `/` page means `৳` renders in the OS fallback font (visible in the price lines). The spec (T6) scoped the exception to the "বাং" pill only. Either accept it in the spec, or keep `৳` in the brand stack with a `unicode-range` subset (one glyph). Needs a landing-lead/user call.
- **L-B.** The simulator strike animates `text-decoration-color` (paint) instead of the spec's `::after` `scaleX` bar (compositor). It is minor: two short lines, played once.
- **L-C.** At 1440 the simulator card has about 75 px of empty space under the last comment (`min-h-[26rem]`, `audit2-en-1440-light-fold.png`). Lower it to about `min-h-[22rem]` at `lg`, which still reserves the space so there is no CLS.
- **L-D.** S3 tile 3 says "instant auto-reply". It is spec-approved and has no number, but it is the only speed word left. Consider "an automatic reply".
- **L5 (baseline).** `h3` inside `summary` is unchanged.

## 8. What I ran
- **Serving:** the existing Docker container `shield-comment-client-1` (production SSR, port 5174). No rebuild, no restart, no Vite.
- **Lighthouse CLI:** `npx -y lighthouse@12 <url> --form-factor=mobile --screenEmulation.mobile --output=json --chrome-flags="--headless=new" --quiet`. Two runs each on `/` and `/bn` with simulated throttling, plus `--throttling-method=devtools --only-categories=performance` once each. All runs were sequential with nothing else running. The JSON is in the session scratchpad (not committed).
- **Chrome DevTools MCP** (isolated context, own tab, closed afterwards):
  - Performance trace on `/` at 412×823, 4× CPU, Slow 4G, cache off (LCP 2,390 ms = FCP, one LCP entry; RenderBlocking insight).
  - Viewports 375×812 and 768×1024 (mobile, touch) and 1440×900, light and dark. `prefers-reduced-motion: reduce` on `/bn` at 375.
  - Keyboard Tab order at 1440: logo → How it works → Pricing → FAQ → EN → বাং → Log in → nav CTA → hero CTA → "See plans and prices" → calculator slider, matching spec §4. Visible ring: `audit2-en-1440-light-focus.png`.
  - Computed-style and contrast reads with `evaluate_script`.
- **Contrast math:** OKLCH → linear sRGB → WCAG ratio, in node.
- **curl:** SSR `<head>` (preloads, JSON-LD types, `data-cta` hooks, no OverlayScrollbars attribute, no FB SDK), `/favicon.svg`, `/nope-404`, `/robots.txt`, `/api/plans`, new links, module-preload list and gzip sizes, SSR HTML composition, banned-word grep on visible text.
- **Code:** `git diff --stat` and `git diff -- client/src`, full read of `landing-page.tsx`, greps for toast/tooltip/`IntervalSwitch` users.
- **Tests:** `cd client && npx vitest run src/routes/-landing.test.tsx src/lib/contrast.test.ts src/lib/seo.test.ts src/routes/-app.test.tsx` → 111 passed.
- **Screenshots:** `docs/landing/home/screenshots/audit2-*.png` (20 files). Full-page captures at 375 can show the scroll-linked simulator mid-animation and the fixed page background as a hard edge. Both are capture artifacts.

## 9. What I could not verify
- Field data (CrUX/INP): pre-launch.
- Search Console, GA4, Clarity, Screaming Frog, Rich Results Test (Orbix 8–11, 25; schema validation): run on the prod domain after M9-T17.
- `/register` submission, its error and success states, and the welcome email: not submitted (audit boundary).
- Real-device mobile: emulation only.
- A standalone axe/WAVE run: Lighthouse's axe audits pass, but they demonstrably skip gradient-backed text (B-new-1). A manual check covered the CTA pairs only.
- Native-quality Bangla for the new bn copy (spec §6 PENDING): parity checked only.
- Whether the FAQ trial-expiry answer matches product behaviour (spec §6 PENDING, the user's call).

## Fix list for landing-builder
1. **B-new-1 (blocker, a11y):** in `client/src/globals.css`, make `--cta-fill` and `--cta-shadow` re-resolve inside `.dark` (declare them in the `.dark` block as well as `:root`), so the closing band's CTA (`landing-page.tsx:744`, `dark panel-dark`) gets the dark-theme blue fill in light mode too. Verify in **light** theme that the `footer-primary` label is ≥ 4.5:1 and the fill ≥ 3:1 against all three `panel-dark` stops. Fix `contrast.test.ts` so it asserts what renders (fill of a `.dark`-scoped element under a light root).
2. **B1 (blocker, perf):** to get both pages to LCP ≤ 2.5 s, Perf ≥ 90 and TBT ≤ 200 ms (Lighthouse mobile, simulated, 2 runs each, Docker prod build):
   - (a) `content-visibility: auto` + `contain-intrinsic-size` on the S2–S8 sections.
   - (b) Inline the critical CSS, or split the dashboard-only utilities out of `globals.css` (spec step 8).
   - (c) Bring the initial JS from 198 KB gzip to 150 KB or less. Check why `auth-client` and `createServerFn` are preloaded on `/`.
   - (d) Bring the `/bn` SSR HTML from 107 KB to 90 KB or less (an SVG sprite for the repeated plan-card check icons).
3. **M-B:** add `[data-cta="how-primary"]` to the `MobileCtaBar` IntersectionObserver targets (`landing-page.tsx:788`).
4. **M-A:** keep the wordmark on one line at 375. Make the nav "Log in" `text-sm px-2` below `sm` and add `whitespace-nowrap` to the wordmark.
5. **Low, when convenient:** L-C (lower the simulator `min-h` at `lg`), L-B (strike as an `::after scaleX` bar), L-D ("instant" → "automatic").
6. **Not for the builder (user decisions):** B3 favicon OK, H4 admin plan data (Growth highlighted + descriptions), H5 SIGNUP-1/2 approval, L-A font exception scope.
