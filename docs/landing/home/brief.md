# Brief: ShieldComment BD homepage conversion refresh (`home`)

Status: DRAFT, needs the user's answers on the items marked **ASK** before the spec is written.
Owner: landing-lead · Created: 2026-12-03
Pages: English landing `/` and Bangla landing `/bn` (one component, `client/src/components/landing/landing-page.tsx`, language fixed by URL)
Brand lock: `docs/landing/brand-lock.md`

## 1. Product
- **What it is:** AI moderation for comments on Meta (Facebook and Instagram) ads and posts. It hides bKash/Nagad scam comments, competitor poaching links and abuse, and keeps real buyer questions visible, with an optional auto-reply from the Page. It reads Bangla script, Banglish (Bangla in Latin letters) and English, and mixes of them. Source: `docs/project-documentation/base.md` §1, current landing copy.
- **What it connects to:** Facebook **Pages** and Instagram Business/Creator accounts linked to a Page, through the official Meta login. Personal profiles and Professional-mode profiles cannot be protected (Meta API limit). Source: `docs/progress/MEMORY.md` (M9-T15f), landing FAQ in `client/src/lib/seo.ts`.
- **What a hidden comment means:** Meta hides it from everyone except the writer and their friends. Nothing is deleted unless the owner chooses that; it can be unhidden from the dashboard. Source: landing FAQ.
- **Market:** Bangladesh only in phase 1 (Dhaka, Chattogram, Sylhet and nationwide F-commerce/DTC brands and digital agencies). Source: `docs/project-documentation/base.md` §1.

## 2. ICP and buyer roles
- **Primary ICP (from repo):** small and mid-size Bangladeshi F-commerce shops that sell through a Facebook Page and Instagram and run paid Meta ads (fashion, cosmetics, gadgets, food). Source: `docs/project-documentation/meta-app-review.md` reviewer note, landing simulator copy.
- **Secondary ICP:** digital agencies that run ads for several BD brands (the top plan includes white-label agency reports and more Pages and seats). Source: `docs/design/client.md` §3.7, plan feature matrix.
- **Buyer roles:** the shop owner is usually the user, the buyer and the payer at once (single decision-maker, self-serve). For agencies: agency owner (buyer), media buyer or community moderator (user). Inferred, confirm.
- **ASK:** Is the homepage for shop owners first, with agencies as a secondary path, or should agencies get equal weight?

## 3. Primary conversion goal
- **Current flow:** every CTA goes to `/register` (4 fields: your name, business name, email, password). After sign-up the user lands on `/plans`, where they either start a free trial (only if a TRIAL promotion is live) or choose a plan and pay through SSLCommerz. There is no automatic trial at sign-up. Source: `landing-page.tsx` `PlanAction`, `docs/progress/MEMORY.md` (Promotions PR), `client/src/routes/register.tsx`.
- **Proposed primary goal:** account created (`/register` submitted). Secondary micro-conversion: pricing viewed.
- **ASK:** Confirm the primary goal is "account created". If a free trial will be live at launch, the hero CTA should promise it ("Start your free 7-day trial"). If not, the CTA must not mention a trial.

## 4. Traffic source and awareness stage
- **Traffic source:** [PENDING: user to confirm. Likely Facebook/Instagram ads, Facebook groups for F-commerce sellers, organic search in Bangla and English, referrals]
- **Awareness stage (assumption):** problem-aware. Owners already see scam and rival comments under their ads and hide them by hand; many do not know an automated tool exists. Page must name the pain in their words, then show the fix.
- **ASK:** If paid traffic is planned, it needs separate campaign pages (no nav, ad-matched). This brief covers the homepage only.

## 5. Page type
Homepage (`/` + `/bn`), self-serve (PLG-style) SaaS homepage with live pricing on the page. Not a campaign page.

