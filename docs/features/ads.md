# Ads — Google Ad Manager, AdMob & Rewarded Coin Sessions (`modules/ads`)

> Contextual Google Ad Manager display placements (blog, editor-reviewed Q&A/announcements, and
> gated overviews) plus idempotent rewarded Coin sessions (web client event, mobile AdMob with
> server-side verification). Ad-free for Premium, `STAFF` and coaches.

---

## 1. Overview & Product Boundaries

`AdsModule` manages ad placement eligibility and rewarded session state without touching the
`EconomyModule` ledger directly (rewarded sessions reserve capacity via `coin_grant_reservations`
and settle `(ref_type, ref_id) = ('ad_reward', sessionId)` in one `SERVICE` transaction):

- **Always Ad-Free:** Active `Premium` subscribers, `STAFF`, and `COACH` editors never see ads.
- **Strictest Child/Teen Treatment:** If either the user's profile or the page's content family is `LGS`, requests apply `CHILD` treatment; if either is `YKS`, `TEEN` treatment applies. Zero PII, exam scores, mood, or chat history is ever sent to Google (`limitedAds: true`).
- **Default-Off Rollout & Country Gate:** Every placement flag defaults to `false`. `ads.display.allowed_countries` defaults to `TR` (unknown countries fail closed with `REGION_NOT_ENABLED`). Production (`NODE_ENV === 'production' || APP_ENV === 'production'`) blocks sample display inventory (`TEST_INVENTORY_NOT_ALLOWED`) and fails closed on web rewarded ads (`SERVER_VERIFICATION_UNAVAILABLE` until SSV/AdMob).

- **Two clients, one session model:** the client comes from the `x-client-platform` header (`mobile` or web; web is the default). Web uses Google Ad Manager and a client event (`proofType = CLIENT_EVENT`), closed in production. Mobile uses **AdMob** (`provider = ADMOB`, `platform = ANDROID | IOS` in the create body) and the offer reports `verification: "SSV"` once `ADMOB_REWARDED_AD_UNIT_IDS` is set, so production can open on mobile only.
- **Rewarded amount and limit:** `ads.rewarded.web.reward_coin` = 25 and `ads.rewarded.web.daily_limit` = 4 per Istanbul day, shared across web, Android and iOS. The grant sits outside the global Coin cap (see economy.md).
- **Study gate:** `ads.rewarded.require_active_day` (default on) opens the offer only after the user completed a focus session or plan task that day (`STUDY_REQUIRED` before).
- **Testers:** `ads.rewarded.tester_user_ids` (comma-separated user ids) skips the rollout percentage, so a tester is `ELIGIBLE` at rollout 0 while other Free users get `ROLLOUT_EXCLUDED`.
- **Coaches are ad-free** like Premium and `STAFF` (reason `PREMIUM_AD_FREE`).

### Mobile SSV flow

1. The app creates a session (`POST /v1/ads/reward-sessions`, `platform` in the body). It reserves 25 Coin (`coin_grant_reservations`) and returns the session id.
2. The app shows the AdMob rewarded ad with server-side verification options: `userId` = the student id, `customData` = the session id.
3. On completion Google calls `GET /v1/ads/admob/ssv` (public, 120/min) with a signed query. The service verifies the signature against Google's published keys (the message is the percent-decoded query before `&signature=`), requires `ad_unit` in `ADMOB_REWARDED_AD_UNIT_IDS` (empty list refuses all), then, in one service transaction under the user lock, requires the session to belong to `user_id`, to be `proofType = SSV` and open, and settles the reservation and marks it `REWARDED`. The Coin amount always comes from the reservation, never from `reward_amount`. Ads flags are not re-checked at callback time; the allow-list is the hard stop.
4. A signed callback whose `user_id` or `custom_data` is missing or not a UUID answers 200 without touching any session (log event `ads.ssv.ignored_foreign`): it is AdMob's "Verify URL" probe, and AdMob saves an SSV URL only after that probe gets a 200. Unsigned ones are still refused.
5. A replay with the same `transaction_id` answers 200 without a second grant; every refusal answers `400 ADS_SSV_REJECTED` (log event `ads.ssv.refused.<reason>`, reasons: `MALFORMED`, `UNKNOWN_KEY`, `BAD_SIGNATURE`, `UNIT_NOT_ALLOWED`, `SESSION_NOT_FOUND`, `NOT_SSV`, `SESSION_NOT_OPEN`, `SESSION_EXPIRED`, `TRANSACTION_MISMATCH`; never in the body). AdMob retries non-200 callbacks, which helps a transient key-fetch failure. An expired session is released and set to `EXPIRED` before the refusal.
6. The app polls `GET /v1/ads/reward-sessions/:id` (owner only, 404 otherwise): `{ id, status, rewardCoin, expiresAt, balance }`, with `balance` (confirmed Coin) only when `REWARDED`.
7. `POST .../complete` refuses an SSV session; only Google's callback settles it.

