# Plan: connect Instagram without a Facebook Page (Unified Login)

Status: **rewritten 2026-12-07 (user: "Yes, rewrite it"). It now uses Meta's Unified Login instead of Instagram Login. Next: IL-T0, which waits for the user's business portfolio.** Row prefix: **IL**. Rows are in `docs/progress/TASKS.md` § "Instagram without a Page (IL)". The old version is in git (`c96584c`).

---

## 1. Why

Today Instagram works only **through a Facebook Page**: `GET /me/accounts` lists the Pages, and each Page's `instagram_business_account` becomes `social_pages.ig_business_id`. Meta doesn't require that link to advertise:

| How they advertise | Facebook Page needed? | Covered today? |
|---|---|---|
| Boosting a post in Instagram | No. A first-time booster needs no Page or ad account [1]; some must add a personal Facebook profile [2] | Only if linked to a Page |
| Ads Manager, Instagram linked to the Page | Yes | Yes |
| Ads Manager, Instagram only in the same business portfolio | Yes, but the two can stay unlinked [3] | **No** |

**Success:** on `/pages`, an owner clicks **Connect Instagram**, logs in with Instagram or Facebook, comes back and switches the account on. Scam comments get hidden and questions get auto-replies, exactly like Page-linked Instagram.

**Anti-goals** (a failure even if it works):
- The same Instagram account is moderated twice (through a Page and directly), so it gets double replies or double counts.
- Connecting, reconnecting or disconnecting Facebook switches off or deletes an Instagram account, or the other way round.
- A token stops working and moderation silently stops.
- Facebook Page flows change behaviour or need a reconnect.

## 2. What Meta gives us

**Why not Instagram Login (the 2026-11-25 plan):**
- App Review says an app can use Facebook Login or Instagram Login, "but not both" [4]. We already use Facebook Login.
- Meta says that setup "cannot access ads" [5]. Our product is ad comments.
- The user's app dashboard offered only "Unified login" and "Facebook login" (2026-11-25).

**Unified Login** [6][7][8]:

| Item | Unified Login | Our Facebook path today |
|---|---|---|
| Dialog | Same Login for Business dialog, its own `config_id`, plus `prompt=login` so both login options show | Same dialog, `META_LOGIN_CONFIG_ID` |
| Customer logs in with | Instagram or Facebook | Facebook |
| Customer needs | A professional account **and access to the business portfolio that owns it** | A Page |
| Token | Business system-user token. It belongs to the customer's portfolio and covers every account they shared. Expiry is set in the configuration | Long-lived user token → Page tokens |
| Secret, host | Same Meta app id + secret, same `graph.facebook.com` | Same |
| List accounts | `GET /me/assigned_instagram_accounts?fields=id,username` | `GET /me/accounts` |
| Webhooks on | `POST /{ig-id}/subscribed_apps`, `subscribed_fields=comments` | `POST /{page-id}/subscribed_apps`, `feed` |
| Ad comments | Payload carries `ad_id`, `ad_title`, `original_media_id` [9] | Same |
| Permissions | `instagram_basic`, `instagram_manage_comments`. Both are already in our App Review package, and granted access carries over [10] | Same two + `pages_*` |

**Limits that stay:** personal and private accounts, Advantage+ catalog ads, stories [11][12].

**IL-T0 must answer these on a real account, because the code depends on them:**

