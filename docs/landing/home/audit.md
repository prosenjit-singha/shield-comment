# Audit: ShieldComment BD homepage, baseline (`home`)

Date: 2026-12-03 · Auditor: landing-auditor · Pages: http://localhost:5174/ (en) and http://localhost:5174/bn (bn)
Inputs: `docs/landing/brand-lock.md`, `docs/landing/home/brief.md` (no spec yet; this is the pre-redesign baseline)
Build measured: **production build**. The Docker client is the `runtime` stage of `client/Dockerfile` (`npm run build`, `NODE_ENV=production`, `node server.mjs`). The image was built 2026-12-02 18:11 UTC, after the last landing commit (2026-11-29). Live pricing rendered (`/api/plans` 200).

## 1. Verdict: **FAIL**

There are 3 blockers: lab LCP is above 4 s on mobile, the footer CTA turns into a near-white panel in dark mode (brand drift), and the favicon is a purple template mark (brand drift). Accessibility, SEO and Best Practices scored 100 on both pages. I found no invented proof. The conversion gaps are rated High, not blockers.

## 2. Gate table

| Gate | Result | Evidence |
|---|---|---|
| 1. Screenshot review (375/768/1440, light + dark, reduced motion) | **PASS** (medium notes) | 18 screenshots in `screenshots/`. H1 and hero CTA are visible at 375 without scrolling (H1 bottom 321 px, CTA 509–553 px, viewport 812). No horizontal overflow (`scrollWidth` 375 at 375). No broken images (the page has no `<img>`). CLS 0–0.03. Nothing is hidden behind entrance animations. Under `prefers-reduced-motion: reduce`, Lenis is off (`html` has no `lenis` class) and `document.getAnimations()` lists only the OverlayScrollbars handle. Notes: the Bangla H1 lines overlap and the CTAs repeat inside one viewport (see Medium findings). |
| 2. Conversion + Orbix | **FAIL** (no blockers) | Above-the-fold 4/8. Orbix 10 pass / 10 fail / 6 not verifiable here. The hero CTA does not mention the live free trial. No name+number trust signal. Sign-up has 4 fields. No popular plan is highlighted. |
| 3. Brand fidelity | **FAIL** (2 blockers) | In dark mode the footer CTA panel computes to `oklch(0.97 0 0)` (near-white, `bg-foreground`) where the lock requires `.panel-dark`. `client/public/favicon.svg` fills with `#863bff` (purple, off-palette). There are no color literals or palette classes in the landing files, type and radius match the lock, and the voice is clean apart from an unmeasured speed claim. |
| 4. Lighthouse + a11y | **FAIL** | Mobile Performance 71–74 with simulated throttling and 50–64 with applied throttling. LCP 5.0–5.2 s (simulated) and 3.1–7.0 s (applied). TBT 160–250 ms (simulated) and 960–1,220 ms (applied). A11y 100, BP 100, SEO 100 on both pages. Lighthouse's axe-based a11y audits show no failures. My manual contrast, focus and label checks also passed. |

## 3. Scores

### Lighthouse 12.8.2, mobile (`--form-factor=mobile --screenEmulation.mobile`), production Docker build
| Run | Throttling | Perf | A11y | BP | SEO | FCP | LCP | TBT | CLS | SI |
|---|---|---|---|---|---|---|---|---|---|---|
| `/` #1 | simulated | 74 | 100 | 100 | 100 | 1.9 s | **5.0 s** | 240 ms | 0 | 3.8 s |
| `/` #2 | simulated | 71 | 100 | 100 | 100 | 2.9 s | **5.1 s** | 250 ms | 0 | 3.3 s |
| `/bn` #1 | simulated | 72 | 100 | 100 | 100 | 2.9 s | **5.2 s** | 200 ms | 0 | 3.2 s |
| `/bn` #2 | simulated | 74 | 100 | 100 | 100 | 2.8 s | **5.1 s** | 160 ms | 0 | 3.1 s |
| `/` | applied (devtools) | 50 | – | – | – | 2.9 s | **7.0 s** | 960 ms | 0.015 | 3.0 s |
| `/bn` | applied (devtools) | 64 | – | – | – | 3.1 s | 3.1 s | 1,220 ms | 0.029 | 3.2 s |
| Targets | | ≥ 90 | ≥ 95 | ≥ 90 | ≥ 90 | | ≤ 2.5 s | ≤ 200 ms | ≤ 0.1 | |

