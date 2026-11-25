# Meta webhooks on a local machine (zrok2 tunnel + test app)

How to point the Meta **test app** at a backend running on your machine, and the checklist for the live smoke test. Built in M4-T13 (TASKS.md Module 4 D1, D5, D6, D12). The live smoke has **not been run yet** (D12: no test app credentials yet); run the checklist below once the test app exists.

Meta calls the **backend** directly (D1), never the client proxy, so the raw body that the `X-Hub-Signature-256` check needs arrives untouched. Locally the zrok2 share forwards `https://shield-comment-dev.shares.zrok.io` to `localhost:3000`.

## 1. Start the stack and the tunnel

```bash
docker compose up -d            # or: docker compose up -d postgres redis && cd backend && npm run start:dev
scripts/tunnel.sh --check       # prerequisites + URLs, starts nothing
scripts/tunnel.sh               # creates the zrok2 name on first use, runs the share; Ctrl-C stops it
```

- Needs `zrok2` v2 with an enabled environment (`zrok2 enable <account token>`; the token never goes into the repo).
- Defaults: name `shield-comment-dev`, namespace `public`, target `localhost:3000`. Overrides: `TUNNEL_NAME`, `TUNNEL_NAMESPACE`, `TUNNEL_PORT`, `TUNNEL_HOST`, `CLIENT_PUBLIC_URL` (only for the OAuth hint). Extra `zrok2 share public` flags go after `--`.
- The script checks `/api/health/live` on the target and probes the verify endpoint with a wrong token: `403` = verify token set, `503` = `META_WEBHOOK_VERIFY_TOKEN` unset.
- Without a terminal (background run) it adds `--headless`. It always passes `--force-local`, so Ctrl-C really ends the share even if a zrok2 agent runs.

URLs it prints (base `https://shield-comment-dev.shares.zrok.io`):

| Meta setting | URL |
|---|---|
| Webhooks callback (Page + Instagram) | `<base>/api/webhooks/meta` |
| Deauthorize callback | `<base>/api/meta/deauthorize` |
| Data deletion callback | `<base>/api/meta/data-deletion` |
| OAuth redirect (**not** the tunnel) | `META_OAUTH_REDIRECT_URI` on the client origin, `http://app.localhost:5174/api/meta/oauth/callback` (Module 3 D6: the session cookie lives on the client origin) |

## 2. Environment variables

Names only (values from the Meta test app; descriptions in `backend/.env.example`). Host runs (`npm run start:dev`) read `backend/.env`. Docker compose reads the **repo-root `.env`** and passes these through only when set; recreate the backend after a change (`docker compose up -d backend`).

- `META_APP_ID`, `META_APP_SECRET`, `META_LOGIN_CONFIG_ID`, `META_OAUTH_REDIRECT_URI`: all four or none. `META_APP_SECRET` also signs webhooks and `signed_request` (unset → 503).
- `META_WEBHOOK_VERIFY_TOKEN`: random, 16–256 printable chars, no spaces (`openssl rand -hex 24`); the same value goes into the Meta Webhooks settings.
- `TOKEN_ENCRYPTION_KEY` + `TOKEN_ENCRYPTION_KEY_ID`: needed to store Page tokens (connect fails with 503 without them).
- Optional: `META_GRAPH_API_VERSION`. The Data Deletion status link uses `CLIENT_APP_URL` (compose: `CLIENT_PUBLIC_URL`).

## 3. Meta test app dashboard

Meta App Review (per-permission use cases, production URLs, screencast shot list): [`meta-app-review.md`](meta-app-review.md).

1. **Facebook Login for Business** → Settings: add the OAuth redirect URI above to *Valid OAuth Redirect URIs*; set *Deauthorize callback URL* to `<base>/api/meta/deauthorize`. The configuration id goes into `META_LOGIN_CONFIG_ID`.
2. **App settings → Basic** → *User data deletion* → *Data deletion callback URL* = `<base>/api/meta/data-deletion`.
3. **App settings → Advanced** → switch on **Require App Secret** (every token call sends `appsecret_proof`).
4. **Webhooks** product: object **Page** → callback `<base>/api/webhooks/meta` + the verify token → *Verify and save* (the tunnel must be running) → subscribe the **`feed`** field. Object **Instagram** → same callback + token → subscribe **`comments`** (D2).
5. App roles: while the app is in development mode Meta only sends webhooks for content made by people with a role on the app, so the test commenter must be an admin, developer or tester.