## 6. Pricing model
- **Model:** self-serve, paid subscription in BDT, monthly or yearly (yearly cheaper per month, "Save up to N%" from the API). Paid through SSLCommerz (bKash, Nagad, Visa, Mastercard). Each payment gets an invoice. Renewal from Billing before term end. Source: landing FAQ, `client/src/lib/plans.ts`.
- **Plans (seed values, `backend/drizzle/0007_seed_plans.sql`; the live DB is the source of truth and the landing reads it from `GET /api/plans`):**
  | Plan | Monthly list price | Notes |
  |---|---|---|
  | Starter | ৳499 | Seeded 7-day trial, 300 comments (promotion; live state unknown) |
  | Growth | ৳1,499 | Intended "popular" plan per `client.md` §3.7 |
  | Pro | ৳3,999 | `client.md` calls this tier "Agency" |
  Limits per tier (Pages 1/5/25, comments 2,500/15,000/75,000 a month, seats 1/3/10) come from `client.md` §3.7 and may have been changed by the admin.
- **Offers:** discounts and trials are admin-managed **promotions** (struck price + "50% off" text, "Start free N-day trial" on the card). Coupons never show on cards. Source: `client.md` §3.7 note.
- **Live state on 2026-12-03:** `/api/plans` returned **HTTP 500** because the local `postgres` and `redis` containers had exited, so the page showed the "See plans" fallback. Environment issue, not a page bug, but it means the live prices could not be read for this brief. [PENDING: confirm current live prices, badges, active promotions and trial]
- **ASK:** Which plan is the "popular" one at launch, and is a launch discount planned?