Cross-check: a Chrome DevTools trace (412 px, 4× CPU, Slow 4G, cache off) gave LCP 1.99 s (TTFB 564 ms + render delay 1,430 ms) and CLS 0.01. A second in-page `PerformanceObserver` run recorded one LCP entry at 1.26 s. Lab results vary a lot between methods, but 5 of 6 Lighthouse runs put LCP above 4 s, and 0 of 6 met 2.5 s. The LCP element is always hero text (the subhead `<p>` on `/`, the H1 on `/bn`), never an image, and **88–91% of LCP is render delay**. That makes the problem main-thread and render-blocking work, not the network.

### Checklists
- Above-the-fold self-check: **4 / 8 passed**
- Orbix 26 checks: **10 passed / 10 failed / 6 not verifiable here**
- Page conversion checks: **3 / 8 passed**

#### Above the fold
| Check | Result | Evidence |
|---|---|---|
| Outcome headline, not a category | Pass | "Stop losing Facebook & Instagram ad sales to scam comments" |
| Subhead says who it is for | Pass (weak) | The audience comes through the eyebrow "AI comment moderation for Bangladesh" and "your ads". The subhead never names shops or F-commerce sellers. |
| Exactly one primary CTA | **Fail** | Hero shows filled "Get started" next to outline "See pricing" at the same `h-11 px-5` size. At 375 the hero CTA and the sticky bar CTA are both filled and visible in the first viewport (`en-375-light-fold.png`). At 768 and 1440 the nav "Get started" and the hero "Get started" are both filled (`en-768-light-fold.png`, `en-1440-light-fold.png`). |
| Friction-free CTA (≤ 2 fields) | **Fail** | `/register` has 4 fields: name, businessName, email, password. The CTA label does not say no card is needed, although a 7-day trial with "No payment needed" is live on Starter (`/api/plans` → `trial.days: 7`). |
| Trust signal (name + number) before first feature section | **Fail** | The trust strip (Facebook/Instagram, bKash/Nagad/Visa/Mastercard, SSLCommerz) has no number. At 375 it starts at y = 1,101 px, below the fold. The brief §7 confirms no real customer number exists yet. |
| Real product visual | Pass | The coded comment simulator shows realistic Banglish comments and verdict chips (brand lock accepts it). It is a mock, not a screenshot. |
| Mobile CTA visible or sticky | Pass | Sticky frosted bar below 768 px, 44 px tall. |
| LCP < 2.5 s | **Fail** | 5.0–5.2 s (simulated), 3.1–7.0 s (applied). |

#### Page conversion
| Check | Result | Evidence |
|---|---|---|
| ≥ 3 CTA touchpoints | Pass | Nav, hero, 3 plan cards, footer CTA, sticky bar |
| Section order follows visitor checklist | **Fail** | No proof or customer-evidence section anywhere (none exists, brief §7) |
| Headings answer buyer questions | Pass | "Bad comments cost you real orders", "Live in three steps", "Simple pricing in Taka" |
| ≤ 5 nav items, pricing one click away | Pass (desktop) | 3 anchors at ≥ 1024 px. Below 1024 the nav links are hidden and there is no menu (`landing-page.tsx:85`), so the only way to pricing is the hero "See pricing". |
| Forms have success and error states | Not verified | The homepage has no form. `/register` was not submitted (audit boundary). |
| Pricing transparent | Pass | Live ৳ prices, struck list price, promo labels, yearly totals, trial terms |
| Proof at moments of doubt | **Fail** | Nothing at pricing besides payment methods. Security reassurance lives only in the FAQ. |
| No invented proof | Pass | No testimonials, logos, ratings or counts on the page. One unmeasured speed claim is listed under High. |