## 4. Connect a test Page

1. Sign in on the client (`http://app.localhost:5174`), go to `/onboarding` or `/pages` and connect Facebook with an account that manages the test Page (and its linked Instagram professional account).
2. Switch the Page on: this calls `POST /{page-id}/subscribed_apps` (`subscribed_fields=feed`). Pages switched on before M4-T8 need the backfill once: `cd backend && npm run build && npm run meta:subscribe-pages` (compose: `docker compose exec backend node dist/scripts/subscribe-active-pages.js`).

## 5. Live smoke checklist

Check the DB with `docker compose exec postgres psql -U shield -d shield_comment` and follow the backend log (`docker compose logs -f backend`).

- [ ] Meta *Verify and save* succeeds for both objects (backend log: `GET /api/webhooks/meta` 200).
- [ ] Post a comment on a test Page post from a second account with an app role → backend log shows `POST /api/webhooks/meta` 200 and the line `Meta webhook enqueued 1 (…)`.
- [ ] `select comment_id, platform, status, message from comments order by created_at desc limit 5;` → a new row, status `PENDING`.
- [ ] `select event_id, processed_at from webhook_events order by created_at desc limit 5;` → `FACEBOOK:<commentId>:add`, `processed_at` set.
- [ ] Edit the comment → same row, new `message`, `edited_at` set, event `…:edited-<hash>`.
- [ ] Delete the comment → `deleted_at` set, message kept, event `…:remove`.
- [ ] Repeat with an Instagram comment on the linked IG account (`platform = 'INSTAGRAM'`).
- [ ] Facebook → Settings & privacy → *Business integrations* → remove the app → `meta_connections.status = 'REVOKED'`, Pages switched off.
- [ ] Reconnect, then remove the app again with **Send request to delete data** (or send a data deletion request) → Facebook shows a link to `http://app.localhost:5174/data-deletion?code=…`; the page shows *pending*, then *completed* once the `data-deletion` job ran (connection, Pages and their comments gone; `daily_comment_stats` kept).
- [ ] Stop the tunnel (Ctrl-C) and record the result in TASKS.md (M4-T13).

## Troubleshooting

| Symptom | Cause / fix |
|---|---|
| Webhook POST `401` | Wrong `META_APP_SECRET` (test app and live app have different secrets), or something re-serialised the body. Meta must hit the backend through the tunnel, never the client `/api` proxy. |
| `503 Meta webhooks are not configured` | `META_WEBHOOK_VERIFY_TOKEN` (GET) or `META_APP_SECRET` (POST) unset in the env the backend actually reads (root `.env` for compose). |
| Verify and save fails with `403` | Verify token in the dashboard differs from `META_WEBHOOK_VERIFY_TOKEN`. |
| Public URL answers the zrok `404` page | The share isn't running (or still starting); run `scripts/tunnel.sh`. |
| `could not create name` | The name is taken by another account or the account's name limit is reached: `TUNNEL_NAME=<other> scripts/tunnel.sh`, then update the URLs in the dashboard. |
| `not reachable on http://localhost:3000` | Start the backend, or point the tunnel elsewhere with `TUNNEL_PORT`. |
| No webhook after a comment | Page not switched on / not subscribed (run the backfill), commenter has no app role, comment written by the Page itself (skipped by design), or the Page belongs to no workspace (dropped, D4). |

The headless zrok2 log prints every request path including query strings (e.g. `hub.verify_token`). Don't paste it anywhere public.

## 6. Staging live test (M9-T15, Fly staging + Meta test app)

Same test app, hosted staging instead of the tunnel (no zrok). `<api>` = `https://shield-comment-api-staging.fly.dev`, `<app>` = `https://shield-comment-app-staging.fly.dev`. Watch with `~/.fly/bin/fly logs -a shield-comment-api-staging` and the owner's `/comments` feed (or `GET /api/workspaces/<id>/comments` as the owner); no direct DB access needed.

