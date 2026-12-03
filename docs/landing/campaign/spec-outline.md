# Campaign landing pages (paid Meta ads): spec outline
Status: outline only, 2026-12-03. Not approved for build. A full spec per campaign follows once the ad creatives exist.
Parent: docs/landing/home/spec.md · Brand lock: docs/landing/brand-lock.md · Brief: docs/landing/home/brief.md (§4 traffic)

## Why separate pages
Paid traffic must not land on the homepage. Each Meta ad gets a page that repeats the ad's promise, image and offer (message match), has no navigation, and asks for one action. These pages reuse the homepage's sections and the trial-aware CTA helper. They are new compositions of existing parts, not a new design.

## Routes and SEO
- `/go/<campaign>` (en) and `/bn/go/<campaign>` (bn), file routes in `client/src/routes/`, server-rendered like `/` with the same plans loader.
- `<meta name="robots" content="noindex, follow">`. Not in `sitemap.xml`. Canonical = itself. hreflang pairs the en/bn versions of the same campaign.
- Campaign content lives in one typed object per campaign (`client/src/lib/campaigns.ts`): slug, ad angle, H1, subhead, simulator comment set, and which proof row to show. Every string is `{ en, bn }`.
- UTM parameters on the landing URL are passed through to `/register` (and stored with the sign-up only if analytics is approved).

## Page structure (one argument, one CTA)
1. **Header:** logo only (not a link; no nav, no Log in, no language pill). The language is fixed by the URL the ad points to.
2. **Hero (message match):**
   - The H1 repeats the ad headline word for word.
   - The subhead repeats the ad's body promise.
   - The trial-aware primary CTA (same helper and copy rules as the homepage), with "No payment needed".
   - The price line, the 4-fact trust row, and the simulator showing the comment type the ad talks about.
   - Same layout, budgets and motion rules as homepage S1.
3. **How it works:** homepage S4, 3 steps, with the CTA after it.
4. **Why not by hand:** homepage S5 (do-nothing comparison), possibly cut to 3 cards.
5. **Price and objections:** the price line + 3 FAQ items picked for the angle (password, trial charge, Bangla). No full pricing grid: one plan choice happens after sign-up.
6. **Closing CTA:** homepage S8 (`panel-dark`). Footer: legal links only.
7. **Sticky mobile CTA bar:** same behaviour as the homepage.

## Starting angles (each = one ad set + one page)
| Slug | Ad angle | H1 (en / bn) | Simulator emphasis |
|---|---|---|---|
| `bkash-scams` | Pain: payment scams | "Stop bKash scam comments from stealing your ad sales" / "বিকাশ স্ক্যাম কমেন্টে আর অ্যাডের সেল হারাবেন না" | 2 scam comments hidden, 1 buyer kept |
| `rival-links` | Pain: competitor poaching | "Stop rival pages stealing buyers from your ads" / "আপনার অ্যাড থেকে প্রতিযোগীকে ক্রেতা টানতে দেবেন না" | 2 rival links hidden, 1 buyer kept |
| `banglish` | Differentiator: language | "The comment guard that understands Banglish scams" / "বাংলিশ স্ক্যামও বোঝে এমন কমেন্ট গার্ড" | Mixed Bangla / Banglish / English comments |

The final H1 always copies the live ad. The table is the starting brief for the ad creatives, not fixed copy.

## Rules
- No nav, no second CTA, no links out except legal (footer) and the CTA itself.
- One ad set → one page. Change the ad and the page together.
- The same proof honesty rules as the homepage: verifiable facts only, nothing invented.
- Same performance budget (LCP ≤ 2.5 s mobile, Perf ≥ 90). Paid mobile traffic is the most speed-sensitive.
- The audit for these pages includes Orbix check 25 (message match) against the actual ad.

## Open items
- [PENDING: the ad creatives (headline, body, image) and the campaign list. Owner: user]
- [PENDING: analytics tool approval, for UTM attribution and per-campaign conversion. Owner: user]
- [PENDING: the homepage build and audit pass first, so campaign pages reuse finished sections]