#### Orbix 26
| # | Check | Result | Evidence / step for the user |
|---|---|---|---|
| 1 | robots.txt | Pass | 200, `Allow: /`, app routes disallowed, `Sitemap:` listed. The host is `app.localhost:5174` from the `PUBLIC_SITE_URL` default, so set it in prod. |
| 2 | sitemap.xml | Pass | 200, lists `/`, `/bn`, legal pages with hreflang. Search Console submission is not verifiable here: submit it after M9-T17. |
| 3 | Unique meta title/description | Pass | en and bn titles and descriptions differ and are localised. OG and Twitter tags are present. |
| 4 | Canonicals | Pass | Self-canonical plus hreflang en/bn/x-default. Same `PUBLIC_SITE_URL` caveat as #1. |
| 5 | No broken links/redirect chains | Pass | `/register`, `/register?plan=…`, `/login`, `/privacy`, `/terms`, `/refund-policy`, `/data-deletion`, `/bn/privacy` all return 200 with 0 redirects |
| 6 | Branded 404 with key links | **Fail** | `/nope-404` returns 404 with "Page not found" and one "Back to home" link. No pricing or sign-up link. |
| 7 | Schema | **Fail** (partial) | `SoftwareApplication` + `Offer` + `FAQPage` present. No `Organization`. Rich Results Test is not verifiable here: run https://search.google.com/test/rich-results on the prod URL. |
| 8 | Content inventory | Not verifiable here | Needs Search Console (6 months of clicks and impressions per URL) |
| 9 | Content decay | Not verifiable here | Search Console, compare the last 3 months with the 3 before |
| 10 | Keyword cannibalization | Not verifiable here | Search Console Performance → Queries → Pages |
| 11 | Thin pages | Not verifiable here | Crawl the prod domain with Screaming Frog |
| 12 | LCP | **Fail** | 5.0–5.2 s (simulated) |
| 13 | INP | **Fail** (lab) | TBT 160–250 ms (simulated), 960–1,220 ms (applied). Field INP is not verifiable here: no CrUX data (pre-launch). |
| 14 | CLS | Pass | 0–0.029 |
| 15 | Assets | **Fail** | Noto Sans Bengali (108 KB) downloads on the English page. Unused JS 111 KiB (`index` 51% unused, `motion` 75% unused). 33 script requests on HTTP/1.1. |
| 16 | Full speed pass | **Fail** | Perf 50–74 against a target of 90 |
| 17 | Value prop in 5 seconds | Pass | What, for which platforms, which problem, and the local language angle are all in the first viewport |
| 18 | Homepage narrative incl. testimonials | **Fail** | No testimonials or case study (none exist) |
| 19 | Mobile | Pass (emulated) | 375/768 emulated: no overflow, 44 px CTAs. Real-device check is not verifiable here: test on a mid-range Android on 4G. |
| 20 | Accessibility | Pass | LH a11y 100 on both. Heading order H1 → H2 → H3 is clean. All inputs and links are labelled. Visible focus on CTAs (ring), links, `summary` and the range input. |
| 21 | Navigation and flows | Pass | home → `#pricing` → `/register?plan=…` → 200, no dead ends |
| 22 | Pricing | **Fail** | No plan names its audience (`description: null` for all 3). No popular plan: all `highlighted: false`, so every plan button is the same outline style. |
| 23 | Signup and onboarding | **Fail** | 4 fields, then a separate `/plans` step before a trial starts. Welcome email is not verifiable here. |
| 24 | CTAs | **Fail** | The generic "Get started" ×4 ignores the live free trial, and filled primaries repeat in one viewport |
| 25 | Landing page message match | Not verifiable here | No ad or email to match. Re-run when campaign pages exist. |
| 26 | Forms submit end to end | Not verifiable here | Not submitted (audit boundary). Run the e2e suite or submit `/register` with test data locally. |

## 4. Findings by severity

### Blockers
**B1. Mobile LCP is 5.0–5.2 s in the lab (above 4 s) on `/` and `/bn`.** *Gate 4.*
- Location: hero text (`landing-page.tsx:123–134`). The cause is page-wide: render-blocking `globals-*.css` (26 KB), the root document task (668–803 ms under 4× CPU: parsing 78 KB of SSR HTML with the inline dehydration payload), `index-*.js` boot (1.4 s under 4× CPU), and the `landing-page-*.js` chunk (2.1 s).
- Evidence: in every run the LCP element is text, with 88–91% render delay and 0 ms load time. In the applied-throttling run on `/`, LCP fires at about 7.0 s, right after the `index-*.js` long tasks at 6.3–6.8 s. That suggests the hero text is reported again after hydration. One possible trigger is `OverlayScrollbars(document.body)` in `client/src/routes/__root.tsx:68`, which wraps the body content after mount. **Unconfirmed:** one DevTools run with the wrapper present recorded only a single LCP entry at 1.26 s.
- Fix: (1) inline the critical above-the-fold CSS or split `globals.css` so the hero paints without the full sheet; (2) on the landing route, skip OverlayScrollbars or start it in `requestIdleCallback`, and lazy-load Lenis and `motion` after first paint; (3) load the Bengali font only on `/bn` (render the "বাং" pill label as an SVG or system-font fallback on `/`); (4) re-measure with the `chrome-devtools-mcp:debug-optimize-lcp` flow to confirm which task triggers the late LCP entry.
- Expected impact: LCP under 2.5 s and Perf at 90 or above. Mobile visitors from Facebook ads on slow 4G see the hero about 2–4 s sooner.

