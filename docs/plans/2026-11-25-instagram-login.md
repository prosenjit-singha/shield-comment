# Plan: connect Instagram without a Facebook Page (Instagram Login)

Status: **draft 2026-11-25. IL-D1 answered (user 2026-11-25: "Before App Review") → IL runs before M9-T16, and one App Review submission covers the Page and Instagram Login permissions. IL-D2…D5 answered the same day (all (a), the recommendations). Approved: start at IL-T0.** (§3) Row prefix: **IL**. Rows are in `docs/progress/TASKS.md` § "Instagram Login (IL)".

---

## 1. Why

Today Instagram works only **through a Facebook Page**. Facebook Login lists the user's Pages, and each Page's `instagram_business_account` becomes `social_pages.ig_business_id`. Every Instagram call then uses the **Page token** on `graph.facebook.com`.

That leaves out two groups:
- **Creators and shops that are Instagram-only.** They have an IG Business or Creator account but no Page, or a Page that isn't linked to it.
- **Owners who can't get the IG ↔ Page link to work.** This blocked our own staging test (M9-T15b: "I am unable to connect instagram account to my page").

Meta's **Instagram API with Instagram Login** fixes this. The owner logs in with their Instagram username and password, and the app gets an Instagram user token that works for **Business and Creator** accounts, with no Page needed. Personal IG accounts are still not supported (no API access).

**Success:** on `/pages`, an owner clicks **Connect Instagram**, logs in on instagram.com, comes back, switches the account on, and scam comments on their posts get hidden. Questions get auto-replies, exactly like Page-linked IG.

**Anti-goals** (a failure even if it works):
- The same IG account is moderated twice (once through a Page, once through Instagram Login), so it gets double replies or double counts.
- An IG token expires silently after 60 days and moderation just stops.
- Facebook Page flows change behaviour or need a reconnect.
- Tokens stored in plaintext, or a webhook accepted without a valid signature.

## 2. What Meta gives us (check in IL-T0 before building)

| Item | Instagram Login (expected) | Today (Page path) |
|---|---|---|
| Login dialog | `https://www.instagram.com/oauth/authorize?client_id=<IG app id>&redirect_uri=…&response_type=code&scope=instagram_business_basic,instagram_business_manage_comments&state=…` | Facebook Login for Business `config_id` |
| Code → token | `POST https://api.instagram.com/oauth/access_token` (form) → short-lived token (1 h) + `user_id` | Graph `oauth/access_token` |
| Long-lived | `GET graph.instagram.com/access_token?grant_type=ig_exchange_token` → **60 days** | non-expiring Page token |
| Refresh | `GET graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token`. The token must be ≥ 24 h old and not expired, and each refresh gives another 60 days. | not needed |
| Account | `GET graph.instagram.com/<v>/me?fields=user_id,username,account_type` | Page `instagram_business_account` |
| Hide / unhide / delete / reply | same endpoints as today, but on **`graph.instagram.com`** with the IG token | `graph.facebook.com` + Page token |
| Webhooks | `object: instagram`, field `comments`; subscribe per account with `POST graph.instagram.com/<v>/me/subscribed_apps?subscribed_fields=comments` | Page `subscribed_apps` |
| App credentials | separate **Instagram app id + Instagram app secret** (app dashboard → Instagram → API setup with Instagram login) | Facebook app id + secret |
| Permissions (App Review, Advanced) | `instagram_business_basic`, `instagram_business_manage_comments` | `instagram_basic`, `instagram_manage_comments` |
| Deauthorize / data deletion | their own callback URLs in the Instagram product settings, `signed_request` signed with the **Instagram** app secret | existing `/api/meta/*` callbacks |

**Must verify with a real Creator account (IL-T0), because the code depends on it:**
1. Is the webhook `entry[].id` the same id as `/me` `user_id`, and the same as a Page's `instagram_business_account.id` for the same account? Dedupe and ingest rely on this.
2. Which secret signs `X-Hub-Signature-256` for Instagram Login webhooks: the Instagram app secret or the Facebook app secret?
3. Does Page-path IG still work unchanged once the Instagram product is added to the same Meta app?

## 3. Open decisions