---

## 2. The 8 Display Placements & Content-Revision Proofs

Configured in Admin `/config` (`Reklamlar` category) and audited via `GET /v1/admin/ads/readiness`:

| Placement ID | Surface | Verification & Safety Gate |
|---|---|---|
| `knowledge.article.end` | `/bilgi/[slug]` end | Requires published article slug in `ContentModule`. |
| `knowledge.index` | `/bilgi` list | Requires valid `family` (`KPSS/YKS/LGS/ALES/DGS`), `page`, and `>=1` published summary with editorial description. |
| `notebooks.overview` | `/defter` shelf | Authenticated Free student with verified profile context; editor pages stay ad-free. |
| `vision.overview` | `/hedef` discovery | Authenticated Free student; lazy `250×250` / `300×250` slot destroyed when drawer closes. |
| `forum.question.end` | Public `/forum/soru/[id]` | Requires answered public Q&A + editor-approved SHA-256 `contentRevision` (`ad_question_reviews`). |
| `community.question.end` | In-app Q&A detail | Requires separate editor approval of the community publisher snapshot (`waitingQuestions` rail + room proof); hides on composer/dialog interaction. |
| `community.announcement.end` | Public room announcement | Requires `PUBLIC` active `ANNOUNCEMENT` room + editor-approved `contentRevision` (`content_type = 'ANNOUNCEMENT'`). |
| `community.overview` | `/topluluk` Keşfet rail | Requires both `.enabled` and `.review_approved`, plus matching rendered/server public snapshot proof (no personal continuation or buddy cards). |

---

## 3. API Surface

| Endpoint | Purpose |
|---|---|
| `GET /v1/ads/public/placements/:placementId`, `GET /v1/ads/placements/:placementId` | Evaluate anonymous or authenticated display placement policy |
| `GET /v1/admin/ads/readiness` | `SUPER_ADMIN` 8-placement configuration & safety diagnostics |
| `GET\|PUT\|DELETE /v1/admin/ads/questions/:id{,/community}` | `EDITOR` preview, SHA-256 revision approval (`409` if stale), and revoke for Q&A ads (audited) |
| `GET\|PUT\|DELETE /v1/admin/ads/announcements/:threadId` | `EDITOR` preview, approval, and revoke for announcement ads (audited) |
| `GET /v1/ads/reward-offers/:placementId`, `POST /v1/ads/reward-sessions{,/:id/complete,/:id/close}` | Rewarded Coin video offer & session lifecycle (`25 Coin`, 4/Istanbul day across platforms; web `complete` is dev/test only) |
| `GET /v1/ads/reward-sessions/:id` | Owner-only session read for the app to poll (`balance` once `REWARDED`) |
| `GET /v1/ads/admob/ssv` | Public AdMob server-side verification callback (signature-authenticated); settles the mobile reward |
| `POST /v1/internal/cron/expire-ad-reward-sessions` | `CRON_SECRET` sweeper expiring abandoned reward reservations |

---

## 4. Geliştirmeler (Condensed Milestone Timeline)

- **2026-12-06 — `app-ads.txt` for the store apps:** The web serves `/app-ads.txt` with the AdMob seller line from `ADMOB_PUBLISHER_ID` (blank 404, malformed fails, outside the locale proxy), next to `/ads.txt`; both use `apps/web/src/lib/google-seller-txt.ts`. AdMob reads it from the developer website named in the store listings.
- **2026-12-03 — AdMob Rewarded + SSV & Mobile Banners:** Mobile rewarded ads settle through the signed AdMob SSV callback (`/v1/ads/admob/ssv`, allow-list `ADMOB_REWARDED_AD_UNIT_IDS`); sessions live `ads.rewarded.web.session_ttl_seconds` (default 900 s) and a client close only releases an ad that never showed. Banners ship on blog, community question and announcement; the community overview (Keşfet) banner waits until the mobile hub draws the server's snapshot sections.
- **2026-11-01..05 — Production Env Guard Unification & `×10` Rewarded Coin Default:** Unified `isProductionEnv()` (`NODE_ENV` + `APP_ENV`) across sample display blocking and rewarded web fail-closed checks, and updated `ads.rewarded.web.reward_coin` default to `10 Coin`.
- **2026-10-25..27 — Editor-Reviewed Q&A/Announcement Snapshots & Readiness Diagnostics (`0131`, `0132`):** Shipped SHA-256 `contentRevision` approval workflows for `forum.question.end`, `community.question.end`, `community.announcement.end`, and `community.overview`, plus `GET /v1/admin/ads/readiness` and `AdsReadinessSummary.tsx`.
- **2026-08-29..10-09 — Blog/Overview Placements & Rewarded Coin Sessions:** Shipped `AdsModule`, GPT limited-ads loader, `/ads.txt` route, `knowledge.article.end`, `knowledge.index`, `notebooks.overview`, `vision.overview`, and `ad_reward_sessions`.
