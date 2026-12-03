# Competitor teardown: ShieldComment BD homepage (`/` + `/bn`)
Date checked: 2026-12-03 (all pages) · Brief: `docs/landing/home/brief.md` · Brand lock: `docs/landing/brand-lock.md`
Method: Playwright (text and DOM extraction, viewport screenshots at 1440×900 and 375×812), Chrome DevTools Lighthouse (mobile; accessibility, best practices and SEO only), WebFetch for pages the browser could not open, WebSearch for local players and the "do nothing" options.

## Summary
- Comment moderation for Meta ads is sold by global, English-first tools priced in USD or EUR (CommentGuard from $29/mo, FeedGuardians from €41/mo, NapoleonCat auto-moderation from $119/mo billed yearly) or by enterprise services sold only through a demo (BrandBastion). The one Bangladeshi F-commerce automation tool we found (Youthfire IT fCommerceOS) prices in BDT but is sold through audits and quotes, and does not say it hides scam comments.
- Everyone leads with a free trial or a demo, puts some proof at or near the fold (a stats strip, logos or review badges), and claims multi-platform and "any language" support. None of them names Bangla, Banglish, bKash or Nagad scams, or shows a BDT price for moderation.
- ShieldComment wins on being local and specific: a headline about the Bangladeshi scam pattern, the simulator as the hero, an up-front ৳ price you can pay with bKash or Nagad, and honest facts you can check in place of numbers it does not have yet.