## 7. Proof assets that actually exist
| Asset | Exists? | Notes |
|---|---|---|
| Customer count | No | [PENDING: real number of shops/Pages protected, with the date it was counted] |
| Testimonials | No | [PENDING: 2–3 named quotes (name, shop name, Page link or photo) with written consent] |
| Logos of customers | No | [PENDING: 5–8 recognisable BD shop/agency logos with permission] |
| Ratings (G2, Facebook reviews, etc.) | No | [PENDING: rating + count + source, if any] |
| Usage metrics (comments scanned, scams hidden) | Not published | [PENDING: real totals from production DB, once live] |
| Speed claim ("within seconds") | Copy claim only | [PENDING: measured median time from comment to hide, before using a number] |
| Accuracy claim | None | Do not add any accuracy % until measured on real data |
| Case study / before-after | No | [PENDING: one shop's before/after (hidden scams per week, reply time)] |
| Verifiable trust facts we can use now | Yes | Official Meta login, no Facebook password needed; pick which Pages to share; disconnect any time; hidden not deleted, can unhide; pay in Taka via SSLCommerz with bKash/Nagad/Visa/Mastercard; invoice per payment; privacy, terms, refund and data-deletion pages exist (`/privacy`, `/terms`, `/refund-policy`, `/data-deletion`) |
| Product UI visuals | Partly | Hero "comment simulator" card is coded UI with sample comments (not a screenshot). Real dashboard screens exist behind login (`/dashboard`, `/comments`, `/rules`). [PENDING: approved, anonymised dashboard screenshots or a short loop] |

Rule for the spec: no proof is invented. Where a name+number trust signal is required, the spec uses the verifiable trust facts above and a visible `[PENDING]` slot for the real number.

## 8. Languages
- English (default, `/`) and Bangla (`/bn`), fixed URLs with `hreflang`. Every visible string goes through `content(english, bangla)` from `useLanguage()`. Source: `AGENTS.md`, `docs/design/client.md` §1.
- Sample comments in the simulator stay in Banglish in both languages (that is what real comments look like).
- Bangla copy must read as natural colloquial-standard Bangla, not a word-for-word translation, at the same length and tone as the English.

## 9. Brand source
Existing project brand: `docs/design/base.md`, `docs/design/client.md`, `docs/design/DESIGN.md` (inspiration only), `client/src/globals.css`, the glass design system (`.claude/skills/dashboard-design/`), and the live page at http://localhost:5174. Locked in `docs/landing/brand-lock.md`. Blue (primary) / pink (secondary) identity is established.

## 10. Known competitors
- From `docs/design/client.md` §2 and `docs/project-documentation/base.md`: FeedGuardians, BrandBastion (Paid Social), CommentGuard. All are international, English-first, priced in USD.
- Local Bangladeshi alternatives: unknown. [PENDING: competitor analyst to search; also the "do nothing / hide by hand / hire a moderator" alternative, and Meta's own keyword filter]
- Reference sites already cited by the project: Linear, Stripe (via 2026 roundups).

## 11. Stack and constraints
- `client/`: TanStack Start (SSR for `/` and `/bn`), React 19, Tailwind v4, shadcn/ui + Animate UI (`@animate-ui/react`), `motion`, `lucide-react`, Lenis smooth scroll (landing only, off for reduced motion), `tw-animate-css`. Fonts: Plus Jakarta Sans Variable + Noto Sans Bengali Variable (Fontsource).
- Pricing is server-rendered from the backend (`loadLanding` → `getServerPlans`), with a no-JS fallback; FAQ is native `<details>` and doubles as `FAQPage` JSON-LD (`LANDING_FAQ` in `client/src/lib/seo.ts`). Titles, descriptions, OG and hreflang are set in route `head()`.
- Tests: `client/src/routes/-landing.test.tsx` and `client/src/lib/seo.test.ts` cover the landing; a refresh must keep them green or update them deliberately. `client/src/lib/contrast.test.ts` guards brand contrast.
- Runs in Docker: rebuild with `docker compose up -d --build client` (port 5174). Do not run a separate Vite dev server. Never `docker compose down -v`.
- Theme: the landing follows the app theme (default `system`, stored in the UI store), so both light and dark must look right. There is no theme toggle on the landing.
- Performance gate: the user's standing bar is Lighthouse Perf ≥ 90, A11y ≥ 95, BP ≥ 90, SEO ≥ 90, LCP ≤ 2.5 s, CLS ≤ 0.1. `client.md` §2 asks only Perf ≥ 80; the stricter user bar applies.
- No new heavy libraries or third-party scripts without asking.

## 12. Launch context and deadline
- Product is pre-launch: production host/domain (M9-T17) and Meta App Review (M9-T16) are still open, Instagram Login is paused. Source: user auto-memory "Remaining work". Until App Review passes, real shops cannot connect, so there is no conversion baseline.
- Conversion baseline: [PENDING: none exists; set up analytics events (CTA click, register submit, plan chosen) before launch so the refresh can be measured]
- Deadline: [PENDING: user to confirm]

## 13. Current page snapshot (for the auditor and spec, not a full audit)
Section order today: sticky nav (logo, 3 anchors, EN/বাং pill, Log in, Get started) → hero (eyebrow pill, H1, subhead, **two CTAs: "Get started" + outline "See pricing"**, comment simulator card) → trust strip (Works with FB/IG, Pay with bKash/Nagad/Visa/Mastercard, SSLCommerz) → problem bento (3 cards) → ROAS calculator → how it works (3 steps) → pricing (live) → FAQ (9 items) → dark footer CTA → mobile sticky CTA bar.
Early observations to verify in the audit (not conclusions):
- Hero has two buttons of near-equal weight; the CTA label "Get started" carries no objection-killer.
- No name+number trust signal above the fold (none exists yet).
- No customer evidence section (none exists yet).
- Footer CTA uses `bg-foreground`, which flips to a near-white panel in dark mode; `client.md` §3.9 asks for a dark `#0F172A`-style surface (the brand's `.panel-dark` exists for this).
- Favicon (`client/public/favicon.svg`) is a purple (`#863bff`) template mark, not the brand.
- ROAS calculator uses assumed 3× ROAS and 8% loss (`client/src/lib/landing.ts`); it is labelled as an estimate, which must stay.