| ID | Topic | Options (recommendation first) |
|---|---|---|
| **IL-D1** | When | **ANSWERED 2026-11-25: (b) before App Review.** Options were: (a) after production launch (v1.1). Keep the current App Review scope (M9-T16), then submit a second review for the two new permissions. (b) **before App Review**, so one submission covers both. This adds ~8 rows before launch, but it also unblocks the IG test in M9-T15b without the Page link. |
| **IL-D2** | Data model | **ANSWERED 2026-11-25: (a).** **(a) Reuse `social_pages`.** An IG-only row has `page_id = null`, `ig_business_id` set, and new columns `connection_kind` (`facebook_page` \| `instagram_login`), `encrypted_ig_access_token`, `ig_token_expires_at`, `ig_status`. Ingest (lookup by `ig_business_id`), comments FK, stats, plan limit and the pages list keep working with small branches. (b) A new `instagram_accounts` table, which is cleaner but needs a second code path in every consumer. |
| **IL-D3** | Same IG account through both paths | **ANSWERED 2026-11-25: (a).** **(a) First one wins.** If the account is already linked through a connected Page (any workspace), the IG callback stops with "already connected through your Facebook Page" (same workspace) or the existing "connected to another workspace" message. A later Page sync that finds an IG-login row for the same id leaves the IG link off the Page row. (b) The Page path replaces the IG-login row automatically. |
| **IL-D4** | Plan limit | **ANSWERED 2026-11-25: (a).** **(a) An IG-only account uses one slot, like a Page.** A Page with linked IG stays one slot. (b) It's free / uses its own limit. |
| **IL-D5** | Token refresh | **ANSWERED 2026-11-25: (a).** **(a) The daily token-check job (`meta-token-check.processor.ts`, 21:00Z) also refreshes IG tokens that are ≥ 24 h old and expire within 15 days.** On failure or error 190 it sets `ig_status = NEEDS_REAUTH`, shows a Reconnect pill, and sends one alert. (b) Refresh on every use. |

## 4. Design (IL-D2…D5 = (a))

- **Env:** `INSTAGRAM_APP_ID`, `INSTAGRAM_APP_SECRET`, `INSTAGRAM_REDIRECT_URI` (both `.env.example` files + compose). All three set or none: if unset, the feature is off and the button is hidden (`GET …/instagram/oauth/url` → 404 or a `enabled: false` flag).
- **Schema (one migration):** `social_pages.page_id` nullable (unique stays; nulls are distinct), `page_name` nullable, plus the IL-D2 columns. Checks: `facebook_page` row ⇒ `page_id` not null; `instagram_login` row ⇒ `page_id` null, `ig_business_id` + token not null unless revoked; token format = `cipherText`; AAD `tokenCipherContext('ig_user_token', workspaceId, igBusinessId)`.
- **Graph client:** add a `host` option to the existing `MetaGraphClient` request helper (`graph.facebook.com` default, `graph.instagram.com` for IG tokens, `META_GRAPH_BASE_URL` stub still wins in tests). New methods: `igAuthorizeUrl`, `igExchangeCode`, `igLongLived`, `igRefresh`, `igMe`, `igSubscribe/igUnsubscribe`. The comment methods (`hideComment`, `unhideComment`, delete, reply, caption) take the host from the row, not a second client.
- **OAuth:** `GET /api/workspaces/:id/instagram/oauth/url` (owner/admin; reuses the `meta-oauth-state` store) and `GET /api/meta/instagram/callback` (`@Public`, throttled like the Meta callback). Steps: code → short token → long token → `/me`, check `account_type` ∈ BUSINESS / MEDIA_CREATOR, dedupe (IL-D3), plan slot (IL-D4), upsert the row inactive, then redirect to `<app>/pages?instagram=connected|error&reason=…`.
- **Toggle on/off:** the same `PATCH …/pages/:id/toggle`. For an `instagram_login` row it calls `igSubscribe` / `igUnsubscribe` instead of Page `subscribed_apps`.
- **Webhook:** the receiver already handles `object: instagram`. The signature guard accepts a valid signature from **either** secret (IL-T0 answer 2 may narrow this to one). Ingest looks up by `ig_business_id` as today. The executor picks the token and host from the row's `connection_kind`.
- **Disconnect / deauthorize / data deletion:** per-row disconnect (unsubscribe, then delete the row, comments keep `social_page_id = null` as today). Add `POST /api/meta/instagram/deauthorize` and `/data-deletion` that verify `signed_request` with the Instagram secret and reuse the existing services.
- **Client:** `/pages` and `/onboarding` get a second button, **Connect Instagram**, next to Connect Facebook. IG-only cards show the IG icon + `@username` with the same toggle, status pills and Reconnect. Return notices in en + bn. Then the FAQ answer "Which Instagram accounts can I connect?" drops the "must be linked to a Page" sentence.
- **Admin:** the workspace detail page lists IG-only rows (check it doesn't assume `page_id`).

## 5. Test plan

- Unit: graph client IG methods (URLs, form bodies, host), callback service (account type, dedupe both ways, plan slot, state), executor host/token choice, signature guard with both secrets, refresh job (age/expiry window, 190 → NEEDS_REAUTH).
- e2e: OAuth url → callback with the Graph stub → row created inactive → toggle subscribes → signed `instagram` webhook → comment hidden on the stub at `graph.instagram.com`. Also: disconnect, deauthorize, and that Facebook Page flows are unchanged.
- Client: `/pages` IG-only card, connect button, notices, reconnect (en + bn).
- Live (👤): staging with a real Creator account that has **no Page**: scam → hidden, question → reply, edit to safe → un-hide.

## 6. Risks

- **A second App Review.** The Instagram permissions need their own screencast. Business verification may already be covered by M9-T16.
- **60-day tokens.** If the refresh job fails for 60 days, the account stops. The alert + Reconnect pill must exist before go-live.
- **Meta changes the IG Login API often** (it replaced the Basic Display API in Dec 2024). Pin the version via `META_GRAPH_API_VERSION` and re-check §2 in IL-T0.