## Scoreboard (1–5)
Perf = LCP and CLS read in the page (desktop, no throttling, captured from the user's network). This is a rough signal, not Lighthouse mobile Performance (see Limits). n/m = not measured. Blocked = page could not be captured.

| Site | Clarity | Headline | Hero visual | CTA/friction | Proof | Flow | Pricing | Mobile | Perf | A11y | Craft | Motion | Total |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| FeedGuardians (direct) | 5 | 4 | 2 | 4 | 4 | 4 | 4 | 5 | 3 | 4 | 3 | 3 | **45/60** |
| NapoleonCat ad-moderation page (direct) | 4 | 2 | 4 | 3 | 4 | 4 | 3 | 3 | 4 | 4 | 3 | 3 | **41/60** |
| BrandBastion (direct, enterprise) | 2 | 2 | 2 | 2 | 4 | 3 | 1 | 4 | 3 | 3 | 4 | 3 | **33/60** |
| Youthfire IT fCommerceOS (local, adjacent) | 3 | 1 | n/m | 2 | 1 | 3 | 3 | n/m | n/m | n/m | n/m | n/m | 13 over 6 cells (avg 2.2) |
| CommentGuard (direct) | Blocked | Blocked | Blocked | Blocked | Blocked | Blocked | 4* | Blocked | Blocked | Blocked | Blocked | Blocked | n/a |
| Linear (reference: product in hero) | 3 | 3 | 5 | 3 | 2 | 4 | 3 | 4 | 3 | n/m | 5 | n/m | 38 over 10 cells (avg 3.8) |
| Calendly (reference: low friction) | 4 | 4 | 4 | 5 | 3 | 4 | 3 | 4 | 5 | n/m | 5 | n/m | 41 over 11 cells (avg 3.7) |

\* CommentGuard pricing comes from a third-party review (influencermarketinghub.com, updated 2026-01-07), not from its own page.

### Evidence per cell
**FeedGuardians** (https://feedguardians.com/)
1. Clarity 5: the H1 names the job and the platform (auto-hide spam and reply to buyers on a named platform), and the subhead names scams and competitors.
2. Headline 4: the verbs are outcomes, but no result is promised (no time saved, no ROAS figure).
3. Hero visual 2: no product UI above the fold at 1440. The fold is H1, CTA and a stats strip. Comment mockups start in the Features section (about 1,276 px down).
4. CTA 4: one hero CTA ("Get Started For Free") with "Free for 7 days" under it. The nav repeats "Start for Free" next to "Log in". The page does not say whether a card is needed (no "credit card" text found).
5. Proof 4: a stats strip sits right under the CTA (1,500+ brands and creators, <30s average reply time), and a logo strip follows. Two cells are vague ("Millions", "Any language"). The page also gives two different accuracy figures (98.7% and 99.2%).
6. Flow 4: hero → logos → features → guardrails and security → result stats → speed → more features → refund-guarantee band → pricing → Meta and TikTok partner badges → FAQ → final CTA.
7. Pricing 4: four tiers on the homepage, priced by interactions (Starter €41/mo up to Enterprise €374/mo, "Book a Demo" on Enterprise only), with a monthly/yearly toggle. Our session saw EUR; no BDT is offered.
8. Mobile 5: at 375 the H1, subhead, full-width CTA, "Free for 7 days" and the first stats all fit above the fold.
9. Perf 3: LCP 3.0 s and CLS 0.002 (desktop, no throttling). Mobile Lighthouse Performance was not measured.
10. A11y 4: Lighthouse mobile accessibility 95. There are 17 low-contrast nodes (for example orange 2.21:1) and no `main` landmark.
11. Craft 3: dark purple with yellow, Inter at 72px weight 800, emoji flag selector, a chat bubble. Loud and recognisable, but heavy.
12. Motion 3: the platform name in the H1 rotates (Facebook, Instagram, TikTok...). It tells you the tool is multi-platform, but it is a headline effect our brand lock forbids.

**NapoleonCat** (https://napoleoncat.com/uses/facebook-ads-comment-moderation/)
1. Clarity 4: you know at once what it does (moderating comments on Facebook ads and dark posts). The page is a feature page of a larger social tool.
2. Headline 2: a category label written for SEO, with no outcome.
3. Hero visual 4: a real screenshot of the product inbox, with G2, Software Advice and Capterra award badges on top.
4. CTA 3: two CTAs of equal weight ("Try it for free" in blue, "Book a demo" in yellow) plus "Try for free" in the nav. Under them: no credit card required, all features included.
5. Proof 4: award badges and a "Trusted by" row (New Balance, OLX and others) above the fold. Lower down: 4.8/5 and 4.7/5 ratings and a section of reasons clients like it.
6. Flow 4: hero → supported platforms → 5 feature blocks → more tools → testimonials → comparison table against Hootsuite, Sprout and Metricool → FAQ → trial CTA.
7. Pricing 3: no pricing on the page, but a comparison-table row says automatic moderation starts at $119/mo billed annually (Expert plan). Pricing is in the nav.
8. Mobile 3: at 375 a 4-line H1 and a 6-line paragraph push the CTA to about 680 px. "Book a demo" is cut off, and the logos fall below the fold.
9. Perf 4: LCP 1.9 s (the hero image) and CLS 0.049, desktop with no throttling.
10. A11y 4: Lighthouse mobile accessibility 96, but 54 low-contrast nodes, including the "No credit card required" line (4.47:1).
11. Craft 3: a WordPress template look (Montserrat, blue and yellow, a stock grey footer).
12. Motion 3: no motion seen in the hero, only an integrations carousel lower down. Neither good nor bad.

**BrandBastion** (https://www.brandbastion.com/; Plans: https://www.brandbastion.com/plans)
1. Clarity 2: the H1 is a slogan about being protected and present. The hero never says "comments" or "ads". You learn it is moderation only from the diagram chips and the first H2.
2. Headline 2: a poetic slogan with no outcome or category.
3. Hero visual 2: an abstract node diagram (platform icons → a "Your brand" hub → chips such as Hidden, Reply sent, Team alerted). It shows the concept, not the product.
4. CTA 2: "Talk to our team" plus "See client results", and "Book a demo" in the nav. There is no self-serve path.
5. Proof 4: a strip of famous logos at the bottom of the fold at 1440 (Red Bull, Calvin Klein, Uber, Sephora...). Later: KPI cards (450 hours, 44K+, 84%) and Meta and TikTok partner badges.
6. Flow 3: an enterprise flow (problem → services → how it works → results → channels → CTA) with no pricing step.
7. Pricing 1: the Plans page shows three plans with no price, and every plan's CTA is "Book a demo".
8. Mobile 4: at 375 the H1, subhead and both CTAs are visible. The diagram starts below them.
9. Perf 3: LCP 3.2 s (the H1 text) and CLS 0.009, desktop with no throttling.
10. A11y 3: Lighthouse mobile accessibility 83. Links without names (social and partner links), 38 touch targets that are too small, an `aria-hidden="ture"` typo, and headings out of order.
11. Craft 4: polished and light, with a blue accent and pill chips. Its blue and pill style are close to ours, so colour will not set us apart.
12. Motion 3: the diagram animates and the logos scroll in a marquee. It explains a little but is mostly decoration.

**Youthfire IT fCommerceOS** (https://www.youthfireit.com/services/fcommerceos). Playwright timed out (`ERR_CONNECTION_TIMED_OUT`), so this was captured as text through WebFetch. No screenshots.
1. Clarity 3: the subhead explains it (a commerce manager for Facebook and Instagram that turns comments into orders). Moderating scam comments is not mentioned.
2. Headline 1: the H1 is just the product name.
3. Hero visual: n/m (text only).
4. CTA 2: at least 5 CTAs (Book My Free AI Audit, Get a Custom Quote, Ask a question, a "Get started" per tier that opens a booking form, a WhatsApp chat bubble). The page describes no self-serve checkout.
5. Proof 1: "5.0/5" shown next to "(0 reviews)", a quote from an unnamed "Verified client", and urgency lines ("13 people viewing now", "Limited onboarding slots available").
6. Flow 3: overview tabs → how it works (3 steps) → pricing teaser → tiers → a rating widget.
7. Pricing 3: three tiers in BDT (9,000 / 30,000 / 54,000) with USD next to them as "approximate". The billing period is unclear (a retainer or a one-time build). Payment by bKash, Nagad, Rocket or bank.
8 to 12: n/m.

**CommentGuard** (https://commentguard.io/): **blocked**. Playwright landed on a "Robot Challenge Screen" (a CAPTCHA), and WebFetch got an empty page for both `/` and `/pricing`. We did not try to get past the challenge. Secondhand facts only (influencermarketinghub.com/commentguard, updated 2026-01-07): Facebook Pages and Instagram Business only; 8 tiers priced by comment volume from $29/mo (5,000 comments) to $999/mo (250,000); a 7-day free trial; profanity and negativity AI described as working "in any language".

**Linear** (https://linear.app/). Aspirational reference.
1. Clarity 3: says what category it is, not what you get from it. 2. Headline 3: positioning ("system for teams and agents"). 3. Hero visual 5: real, full-width product UI starting under the subhead at 1440 and at 375. 4. CTA 3: no button in the hero, only "Sign up" in the nav (low friction, weak push). 5. Proof 2: no proof above the fold, only "Customers" in the nav. 6. Flow 4: product areas in order (intake → planning → AI → ship) → changelog → CTA. 7. Pricing 3: public pricing page, not on the homepage. 8. Mobile 4: the H1 and the product UI are visible, the CTA only in the header. 9. Perf 3: LCP 4.3 s, CLS 0 (desktop, no throttling). 10. A11y: n/m. 11. Craft 5: dark, restrained, with the product UI as the brand. 12. Motion: n/m.

**Calendly** (https://calendly.com/). Aspirational reference.
1. Clarity 4 and 2. Headline 4: an outcome ("handled") plus a subhead naming the jobs. 3. Hero visual 4: a tabbed product card right under the CTAs. 4. CTA 5: one-click sign-up (Google, Microsoft), an email link as fallback, "No credit card required". No form fields above the fold. 5. Proof 3: a "#1 scheduling tool" claim and logos below the hero, nothing in it. 6. Flow 4: feature blocks → results → integrations → final CTA. 7. Pricing 3: in the nav, not on the homepage. 8. Mobile 4: H1 and the Google CTA visible, but the cookie banner covers half the screen. 9. Perf 5: LCP 0.7 s, CLS 0.028. 10. A11y: n/m. 11. Craft 5. 12. Motion: n/m.

## The "do nothing" options (no page to score)
| Option | What the shop owner experiences | Cost (public info) | What it misses | Sources |
|---|---|---|---|---|
| **Hide comments by hand** (Page inbox, Meta Business Suite or Ads Manager) | The owner or a staff member checks every ad's comments and hides scams one by one. Comments that arrive at night or during a sale sit there until someone sees them. | ৳0 in fees. The real cost is staff time and scams buyers see before they are hidden (*inferred*; not public) | No 24/7 cover. Slow during ad spikes. Easy to hide a real buyer by mistake. | NapoleonCat guides note that Meta gives advertisers no simple way to switch off ad comments, so manual moderation is common: https://napoleoncat.com/blog/how-to-disable-comments-on-facebook-ads/ |
| **Hire a page moderator** | A full-time or shift-based moderator watches the Page and its ads. | One Dhaka classified ad offers **৳12,000/month** for page moderators, in two shifts. It is undated, a single data point, and not a market rate. 24/7 cover needs at least 2 shifts, so roughly **৳24,000+/month** (*inferred*). | Costs about 16× ShieldComment's seeded Growth price (৳1,499) for 2 shifts (*inferred*, seed price not yet confirmed live). People get tired. Training needed. | https://bikroy.com/mohammadpur/customer-service-jobs/anlaain-peije-jb-kraar-suyog-desk-job-dLOnRPzampsRhlElqG1xYHrE.html ; broader role pay: https://payscale.com/research/BD/Job=Social_Media_Manager/Salary |
| **Meta's own filters** (Page profanity filter + blocked keyword list) | Free. Set once in Page settings. Comments that match are hidden. Per vendor guides it also applies to ads run from the Page. | ৳0 | It hides only exact listed words and common profanity, so slang, creative spellings and new scam wording get through (vendor sources, not Meta docs). A blocklist cannot tell "bkash e pathan" (a scam) from "bkash e payment kora jabe?" (a buyer question) (*inferred*). Research found that moderation algorithms perform poorly on Bengali posts. | https://statusbrew.com/insights/manage-facebook-ad-comments ; https://www.alphr.com/stop-facebook-filtering-comments/ ; https://news.cornell.edu/index%2ephp/stories/2023/04/one-size-fits-all-content-moderation-fails-global-south |

Adjacent tools seen in search but not scored: Bangladeshi Messenger and comment bots (BotSailor's keyword comment replies with a BDT example, Botbee's "hide comment after reply"). They auto-reply by keyword but do not classify scams. A Bangladeshi Fiverr seller offers manual setup of Page auto-replies.

## Pricing and proof comparison (asked for in the task)
| | Currency shown | Price on page? | Entry price | How you buy | Proof type | First proof position |
|---|---|---|---|---|---|---|
| FeedGuardians | EUR (in our session) | Yes, homepage | €41/mo | Self-serve, 7-day free trial | Stats strip, logos, case studies with € results, Meta partner badge, refund guarantee | Right under the hero CTA |
| CommentGuard | USD (third party) | Unknown (blocked) | $29/mo | Self-serve, 7-day trial | Unknown (blocked) | Unknown |
| NapoleonCat | USD | Only in the comparison table | $119/mo billed yearly | Self-serve, 14-day trial, no card | Award badges, logos, ratings, comparison table | On the hero image and under the CTA |
| BrandBastion | none | No (demo only) | not public | Book a demo | Famous logos, KPI cards, partner badges | Bottom edge of the fold at 1440 |
| Youthfire fCommerceOS | BDT + USD approx. | Yes | ৳9,000 | Audit, quote or booking form, WhatsApp | "5.0 (0 reviews)", unnamed quote, urgency counters | Pricing teaser |
| **ShieldComment (today)** | BDT | Yes, live from the API | ৳499 (seed, PENDING) | Self-serve sign-up → plans → SSLCommerz (bKash, Nagad, cards) | Verifiable trust facts only (pre-launch) | Trust strip under the hero |

## Per competitor

### FeedGuardians: https://feedguardians.com/
- Picked because: direct. Named in the brief. The closest match to our offer (auto-hide scams and competitors, reply to buyers, self-serve trial).
- Hero: the H1 auto-hides spam and replies to buyers on a rotating platform name. CTA "Get Started For Free" with "Free for 7 days" under it. No product visual above the fold. The first proof is a stats strip right under the CTA.
- Section order: hero → logo strip → features (product mockups) → guardrails and security → result stats → speed-to-lead → feature grid → 30-day refund guarantee → pricing (4 tiers) → Meta and TikTok partner badges → FAQ → final CTA.
- Pricing: on the homepage, priced by interactions, EUR in our session, monthly/yearly toggle, Enterprise needs a demo.
- Motion: rotating platform word in the H1. Chat bubble bottom right.
- Perf: LCP 3.0 s and CLS 0.002 (desktop, no throttling). Lighthouse mobile: A11y 95, Best Practices 77, SEO 100. Performance not measured.
- Pros: the clearest H1 in the set. One CTA with trial microcopy. Proof right under the CTA. Pricing on the homepage. A strong mobile fold.
- Cons: no product UI at the fold. Vague stats ("Millions", "Any language"). Two different accuracy figures. Euro pricing for South Asia. No Bangla anywhere in the page text. Low contrast inside the mockups. A heavy dark-purple look.
- Steal the pattern: a proof strip directly under the CTA. One line of microcopy under the CTA that answers an objection. Plans on the homepage with a yearly toggle. Case studies with a number in each title.
- Screenshots: `docs/landing/home/competitors/feedguardians-desktop.png`, `feedguardians-mobile.png`

### NapoleonCat (Facebook ads comment moderation page): https://napoleoncat.com/uses/facebook-ads-comment-moderation/
- Picked because: direct. The best-known self-serve social inbox with ad-comment auto-moderation. It ranks for the search terms our buyers might use.
- Hero: a category-label H1. "Try it for free" and "Book a demo" at equal weight. A real inbox screenshot. Award badges and a "Trusted by" logo row above the fold.
- Section order: hero → platforms → 5 feature blocks → more tools → testimonials → comparison table → FAQ → trial CTA.
- Pricing: not on the page. The comparison table says auto-moderation starts at $119/mo billed annually.
- Motion: none seen in the hero. An integrations carousel lower down.
- Perf: LCP 1.9 s and CLS 0.049 (desktop, no throttling). Lighthouse mobile: A11y 96, Best Practices 73, SEO 100.
- Pros: real product UI in the hero. "No credit card required" microcopy. Third-party proof at the fold. A useful comparison table.
- Cons: the H1 is a category label. Two CTAs compete. Long hero copy on mobile. A generic template look. Expensive for a small shop. No mention of any language.
- Steal the pattern: a comparison table that sets the product against the alternatives (we compare against the do-nothing options). Two short lines of microcopy under the CTA.
- Screenshots: `docs/landing/home/competitors/napoleoncat-desktop.png`, `napoleoncat-mobile.png`

### BrandBastion: https://www.brandbastion.com/ (Plans: /plans)
- Picked because: direct. Named in the brief ("Paid Social"). The enterprise end of the market. The old Paid Social offer now sits inside the main site; there is no separate paid-social page in the nav.
- Hero: a slogan H1. "Talk to our team" and "See client results". An abstract node diagram. Big-brand logos at the bottom of the fold.
- Section order: hero → logos → why it matters → services → how it works (5 steps) → results KPIs → channels → final CTA.
- Pricing: contact-only (every plan says "Book a demo").
- Motion: animated diagram, logo marquee.
- Perf: LCP 3.2 s and CLS 0.009 (desktop, no throttling). Lighthouse mobile: A11y 83, Best Practices 100, SEO 100.
- Pros: polished craft. Very strong logo proof. The "Hidden / Reply sent" chip idea.
- Cons: you cannot tell what it does in 5 seconds. No prices. Demo-only. Accessibility debt. Wrong fit for a Bangladeshi shop owner.
- Steal the pattern: action chips that show each comment's result (we already have verdict chips; keep them as the visual language). KPI cards with one number and one label.
- Screenshots: `docs/landing/home/competitors/brandbastion-desktop.png`, `brandbastion-mobile.png`

### Youthfire IT fCommerceOS: https://www.youthfireit.com/services/fcommerceos
- Picked because: the only local Bangladeshi F-commerce automation tool with public BDT pricing found in search. It sells to the same buyer (Facebook Page shops) but does a different main job (turning comments into orders, not moderation).
- Hero: the H1 is the product name, and the subhead is about Facebook and Instagram commerce. CTA "Book My Free AI Audit". Visual not captured.
- Section order: overview tabs → how it works → pricing teaser → tiers → rating.
- Pricing: BDT tiers (৳9,000 / ৳30,000 / ৳54,000) with USD next to them. Billing period unclear. bKash, Nagad, Rocket or bank.
- Motion and Perf: n/m (browser timeout).
- Pros: speaks Bangladeshi F-commerce (couriers, COD, bKash, Bangla-first replies, EN/BN toggle).
- Cons: no scam-comment hiding. Bought through an agency process. Proof that hurts trust (a rating with zero reviews, live-viewer counters). Too many CTAs.
- Steal the pattern: name local tools and payment rails by name (couriers, bKash, Nagad) to show you belong here. (We already show payment marks.)
- Screenshots: none (blocked by timeout).

### CommentGuard: https://commentguard.io/
- Picked because: direct. Named in the brief. A low-price self-serve tool for Facebook and Instagram only.
- Capture: **blocked by a CAPTCHA ("Robot Challenge Screen")**. Not bypassed. Only secondhand pricing and features above.
- Steal the pattern / pros / cons: n/a. From the third-party data, it prices tiers by comment volume, as FeedGuardians does (by interactions). ShieldComment's comment caps per plan (2,500 / 15,000 / 75,000) follow the same market convention.

### Linear: https://linear.app/
- Picked because: aspirational reference for real product UI in the hero. The project already cites it.
- Hero: a positioning H1, a short subhead, then the full product UI. Sign-up only in the nav.
- Pros: the product is the visual. Restrained type. Calm dark surface.
- Cons: no CTA or proof in the hero (fine for Linear, wrong for a pre-launch tool nobody knows).
- Steal the pattern: make the simulator big and the main visual (full width on mobile right under the CTA), not a side card.
- Screenshots: `docs/landing/home/competitors/linear-desktop.png`, `linear-mobile.png`

### Calendly: https://calendly.com/
- Picked because: aspirational reference for the lowest-friction self-serve sign-up.
- Hero: an outcome H1, one-click sign-up, "No credit card required", product cards under the CTA.
- Pros: zero form fields above the fold. A fast LCP (0.7 s). An outcome headline.
- Cons: the cookie banner covers half the mobile fold.
- Steal the pattern: the CTA states the cost of trying (no card, how long it takes) right under the button. Signing up with an identity provider in one step (a question for the spec, see Limits).
- Screenshots: `docs/landing/home/competitors/calendly-desktop.png`, `calendly-mobile.png` (cookie banner visible)

## Table stakes (we must match)
Checked across the 4 direct pages we captured (FeedGuardians, NapoleonCat, BrandBastion, Youthfire), plus CommentGuard's secondhand data.
- **A risk-free way to start** for self-serve tools (FeedGuardians 7-day trial, NapoleonCat 14-day trial with no card, CommentGuard 7-day trial). We must state the risk-remover under the CTA. If no trial is live, use a true alternative (monthly, cancel any time, refund policy).
- **Proof at or near the fold** (FeedGuardians, NapoleonCat, BrandBastion). We have no customer proof, so we must put something we can verify in that spot.
- **Hiding plus replying as one story** (FeedGuardians, BrandBastion, NapoleonCat, CommentGuard). We already have this (hide scams, keep and answer buyer questions).
- **Pricing in the nav** (all five). We have it, and the live plans are on the page.
- **FAQ** (FeedGuardians, NapoleonCat, Youthfire). We have 9 items with `FAQPage` JSON-LD.
- **A chat or WhatsApp bubble** (FeedGuardians, NapoleonCat, Youthfire) is common, but the brand lock forbids third-party widget looks. **Do not match.** The FAQ and a contact link in the footer cover the need.
- **A partner badge** (FeedGuardians and BrandBastion show Meta Business Partner). Not table stakes (2 of 5), and the brand lock forbids implying any Meta partnership. **Do not match.** Use "official Meta login" (true) instead.

## Gaps (nobody does this well)
1. **Language:** no direct competitor names Bangla or Banglish. FeedGuardians and CommentGuard say "any language". The captured FeedGuardians and NapoleonCat pages contain no Bangla, Bengali or Bangladesh mention. Youthfire is Bangla-first but does not moderate.
2. **Local scam pattern:** no one shows a bKash or Nagad payment scam or a "cheaper here" rival link. FeedGuardians' sample comments are Western DTC examples.
3. **BDT price for moderation:** no moderation tool shows ৳. FeedGuardians showed EUR to a session from the user's network, CommentGuard and NapoleonCat use USD, and BrandBastion hides its prices.
4. **Paying with bKash or Nagad, self-serve:** only Youthfire takes local rails, and only through a booking or quote process.
5. **A live demo of the product at the fold:** FeedGuardians has stats, BrandBastion an abstract diagram, NapoleonCat a static screenshot. No one shows a comment being caught.
6. **Honest proof:** the proof is either famous logos a Bangladeshi shop cannot relate to, or shaky (Youthfire's 5.0 from 0 reviews; FeedGuardians' two accuracy figures). No one leads with facts a buyer can check.
7. **Comparison with the real alternative:** NapoleonCat compares itself with other SaaS tools. No one compares with hiring a moderator or with Meta's free keyword filter, which is what a Bangladeshi shop actually weighs.
8. **Mobile hero for a single owner:** NapoleonCat and BrandBastion stack 2 equal CTAs on mobile. Only FeedGuardians has one clear thumb-sized CTA with microcopy.

## Beat plan (ranked)
1. **Make the H1 about the local pain, and name the languages in the H1 or subhead.** For example (wording is landing-lead's call): hide bKash/Nagad scam and rival-link comments on your Facebook and Instagram ads, with "Bangla, Banglish and English" in the subhead. Exploits gaps 1 and 2: FeedGuardians says only "any language", and NapoleonCat's H1 is a category label. Brand fit: the voice rule "name the seller's real problem in their words"; no hype or fear words; full `/bn` parity. Expected impact: **high**.
2. **Make the animated simulator the main hero visual, catching one Banglish bKash scam (pink "hidden") and keeping one buyer question with a reply (blue "kept"). Visible at 1440 above the fold, and directly under the CTA at 375.** Exploits gap 5: FeedGuardians has no UI at the fold, BrandBastion's is abstract, NapoleonCat's is static. The pattern comes from Linear's product-as-hero. Brand fit: the signature moment the brand lock names, blue = safe and pink = threat, ease-out ≤ 600 ms, a static end state for reduced motion, the H1 never fades in. Expected impact: **high**.
3. **Put the ৳ entry price and the payment rails right under the hero CTA**: "Plans from ৳[live Starter price]/month · pay with bKash, Nagad or card", read from `/api/plans` (never hard-coded; hide the line if the API fails). Exploits gaps 3 and 4: FeedGuardians shows €41, CommentGuard $29, NapoleonCat $119 yearly, BrandBastion no price, Youthfire ৳9,000 through an audit. Brand fit: `৳` with BD grouping, Bangla digits on `/bn`, payment names as text pills, no new colour. Expected impact: **high** (it removes the "is this a $ tool I can't pay for?" worry at the first glance). Depends on PENDING live prices.
4. **Put a row of trust facts you can check directly under the CTA, where competitors put stats or logos**: official Meta login (no Facebook password) · you choose which Pages · hidden, not deleted, unhide any time · pay in Taka through SSLCommerz. Keep one `[PENDING]` slot for "Pages protected" that renders only once a real, dated number exists. Exploits gap 6 and the table stake "proof at the fold": Youthfire's 0-review rating and FeedGuardians' conflicting accuracy figures show what shaky numbers cost. Brand fit: the brand lock bans invented proof, these facts come from brief §7, and the row uses lucide icons in `bg-primary/10` wells. Do **not** copy the Meta-partner badge. Expected impact: **high**.
5. **One primary CTA in the hero, with a one-line answer to an objection; drop "See pricing" to a text link.** The CTA label and microcopy depend on the trial decision: "Start free 7-day trial" only if a TRIAL promotion is live at launch; otherwise something like "Protect my Page", with "Monthly plan · cancel any time · refund policy" under it. Exploits gap 8: NapoleonCat and BrandBastion split weight between two CTAs, while FeedGuardians' single CTA with "Free for 7 days" is the best pattern seen. Brand fit: the "one full-strength primary CTA per viewport" rule, `bg-cta`, `h-11`/`h-12` pill; the CTA size tweak is listed as tunable. Expected impact: **medium-high**.
6. **Add a section comparing ShieldComment with the do-nothing options in BDT**: hide by hand (your time, scams that sit overnight), a moderator (cite the source and date; about ৳12,000/month per shift, so 2 shifts for 24/7), Meta's keyword filter (free, exact words only, cannot tell a scam from a buyer asking about bKash), and ShieldComment (from ৳[live]). Exploits gap 7. The pattern comes from NapoleonCat's comparison table, aimed at the real local alternatives. Brand fit: plain merchant-to-merchant voice, estimates labelled as estimates, no fear tactics, rows as `rounded-2xl` cards or a simple table, blue/pink meaning kept. Expected impact: **medium-high**.
7. **Keep it self-serve everywhere: no "Book a demo". Give agencies one secondary text link to the top plan.** Exploits BrandBastion's demo-only path, Youthfire's audit and quote process, and FeedGuardians' Enterprise demo. The brief's main buyer is a single decision-maker who pays alone. Brand fit: no new components, the copy is tunable. Expected impact: **medium**.
8. **Beat everyone's fold speed: a server-rendered text LCP under 2.5 s on mobile, no hero video, simulator code loaded after the H1.** Exploits slow LCPs even on fast desktop runs (BrandBastion 3.2 s, FeedGuardians 3.0 s) and the low contrast on FeedGuardians and NapoleonCat (17 and 54 failing nodes). Brand fit: GPU-only motion, the contrast test already guards brand tints, and the user's gate is Perf ≥ 90 and A11y ≥ 95. Expected impact: **medium** (mobile traffic from Facebook ads, *inferred*).

## Unknowns and limits
- **CommentGuard:** blocked by a CAPTCHA. Not bypassed. Only third-party pricing (Jan 2026) is used.
- **Youthfire fCommerceOS:** the browser timed out, so it was captured as text only. No screenshots, mobile, performance, accessibility, craft or motion scores.
- **Performance:** PageSpeed Insights returned HTTP 429, and the DevTools Lighthouse tool here leaves out the Performance category. The LCP and CLS figures are in-page readings from desktop runs with no throttling, on the user's network. They rank the pages roughly but are not Lighthouse mobile scores. Lighthouse mobile accessibility was run only for FeedGuardians, BrandBastion and NapoleonCat.
- **FeedGuardians currency:** our session saw EUR. Whether it shows other currencies to other visitors was not tested. We did not see which billing toggle (monthly or yearly) was selected by default.
- **BrandBastion "Paid Social":** no separate page under that name is linked from today's nav. We scored the homepage and the Plans page.
- **Moderator cost:** one undated classified ad (৳12,000/month). Treat it as an example, not a market rate. Confirm before publishing any number.
- **Meta filter on ad comments:** the claim that the Page keyword filter applies to ads comes from vendor blogs, not Meta's own documentation. Check in Meta Business Suite before the page claims it either way.
- **Bangladeshi moderation competitors:** none found that hide scam comments (searches in English for Bangladeshi and Indian tools). Bangla-language search and Facebook-group word of mouth were not covered.
- **Assumptions:** the competitor picks (FeedGuardians, NapoleonCat, BrandBastion, CommentGuard, Youthfire) and the references (Linear for product-in-hero, Calendly for low friction; Stripe was left out to stay within 6–8 sites). Plan prices quoted for ShieldComment are seed values (brief §6, PENDING live).
- **Spec question raised by Calendly:** one-click sign-up (Google, or Facebook since buyers live there) could cut friction on the 4-field `/register`. That is an auth change outside the landing component, so it goes to landing-lead as a question, not a beat-plan move.
- Not public: traffic and conversion rates for every competitor.
