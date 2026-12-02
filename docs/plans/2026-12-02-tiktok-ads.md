# Plan: link a TikTok ad account and moderate its ad comments

**Status: dropped 2026-12-02 (TT-DROP).** No ad-comment webhook (F13) → would need backend polling; the user chose Meta (Facebook + Instagram) only. Kept as research.

Status: **draft 2026-12-02 (TT-PLAN).** TT-D0a "Link + moderate" and TT-D0b "Counts as a Page" answered by the user 2026-12-02. **TT-D1…TT-D6 are open (§3).** Row prefix: **TT**. Rows are in `docs/progress/TASKS.md` § "TikTok ad accounts (TT)". Start at **TT-T0** once the decisions are answered.

---

## 1. Goal

Bangladesh F-commerce brands also run **TikTok ads**, and scam / competitor / abusive comments land under those ads too. Today ShieldComment only protects Facebook Pages and Page-linked Instagram.

**Success:** on `/pages` an owner clicks **Connect TikTok**, approves our app on TikTok for Business, comes back, switches an ad account on, and new comments on that account's ads get the same AI classification, rules, hide and auto-reply as Facebook/Instagram. The comments feed, analytics, plan usage and alerts include them.

**Non-goals (v1):**
- Organic TikTok videos (not ads). The comment endpoints below are ad comments in the TikTok **API for Business**; organic comments need a different product (Login Kit / Display API) and are out of scope.
- Scraping, browser automation or unofficial APIs (standing rule, M9-T15f).
- Tracking comment edits or deletes made by the author on TikTok (polling sees new comments only; see §4.4).
- Blocking TikTok users, liking or pinning comments, managing TikTok blocked words.
- Any change to the plan editor (TT-D0b: an ad account is a Page slot).

**Anti-goals (a failure even if it works):**
- A comment is classified or replied to twice (double charge against `limits.monthlyComments`, double replies).
- A token dies silently and moderation just stops with no Reconnect pill or alert.
- Facebook/Instagram flows change or need a reconnect.
- Tokens stored in plaintext or logged.
- Polling burns the app's TikTok rate limit so one big account starves the others.

## 2. API facts

The TikTok API for Business portal (`business-api.tiktok.com/portal/docs?id=…`) renders with JavaScript, so its pages could not be read here. Facts below come from TikTok's **own SDK repository** (`github.com/tiktok/tiktok-business-api-sdk`, © TikTok Pte. Ltd., generated from the API spec), the TikTok Ads help centre, and TikTok for Developers. Anything else is **unverified** and goes to the TT-T0 spike.