**B2. In dark mode the footer CTA becomes a near-white panel.** *Gate 3.*
- Location: `client/src/components/landing/landing-page.tsx:473` (`bg-foreground … text-background`).
- Evidence: in dark mode the panel computes to `oklch(0.97 0 0)` with black text (`en-1440-dark-full.png`, `en-768-dark-footer-cta.png`). A white slab ends a black page, which inverts the brand's dark contrast band. The brand lock (Conflicts) says client.md §3.9 wins and `.panel-dark` is the surface.
- Fix: replace `bg-foreground text-background` with the `panel-dark` utility (the same in both themes, white text). Keep the primary and accent glows. Check that the CTA on `.panel-dark` keeps 4.5:1.
- Expected impact: removes the brand drift and gives a consistent closing band in both themes.

**B3. The favicon is a purple template mark, not the brand.** *Gate 3.*
- Location: `client/public/favicon.svg` (`fill="#863bff"`), linked at `client/src/routes/__root.tsx:52`.
- Evidence: the brand lock (Logo) says to replace it with the ShieldCheck glyph in `--primary`. The purple is outside the palette and is visible in every browser tab and bookmark.
- Fix: ship a favicon SVG of the lucide `ShieldCheck` in `#005CDA` (light `--primary`). Optionally add a `prefers-color-scheme` variant and a 180 px apple-touch-icon. The brand lock marks this [PENDING: user OK to replace favicon], so get that OK first.
- Expected impact: brand recognition in tabs, bookmarks and shared links.

### High
**H1. The hero CTA hides the live free trial.**
- Location: `landing-page.tsx:136–141` (hero), `:97–99` (nav), `:482–487` (footer), `:507–509` (sticky bar).
- Evidence: all four say "Get started". `/api/plans` shows a live 7-day trial on Starter with "No payment needed", but it is only stated inside the pricing card, about 4,200 px down at 375.
- Fix: while a trial promotion is live, label the primary CTA "Start your free 7-day trial" / "৭ দিনের ফ্রি ট্রায়াল শুরু করুন", with a one-line objection killer underneath ("No payment needed · bKash/Nagad when you upgrade"). Drive the label from `plan.trial` so it falls back to "Get started" when no trial is live (brief §3 rule).
- Expected impact: the biggest conversion lever on the page, because it removes the "do I have to pay?" doubt at the decision point.

**H2. No name+number trust signal above the fold.**
- Location: trust strip, `landing-page.tsx:198–230` (below the fold at 375, no number).
- Evidence: there are only platform and payment pills. The brief §7 confirms no real customer count exists.
- Fix: do not invent one. Move a compact trust line into the hero under the CTA using verifiable facts from brief §7: "Official Meta login · no Facebook password · hidden, not deleted · pay in ৳ via SSLCommerz". Reserve a visible `[PENDING]` slot for the first real count ("Protecting N Pages since …") once production data exists.
- Expected impact: higher CTA click-through from cold traffic, because the two biggest objections (account safety and payment) are answered next to the CTA.

**H3. "Within seconds" / "in seconds" speed claim has no measurement.**
- Location: `landing-page.tsx:131` (hero subhead, en and bn), `:247–248` (bento card).
- Evidence: brief §7 lists "Speed claim (within seconds)" as a copy claim only, pending measurement. The brand lock bans unmeasured speed claims.
- Fix: measure the median comment-to-hide time in production, or soften the wording to "as soon as they are posted" / "পোস্ট হওয়ার সাথে সাথেই" until a number exists.
- Expected impact: keeps the honesty rule and avoids a claim a buyer could test and disprove on day one.

**H4. No popular plan, and no plan names its audience.**
- Location: plan data (`/api/plans`: `highlighted: false` and `description: null` for all three), rendered through `client/src/lib/plans.ts:95–97`.
- Evidence: all three plan buttons are the same outline pill (`en-1440-light-full.png`). Growth is the intended popular plan per client.md §3.7 and the brief.
- Fix: in the admin panel, set Growth `highlighted: true` with a badge, and fill each plan's description ("For one shop", "For growing brands with several Pages", "For agencies"). This is a data change, not a code change. Then confirm `glow-secondary` and the pink `sheen-sweep` button render on exactly one card.
- Expected impact: faster plan choice and more people choosing the plan you intend to sell.

