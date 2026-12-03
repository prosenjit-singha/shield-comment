# ShieldComment BD homepage (`/` + `/bn`): design spec
Status: draft, 2026-12-03, waiting for the user's approval
Brief: docs/landing/home/brief.md · Brand lock: docs/landing/brand-lock.md · Competitors: docs/landing/home/competitors.md · Baseline audit: docs/landing/home/audit.md (FAIL) · Campaign pages: docs/landing/campaign/spec-outline.md

Scope: one component, `client/src/components/landing/landing-page.tsx`, used by both `client/src/routes/index.tsx` (en) and `client/src/routes/bn.tsx` (bn). Supporting files: `client/src/lib/seo.ts` (FAQ, schema), `client/src/lib/landing.ts`, `client/src/routes/__root.tsx` (performance only), `client/public/favicon.svg`. Every visible string uses `content(en, bn)`. Both themes (light and dark, the landing follows the app theme) must pass.

## 1. Goal and audience
- **Primary conversion:** account created (`/register` submitted). **Secondary:** clicks on the pricing section and on "Choose <plan>" (`/register?plan=…`).
- **Audience:** shop owners in Bangladesh who sell through a Facebook Page and Instagram and run Meta ads. They usually use, buy and pay for the tool themselves. They are **problem-aware**: they see scam and rival comments and hide them by hand. Agencies are a secondary path lower on the page (S6).
- **Traffic:** organic search (en + bn), referrals (seller groups, word of mouth), and **paid Meta ads**. Paid ads go to nav-less campaign pages, not to this homepage (see `docs/landing/campaign/spec-outline.md`).
- **Success metric:** visitor-to-account-created rate per language (`/` and `/bn` separately). Baseline: [PENDING: none exists. The product is pre-launch. Owner: user, to approve the analytics setup in §4 before launch]. Guardrails: Lighthouse mobile Perf ≥ 90, LCP ≤ 2.5 s.

## 2. Strategy
### Conversion mechanic: product-in-hero (with low-friction CTA copy)
The hero visual is the comment simulator. It shows a Banglish bKash scam and a rival link being caught and hidden (pink), and a buyer question kept and answered (blue). Why this mechanic:
1. The product's value is visual and takes 3 seconds to understand: a bad comment disappears, and a buyer gets an answer.
2. Proof-led is not possible: there are no customers, logos or ratings yet (brief §7).
3. No competitor shows the product working at the fold. FeedGuardians shows stats, BrandBastion an abstract diagram, NapoleonCat a static screenshot (competitors.md, gap 5).

Low friction supports it: one trial-aware CTA, "No payment needed", and the ৳ entry price under the button.