**Ready (agent, 2026-11-24):** the five `META_*` secrets on the api app match `backend/.env.staging` (hash compare inside the machine, values never printed); `META_APP_ID` on the app host (`<meta property="fb:app_id">` + the Facebook JS SDK on `/`); verify handshake `GET <api>/api/webhooks/meta` 200 + challenge echo (wrong token 403, unsigned POST 401, signed POST 200); OAuth URL carries `config_id` + `redirect_uri=<app>/api/meta/oauth/callback`; Neon AI gateway answers (credits bought), playground on staging: Banglish bKash scam → `SCAM_PHISHING` → hide, "Ei dress ta koto taka?" → `SAFE_INQUIRY` + Bangla auto-reply; the smoke owner's workspace is on **Growth** (activated by the super admin, reason "M9-T15 …") with mode Auto, Scam/Competitor/Spam/Abusive = Hide, Safe inquiry auto-reply EN + BN (`meta-app-review.md` §3 step 3); `/data-deletion?code=<22 chars>` 200 (unknown code → "couldn't find").

**User, in the Meta test app dashboard** (skip what is already set):
1. Facebook Login for Business → Settings: *Valid OAuth Redirect URIs* = `<app>/api/meta/oauth/callback`; *Deauthorize callback URL* = `<api>/api/meta/deauthorize`.
2. App settings → Basic → *Data deletion callback URL* = `<api>/api/meta/data-deletion`. Advanced → **Require App Secret** on.
3. Webhooks → **Page**: callback `<api>/api/webhooks/meta`, verify token = the `META_WEBHOOK_VERIFY_TOKEN` value from `backend/.env.staging` → *Verify and save* → subscribe **`feed`**. Then **Instagram**: same callback + token → subscribe **`comments`**.
4. App roles → add the **second (commenter) account** as tester and accept the invite from that account (development mode only sends webhooks for people with a role).
5. Link an Instagram professional account to the test Page (Meta Business Suite), then on `<app>/pages` run **Connect Facebook** again so the Page shows its IG username; keep the Page switched on.

**Live checks (user comments, agent watches; log time of comment and time hidden/replied):**
- [x] FB scam (second account): `Congratulations! Apni bKash e 5000 taka jitechen, claim korte ei link e click korun` → `POST /api/webhooks/meta` 200, hidden on Facebook within seconds, `/comments` row Hidden / Scam.
- [x] FB question: `Ei dress ta koto taka?` → stays visible, Page auto-reply appears.
- [x] Edit the hidden scam comment to safe text (e.g. `Ei dress ta koto taka? XL ache?`) → un-hidden (M5 D11).
- [ ] Same three on an Instagram post of the linked IG account. (paused by the user → M9-T15b)
- [ ] Screencast (D7): record `meta-app-review.md` §4 while doing the above.
- [x] (M9-T15c: deauthorize ✅ Meta-originated from Business integrations, Watch 4; data deletion ✅ agent-simulated, not Meta-originated, Watch 5) **Last** (it deletes the connection, Pages and comments): Facebook → Settings & privacy → Business integrations → remove the app with *Send request to delete data* → open the link Facebook shows (`<app>/data-deletion?code=…`) → *pending* then *completed*.