**H5. Sign-up friction: 4 fields, then a separate plan step before the trial.**
- Location: `client/src/routes/register.tsx` (name, businessName, email, password) → `/plans`.
- Evidence: field `for=` attributes on the SSR `/register` page. Brief §3 describes the flow.
- Fix (for landing-lead and the spec): drop or defer "business name" to onboarding (3 fields), and when the user arrives from a trial CTA, start the trial without the `/plans` step. Not a landing-builder code change unless the spec approves it.
- Expected impact: higher completion of sign-ups.

### Medium
**M1. Bangla H1 lines overlap.**
- Location: `landing-page.tsx:123` (`tracking-tight`, leading 40 px at 36 px).
- Evidence: on `/bn` the glyph boxes are 45 px tall at a 40 px line pitch, so lines overlap by about 5 px (range rects 158–203 / 198–243 / 238–283). Letters look cramped at 1440 (`bn-1440-dark-fold.png`).
- Fix: when `language === 'bn'`, use `tracking-normal leading-tight` (≥ 1.25) on H1 and H2, as the brand lock's PROPOSED Bangla rule says.
- Expected impact: Bangla readability and a more premium look on `/bn`.

**M2. More than one full-strength primary CTA per viewport.**
- Location: at 375 the hero CTA plus the sticky bar (`:503–511`). At 768 and above, the nav CTA (`:97`) plus the hero CTA.
- Evidence: `en-375-light-fold.png` and `en-768-light-fold.png` each show two filled blue CTAs.
- Fix: show the sticky bar only after the hero CTA scrolls out of view (IntersectionObserver), and make the nav CTA quieter (ghost or outline) while the hero is in view. The brand lock allows one accent use per viewport.
- Expected impact: a clearer single action and less visual noise.

**M3. Bengali font loads on the English page.**
- Location: `client/src/globals.css:5` together with the "বাং" pill.
- Evidence: `noto-sans-bengali-*.woff2` (108 KB) is requested on `/` (Lighthouse network log).
- Fix: see B1 (3).
- Expected impact: about 108 KB less on the English page.

**M4. No section links below 1024 px.**
- Location: `landing-page.tsx:85` (`hidden … lg:flex`).
- Evidence: no menu at 375 or 768 (screenshots).
- Fix: either accept this (the hero "See pricing" covers it) or add a small "Pricing" text link in the nav for widths of 768 and up.
- Expected impact: pricing is one tap away on tablets.

**M5. Schema has no Organization.**
- Location: `client/src/lib/seo.ts:119–128`.
- Fix: add `Organization` (name "ShieldComment BD", url, logo once the brand favicon or logo exists). Do not add `aggregateRating` until real ratings exist.
- Expected impact: brand knowledge-panel eligibility.