| # | Question | If the answer is bad |
|---|---|---|
| Q1 | Can the configuration leave out `instagram_manage_messages`? Meta's guide calls it required in the **default** configuration [7] | Stop and ask the user (IL-D7) |
| Q2 | What does the dialog show an owner with **no** business portfolio: create one, or a dead end? | Build anyway, with a "create a portfolio first" step in IL-T5 |
| Q3 | Is webhook `entry[].id` equal to the `assigned_instagram_accounts` id? (Compare with a Page's `instagram_business_account.id` too, if one is linked) | Store both ids; IL-D3 dedupe changes |
| Q4 | Do webhooks pass our current guard (app secret, `/api/webhooks/meta`)? | Guard accepts a second secret |
| Q5 | Does everything work on our pinned `v26.0`? The docs show `v27.0` | Bump the version first, as its own row |
| Q6 | Can the configuration issue a token that never expires? | Add an expiry column + refresh to IL-T3 |
| Q7 | When the owner removes the app, which callback comes and with which user id? Does **our** Facebook disconnect (`DELETE /me/permissions`) kill the Instagram token? | IL-T4 stores that id / warns before disconnecting |
| Q8 | Do comments on a **boosted** post arrive, with `ad_id`? (Optional: costs a small real ad spend, so only if the user agrees) | Note as a limit |

## 3. Decisions

| ID | Topic | Answer |
|---|---|---|
| **IL-D1** | When | User 2026-11-25: before App Review (M9-T16). See IL-D6. |
| **IL-D2** | Data model | User 2026-11-25: reuse `social_pages`. **Details changed 2026-12-07:** one new column instead of four, and `page_id` stays required (§4). |
| **IL-D3** | Same account through both paths | User 2026-11-25: first one wins. |
| **IL-D4** | Plan limit | User 2026-11-25: one Instagram-only account = one slot, like a Page. |
| **IL-D5** | Token upkeep | User 2026-11-25: the daily job. **Changed 2026-12-07:** it checks tokens instead of refreshing them, as long as Q6 is yes. A dead token still gives a Reconnect pill and one alert. |
| **IL-D6** | Must App Review still wait for IL? | **OPEN, ask after IL-T0.** The reason to wait was two extra permissions, and Unified Login needs none if Q1 is yes. Recommended then: stop waiting. |
| **IL-D7** | Only if Q1 is no | **OPEN.** Request a messaging permission we don't use (Meta may refuse it), or drop IL. |

## 4. Design

**One login path, two kinds.** The same callback URL, state store, webhook route, signature guard and comment calls serve both.

- **Env:** one optional variable, `META_INSTAGRAM_LOGIN_CONFIG_ID`. Unset = feature off, button hidden.
- **Schema (one migration):** `social_pages.connection_kind` text, `'facebook_page'` (default) or `'instagram_login'`. An Instagram row stores its Instagram id in **both** `page_id` and `ig_business_id`, the username in `page_name` and `ig_username`, and the token in `encrypted_page_access_token`. Check: `instagram_login` ⇒ `page_id = ig_business_id`. Because `page_id` is "the Graph object we subscribe", the toggle, the executor, post captions and the token's cipher context work without changes.
- **Connect:** `GET …/meta/oauth/url?kind=instagram`; `kind` is kept in the OAuth state. The callback exchanges the code (no long-lived exchange), checks the two scopes with `debug_token`, lists the accounts (all result pages) and upserts them inactive. No `meta_connections` row is written.
- **Reconnect never switches off missing accounts.** Each portfolio is a separate connection with its own token, so "not in this list" doesn't mean "gone".
- **Dedupe (IL-D3):** an account already on a Page, or in another workspace, is skipped and counted in `&skipped=N`. A later Page sync that finds the account on an `instagram_login` row of the same workspace saves the Page with no Instagram.
- **Dead token** (Graph 190, or the daily check): clear that row's token and switch it off, only if the ciphertext is still the one that failed. Never touch the Facebook connection. The existing `hasToken: false` pill already says "Reconnect needed".

**The risk is in our own code.** Today every row in a workspace is treated as Facebook's. Each of these must be limited to its kind (IL-T1):

| Where | What goes wrong for an Instagram row today |
|---|---|
| `social-pages.sync.ts` `syncSocialPages` ("missing" update) | Reconnecting Facebook switches it off and wipes its token |
| `social-pages.sync.ts` `planPageSync` (`detachIgRowIds`) | A linked Page takes its Instagram id away |
| `meta-disconnect.queries.ts` (find + delete Pages) | Disconnecting Facebook deletes it |
| `meta-callbacks.queries.ts` `deactivateWorkspacePages`, `lockWorkspacePages` | Removing the app on Facebook switches it off; a data deletion request deletes it |
| `page-subscription.queries.ts` `markConnectionNeedsReauth` | Its dead token marks the **Facebook** connection as broken |
| Connection status joins: `comment-ingest.queries.ts`, `comment-moderation.queries.ts`, `moderation-action.queries.ts`, `post-context.queries.ts`, `social-pages.service.ts` (toggle) | No Facebook connection = every comment dropped (`no_connection`) and it can't be switched on |
| `page-subscription.service.ts`, `page-subscription.backfill.ts` | Subscribes with `feed` instead of `comments` |

For the status joins, use one shared expression: an `instagram_login` row counts as `ACTIVE`, any other row uses `meta_connections.status`. That is safe because a row with no token can't be active (existing check `social_pages_active_needs_token`).

**Client:** **Connect Instagram** next to Connect Facebook on `/pages` and `/onboarding`. The helper text says a professional account in a business portfolio is needed. Instagram rows show the Instagram icon + `@username`, the same switch, and Reconnect / Disconnect. A workspace with only Instagram has `connection: null` **and** items, so the empty state must look at both.

## 5. Test plan

- **Unit:** login URL per kind, account paging, dedupe both ways, status expression, dead-token write (including the lost race), subscribe fields per kind.
- **e2e (Graph stub):** connect → inactive row → switch on → signed `instagram` webhook → comment hidden, all with **no** Facebook connection. Then, with one Page and one Instagram row: reconnect Facebook, disconnect Facebook, deauthorize → the Instagram row is untouched. Existing Facebook suites unchanged.
- **Client:** button hidden / shown, Instagram-only workspace, notices, reconnect, disconnect (en + bn).
- **Live (👤, IL-T7):** staging, an Instagram account with no Page: scam → hidden, question → reply, edit to safe → un-hide.

## 6. Risks

- **Customers without a portfolio.** Small Instagram-only sellers may not have one (Q2). This is the biggest adoption risk.
- **App Review.** If the messaging permission can't be dropped (Q1), approval gets harder.
- **Unified Login is new.** Re-check §2 in IL-T0.
- **"Facebook login (legacy)".** Meta's dashboard already calls our Page path legacy. There is no retirement date for existing setups [8].

## Sources (read 2026-12-07)

1. https://help.instagram.com/3032151450236403
2. https://help.instagram.com/202248364737659
3. https://www.facebook.com/business/help/428687951269163
4. https://developers.facebook.com/documentation/instagram-platform/app-review
5. https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-instagram-login
6. https://developers.facebook.com/documentation/instagram-platform/overview
7. https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-unified-login/get-started (+ `/authentication`, `/business-onboarding`, `/eligibility-and-troubleshooting`)
8. https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-unified-login/migration
9. https://developers.facebook.com/documentation/instagram-platform/webhooks/examples
10. https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-unified-login/permissions
11. https://developers.facebook.com/documentation/instagram-platform/webhooks/setup
12. https://developers.facebook.com/documentation/ads-commerce/instagram/ads-api/guides/post-moderation