### How we beat competitors (from competitors.md beat plan, ranked)
| # | Move | Gap it uses | Where |
|---|---|---|---|
| 1 | The H1 names the local pain (bKash scam). The subhead names Bangla, Banglish and English | Gaps 1 and 2: competitors say "any language" and show no local scams | S1 |
| 2 | The animated simulator is the hero visual: one scam hidden (pink), one buyer kept and answered (blue) | Gap 5: nobody shows a comment being caught | S1 |
| 3 | The ৳ entry price and bKash/Nagad/card sit right under the CTA, read live from `/api/plans` | Gaps 3 and 4: EUR/USD pricing, or prices hidden behind demos | S1, S5, S6 |
| 4 | Under the CTA, a row of trust facts anyone can check, in the spot where competitors put stats. No Meta-partner badge | Gap 6: competitor proof is shaky or irrelevant | S1 |
| 5 | One primary CTA, trial-aware, with "No payment needed". "See pricing" becomes a quiet text link | Gap 8: competitors split weight across two CTAs | S1, nav, S4, S8, sticky bar |
| 6 | New section comparing ShieldComment with the do-nothing options (hide by hand, a moderator, Meta's keyword filter) | Gap 7: nobody compares against the real local alternatives | S5 |
| 7 | Self-serve everywhere, no "Book a demo". Agencies get one text link to the top plan | Competitors' demo-only enterprise paths | S6 |
| 8 | The fastest fold in the category: server-rendered text LCP ≤ 2.5 s on mobile, no hero media, no motion library on the landing | Competitors are at 3.0–3.2 s even on desktop; our baseline is 5.0 s (audit B1) | §4 Performance |

### Brand trade-offs
| # | Conversion rule | Brand-lock constraint | Resolution |
|---|---|---|---|
| T1 | Above the fold needs one name+number trust signal | No proof exists. The lock bans invented counts, ratings and logos | Use a row of 4 verifiable trust facts under the CTA. The count line ("Protecting N Pages since <month>") is specified in §6 and is built only when a real, dated number exists. No placeholder ships to production |
| T2 | A louder CTA | No new hue. One full-strength primary per viewport | Hero CTA grows to `h-12 px-7 text-base font-semibold` on the existing `bg-cta` blue, with isolating whitespace. The nav CTA is always `outline`. The mobile sticky bar shows only when no other primary CTA is on screen |
| T3 | The popular plan should stand out | Pink is for threats and for the single popular plan | Growth gets `glow-secondary` and the pink `sheen-sweep` button through the existing `highlighted` flag. This is an admin data change, not new styling. It is the only pink fill on the page |
| T4 | The hero visual should demonstrate the product (animation) | Motion must be calm. GPU-only. No motion library allowed to hurt LCP. The H1 never fades in | The simulator animation is pure CSS keyframes on `opacity` and `transform` only, played once (no loop). The server-rendered HTML holds the final state, which is also what reduced-motion and no-JS visitors see. The "Live" pulse dot is removed, so no loop competes with the sheen |
| T5 | Speed claim ("within seconds") makes urgency | Unmeasured numbers and speed claims are banned | "As soon as they're posted" (true by design: comments arrive by webhook). Add a number only after measurement (§6) |
| T6 | The EN/বাং pill on `/` needs Bengali glyphs, which download Noto Sans Bengali (108 KB) on the English page | Max 2 font families | On `/` only, the 3-glyph "বাং" pill label uses the system font stack (`font-[system-ui]`, `lang="bn"`). All Bangla body copy on `/bn` stays Noto Sans Bengali. Deliberate exception, limited to that label |
| T7 | Lenis smooth scrolling is a brand signature | Audit B1: it adds main-thread work before LCP | Keep Lenis, but load it with dynamic `import()` after first paint, inside `requestIdleCallback` (timeout 2 s). It stays off under reduced motion |
| T8 | The do-nothing comparison wants hard numbers (moderator salary) | Vendor or single-source figures can't be stated as facts | No moderator ৳ figure ships until the user confirms a source and date (§6). Until then the copy says "a monthly salary per shift" |
| T9 | Sign-up should take ≤ 3 fields and start the trial directly | `/register` and `/plans` are outside the landing component and include backend logic | Out of scope for this build. Specified as a separate change (§4 Forms, SIGNUP-1/2) that needs the user's approval |

## 3. Section-by-section
Container: `max-w-6xl` (1152 px), `px-4 sm:px-6`. Section vertical padding `py-16 sm:py-24`. Section headers centered (`max-w-2xl`). Body copy left-aligned inside cards. Brand-lock tokens only. Every `[data-cta]` value below is an analytics hook (§4).

Shared helper, needed by S1, nav, S4, S8 and the sticky bar. The **trial-aware CTA** comes from the plans already loaded by the route loader (server-rendered, so no layout shift and no hydration change):
- `trialPlan` = the highlighted plan if it has `trial`, else the first plan (in sort order) with `trial`, else none.
- With a trial: label en "Start your free {days}-day trial" / bn "{days, Bangla digits} দিনের ফ্রি ট্রায়াল শুরু করুন". Microcopy en "No payment needed" / bn "কোনো পেমেন্ট লাগবে না". The label never names a plan, so it stays true whichever plan carries the trial (today: Starter, 7 days).
- No trial, or the plans call failed: label en "Create your free account" / bn "ফ্রি অ্যাকাউন্ট খুলুন". Microcopy en "Pay only when you choose a plan" / bn "প্ল্যান বেছে নিলে তবেই পেমেন্ট".
- Short label for the nav and the sticky bar: en "Start free trial" / bn "ফ্রি ট্রায়াল শুরু করুন". Fallback: en "Sign up free" / bn "ফ্রি সাইন আপ".
- Target: `/register` (unchanged; the trial is started on `/plans` after sign-up).
- **Price line**: `minPrice` = the lowest `monthly.perMonthBdt` across plans (same rule as the loader's `lowestPriceBdt`). Text: en "Plans from ৳{minPrice}/month · pay with bKash, Nagad or card" / bn "প্ল্যান ৳{minPrice, Bangla digits}/মাস থেকে · বিকাশ, নগদ বা কার্ডে পেমেন্ট". Use `formatTaka`. If plans failed, the line is not rendered.

### Nav (sticky, all sections)
- Job: who is this, and where are prices?
- Layout 1440: logo left (ShieldCheck `size-6 text-primary` + "ShieldComment BD" 600). Links "How it works", "Pricing", "FAQ" (`text-sm text-muted-foreground`, from `lg`). Right side: `LanguagePill`, "Log in" (ghost, `sm+`), short trial-aware CTA as `Button variant="outline" size="lg"` (`md+`), `data-cta="nav"`.
- 768–1023: logo, "Pricing" text link (fixes audit M4), pill, Log in, outline CTA. 375: logo, pill, Log in (text link `text-sm`). The CTA is the sticky bar (below).
- Copy bn: "যেভাবে কাজ করে", "মূল্য", "প্রশ্নোত্তর", "লগ ইন".
- Motion: none (existing `backdrop-blur-md` frosted bar).
- Tokens: `--background`/80, `--border`/60, `--primary` (logo glyph), `outline` button.

### S1 Hero
- Job: what do I get, is it for me, what does it cost to try?
- **Layout 1440:** 2-column grid `lg:grid-cols-[1.05fr_1fr] gap-12 items-center`, `pt-20 pb-16`.
  - Left column, top to bottom: eyebrow pill, H1, subhead, CTA block, trust row.
  - CTA block: primary button, microcopy, price line, text link.
  - Right column: the simulator, a card at `min-h-[26rem]` (reserved height, CLS 0).
- **Layout 375:** single column, top to bottom: eyebrow, H1, subhead, full-width CTA (`w-full`), microcopy and price line, trust row as a 2×2 grid (`text-xs`), "See plans and prices" link, then the simulator at full width.
  - Above the fold at 812 px: H1, subhead, CTA, microcopy and the trust row (estimated bottom ≈ 640 px; the builder confirms with a screenshot).
  - The simulator starts directly below.
  - This puts the trust row before the simulator on mobile. Beat move #2 is met at 1440. At 375 the simulator follows the trust row, because the above-the-fold trust rule wins.
- **Layout 768:** single column like 375, but the content column is `max-w-2xl` centered and the CTA is auto-width.
- **Copy:**
  - Eyebrow (existing pill style, `bg-muted`, `Sparkles` icon): en "For F-commerce shops in Bangladesh" / bn "বাংলাদেশের এফ-কমার্স দোকানের জন্য"
  - **H1 variant A (pain, local; default):** en "Stop bKash scam comments from stealing your ad sales" / bn "বিকাশ স্ক্যাম কমেন্টে আর অ্যাডের সেল হারাবেন না"
  - **H1 variant B (outcome):** en "Only real buyers in your ad comments" / bn "আপনার অ্যাডের কমেন্টে শুধু আসল ক্রেতা"
  - **H1 variant C (differentiator: language):** en "The comment guard that understands Banglish scams" / bn "বাংলিশ স্ক্যামও বোঝে এমন কমেন্ট গার্ড"
  - A proof-angle H1 is held back until real proof exists (§6), e.g. "Trusted by N Bangladeshi shops to keep ad comments clean".
  - Subhead: en "ShieldComment hides scam, rival-link and abusive comments on your Facebook and Instagram ads as soon as they're posted, and keeps real buyer questions visible. It reads Bangla, Banglish and English." / bn "ShieldComment আপনার ফেসবুক ও ইনস্টাগ্রাম অ্যাডের স্ক্যাম, প্রতিযোগীর লিংক আর গালিগালাজের কমেন্ট পোস্ট হওয়ার সাথে সাথেই লুকিয়ে দেয়, আসল ক্রেতার প্রশ্ন রেখে দেয়। বাংলা, বাংলিশ ও ইংরেজি বোঝে।" (This replaces "within seconds", audit H3.)
  - CTA: trial-aware label (shared helper), `data-cta="hero-primary"`, with `ArrowRight` inline-end.
  - Microcopy (directly under the button, `text-sm text-muted-foreground`): trial-aware microcopy. Price line on the next line.
  - Quiet secondary: text link en "See plans and prices" / bn "প্ল্যান ও দাম দেখুন" → `#pricing`, `text-sm font-medium text-primary underline-offset-4 hover:underline`, `data-cta="hero-pricing-link"`. It is not a button, so "See pricing" is no longer an equal-weight CTA.
- **Proof element: trust row** (`ul`, 4 items, lucide icon `size-4` in a `size-7 rounded-full bg-primary/10 text-primary` well + `text-sm` label; 1440: 2×2 grid `gap-x-6 gap-y-3`):
  1. `LockKeyhole`: en "Official Meta login, no password shared" / bn "অফিসিয়াল মেটা লগইন, পাসওয়ার্ড লাগে না"
  2. `ListChecks`: en "You choose which Pages" / bn "কোন পেজ যুক্ত হবে, আপনিই বাছেন"
  3. `EyeOff`: en "Hidden, not deleted. Unhide any time" / bn "লুকানো হয়, মোছা হয় না। যেকোনো সময় ফেরানো যায়"
  4. `Wallet`: en "Pay in Taka via SSLCommerz" / bn "SSLCommerz-এ টাকায় পেমেন্ট"
  - Count line: [PENDING: real, dated count of protected Pages. Owner: user, from the production DB after launch]. Not built now (T1).
- **Visual: comment simulator** (coded product UI, existing `CommentSimulator`, restyled):
  - Card `rounded-3xl p-5 sm:p-6 shadow-lg`, solid `bg-card` (no glass, so no blur cost in the hero).
  - Header: en "Your ad · comments" / bn "আপনার অ্যাড · কমেন্ট", with `FacebookIcon`. Right side: an "Example" / "উদাহরণ" label (`text-xs text-muted-foreground`). This replaces "Live" and its pulse dot (audit L1).
  - Card `role="figure"`, `aria-label` en "Example: how ShieldComment sorts ad comments" / bn "উদাহরণ: ShieldComment কীভাবে অ্যাডের কমেন্ট বাছাই করে".
  - Comments: keep the 3 existing sample comments (Banglish, same in both languages): Rafi Ahmed (scam), Deal Hub BD (poach), Nusrat Jahan (buyer).
  - Verdict chips: `text-xs` (was `text-[11px]`, audit L4), `rounded-full`, pink `bg-secondary/10 text-secondary` for hidden, blue `bg-primary/10 text-primary` for kept.
  - Hidden comments: text `text-muted-foreground` with a strike line. The auto-reply bubble stays `bg-primary text-primary-foreground rounded-2xl`.
- **Motion (signature moment, the only one on the page):** pure CSS. Add `@utility`/`@layer components` classes in `globals.css`; no `motion` or Animate UI import on the landing.
  - Trigger: page paint. At `< 1024px`, inside `@supports (animation-timeline: view())`, the same keyframes run on `animation-timeline: view()` with `animation-range: entry 20% cover 45%`, so on mobile it plays as the card scrolls in.
  - Sequence (desktop timings):
    - Scam chip: `opacity 0→1` + `scale .96→1`, 250 ms ease-out, delay 500 ms.
    - Its strike line (a `::after` 1 px bar in `--secondary`/60, `transform: scaleX(0→1)`, origin left): 300 ms ease-out, delay 650 ms.
    - The scam comment text: `opacity 1→.6`, 300 ms, delay 650 ms.
    - Poach comment: the same three steps at 1,200 / 1,350 ms.
    - Buyer chip: at 1,900 ms.
    - Reply bubble: `opacity 0→1` + `translateY(8px→0)`, 300 ms ease-out, delay 2,100 ms.
  - Total ≤ 2.4 s. Plays once, no loop. `animation-fill-mode: both`.
  - Reduced-motion fallback: `@media (prefers-reduced-motion: reduce) { animation: none }`, so the final state shows (the same as the SSR HTML and no-JS view).
  - The H1, subhead and CTA never animate.
- **Type:**
  - en: H1 `text-4xl sm:text-5xl lg:text-6xl font-semibold tracking-tight leading-[1.05] text-balance`.
  - bn (audit M1): H1 `text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-normal leading-tight text-balance`. Subhead `text-lg leading-relaxed`.
  - Apply the bn classes with `language === 'bn'`.
- **Tokens:** `--primary` (`bg-cta`, links, icon wells `/10`), `--secondary` (`/10` hidden chips, strike line), `--muted`, `--muted-foreground`, `--card`, `--foreground`, radius `rounded-full` (pills, CTA, chips), `rounded-3xl` (card), `rounded-2xl` (comment rows, reply bubble).

### S2 Platforms and payments band (existing trust strip, kept)
- Job: does it work with my accounts, can I pay my way?
- Layout 1440: one row, `justify-between`: "Works with" + Facebook + Instagram pills on the left; "Pay with" + bKash, Nagad, Visa, Mastercard pills + "Secured by SSLCommerz" on the right. 375: two stacked centered rows, wrapping pills. Band `border-y bg-muted/50 py-8`.
- Copy: unchanged (en/bn already present).
- Proof: these are verifiable facts. The count line slot from S1 is not duplicated here.
- Motion: none.
- Tokens: `--muted`, `--border`, `--background` pills, `rounded-full`.

### S3 Problem → outcome bento (merges the old bento and ROAS calculator)
- Job: why should I care now, and what is it costing me?
- Section header:
  - Eyebrow en "The problem" / bn "সমস্যা".
  - H2 en "What are bad comments costing your ads?" / bn "খারাপ কমেন্টে আপনার অ্যাডের কত ক্ষতি হচ্ছে?"
  - Intro en "Every hour a scam or rival link sits under your ad, buyers trust your Page a little less." / bn "আপনার অ্যাডের নিচে স্ক্যাম বা প্রতিযোগীর লিংক যত সময় থাকে, ক্রেতারা আপনার পেজকে তত কম বিশ্বাস করেন।"
- **Layout 1440:** `grid md:grid-cols-3 gap-4`. Row 1: three tiles, one idea each. Row 2: the calculator tile spans 3 columns (`md:col-span-3`), with 2 inner columns (slider left, result right). 768: tiles 3-up, calculator full width. 375: all stacked; calculator inner columns stack.
- Tiles (`Card rounded-3xl p-6`, icon in `size-11 rounded-full bg-primary/10` well, H3 `text-lg font-semibold`, body `text-sm text-muted-foreground`):
  1. `ShieldAlert`. H3 en "“Send money first” scams?" / bn "“আগে টাকা পাঠান” স্ক্যাম?" Body en "Fake bKash and Nagad offers and phone numbers get hidden as soon as they're posted, whether they're written in Bangla, Banglish or English." / bn "বিকাশ-নগদের ভুয়া অফার আর ফোন নম্বর পোস্ট হওয়ার সাথে সাথেই লুকানো হয়, বাংলা, বাংলিশ বা ইংরেজি যেভাবেই লেখা হোক।"
  2. `Link2`. H3 en "Rival pages poaching your buyers?" / bn "প্রতিযোগী পেজ ক্রেতা টেনে নিচ্ছে?" Body en "“Cheaper here” links under your paid ads are hidden before your buyers click away." / bn "আপনার পেইড অ্যাডের নিচে “এখানে কম দাম” লিংক লুকানো হয়, ক্রেতা চলে যাওয়ার আগেই।"
     - Note: "before your buyers click away" is the existing claim. It describes intent, not a timing number, so it is acceptable.
  3. `MessageCircleQuestion`. H3 en "Buyer questions getting buried?" / bn "ক্রেতার প্রশ্ন চাপা পড়ছে?" Body en "Real “price koto?” questions stay visible and can get an instant auto-reply from your Page." / bn "আসল “দাম কত?” প্রশ্ন দেখা যায়, আর আপনার পেজ থেকে সাথে সাথে অটো-রিপ্লাই পেতে পারে।"
  4. Calculator tile (existing logic, `data-testid` `ad-spend` and `protected-sales` unchanged):
     - Eyebrow "ROAS calculator" / "ROAS ক্যালকুলেটর".
     - H3 en "What could clean comments protect each month?" / bn "পরিষ্কার কমেন্ট প্রতি মাসে কত সেল বাঁচাতে পারে?"
     - Slider label, result block `bg-primary/10 rounded-2xl` with `text-4xl text-primary tabular-nums`.
     - The estimate note stays, word for word (assumptions 3× ROAS, 8%). It must stay labelled as an estimate.
- Motion: none (static tiles; the calculator number updates instantly).
- Tokens: `--card`, `--primary` (+`/10`), `--muted-foreground`, `rounded-3xl`, `rounded-2xl` inner (concentric: tile `p-6` with an inner block of `rounded-2xl`), `accent-primary` on the range input.

### S4 How it works
- Job: how hard is it to set up?
- Header:
  - Eyebrow en "How it works" / bn "যেভাবে কাজ করে".
  - H2 en "How do I set it up?" / bn "কীভাবে চালু করব?"
  - Intro en "Three steps, no code." / bn "তিন ধাপ, কোনো কোড লাগে না।"
- Layout 1440: `ol` grid 3 columns (existing step cards). Under the grid, a centered CTA block: trial-aware primary button (`h-12`), `data-cta="how-primary"`, with the microcopy under it. 375: stacked cards, full-width CTA.
- Steps:
  1. `PlugZap` en "Connect your Page" / bn "পেজ যুক্ত করুন". Body en "Log in with Facebook through Meta's official login and pick the Pages and Instagram accounts to protect." / bn "মেটার অফিসিয়াল লগইনে ফেসবুক দিয়ে ঢুকে কোন পেজ ও ইনস্টাগ্রাম অ্যাকাউন্ট সুরক্ষিত রাখবেন বেছে নিন।"
  2. `SlidersHorizontal` en "Choose what to hide" / bn "কী লুকাবে ঠিক করুন". Body en "Scams, rival links and abuse are hidden automatically. Add an auto-reply for buyer questions in English and Bangla." / bn "স্ক্যাম, প্রতিযোগীর লিংক আর গালিগালাজ নিজে থেকেই লুকানো হয়। ক্রেতার প্রশ্নের জন্য বাংলা ও ইংরেজিতে অটো-রিপ্লাই দিন।"
  3. `ShieldCheck`. Title en "Buyers see a clean comment section" / bn "ক্রেতারা দেখেন পরিষ্কার কমেন্ট". Body en "Review anything that was hidden from your dashboard, and unhide it with one click." / bn "লুকানো সব কমেন্ট ড্যাশবোর্ডে দেখুন, এক ক্লিকে ফিরিয়ে আনুন।" (This replaces "Watch ROAS climb", audit L3.)
- Motion: none.
- Tokens: `--primary` step icon fill with `--primary-foreground`, `--card`, `rounded-3xl`, `bg-cta`.

### S5 Comparison with the do-nothing options (new)
- Job: why pay when I can do it myself?
- Header:
  - Eyebrow en "Compare" / bn "তুলনা".
  - H2 en "Why not just hide them yourself?" / bn "নিজে হাতে লুকালেই তো হয়?"
  - Intro en "Here's what each option really costs a Bangladeshi shop." / bn "একটা বাংলাদেশি দোকানের জন্য কোন উপায়ে আসলে কত খরচ, দেখে নিন।"
- **Layout 1440:** 4 cards in a row (`grid lg:grid-cols-4 gap-4`), the ShieldComment card last with `glow-wave` (blue) and a `ring-1 ring-primary/30`. 768: 2×2. 375: stacked in the same order, so ShieldComment comes last as the answer.
- Each card: H3 (option name), a cost line (`text-2xl font-semibold tabular-nums`), then 2 rows. Each row has an icon (lucide `Check` in `text-primary` = works, `X` in `text-secondary` = misses; the text also says it) and `text-sm`.
  1. **Hide by hand** / "নিজে হাতে লুকানো". Cost en "৳0 in fees" / bn "কোনো ফি নেই".
     - ✓ en "You decide every comment" / bn "প্রতিটা কমেন্ট আপনি নিজে দেখেন"
     - ✗ en "Scams posted at night stay up until you wake up" / bn "রাতে আসা স্ক্যাম সকাল পর্যন্ত থেকে যায়"
  2. **Hire a moderator** / "মডারেটর রাখা". Cost en "A monthly salary per shift" / bn "প্রতি শিফটে মাসিক বেতন"
     - The cost line becomes a ৳ figure only after §6 confirms the source and date, labelled as an example.
     - ✓ en "A person reads the context" / bn "একজন মানুষ বুঝে দেখেন"
     - ✗ en "Day and night needs two shifts" / bn "দিন-রাত সামলাতে দুই শিফট লাগে"
  3. **Meta's keyword filter** / "মেটার কিওয়ার্ড ফিল্টার". Cost en "Free" / bn "বিনামূল্যে"
     - ✓ en "Hides the exact words you list" / bn "আপনার দেওয়া শব্দ হুবহু থাকলে লুকায়"
     - ✗ en "Can't tell a scam from a buyer asking about bKash" / bn "স্ক্যাম আর বিকাশ নিয়ে প্রশ্ন করা ক্রেতাকে আলাদা করতে পারে না"
     - Do not claim whether the filter covers ad comments; that is unverified (competitors.md, Limits).
  4. **ShieldComment**. Cost en "From ৳{minPrice}/month" / bn "৳{minPrice}/মাস থেকে" (hidden if plans failed, then the cost line reads en "Plans in Taka" / bn "টাকায় প্ল্যান").
     - ✓ en "Understands Bangla, Banglish and English, day and night" / bn "দিন-রাত বাংলা, বাংলিশ ও ইংরেজি বোঝে"
     - ✓ en "Keeps buyers and replies to them. You can unhide anything" / bn "ক্রেতার প্রশ্ন রাখে, রিপ্লাই দেয়। যেকোনো কমেন্ট ফেরানো যায়"
- Motion: none.
- Tokens: `--card`, `--primary` (check, ring, `glow-wave`), `--secondary` (X icon only), `rounded-3xl`, `tabular-nums`.

### S6 Pricing (+ agency path)
- Job: what does it cost, and which plan is mine?
- Header:
  - Eyebrow en "Pricing" / bn "মূল্য".
  - H2 en "How much does it cost?" / bn "খরচ কত?"
  - Intro (existing): "Pay with bKash, Nagad or card. Every plan reads Bangla, Banglish and English."
- Layout: unchanged (existing `IntervalSwitch`, `PlanCard` ×3 in `md:grid-cols-3`, `PlanAction` with the trial button on the trial plan, the `pricing-fallback` block when the API fails).
  - **Data changes (admin, not code), owner: user:**
    - Set Growth `highlighted = true` with badge en "Most popular" / bn "সবচেয়ে জনপ্রিয়" (audit H4). Today the trial promotion is on Starter. That is fine: the hero CTA never names a plan, and the trial button sits on whichever card has `trial`.
    - Fill plan descriptions: Starter en "For a shop with one Page" / bn "একটি পেজের দোকানের জন্য". Growth en "For brands running ads on several Pages" / bn "একাধিক পেজে অ্যাড চালানো ব্র্যান্ডের জন্য". Pro en "For agencies managing clients' Pages" / bn "ক্লায়েন্টের পেজ সামলানো এজেন্সির জন্য". Adjust if the live limits differ.
  - Under the grid, a centered `text-sm text-muted-foreground` reassurance row with links:
    - en "Trial needs no payment · Invoice for every payment · [Refund policy](/refund-policy) · Official Meta login"
    - bn "ট্রায়ালে কোনো পেমেন্ট লাগে না · প্রতিটি পেমেন্টের ইনভয়েস · [রিফান্ড নীতি](/bn/refund-policy) · অফিসিয়াল মেটা লগইন"
    - This puts proof within one scroll of the plan CTAs (audit "proof at moments of doubt").
    - Use the language-correct legal URL.
  - **Agency path** (below that, one line, `text-sm`):
    - en "Running ads for several brands? The {Pro plan name} plan covers {connectedPages} Pages and {teamSeats} team seats, with white-label reports." + link "Choose {name}" → `/register?plan={slug}&interval=month`, `data-cta="agency-link"`.
    - bn "একাধিক ব্র্যান্ডের অ্যাড চালান? {name} প্ল্যানে {connectedPages}টি পেজ ও {teamSeats} জন টিম সদস্য, সাথে হোয়াইট-লেবেল রিপোর্ট।" + "{name} বেছে নিন"
    - Which plan: the one with the highest `limits.connectedPages` whose `features.whiteLabelReports` is true.
    - Omit the line if no plan qualifies or plans failed.
    - No "Book a demo".
- Plan buttons: `data-cta="plan-{slug}"`.
- Motion: existing `sheen-sweep` on the highlighted plan's button only (reduced-motion off), existing `glow-secondary`.
- Tokens: `--secondary` (popular plan only), `--primary`, `glow-secondary`, `sheen-sweep`, `rounded-3xl`, `rounded-full`.

### S7 FAQ
- Job: what else is stopping me?
- Header: eyebrow "FAQ" / "প্রশ্নোত্তর". H2 en "Questions, answered" / bn "আপনার প্রশ্নের উত্তর" (unchanged).
- Layout: unchanged (native `<details>`, `max-w-3xl`, `rounded-2xl`). The FAQ text lives in `LANDING_FAQ` (`client/src/lib/seo.ts`), so the `FAQPage` JSON-LD updates with it.
- Content changes:
  1. Reorder to objections first: (1) Do you need my Facebook password? (2) Does it understand Bangla and Banglish? (3) Can I try it before paying? (4) **new**, below (5) How do I pay? (6) What happens to a hidden comment? (7) Monthly or yearly? (8)–(10) the three account-type questions (personal profile, Professional mode, Instagram accounts).
  2. New item:
     - Q en "Will I be charged when the trial ends?" / bn "ট্রায়াল শেষ হলে কি টাকা কাটবে?"
     - A en "No. The trial needs no card or bKash details, so nothing is charged. When it ends, moderation pauses until you choose a plan." / bn "না। ট্রায়ালে কার্ড বা বিকাশের তথ্য লাগে না, তাই কোনো টাকা কাটে না। ট্রায়াল শেষ হলে প্ল্যান বেছে না নেওয়া পর্যন্ত মডারেশন বন্ধ থাকে।"
     - Fact source: `docs/progress/MEMORY.md` (an expired plan pauses moderation; the trial needs no payment). [PENDING: user confirms this wording matches the trial-expiry behaviour]
  3. Update the test count in `client/src/lib/seo.test.ts` / `-landing.test.tsx` if they assert 9 items.
- Motion: existing chevron rotate (CSS transform, 150 ms).
- Tokens: `--card`, `--border`, `rounded-2xl`.

### S8 Closing CTA + footer
- Job: I'm convinced. Where do I start?
- **Layout:** the band uses `panel-dark` (fixes audit B2; the same dark blue → pink gradient and white text in both themes) instead of `bg-foreground text-background`, `rounded-3xl`, `px-6 py-16 sm:py-20`, centered, `max-w-6xl`. Keep the two glow blobs (`bg-primary/40` and `bg-accent/30`, `blur-3xl`, `aria-hidden`). 375: same, `py-14`.
- Copy:
  - H2 (existing): en "Protect your next ad before the scammers find it" / bn "স্ক্যামাররা খুঁজে পাওয়ার আগেই পরের অ্যাড সুরক্ষিত করুন"
  - Sub: en "Connect your Page with Meta's official login. Bangla, Banglish and English from day one." / bn "মেটার অফিসিয়াল লগইনে পেজ যুক্ত করুন। প্রথম দিন থেকেই বাংলা, বাংলিশ ও ইংরেজি।"
  - Trial-aware primary CTA (`h-12`), `data-cta="footer-primary"`, with the microcopy under it.
  - Sub and microcopy use `text-(--panel-dark-muted)`.
  - The H2 may use the `.panel-dark` `--title-fill` via the `page-title` utility, but at weight 600 (override `font-semibold`), not 800.
- Contrast check (builder): white on `--panel-dark` ≥ 4.5:1 across the gradient. The light-mode `bg-cta` primary button (white text) and the dark-mode one (dark text) on the panel keep 4.5:1 for their own label. The button must also stand apart from the panel: ≥ 3:1 (non-text contrast) between the button fill and the panel.
- Footer: unchanged (© ShieldComment BD, `LegalLinks`, Log in). Add an "FAQ" anchor only if `LegalLinks` doesn't already crowd it. Optional.
- Tokens: `.panel-dark`, `--panel-dark-muted`, `bg-cta`, `--accent` (glow only), `rounded-3xl`.

### Sticky mobile CTA bar (< 768 px)
- Existing frosted bar (`bg-background/80 backdrop-blur-md border-t`), short trial-aware label, `w-full h-11`, `data-cta="sticky-mobile"`.
- **Change (audit M2):** render it hidden (`translate-y-full`, `aria-hidden`, `inert`). It slides in (`translateY` 250 ms ease-out) only while neither the hero CTA nor the S8 CTA is in view, using one `IntersectionObserver` on both buttons.
- Reduced motion: it appears and disappears with no slide.
- No JS: the bar stays hidden, and the hero CTA is above the fold anyway.

## 4. Global
- **Nav:** see "Nav" above. 3 section links + language pill + Log in + an outline CTA. Pricing is one click away at every width ≥ 768. At 375 it is reached via the hero "See plans and prices" link.
- **Footer:** © ShieldComment BD · Privacy · Terms · Refund policy · Data deletion (via `LegalLinks`) · Log in.
- **CTA touchpoints (all `/register`):** nav (outline), S1 hero (primary), S4 after the steps (primary), S6 plan buttons (+ agency link), S8 closing (primary), sticky mobile bar. Six touchpoints; one full-strength primary per viewport.
- **404 page** (audit L2, `client/src/routes/__root.tsx` `NotFound`): add "See pricing" (`/#pricing`) and the trial-aware short CTA (fallback "Sign up free") next to "Back to home", with en/bn copy. If the trial lookup isn't available there, use the fallback label only.
- **Forms:** no form on the landing. The calculator range input already has a label (`htmlFor`).
  - Separate changes, **not in this build, need the user's approval** (audit H5):
    - **SIGNUP-1:** `/register` drops "Business name" (4 → 3 fields: name, email, password). The workspace name defaults to "{name}'s shop" / "{name}-এর দোকান", editable in onboarding/settings. Needs a backend check that sign-up accepts a missing `workspaceName`.
    - **SIGNUP-2:** trial CTAs link to `/register?intent=trial`. After email verification the user lands on `/plans` with the trial card scrolled into view and focused, with one "Start my free trial" button. Auto-starting the trial is a later option.
    - **SIGNUP-3 (question):** one-click "Continue with Facebook" sign-up. It needs Better Auth social provider work and Meta App Review context.
  - Each change keeps inline validation, loading and error states.
- **Responsive:**
  - 375 (base): single column, everything stacked, full-width hero CTA, sticky bar.
  - `sm` 640: H1 grows.
  - `md` 768: nav CTA and "Pricing" link appear, bento 3-up, plans 3-up, comparison 2×2, sticky bar off.
  - `lg` 1024: hero 2 columns, nav section links, comparison 4-up.
  - 1440: container capped at 1152 px.
  - Bangla H1/H2 classes per S1.
- **SEO:**
  - Title en "ShieldComment BD | AI Facebook & Instagram Comment Blocker" (57 chars, unchanged). bn unchanged.
  - Meta description: the existing en (154 chars) and bn ones are unchanged; they don't use "within seconds".
  - H1 per the chosen variant. hreflang/canonical unchanged.
  - OG image: `client/public/og-image.png` (1200×630). [PENDING: user confirms it shows the brand (blue/pink, ShieldCheck mark), not a template]
  - Schema: keep `SoftwareApplication` + `Offer` + `FAQPage`. Add `Organization` (name "ShieldComment BD", url, logo = the new favicon/logo URL) (audit M5). No `aggregateRating`.
  - **Favicon** (audit B3): replace `client/public/favicon.svg` with the lucide `ShieldCheck` glyph, stroke `#005CDA` (light `--primary`). Optional: a `@media (prefers-color-scheme: dark)` stroke `#6BA5FB` inside the SVG. Add a 180 px `apple-touch-icon.png` (glyph on white, `#005CDA`). [PENDING: user OK to replace the favicon]
- **Analytics** (no third-party script without approval):
  - Add `data-cta` attributes as listed: `nav`, `hero-primary`, `hero-pricing-link`, `how-primary`, `plan-{slug}`, `agency-link`, `footer-primary`, `sticky-mobile`.
  - Events: `cta_click {cta, language, trial_live}`, `pricing_view` (S6 enters view once), `register_submit {intent, plan}`, `account_created`.
  - [PENDING: user chooses the analytics tool (e.g. self-hosted or GA4) and consents to adding it. Until then the attributes are inert]
- **Performance budget and LCP approach (fixes audit B1):**
  - **Targets:** Lighthouse mobile (simulated) on the production Docker build, `/` and `/bn`, 2 consecutive runs each: Perf ≥ 90, LCP ≤ 2.5 s, TBT ≤ 200 ms, CLS ≤ 0.1, A11y ≥ 95 (today 100), BP ≥ 90, SEO ≥ 90.
  - **Budgets (gzip):**

    | Item | Budget |
    |---|---|
    | Initial JS on `/` | ≤ 150 KB |
    | Landing route chunk | ≤ 35 KB, with no `motion` / Animate UI code in it |
    | CSS | ≤ 30 KB |
    | Hero images or video | 0 (text LCP) |
    | Fonts on `/` | 1 Plus Jakarta Sans latin woff2 (preloaded) |
    | Fonts on `/bn` | Plus Jakarta latin + Noto Sans Bengali bengali subset (preloaded) |
    | Third-party scripts on `/` and `/bn` | 0 |
    | SSR HTML | ≤ 90 KB |

  - **Approach, in order. Stop when the targets pass:**
    1. **Confirm the cause first.** Run a DevTools trace with the `chrome-devtools-mcp:debug-optimize-lcp` flow on `/` (412 px, 4× CPU, Slow 4G). Record which task issues the final LCP entry. Hypothesis (audit B1): `OverlayScrollbars(document.body)` re-parents body content after hydration, which creates a new, late LCP candidate.
    2. **OverlayScrollbars off on the landing.** In `client/src/routes/__root.tsx`, skip the `OverlayScrollbars(document.body)` effect when the current route is `/` or `/bn`. Also leave out `data-overlayscrollbars-initialize` from `<html>` on those routes, so the native scrollbar shows from first paint. Keep it on every other route. Use the router's current match, and re-check it on client-side navigation away from the landing.
    3. **Lenis after paint.** Replace the static `import Lenis from 'lenis'` in `landing-page.tsx` with a dynamic `import('lenis')` inside `requestIdleCallback` (fallback `setTimeout(…, 1500)`). Skip it under reduced motion (as today).
    4. **No motion library on the landing.** The simulator is CSS-only (S1). Make sure `motion` and `@animate-ui/react` are not in the landing chunk or the root bundle that `/` loads. If the root imports them for app-wide components, move those behind route-level code splitting.
    5. **Fonts.** Make sure no Bengali glyph uses the brand font on `/` (T6: the pill label uses the system font stack there). Preload the Plus Jakarta Sans latin woff2 in the `/` head and the Noto Sans Bengali bengali-subset woff2 in the `/bn` head (`<link rel="preload" as="font" type="font/woff2" crossorigin>`). Keep `font-display: swap`.
    6. **No hydration repaint of hero text.** The H1, subhead and CTA label must render the same on the server and the client. Trial and price data come from the server-loaded query; there must be no language or theme mismatch; no `useEffect`-driven text in the hero.
    7. **No third-party scripts on the landing.** The Facebook SDK script in `__root.tsx` must not be injected on `/` and `/bn` (it is only needed on Meta-connect screens). Check this with the production env config.
    8. **Only if still over target:** inline the critical above-the-fold CSS, or split `globals.css` so the dashboard-only utilities (`glass`, `nav-glow-*`, `glow-wave`) load with the app routes. Then trim the SSR dehydration payload to the plans query only.
  - **Re-measure** after each step (Lighthouse mobile ×2 per page) and log the numbers in the builder's report.
- **Accessibility:**
  - **Contrast pairs to check** (add the new ones to `client/src/lib/contrast.test.ts`), in both themes:
    - `--primary` text on `--background`
    - `--primary` on `bg-primary/10` over `--card` (trust-row wells, chips)
    - `--secondary` on `bg-secondary/10` over `--muted` (chips)
    - `--muted-foreground` on `--background` and on `bg-muted/50` (microcopy, price line)
    - white and `--panel-dark-muted` on `--panel-dark` (S8)
    - `--primary-foreground` on `bg-cta` (both themes)
    - `--secondary-foreground` on `--secondary` (popular plan button)
  - **Focus order:** logo → nav links → language pill → Log in → nav CTA → hero CTA → "See plans and prices" → (simulator not focusable) → calculator slider → S4 CTA → plan switch → plan buttons → refund link → agency link → FAQ summaries → S8 CTA → footer links. The hidden sticky bar is `inert` while off-screen. Visible focus ring is `ring-3 ring-ring/50` (existing).
  - **Alt text and labels:** there are no `<img>` elements. Decorative icons get `aria-hidden`. The simulator is a `figure` with an "Example…" label; verdict text is real text, not color only. The strike line is `aria-hidden`. Check/X rows in S5 carry text, so the icons are `aria-hidden`.
  - Tap targets: ≥ 44 px for CTAs and pills, ≥ 24 px for inline links.
  - `lang="bn"` on the বাং label on `/`.
- **Tests:**
  - Update `client/src/routes/-landing.test.tsx` for: the trial-aware labels (trial / no trial / plans failed), the price line, the hero having one primary button, the "Example" label, `panel-dark` on S8, the comparison section, the agency line rules, and the FAQ count.
  - Update `client/src/lib/seo.test.ts` for the FAQ and the `Organization` schema.
  - Build and verify against the Docker client (`docker compose up -d --build client`), never a Vite dev server.

## 5. Experiments (after launch, once traffic allows ~1,000 visitors per arm per language)
- **E1 H1 angle:** "If we use H1 B (outcome: 'Only real buyers in your ad comments') instead of A (pain: bKash scams), account-created rate rises on organic/referral traffic, because problem-aware owners who already hide comments by hand want the end state more than the threat named again." Run en and bn separately.
- **E2 Trust row position (mobile):** "If the simulator moves above the trust row at 375, hero CTA click-through rises, because the product demo explains faster than trust facts for owners who don't know such a tool exists." Guardrail: account-created rate must not drop.
- **E3 Comparison section:** "If S5 is removed, account-created rate falls, because the 'I'll just hide them myself' objection goes unanswered." Validates the new section.
- **E4 CTA microcopy:** "No payment needed" vs "No payment needed · cancel nothing". Hypothesis: the shorter line performs as well with less noise.
- **E5 (after SIGNUP-1/2 ship):** 3 fields + trial intent vs today's flow → sign-up completion and trial starts rise because two steps are removed.

## 6. Open items
- [PENDING: confirm H1 variant A as default for launch (or pick B/C). Owner: user]
- [PENDING: admin sets Growth `highlighted = true` with badge "Most popular" / "সবচেয়ে জনপ্রিয়", and fills all 3 plan descriptions (copy in S6). Owner: user, in the admin panel]
- [PENDING: confirm which plan carries the launch trial. The copy is plan-agnostic either way. Owner: user]
- [PENDING: OK to replace the purple favicon with the ShieldCheck mark (B3). Owner: user]
- [PENDING: real, dated count of protected Pages, for the S1 count line "Protecting {N} Pages since {month year}" / "{month year} থেকে {N}টি পেজ সুরক্ষিত", and for a proof-angle H1. Owner: user, from production data after launch]
- [PENDING: 2–3 named shop testimonials with consent (name, shop, Page link or photo), and one before/after case. These go into a "Shop stories" section between S5 and S6 when they exist. Owner: user]
- [PENDING: measured median comment-to-hide time. Only then may copy use a number. Owner: user/engineering, from production logs]
- [PENDING: verified moderator cost (source + date) before S5 shows a ৳ figure. Owner: user]
- [PENDING: confirm the FAQ trial-expiry answer (S7) matches product behaviour. Owner: user]
- [PENDING: choose the analytics tool and approve adding it. Owner: user]
- [PENDING: confirm `og-image.png` is on-brand. Owner: user]
- [PENDING: approve SIGNUP-1, SIGNUP-2 and the SIGNUP-3 question (sign-up friction, outside the landing). Owner: user]
- [PENDING: native Bangla review of all new bn copy before release. Owner: user or a native reviewer]
- [PENDING: ad creatives and campaign list for the nav-less campaign pages (docs/landing/campaign/spec-outline.md). Owner: user]