### Low
- **L1. The simulator says "Live" with a pulsing dot but shows sample comments** (`:161`, `:167–170`). Label it "Example" / "উদাহরণ" and drop "Live" from `aria-label`, to keep the honest voice. client.md §3.2 also asks for an animated simulator (the brand lock's signature moment). It is static today, which is tunable for the redesign.
- **L2. The 404 page links home only.** Add Pricing and Get started links to the `NotFound` component in `client/src/routes/__root.tsx` (line 56 wires it in).
- **L3. "Watch ROAS climb"** (`:353`) is an outcome promise with no proof. Consider "Buyers see a clean comment section" as the step title.
- **L4. `text-[11px]` on the verdict chips** (`:179`) is below the type scale. Use `text-xs`.
- **L5. FAQ `h3` inside `summary`** (`:458`): some screen readers flatten headings inside interactive elements. Acceptable, but consider putting the heading outside or using plain text.

## 5. What I ran

- **Serving:** the existing Docker container `shield-comment-client-1` (production SSR build, port 5174). Nothing was rebuilt or restarted, and no Vite dev server was started.
- **Lighthouse:** `npx -y lighthouse@12 <url> --form-factor=mobile --screenEmulation.mobile --output=json --chrome-flags="--headless=new"`, run 2× each on `/` and `/bn` (simulated throttling). Also `--throttling-method=devtools --only-categories=performance`, 1× each. The JSON reports are in the session scratchpad and are not committed.
- **Chrome DevTools MCP:** viewports 375×812 (mobile, touch), 768×1024 (mobile, touch) and 1440×900, each in light and dark (`colorScheme` emulation; the theme follows `system`). Reduced motion at 375 on `/bn`. A performance trace at 412×823, 4× CPU, Slow 4G. Computed-style, contrast and focus checks with `evaluate_script`. The keyboard Tab order starts with the logo, then Features, How it works, Pricing, EN, বাং, Log in, Get started, then the hero CTAs.
- **curl:** `/robots.txt`, `/sitemap.xml`, `/api/plans`, `/nope-404`, legal and register routes, SSR `<head>`, JSON-LD types, `/register` field list.
- **Source read:** `client/src/components/landing/landing-page.tsx`, `client/Dockerfile`, `docker-compose.yml` (client service), `client/src/routes/__root.tsx` (grep), `client/src/lib/plans.ts` (grep), `client/src/lib/seo.ts` (grep). Grepped the landing files for color literals: none found.
- **Screenshots:** in `docs/landing/home/screenshots/`. For every width and theme there is `en-{375,768,1440}-{light,dark}-{fold,full}.png`. Also `bn-375-light-reduced-motion-fold.png`, `bn-375-light-full.png`, `bn-1440-dark-{fold,full}.png`, `en-768-dark-footer-cta.png` and `en-1440-light-focus-hero-cta.png`. In the full-page captures, the fixed sticky bar appears mid-page and the fixed page background shows a hard edge. Both are artifacts of the capture method, not page defects.

## 6. What I could not verify

- Field data (CrUX, INP, real-user LCP): pre-launch, no data.
- Search Console, GA4, Clarity, Screaming Frog checks (Orbix 8–11, 25) and the Rich Results Test. Run these on the production domain after M9-T17.
- Form submission end to end, error and success states on `/register`, and the welcome email: not submitted by audit rule.
- Real-device mobile testing: emulation only.
- A separate axe-core run beyond Lighthouse's axe-based accessibility audits (Lighthouse showed 0 failures). WAVE was not run.
- Bangla copy quality as natural Bangla: I checked parity only (no English strings left on `/bn` except the brand, plan names, payment brands and sample Banglish comments). A native reviewer should read it.
- The root cause of the late LCP entry (B1): a hypothesis, not proven.

## Fix list for landing-builder

1. **B1 (perf):** On the landing route, start OverlayScrollbars and Lenis after first paint, or skip them there (`client/src/routes/__root.tsx:68`, `landing-page.tsx:27–31`). Lazy-load `motion` where the landing does not need it at first paint. Inline or split the critical CSS so the hero paints without the full `globals.css`. Stop loading Noto Sans Bengali on `/`. Re-run `npx lighthouse` in mobile mode on `/` and `/bn` against the production Docker build until LCP is 2.5 s or less, TBT 200 ms or less and Perf 90 or more.
2. **B2 (brand):** `landing-page.tsx:473`: replace `bg-foreground text-background` with `panel-dark` (white text in both themes). Keep the glows and check CTA contrast on it in light and dark.
3. **B3 (brand, after the user OKs it):** Replace `client/public/favicon.svg` with the lucide ShieldCheck glyph in `#005CDA`.
4. **H1:** Make the CTA label trial-aware. Use "Start your free 7-day trial" / "৭ দিনের ফ্রি ট্রায়াল শুরু করুন" when a plan has `trial`, otherwise "Get started". Add a "No payment needed" line under the hero CTA. Apply this to the hero, nav, footer and sticky bar, with `content(en, bn)` for every string.
5. **H2:** Add a verifiable trust line under the hero CTA (official Meta login · no Facebook password · hidden not deleted · pay in ৳ via SSLCommerz), plus a `[PENDING]` slot for a real customer count. Invent nothing.
6. **H3:** Replace "within seconds" / "in seconds" (`:131`, `:247–248`, en and bn) with "as soon as they're posted" until a measured number exists.
7. **H4 (data, user/admin):** Set Growth to `highlighted: true` with a badge, and fill the plan descriptions in the admin panel. Then check that exactly one card shows `glow-secondary` and the pink button.
8. **H5 (spec decision first):** Cut sign-up to 3 fields and start the trial directly from a trial CTA. Do this only if landing-lead's spec approves it.

Not done: no real-device test, no form submission, no Search Console data. The B1 root cause (OverlayScrollbars or hydration repaint) is a hypothesis to confirm when fixing it.