| # | Fact | Source | Status |
|---|---|---|---|
| F1 | Base URL `https://business-api.tiktok.com`, version path `/open_api/v1.3/`. Every call carries the `Access-Token` of the authorization plus `advertiser_id`. | SDK [AuthenticationApi.md](https://github.com/tiktok/tiktok-business-api-sdk/blob/main/python_sdk/docs/AuthenticationApi.md), [CommentsApi.md](https://github.com/tiktok/tiktok-business-api-sdk/blob/main/python_sdk/docs/CommentsApi.md) | confirmed (SDK) |
| F2 | Code → token: `POST /open_api/v1.3/oauth2/access_token/` JSON `{ app_id, secret, auth_code }`. | SDK `Oauth2AccessTokenBody`; portal doc id 1739965703387137 | confirmed (SDK) |
| F3 | The response lists the authorized `advertiser_ids` and `scope`; `GET /open_api/v1.3/oauth2/advertiser/get/?app_id&secret&access_token` lists advertisers that granted the app access (names come from `/advertiser/info/`). | SDK; vendor guides ([unified.to](https://unified.to/blog/how_to_get_your_tiktok_ads_api_key)) | endpoint confirmed (SDK); response fields **unverified** |
| F4 | Authorization URL: `https://business-api.tiktok.com/portal/auth?app_id=<id>&state=<state>&redirect_uri=<uri>`; TikTok redirects back with `auth_code` + `state`. `redirect_uri` must equal the app's configured one. The `auth_code` is short-lived (vendor guides say 1 h, single use). | [unified.to](https://unified.to/blog/how_to_get_your_tiktok_ads_api_key), [@bytedance-ad/business-plugin-helper](https://npmjs.com/package/@bytedance-ad/business-plugin-helper) | **unverified** (third party) |
| F5 | Token lifetime. The SDK says the **creator** token lasts 24 h with a 1-year refresh token. For **advertiser** authorization the access token is believed to be long-term (no expiry until revoked) with no refresh step. | SDK AuthenticationApi.md | **unverified** for advertisers — drives TT-T6 |
| F6 | Scopes are chosen per developer app (permission groups at app creation, e.g. ads management / comments), not per auth request. | vendor guides | **unverified** |
| F7 | `GET /open_api/v1.3/comment/list/` — required `advertiser_id`, `start_time`, `end_time`, `search_field`, `search_value`; optional `sort_field` (default `CREATE_TIME`), `sort_type` (default `DESC`), `page` (default 1), `page_size` (default 10), `comment_type[]`, `comment_status[]`. | SDK CommentsApi.md (`comment_list`); portal doc id 1738086301876225 | params confirmed (SDK); date format, max range, max `page_size`, allowed `search_field` values and **response fields** (comment id, ad id, `tiktok_item_id`, text, author id/name, create time, status, identity) **unverified** |
| F8 | Hide / unhide: `POST /open_api/v1.3/comment/status/update/` `{ advertiser_id, comment_ids[], operation, ad_type = BIDDING }` — "change the status of a list of comments from public to hidden, or vice versa" (bulk). | SDK `StatusUpdateBody` | confirmed (SDK); `operation` values (`HIDDEN`/`PUBLIC`?) **unverified** |
| F9 | Reply: `POST /open_api/v1.3/comment/post/` `{ advertiser_id, ad_id, tiktok_item_id, comment_id, comment_type, identity_id, identity_type, text }`. | SDK `CommentPostBody` | confirmed (SDK) |
| F10 | Delete: `POST /open_api/v1.3/comment/delete/` `{ advertiser_id, ad_id, tiktok_item_id, comment_id, identity_id, identity_type }`. The identity fields suggest it deletes **our own** comments (replies) only; Ads Manager offers no delete for others' comments. | SDK `CommentDeleteBody`; [Ads help: manage comments](https://ads.tiktok.com/help/article/how-to-view-and-manage-comments-in-tiktok-ads-manager?lang=en) | **unverified** whether a viewer's comment can be deleted |
| F11 | Ads Manager rules: comments that contain a **blocked word** can't be hidden or unhidden; replies appear as the identity that created the ad; Spark Ads replies need access to that TikTok account/post; bulk actions are hide/unhide and export only. | [Ads help: manage comments](https://ads.tiktok.com/help/article/how-to-view-and-manage-comments-in-tiktok-ads-manager?lang=en) | confirmed (help centre); whether the API enforces the same **unverified** |
| F12 | Related comments (thread): `GET /open_api/v1.3/comment/reference/` (`comment_id`, `comment_type`, `original_comment_id`, `page`, `page_size`); export tasks `comment/task/create|check`. | SDK CommentsApi.md | confirmed (SDK); not needed in v1 |
| F13 | **No webhook for ad comments.** TikTok for Developers webhooks are only `authorization.removed`, `video.upload.failed`, `video.publish.completed`, `portability.download.ready`; nothing comment-related was found for the API for Business (third-party tools such as Agorapulse sync TikTok ad comments on a timer). ⇒ **polling.** | [TikTok webhooks events](https://developers.tiktok.com/doc/webhooks-events/) | confirmed for TikTok for Developers; Business API webhooks **unverified** (TT-T0 checks the portal once more) |
| F14 | Rate limits / QPS of the API for Business and the error code for "rate limited" / "token invalid". | — | **unverified** |
| F15 | App approval: create a developer account + app on `business-api.tiktok.com/portal`, pick permissions, set the redirect URI, wait for TikTok's review before advertisers outside your own can authorize. A sandbox environment with a sandbox ad account exists for testing. | vendor guides ([Treasure Data](https://docs.treasuredata.com/int/guides-for-creating-tiktok-marketing-api-developer-account-and-application)) | **unverified** (steps, review time, sandbox base URL) |
| F16 | Deauthorization: no signed deauthorize / data-deletion callback is known for the API for Business (unlike Meta). A revoke endpoint may exist. | — | **unverified** |
| F17 | Id formats: TikTok `advertiser_id`, `ad_id`, `comment_id`, `tiktok_item_id` are numeric strings (≤ 19 digits); comment author ids may not be numeric. | — | **unverified** (our DB checks depend on it) |

**TT-T0 must confirm (with a real advertiser, our own sandbox app):** F3 response fields, F4 URL, F5 lifetime/refresh, F6 scope names, F7 date format + max range + max page size + `search_field` values + response fields, F8 operation values, F10 delete of a viewer's comment, F11 blocked-word error code, F13 webhook, F14 limits + error codes, F15 sandbox URL + review steps, F16 revoke, F17 id formats. Record each answer in this table and change "unverified" to "confirmed (TT-T0)".

## 3. Open decisions

| ID | Topic | Options (recommendation first) |
|---|---|---|
| **TT-D0a** | Scope | **ANSWERED 2026-12-02: "Link + moderate"** — connect via OAuth on `/pages`, fetch ad comments, hide/reply with the same classifier and rules. |
| **TT-D0b** | Plan slot | **ANSWERED 2026-12-02: "Counts as a Page"** — each active TikTok ad account takes one `limits.connectedPages` slot (the limit key in code; pooled per billing account). No plan editor change. |
| **TT-D1** | Data model | **(a) Reuse `social_pages` + a new `tiktok_connections` table** (one per workspace, like `meta_connections`): every consumer keyed by `social_pages.id` (pages list, toggle, plan count, comments FK, feed/analytics `pageId`, policy) works with small branches. (b) A separate `tiktok_ad_accounts` table: cleaner types, but a second code path in every consumer above. (c) Reuse `social_pages` and put the token on each advertiser row (no connection table): fewer tables, but one authorization's token is copied N times and reauth/status must update N rows. |
| **TT-D2** | Poll interval | **(a) Every 5 min per active ad account** (staggered; ~288 list calls/day/account). (b) Every 2 min (faster hide, 2.5× the calls). (c) Every 15 min (cheapest; scams stay visible longer). (d) By plan tier (Pro 2 min, others 5–15 min). |
| **TT-D3** | Rule action DELETE on TikTok (F10) | **(a) Hide instead** (the action row records `HIDE` with reason `delete_not_supported`; the user sees "Hidden (TikTok can't delete)"). (b) Skip and mark `NEEDS_REVIEW`. (c) Try delete, fall back to hide on a permission error (only if TT-T0 shows delete works). |
| **TT-D4** | Replies on TikTok in v1 (F9/F11) | **(a) Yes: hide + reply.** A reply refused for identity/Spark access → action `FAILED permission`, the card shows "Replies need access to the ad's TikTok account". (b) Hide only in v1; auto-reply templates skip TikTok comments. |
| **TT-D5** | First poll after switch-on | **(a) Only comments created after the account is switched on** (cursor = switch-on time; same as Meta webhooks, no usage spike). (b) Back-fill the last 24 h. (c) Back-fill the last 7 days. |
| **TT-D6** | When | **(a) Start now on staging, independent of Meta App Review / IL** (TikTok review is a separate process; needs only the staging HTTPS redirect URI). (b) After production launch (M9-T17) as v1.1. (c) After IL. |

## 4. Design (assumes the recommended options)

### 4.1 Data model (TT-D1 a)
- **`tiktok_connections`** (new, `src/db/schema/tiktok.ts`): `workspace_id` unique (re-connect = upsert, like `meta_connections`), `encrypted_access_token` (cipher format, nullable only when REVOKED), `encrypted_refresh_token` + `refresh_token_expires_at` + `token_expires_at` (nullable; used only if TT-T0 shows advertiser tokens expire, F5), `granted_scopes text[]`, `status` ACTIVE|NEEDS_REAUTH|REVOKED + `status_changed_at` (reuse `META_CONNECTION_STATUSES`), timestamps. Workspace FK restrict. AAD `tokenCipherContext('tiktok_access_token' | 'tiktok_refresh_token', workspaceId, connectionId)` (new `TokenPurpose` values in `src/crypto/token-cipher.service.ts`).
- **`social_pages`** (one migration): `connection_kind` text not null default `facebook_page`, check in (`facebook_page`, `tiktok_ads`) — IL-T1 later adds `instagram_login` to the same check (whichever row lands first adds the column). `page_id` and `encrypted_page_access_token` stay Meta-only: `page_id` becomes nullable (unique kept; nulls are distinct) with check `connection_kind = 'facebook_page' ⇔ page_id is not null`. New `tiktok_advertiser_id` (numeric, **globally unique** = first connection wins, like Page ids), `tiktok_connection_id` → `tiktok_connections` (restrict), `tiktok_poll_cursor timestamptz` (newest `create_time` seen), `tiktok_polled_at`. `page_name` holds the advertiser name. Checks: `tiktok_ads` ⇒ advertiser id + connection id not null, Meta columns null; `facebook_page` ⇒ TikTok columns null. `social_pages_active_needs_token` becomes "facebook_page ⇒ page token" (TikTok rows rely on the connection status).
- **`comments`**: `COMMENT_PLATFORMS` gains `TIKTOK` (checks on `comments`, `daily_comment_stats` updated); `daily_comment_stats.page_id` stores the advertiser id for TikTok rows. New nullable jsonb `platform_ref` = `{ adId, itemId, identityId?, identityType?, commentType }` (TikTok only, check `platform = 'TIKTOK' ⇔ platform_ref is not null`), **not** touched by the raw-payload purge (the executor needs it for replies). The numeric checks on `comment_id`/`post_id` (`post_id` = `tiktok_item_id`) stay if F17 holds; `author_id` check relaxed for TIKTOK if TikTok author ids aren't numeric.
- Delete order in `cleanup()` / e2e teardown / Data Deletion: comments → social_pages → `tiktok_connections` → workspaces.

### 4.2 Client for TikTok (TT-T1)
- `src/tiktok/tiktok-ads.client.ts` `TikTokAdsClient`: the only code that calls TikTok (e2e overrides it; unit tests stub `fetch`, fail on unexpected requests). Methods: `authorizeUrl(state)`, `exchangeCode(authCode)` → `{ accessToken, advertiserIds, scopes, refresh? }`, `getAdvertisers(token)` (+ names), `listComments(token, advertiserId, { from, to, page, pageSize })`, `setCommentsHidden(token, advertiserId, commentIds, hidden)`, `replyToComment(token, ref, text)` → `{ id }`, `deleteComment(token, ref)` (only if TT-D3 c), `revoke(token)` (if F16 exists), `refreshToken()` (if F5 says so).
- Errors: `TikTokApiError.kind` mirrors `MetaGraphErrorKind` (`token_invalid` → NEEDS_REAUTH, `rate_limited`, `permission`, `invalid_request`, `not_found`, `transient`, `network`, `unexpected_response`, `unknown`) + `retryable`, mapped from TikTok's body `code` (TikTok answers HTTP 200 with a non-zero `code`; codes from TT-T0). Messages scrubbed of tokens; logs path/status/code/ms only. 10 s timeout.
- Env (all or none; unset → feature off, `TikTokNotConfiguredError`, startup never fails): `TIKTOK_APP_ID`, `TIKTOK_APP_SECRET`, `TIKTOK_OAUTH_REDIRECT_URI` (= `<CLIENT_APP_URL>/api/tiktok/oauth/callback`). Optional `TIKTOK_API_BASE_URL` (sandbox or e2e stub), `TIKTOK_POLL_INTERVAL_MINUTES` (default 5, TT-D2). Both `.env.example` files + `docker-compose.yml` (pass only when set, like `META_*`) + `fly secrets` notes in the runbook. Production env checks (M9-T3) refuse a non-HTTPS redirect URI.

### 4.3 OAuth + account sync (TT-T3)
- `GET /api/workspaces/:workspaceId/tiktok/oauth/url?returnTo=/onboarding|/pages` → `{ url }` (WorkspaceAccessGuard + `@Roles('owner','admin')`, impersonated 403, workspace ≠ active 409, TikTok or cipher unset 503). State = the existing `MetaOAuthStateStore` Redis pattern (`tiktok:oauth-state:<sha256>`, 600 s, GETDEL, bound to user + workspace + returnTo).
- `GET /api/tiktok/oauth/callback` (`@Public()`, `ThrottlerGuard` like `/api/meta/*` callbacks, on the client origin via the `/api` proxy so the session cookie rides along) → always 302 to `CLIENT_APP_URL + returnTo ?tiktok=connected|error&reason=…[&skipped=N]`. Steps: check state → `exchangeCode` → `getAdvertisers` (before the tx; failure = nothing written) → one tx: upsert `tiktok_connections`, then sync advertiser rows like `syncSocialPages` (new rows **inactive**; re-connect refreshes name, keeps `is_active`; advertisers no longer granted → inactive; an advertiser owned by **another workspace is skipped** = first connection wins, reason `advertiser_in_other_workspace`). `auth_code`/`state`/tokens redacted in pino + error bodies.
- Pages API: `GET …/pages` items gain `kind` (`facebook_page|tiktok_ads`), `tiktokAdvertiserId`, and `connection` per kind (`tiktokConnection: { status, statusChangedAt } | null`). Toggle (`PATCH …/pages/:id/toggle`) for a `tiktok_ads` row: no Meta subscribe call; checks connection ACTIVE (else 409 `CONNECTION_NEEDS_REAUTH`), then the same M3-T6 tx with `PAGE_LIMIT_REACHED` (TT-D0b, `countPooledActivePages` already counts every active `social_pages` row) and sets `tiktok_poll_cursor = now()` on switch-on (TT-D5 a).

### 4.4 Ingestion by polling (F13 → TT-T4)
- New queue `tiktok-poll` (`QUEUE_NAMES`, `ALL_QUEUE_NAMES`, `QueueRegistry`, e2e `FakeQueue`). A BullMQ job scheduler `tiktok-poll-tick` every `TIKTOK_POLL_INTERVAL_MINUTES` (upserted at boot like `MetaJobSchedulers`) fans out one job per active `tiktok_ads` row whose connection is ACTIVE: id `tiktok-poll:<rowId>:<tick>` (dedupes overlapping ticks), spread over the interval.
- `TikTokPollProcessor` (concurrency 2, limiter from F14): `listComments` sorted `CREATE_TIME DESC`, `start_time`/`end_time` = the cursor day … today (format per F7), page until a comment older than `cursor − 2 min` (overlap for clock skew) or a page cap (default 5 pages) is reached; the cursor only moves forward after the jobs are enqueued. Each new comment → one `comment-ingest` job via the existing `addBulk` path: `CommentIngestJobData` gains `{ platform: 'TIKTOK', advertiserId, … }`, `eventId` = `commentJobId('TIKTOK', commentId, 'add')` so `webhook_events` dedupes repeats from overlapping polls. `rawPayload` = the TikTok comment object.
- `CommentIngestService` routes TIKTOK by `tiktok_advertiser_id` (+ `tiktok_connections` status: REVOKED/inactive → dropped, NEEDS_REAUTH ingests, same as Meta) and writes `platform_ref`. Only `add` exists for TikTok (no edits/removes, non-goal). Moderation hand-off (`moderate-comment`) is unchanged.
- Rate budget: one list call per account per tick + pages; `rate_limited` stops the account for this tick (retry next tick, warn once). Our own replies (author = the ad identity) are dropped in the poller, like Meta's `from.id === entry.id`.

### 4.5 Moderation (TT-T5)
- `ModerationActionExecutor` branches on `comments.platform`: TIKTOK reads the token from `tiktok_connections` (skips `connection_inactive` / `tiktok_not_configured` / `token_undecryptable` like Meta's skips) and calls `setCommentsHidden` (HIDE/UNHIDE), `replyToComment` (REPLY, TT-D4 a) with `platform_ref`, and DELETE → HIDE with reason `delete_not_supported` (TT-D3 a). A blocked-word refusal (F11) = success with `alreadyGone`-style flag (TikTok already hides it). Token errors → `markTiktokConnectionNeedsReauth` (ACTIVE-only conditional UPDATE).
- Classifier input: `platform: 'TIKTOK'`, `pageName` = advertiser name; `post_caption` has no source in v1 → treated as a missing caption (existing rule: falls back, 1 credit). Prompt platform text gets "TikTok ad" (bump `PROMPT_VERSION` if the prompt text changes; re-run the golden replay).
- Unchanged: rules, policy, auto-reply templates (`replyFor`), wallet `consume`, scam-spike alerts, sweeper, override endpoint (`POST …/comments/:id/override` works for TIKTOK through the executor).

### 4.6 Lifecycle (TT-T6)
- Daily token check (`meta-token-check` queue, new job `tiktok-token-check` 03:15 Dhaka in `meta-scheduled.jobs.ts`, case in `MetaTokenCheckProcessor`): per ACTIVE/NEEDS_REAUTH connection call `getAdvertisers`; valid → ACTIVE (+ re-sync advertiser names/grants), `token_invalid` → NEEDS_REAUTH + one alert email to the owner (reuse the alerts email path), rate limit stops the run. If F5 shows expiring tokens: refresh when < 7 days left; refresh-token expiry → NEEDS_REAUTH.
- Disconnect: `DELETE /api/workspaces/:workspaceId/tiktok/connection` (owner/admin, impersonated 403) → tx: stamp nothing (no FB id), delete the TikTok `social_pages` rows (comments keep `social_page_id = null`, D7) + the connection → after commit best-effort `revoke` (F16). Idempotent `{ disconnected, accountsDeleted, commentsKept }`.
- Revocation on TikTok's side is detected by the daily check / first failing call (F16: no callback). Data deletion requests from TikTok users go through support (privacy policy line), since there is no signed callback.

### 4.7 Client (TT-T7)
- `/pages` + `/onboarding`: **Connect TikTok** button beside Connect Facebook, hidden when `GET …/tiktok/oauth/url` answers 503 `TIKTOK_NOT_CONFIGURED` (or a `tiktokEnabled` flag on `GET …/pages`). Hook like `client/src/hooks/use-meta-connect.ts`; return notices `?tiktok=connected|error&reason=` in `lib/meta-messages.ts`-style en + bn copy.
- TikTok cards: `TikTokIcon` in `components/meta/brand-icons.tsx`, advertiser name + id in `page-identity.tsx`, same `page-toggle-row.tsx` toggle, status pill + **Reconnect** (NEEDS_REAUTH), a Disconnect TikTok action (`meta-disconnect.tsx` pattern). AI analysis card hides "+ Post caption" for TikTok rows.
- Empty states (shared `components/ui/empty-state.tsx`): no accounts → icon, friendly copy, primary CTA Connect Facebook, secondary Connect TikTok, starter tips; TikTok connected but no ad accounts granted → "Pick at least one ad account on TikTok" + Reconnect.
- Comments feed / analytics / playground: platform label + filter value `TIKTOK` (`lib/comments-feed.ts`, `playground-form.tsx`), TikTok icon in rows.
- Landing FAQ: one Q&A "Can ShieldComment protect my TikTok ads?" (en + bn): yes, comments on ads in your TikTok ad account; organic videos not yet. `seo.ts` FAQ schema updated.

### 4.8 Admin (TT-T8)
- There is **no per-workspace Pages list in admin** today. Admin touch points are the AI feed (`backend/src/admin/admin-ai.service.ts` joins `social_pages.page_id/page_name`; `admin/src/lib/admin-ai.ts` knows `FACEBOOK|INSTAGRAM`) and the dashboard/system charts by platform. TT-T8 makes them accept `TIKTOK` and a null `page_id`, and adds a TikTok count to the clients list row only if it is cheap (one grouped count).

### 4.9 User steps (TT-T0, TT-T9)
1. Create a TikTok for Business developer account on `business-api.tiktok.com/portal` (business email; same legal entity as the Meta app).
2. Create a developer app "ShieldComment": description of comment moderation, redirect URI `https://shield-comment-app-staging.fly.dev/api/tiktok/oauth/callback` (and production later), permissions for **ad account info** + **ad comments** (exact names per F6). Submit for review; wait for approval.
3. Create a sandbox ad account (or use the brand's own ad account with a small test ad) and authorize the app.
4. Put `TIKTOK_APP_ID/SECRET/OAUTH_REDIRECT_URI` into local `.env` and staging `fly secrets` (never in git).
5. Live test (TT-T9): a scam comment on a live test ad → hidden within one poll interval; a question → auto-reply as the ad identity; Reconnect after revoking the app in TikTok.

## 5. Test plan
- Unit: `TikTokAdsClient` URLs/bodies/error-code mapping (stubbed `fetch`), schema checks per kind, state/callback service (dedupe, skipped advertisers, inactive on insert), poller cursor + overlap + page cap + own-reply drop, ingest routing for TIKTOK, executor branches (hide, unhide, reply, DELETE → HIDE, blocked word, token invalid → NEEDS_REAUTH), token-check decisions.
- e2e (stub TikTok at `TIKTOK_API_BASE_URL`): url → callback → rows inactive → toggle on (slot check, `PAGE_LIMIT_REACHED`) → poll tick → comment ingested once despite two overlapping polls → moderated → hide call on the stub; disconnect; Meta flows unchanged.
- Client: `/pages` TikTok card, connect button hidden/shown, notices + empty states en + bn.
- Live (👤 TT-T9) as in §4.9.

## 6. Risks
- **App review / access.** TikTok may refuse or delay the app, or gate comment permissions; TT-T0 can't finish without the user's developer account. Nothing ships to users before approval.
- **Polling latency + cost.** A scam stays visible up to one interval (TT-D2) and every active account costs calls even when quiet. Unknown QPS (F14) may force a longer interval at scale.
- **Delete and reply limits** (F10, F11): DELETE rules degrade to hide; replies on Spark Ads may fail without identity access.
- **API changes.** Pin `v1.3` in one constant; re-check §2 in TT-T0 and before go-live.
- **Schema overlap with IL.** IL-T1 and TT-T2 both touch `social_pages` (`connection_kind`, nullable `page_id`); the second row must extend, not redo, the first one's migration.
- **No deauthorize/data-deletion callback** (F16): revoked access is seen only on the next call or daily check.