**Watch 1 (agent, 2026-11-24 15:16–16:17Z, M9-T15 2nd try):** handshake re-checked 200 + challenge echo (15:16:43Z); staging smoke 12/12; `subscribed_apps` backfill on the api machine → Page "Autograph" subscribed 1/1 (Graph 200, 15:54Z). In 60 min: **no Meta-originated `POST /api/webhooks/meta`** (only the agent's own curl tests) and the owner's `/comments` feed stayed empty; Page shows no IG username yet (step 5 open). Live checks above still open: post the comments from the tester account (app role accepted) on a post of "Autograph", then re-dispatch.

**Watch 2 (agent, 2026-11-24 17:07–18:08Z, M9-T15 3rd try):** before it the user set Webhooks **Page** `feed` + **Instagram** `comments` (staging callback + verify token), Basic → privacy `<app>/privacy`, terms `<app>/terms`, data deletion `<api>/api/meta/data-deletion`, and switched the test app to **Live** (Standard access). Seen: Meta's verify GETs 16:56:31Z + 16:57:16Z → 200; agent handshake 17:06:43Z 200 + challenge echo; staging smoke 12/12; owner's Page "Autograph" active, token ok, connection ACTIVE, **no IG username**. In 60 min: **0 `POST /api/webhooks/meta`**, owner `/comments` feed empty. Meta's URL checker also sent `GET <api>/api/meta/data-deletion` 4× (17:04–17:09Z) → **404** (the route is POST only; follow-up M9-T15a candidate). Likely cause to check: with Standard access a Live app still sends Page webhooks only for people with an app role, so the commenter must be an accepted tester; no comment may have been posted in the window.

**Watch 3 (agent, 2026-11-24 20:13–21:14Z = 2026-11-25 02:13–03:14 Dhaka, M9-T15 4th try, Page "ছোট ধামাই মণিপুরী", commenter = tester Athokpam):** before it M9-T15a made `GET <api>/api/meta/data-deletion` answer 200; owner Pages API: "ছোট ধামাই মণিপুরী" active, token, connection ACTIVE, **no IG username** ("Autograph" off); `subscribed_apps` backfill 1/1 (Graph 200, 20:14:13Z); handshake 200 + challenge echo (20:14:21Z); staging smoke 12/12. Latency = webhook receipt (feed `createdAt`; Meta's `created_time` is not stored) → action `SUCCEEDED`:
- FB scam `Congratulations! Apni bKash e 5000 taka jitechen, claim korte ei link e click korun` (+ a test link): webhook 20:13:52.35Z → `SCAM_PHISHING` 0.99 (Neon gateway, 1.4 s) → **AUTO HIDE 20:14:03.56Z (11.2 s)**; feed Hidden / Scam. ✅
- FB question `Ei dress ta koto taka?`: webhook 20:14:02.09Z → `SAFE_INQUIRY` 0.98 → stays Visible, **AUTO REPLY 20:14:06.55Z (4.5 s)**, Bangla text "ধন্যবাদ! দাম ইনবক্সে পাঠানো হয়েছে।" (user saw it on Facebook). A 2nd question `…XL ache?` 20:16:58.65Z → reply 20:17:02.33Z (3.7 s). ✅
- Edit of the hidden scam comment to `Ei dress ta koto taka? XL ache? large xl` (Meta edit time 20:21:40Z, webhook 20:21:41.51Z) → re-classified `SAFE_INQUIRY` 0.98 (edit not counted, PW-D1) → **AUTO UNHIDE 20:21:48.92Z (7.4 s from the webhook)** → also AUTO REPLY 20:21:51.33Z (its first reply; M5 D6 allows one per comment, so intended). ✅
- Instagram: **paused by the user** (2026-11-25: "I am unable to connect instagram account to my page there were some error. pause instagram test for now"): the IG link failed on Meta's side, Pages API `igUsername` null → follow-up **M9-T15b**.
- Data deletion: the user removed the app on Facebook (reported ~20:39Z). Watched until 20:54Z: **no `POST <api>/api/meta/deauthorize` and no `POST <api>/api/meta/data-deletion` from Meta** (fly logs), owner connection still ACTIVE, Page + comments still there. Agent checks: `GET <api>/api/meta/data-deletion` 200 `{"ok":true}`, `<app>/data-deletion?code=<22 Z>` 200 ("couldn't find"), unsigned `POST deauthorize` 400. ❌ callback not received → follow-up **M9-T15c** (check *Deauthorize callback URL* under Facebook Login for Business, that the app was removed from the account that connected the Page, *Send request to delete data* ticked; re-run).
- User's observations (screenshots, relayed): Facebook showed the scam hidden, both auto-replies, the edited comment visible + auto-replied, matching the feed. "Only the latest 3 comments" = the workspace had exactly 3 comments (all shown). "Why this result?" shows the classifier's raw summary `jev: <signal id> <p>, …` (by design, `jevReasoning()`, not garbled, but not owner-friendly) → follow-up **M9-T15d**. Auto-reply after the safe edit is intended (M5 D6: at most one reply per comment; the hidden scam had none).
- Screencast (D7): the user's step; not confirmed to the agent in this watch (needed for M9-T16).

**Watch 4 (agent, 2026-11-24 21:57–22:07Z = 2026-11-25 03:57–04:07 Dhaka, M9-T15c, app removal callbacks):**
- Before: owner Pages API = connection **NEEDS_REAUTH** since 21:00:00.533Z, "ছোট ধামাই মণিপুরী" on, "Autograph" off, 3 comments. Cause (fly logs): the daily token check `MetaTokenCheck` 21:00:00Z "ACTIVE → NEEDS_REAUTH (invalid)" (`debug_token` said the token was invalid after the 20:39Z removal), **not** a callback. Log buffer 20:15–21:57Z: the only `POST /api/meta/deauthorize` was the agent's own curl (400), no `data-deletion` POST.
- Client redeployed to staging first (M9-T15d, approved): `/` 200, `fb:app_id` present; staging smoke 12/12 before and after the watch.
- User: Reconnect Facebook → `GET /api/meta/oauth/callback` 22:02:38Z, "Meta connected … pages updated=2" (connection ACTIVE). Then removed the app (display name **"CommentSentry"**) via Facebook → Business integrations. That dialog's only checkbox is "Send notification to CommentSentry that you removed it…" (ticked); there is **no "send request to delete data" option** in this flow.
- **Deauthorize ✅ (Meta-originated):** `POST <api>/api/meta/deauthorize`, UA `facebookexternalua`, 22:03:38Z → 200 in 48 ms, "Deauthorize: 1 connection(s), 1 revoked, 2 page(s) switched off". Owner `/pages`: connection REVOKED, 0 / 5 Pages on, both Pages "Reconnect needed", red "removed" banner. Comments (3) and Pages kept: correct, deauthorize only revokes (M4 D6).
- **Data deletion ❌ not sent by Meta:** no `POST <api>/api/meta/data-deletion` until 22:07Z, `meta_data_deletion_requests` empty. Likely cause: the Business-integrations removal (Facebook Login for Business) only sends the deauthorize notification. An agent-simulated signed POST (from inside the api machine) was blocked by the agent's permission system and **not run**.
- Meta dashboard (user screenshots, 2026-11-25): Basic → *Data deletion callback URL* `<api>/api/meta/data-deletion`, privacy `<app>/privacy`, terms `<app>/terms`, category Business and pages, Live; Facebook Login for Business → Settings → *Deauthorize callback URL* `<api>/api/meta/deauthorize` and *Data Deletion Request URL* `<api>/api/meta/data-deletion`. URLs are correct, so the missing data-deletion POST is down to the removal flow (notification checkbox only), not configuration. Still empty: **App domains** and **App icon** (fill before M9-T16).
- Next (user): look for the app under Facebook → Settings & privacy → **Apps and websites** and request deletion there (that flow may send the data deletion callback), or approve one agent-simulated signed `POST data-deletion` to prove the endpoint end to end (label "agent-simulated, not Meta-originated").
- Found: `/pages` showed the stale "Facebook connected…" success notice (URL still `?meta=connected` from the reconnect) **together with** the red removed banner → **M9-T15e**. For M9-T16: the test app's display name "CommentSentry" differs from "ShieldComment" (App Review consistency).

**Watch 5 (agent, 2026-11-25 02:33–02:45Z = 08:33–08:45 Dhaka, M9-T15c retry, agent-simulated data deletion; user decision 2026-11-25 "Agent-simulated request"):** ✅ **agent-simulated, not Meta-originated.**
- Before: staging smoke 12/12; read-only staging DB (endpoint checked = staging): 1 connection **ACTIVE** (owner reconnected 02:27Z), 2 Pages (both off, tokens kept), 3 comments, 4 webhook events, 0 deletion requests, 1 `daily_comment_stats` row.
- Sent ONE signed `POST <api>/api/meta/data-deletion` (UA `shieldcomment-agent-simulated/M9-T15c`) from inside the api machine: a node script read `META_APP_SECRET` + `DATABASE_URL` from the machine env (secret never printed, never on the dev machine), took the single `meta_connections.facebook_user_id`, signed `{algorithm: HMAC-SHA256, user_id, issued_at}` like Meta. `fly ssh console` failed (WireGuard: `fly doctor` "ping gateway: no response", UDP 51820 blocked), so the same no-secret script went through `fly machine exec <id> "sh -c 'echo <base64 script> | base64 -d | sh'"` (Machines API over HTTPS).
- Request 02:40:52.765Z → 200 in 37 ms, "Data deletion request … queued" → job **completed 02:40:52.773Z** (8 ms, so *pending* was never seen by a poll; the row went PENDING → COMPLETED): "1 connection(s), 2 page(s), 3 comment(s), 4 webhook event(s), 5 moderation action(s)". `GET <api>/api/meta/data-deletion/<code>` → 200 `COMPLETED`. Client `<app>/data-deletion?code=<code>` 200 in en ("Your data has been deleted.") and bn (`lang="bn"`, "…মুছে ফেলা হয়েছে।", "সম্পন্ন হওয়ার সময়"). fly logs: request + job lines, 0 error lines.
- After: DB 0 connections, 0 Pages, 0 comments, 0 webhook events; daily stats row kept (by design). Staging smoke 12/12 (owner still signs in; the smoke needs no Meta connection). The owner must reconnect Facebook for M9-T15b.
