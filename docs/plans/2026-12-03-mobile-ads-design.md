# Mobile ads: rewarded Coin and banner display

Date: 2026-12-03. Status: **approved by the owner 2026-12-03**; owner decisions 1–8 taken in the
2026-12-03 brainstorm, builder check done and answered. Implementation plan:
[`2026-12-03-mobile-ads-plan.md`](./2026-12-03-mobile-ads-plan.md).

## Why

The owner wants two things from the mobile app at once (owner's words, paraphrased):

1. **Revenue** from Google ads.
2. **Free students reach Premium features by watching ads**, without paying.

Mobile gets the same contextual display ads the web has (blog, community) plus rewarded ads. Today the
app shows no ads at all: there is no ad SDK, `components/panel/quests-sheet.tsx` leaves the rewarded
offer out as "web-only", and `lib/paywall.ts` drops the paywall's "Reklamsız" row because of that.

The backend is mostly there. `modules/ads` already has the reward offer, idempotent reward sessions,
Coin reservations against the global Coin cap, Premium/STAFF ad-free rules, CHILD/TEEN treatment and
eight server-gated display placements. Rewarded ads are closed in production
(`SERVER_VERIFICATION_UNAVAILABLE`, `ads.service.ts`) because the web's "ad finished" signal comes from
the browser and can be forged. **AdMob on mobile sends a Google-signed server callback (server-side
verification, SSV)**, so mobile is the first place rewarded Coin can open safely. `ad_reward_sessions`
already carries `platform`, `provider`, `proof_type` and a unique `provider_transaction_id` for this.

## Owner decisions (2026-12-03)

| # | Decision |
|---|---|
| 1 | **Reward model A:** a rewarded ad grants Coin; Coin is spent through the existing Coin unlocks. No per-feature "unlocked by ad" path, no timed Premium pass. |
| 2 | **Study gate:** ad rights open only on a day the student completed a focus session or a plan task. |
| 3 | **Timing:** the first store release ships **without ads**; `docs/plans/2026-12-01-app-review-prep.md` stays "no ads". Ads arrive in the first app update. |
| 4 | **Display format:** AdMob **banner** (fixed 300×250 box), not native ads. |
| 5 | **Personalization:** non-personalized ads for everyone; no ATT prompt. Revisit adult personalization only after a month of real data. |
| 6 | **Coin sinks:** ad Coin spends only in today's sinks. No new Coin paths for Premium-only features in this round. |
| 7 | **Testing without staging (after review):** there is no staging (`docs/core/deferred-staging.md`). The real SSV round trip is tested in production with a **tester allow-list**: listed Free test accounts see the rewarded offer while rollout is 0; real users do not. |
| 8 | **Cap (after review):** **ad Coin does not count toward the global Coin cap.** Its own daily limit is its ceiling; study and invite rewards are never pushed over the cap by ads. |

Proposals the owner saw and did not object to (treat as decided, open to change):

- Limits: **25 Coin per ad, 4 ads per day** (≤100 Coin/day), Istanbul-day reset, no separate monthly
  cap. The global 500 Coin/24 h · 2000 Coin/7 d cap stays.
- Offer placement: a daily row in the Görevler sheet, and a "Reklam izle · +25 Coin" button under the
  Coin row of the shortfall unlock sheets. Nothing in Puhu chat. No panel banner on mobile.
- Display scope: the web placements that have a mobile screen (below). Notebooks and vision board stay
  out.
- Web unchanged: web rewarded stays closed in production; deleting that code is a separate cleanup.

These decisions **override** three recorded lines; update them when this ships:
`sinav-kocluk-roadmap.md:14` ("reklamla Coin lansmanda kapalı"), `sinav-kocluk-roadmap.md:452`
("reklam karşılığı AI/özellik hakkı içermez") and the `ads.rewarded.web.reward_coin` description in
`config.catalog.ts` ("ads never out-earn studying").

## Goals, non-goals, anti-goals

**Goals**
- Free students can earn Coin with rewarded ads on iOS and Android and spend it on Puhu chat, Puhu'yla
  planla, weekly recap + deep analysis, an extra notebook slot and a streak freeze.
- One banner per eligible screen on blog and community, behind the same server gates the web uses.
- Coin is written only after Google's signed callback is verified on the server.
- Everything is switchable and tunable from admin `/config`, without a new build.

**Non-goals (this round)**
- Rewarded ads on the web. Mediation (AppLovin MAX, LevelPlay). Native ads. Interstitial, app-open or
  sticky ads. Personalized ads / ATT. New Coin sinks (daily greeting, reflections, ghost narration,
  vision note, photo AI). Banners on notebooks, vision board, focus session, coach chat, settings.
- User-level ad tracking tables. Platform breakdown in admin metrics.

**Anti-goals (failure even if it works)**
- Coin granted before the server verified Google's callback.
- Ads crowding study or invite rewards out of the global Coin cap (the weekly chest held, or an invite
  payout lost as `CAP_DENIED`, because ads filled it).
- Any ad, or any Coin offer, in the Puhu chat zone, the focus session or the coach flow (AGENTS.md §4).
- A Premium, trial, coach or STAFF user seeing an ad.
- Real ad units serving on development devices (invalid traffic can get the AdMob account banned).
- Any personalized ad, or an ad above the CHILD/TEEN content rating, for LGS/YKS students.

## Approaches considered

**Reward model**

| | A · Ad → Coin (chosen) | B · Ad → unlock this feature once | C · Ad → timed Premium |
|---|---|---|---|
| Student sees | "120 Coin eksik · Reklam izle +25 Coin" | "2 reklam izle, bir kez aç" | "3 reklam izle, 24 saat Premium" |
| New code | Least: existing Coin unlocks, caps and ledger | A per-feature "unlocked by ad" path | A timed entitlement, every feature at once |
| Cost/revenue tuning | One setting (Coin per ad) | Ratio per feature | Riskiest: unbounded AI for 24 h |
| Premium value | Premium stays "no waiting, no ads" | Similar | Eaten the most |

A won: every unlock already runs on Coin, ad Coin has its own daily limit (outside the global Coin cap, decision 8), and one setting tunes it.
AI cost is bounded by the per-feature allowances (1 plan per 24 h, 5 chat messages per day, 2 recaps per
30 days), not by the Coin cap, so a large balance cannot burst AI spend.

**Build**
- **Chosen: extend `modules/ads`; mobile uses `react-native-google-mobile-ads` (Invertase).** Expo's own
  `expo-ads-admob` was removed; this is the maintained React Native AdMob SDK with an Expo config plugin,
  New Architecture support and SSV options. SSV signature checks use Node's `crypto`; no new API
  dependency.
- Dropped: **a mediation platform** (more SDKs, declarations and minors risk before any revenue data;
  can sit on top of AdMob later). **Trusting the app's "finished" event plus device attestation** (Play
  Integrity / App Attest): weaker than SSV and more work.

**Display format:** banner chosen over native. Each screen has one slot at the end of the content, where
native ads gain little; banner is one component and matches the web's boxes. Switching the blog slot to
native later is easy once fill and click data exist.

## What each user sees

Copy here is draft; final copy follows `docs/copy/voice.md` (energetic Puhu for the quest row and gate;
plain for Coin amounts, balances and errors).

**Rewarded ad, Free student**

| Situation | Student sees | Behind it |
|---|---|---|
| Studied today, opens Görevler | "Kısa bir reklam izle · +25 Coin · 4 hakkın var" | Offer `ELIGIBLE` |
| Watches to the end | Ad closes → "Coin geliyor…" → "25 Coin hesabına geçti", row "3 hakkın var" | Session → reservation → Google callback → verified → ledger |
| Closes the ad early | "Reklam tamamlanmadı, Coin eklenmedi", rights stay 4 | No callback; client closes the session, reservation released |
| Watched the 4th ad | "Bugünkü reklam hakların bitti, yarın 4 yeni hak!" | `DAILY_LIMIT_REACHED`, resets at Istanbul midnight |
| Has not studied today | "Bir oturum bitir, reklam hakların açılsın" + "Oturuma başla" | `STUDY_REQUIRED` (new reason) |
| Ad cannot load (offline, no fill) | "Reklam şu an hazır değil, biraz sonra tekrar dene" | Session closed, right not used |
| Callback slow | "Coin doğrulanıyor, birkaç dakika içinde hesabına geçer" | Session stays `CREATED` until callback or expiry (15 min) |

**Coin shortfall**

| Situation | Student sees |
|---|---|
| 80 Coin, taps Puhu'yla planla (200) | Premium row leads; Coin row "80 / 200 · 120 Coin daha, taslak senin!" and under it "▶ Reklam izle · +25 Coin (bugün 4 hak)" |
| Watched 4 there → 180 | Bar 180/200, "20 Coin daha!"; cannot finish today |
| 210 Coin | No ad button; "200 Coin ile hazırla" as today |
| Same button | Weekly recap (250), extra notebook slot (200), streak freeze (200) |
| Chat message right runs out | **No** ad offer in the chat zone; Coin comes from Görevler |

**Who sees what**

| User | Rewarded | Banner | Notes |
|---|---|---|---|
| Premium / trial | No | No | Mobile paywall gets its "Reklamsız" row back |
| Coach, STAFF | No | No | Existing rule |
| LGS student | Yes | Yes | CHILD treatment: non-personalized, general-audience content only |
| YKS student | Yes | Yes | TEEN treatment, non-personalized |
| Everyone | | | Non-personalized; no ATT prompt |

**Banner**

| Situation | Seen |
|---|---|
| Free student reads a blog article to the end | "Reklam" label + 300×250 box, then "Benzer yazılar" |
| Blog list, announcement end, community Keşfet | At most one box per screen |
| Editor-approved community question | One box after the answers |
| Unapproved question, or changed since approval | No ad |
| Student starts writing a reply | The box goes away (web rule) |
| Notebooks, vision board, focus, coach chat | No ad |
| No fill | The box collapses; no empty space |

**Web, abuse, admin**

| Situation | Result |
|---|---|
| Web student short on Coin | Today's sheet, unchanged; no rewarded ad on web |
| Forged "ad finished" from the app | No Coin; only Google's signed callback settles |
| Google sends the same callback twice | One Coin grant (unique transaction id) |
| Account made only to farm Coin | No ad rights without studying |
| Admin lowers Coin per ad 25 → 20 | Next offer says 20; no build needed |
| Something goes wrong | Admin turns off rewarded, one placement, or all ads; rollout by percent |

## Design

### 1. Rewarded flow

```
Görevler row / shortfall button → "Reklam izle"
  GET  /v1/ads/reward-offers/dashboard.rewarded.coin      (eligible? reason, rewardCoin, dailyRemaining, verification)
  POST /v1/ads/reward-sessions {placementId, platform}    (Idempotency-Key; reserves 25 Coin, exempt from the global cap)
  App loads RewardedAd with serverSideVerificationOptions { userId, customData: sessionId }
  Student watches → SDK EARNED_REWARD (client only, never trusted)
  Google → GET /v1/ads/admob/ssv?...&signature=...&key_id=...
  API verifies → settles reservation into the ledger → session REWARDED
  App polls GET /v1/ads/reward-sessions/:id until REWARDED → toast, refresh offer + balance
```

Invariants:
- **The client never closes a session after `EARNED_REWARD`.** Closing releases the reservation, and a
  callback that arrives after a close would be refused. Close only when the ad closed without the
  earned event, or failed to load/show.
- The client never shows "Coin hesabına geçti" before the server reports `REWARDED`.
- The Coin amount always comes from the session's reservation, never from the callback's
  `reward_amount`.

### 2. API (`apps/api`, `modules/ads`)

**Client platform.** Every mobile request already carries `X-Client-Platform: mobile`
(`packages/api-client/src/http.ts`). Placement and offer evaluation read it:
- Mobile DISPLAY requests do not need a GAM `ad_unit_path`; the view returns `provider: "ADMOB"` and
  `adUnitPath: null`. All other gates (flags, Premium, country allowlist, CHILD/TEEN, editor approval,
  content proof) stay exactly as they are.
- Mobile REWARDED requests are not blocked by `SERVER_VERIFICATION_UNAVAILABLE` when SSV is available
  (below). Web REWARDED in production stays closed.
- The header is spoofable, and that is fine: it can only change how an offer looks. Coin is settled in
  production only by a verified SSV callback, whatever the header says.

**Verification mode.** `AdRewardOfferView` gains `verification: "SSV" | "CLIENT_EVENT"`. SSV when the new
API env `ADMOB_REWARDED_AD_UNIT_IDS` (comma-separated allow-list of our rewarded unit ids, in the format
AdMob sends as `ad_unit`) is set; otherwise `CLIENT_EVENT`, which stays non-production only (the
existing `completeRewardSession` production refusal is unchanged). Production without the allow-list:
mobile rewarded is not eligible (`PROVIDER_NOT_CONFIGURED`). In SSV mode `POST .../complete` refuses
mobile sessions, so production testers exercise the real path (§4 tester allow-list). Local
development (API not reachable by Google) uses `CLIENT_EVENT` with Google's test units.

**Study gate.** New flag `ads.rewarded.require_active_day` (default `true`). When on, the offer is
`STUDY_REQUIRED` unless today is an active day by **the same rule that pays the daily +10 Coin**
(`daily.active-day`: `DailyQuestSignalService.getToday` → `weeklyActiveDates.includes(date)`). The
economy module already depends on this coaching service; ads takes the same dependency. Checked in
`getRewardOffer`, which `createRewardSession` already calls before its transaction (the signal service
opens its own connection, so it cannot run inside that transaction). Add `STUDY_REQUIRED` to
`AdEligibilityReason`.

**Rewarded unit on mobile.** The mobile rewarded offer must not require the GAM env unit
(`GAM_DASHBOARD_REWARDED_COIN_AD_UNIT`); today a missing unit yields `PROVIDER_NOT_CONFIGURED`. On
mobile, "configured" means `ADMOB_REWARDED_AD_UNIT_IDS` is set (or CLIENT_EVENT mode outside production).

**Coaches see no ads (code fix).** `docs/features/ads.md` says coaches never see ads, but `modules/ads`
only checks `EntitlementService.isPremium` (Premium, trial, STAFF); a COACH-role user gets web display
ads today. Add the COACH role to the shared ad policy, so web and mobile both follow the documented rule.

Known edge (accepted): the active-day signal is the UTC day; the ad daily limit is the Istanbul day.
Between 00:00 and 03:00 Istanbul the two differ by one day: a student who studied before midnight keeps
open rights after the Istanbul reset until 03:00, and one who studies at 01:00 opens rights that close at
03:00 until they study again.

**Session create.** `CreateAdRewardSessionDto` gains `platform: "IOS" | "ANDROID"` (optional; absent =
`WEB`). Mobile sessions store `platform`, `provider = "ADMOB"`, `proof_type = "SSV"` or
`"CLIENT_EVENT"`. The daily limit counts REWARDED sessions per user and placement regardless of platform,
so the 4/day limit is shared.

**SSV endpoint** `GET /v1/ads/admob/ssv` (`@Public()`, throttled, no auth):
1. Parse the raw query string. The signed message is the query string up to (excluding)
   `&signature=`; `signature` is web-safe base64 DER ECDSA P-256/SHA-256; `key_id` selects the key.
   Follow Google's current SSV guide; confirm the exact rules in the first tester round trip.
2. Keys come from `https://www.gstatic.com/admob/reward/verifier-keys.json`, cached in process
   (refetch on an unknown `key_id`, at most once per minute). A failed fetch refuses the callback.
3. **`ad_unit` must be in `ADMOB_REWARDED_AD_UNIT_IDS`.** Google's key signs callbacks for every AdMob
   account, so without this check anyone could point their own ad unit's SSV URL at us and mint Coin.
4. `custom_data` = our session id; the session must exist, be `CREATED`, not expired, and belong to
   `user_id`.
5. Settle in one service transaction with the existing `settleCoinGrantInServiceTx`, set `REWARDED`,
   store `provider_transaction_id = transaction_id`. A repeated `transaction_id` for an already
   REWARDED session returns success without a second grant (existing unique index).
6. Reply 200 for settled or already settled. Reply 4xx for refused callbacks and log the reason
   (no PII). Never settle after a failed check.

**Ad Coin outside the global cap** (decision 8, `EconomyService`). Today an ad reservation is checked
against the rolling 500/24 h and 2000/7 d caps, and ad Coin then counts toward them, so ads can push an
organic grant over the cap (two invite payouts + four ads = 500 → the day's +10 or an invite payout is
refused; a refused invite payout is recorded `CAP_DENIED` and lost). Change:
- Ad reservations skip the global cap check (keep the `min_xp_for_coin` check). Their ceiling is
  `daily_limit` per Istanbul day; in a rolling 24 h that can be 8 ads (4 before and 4 after midnight),
  i.e. 200 Coin, which is accepted.
- The cap sums used by organic grants and other reservations exclude ad Coin: ledger rows with
  ref type `ad_reward` and reservations with source `ad_reward`.
- How the exemption is expressed (a reservation option, a source list in economy) is the builder's
  call; the economy module must not import ads constants.

**Tester allow-list** (decision 7). New config `ads.rewarded.tester_user_ids` (comma-separated user ids,
default empty). Listed users skip `rollout_percent` only; every other gate (global, rewarded and
placement flags, Premium/STAFF/COACH, study gate, limits) still applies. Testers must be plain Free
accounts (STAFF counts as Premium and never sees ads). With the flags on and rollout at 0, only testers
see the offer.

**Session read** `GET /v1/ads/reward-sessions/:id` (auth, owner only, throttled): the session view, plus
`balance` once REWARDED. The app polls it after the ad closes.

**Config** (`config.catalog.ts`, admin hints in `apps/admin/.../config-hints.ts`):

| Key | Change |
|---|---|
| `ads.rewarded.web.reward_coin` | Default 10 → **25**; description: applies to all platforms, the old "never out-earn studying" line goes |
| `ads.rewarded.web.daily_limit` | Default 1 → **4**; description: shared across platforms |
| `ads.rewarded.web.session_ttl_seconds` | Default 300 → **900** (callback can be slow) |
| `ads.rewarded.web.cooldown_seconds`, `.rollout_percent` | Unchanged (0 / 0); rollout is set at launch |
| `ads.rewarded.require_active_day` | **New** flag, default `true` |
| `ads.rewarded.tester_user_ids` | **New**, comma-separated user ids, default empty; bypasses rollout only |

Key names keep the `.web.` segment (my call: renaming moves stored overrides for no behavior gain); the
descriptions say they apply everywhere.

**Env** (`env.validation.ts`, `.env.example`): `ADMOB_REWARDED_AD_UNIT_IDS` (optional).

**Types** (`packages/types/src/ads.ts`): `provider: "GOOGLE_AD_MANAGER" | "ADMOB"`,
`STUDY_REQUIRED` reason, `verification` on the offer, `platform` on create.

### 3. Mobile (`apps/mobile`)

**SDK and config.** Add `react-native-google-mobile-ads` and its config plugin in `app.config.ts` with
the AdMob **app** ids per environment (production ids only in production builds; Google's sample app
ids otherwise). Add the SKAdNetwork identifiers the SDK documents. A native rebuild is required (not an
OTA update). Initialize once after sign-in when the user is not Premium.

**Request configuration.** Every request is non-personalized (`requestNonPersonalizedAdsOnly`).
Map the server's `audienceTreatment`: CHILD → the age-treatment tag (TFAT, Google's replacement for the
deprecated TFUA/TFCD) and max content rating **G**; TEEN → TFAT and **PG**; NONE → **PG**. If the
library has no TFAT setter yet, use the deprecated tags plus the rating cap and record it.

**Ad unit ids.** Production unit ids per placement and platform come from build-time `extra`
(`EXPO_PUBLIC_ADMOB_*`); `development` and `preview` builds always use the library's `TestIds` and
Google's sample app ids. The tester round trip uses a `development-store` build (it already builds with
`APP_ENV=production`, so it carries the real AdMob app id and units) on a device registered as an AdMob
test device: real units, Google test creatives, no invalid traffic. Server flags stay the kill switch;
unit ids never need to change without a build.

**API lib** `src/lib/ads-api.ts`: fetch placement, fetch reward offer, create session (with
`platform` from `Platform.OS`), read session, close session, complete (CLIENT_EVENT mode only).

**Rewarded hook** `useRewardedAd()` (one place, used by both entry points): offer state, create → load →
show → on close: earned → poll session (about 20 s, then "doğrulanıyor" copy and rely on the next offer
refresh); not earned / failed → close session. Refreshes the offer, the Coin balance and the economy
reward sync after REWARDED.

**Görevler row** (`components/panel/quests-sheet.tsx`): one row in the daily section. Visible for
`ELIGIBLE`, `STUDY_REQUIRED` (with "Oturuma başla"), `DAILY_LIMIT_REACHED` (done state) and
`ACTIVE_SESSION_EXISTS`; hidden for every other reason (mirror the web's
`REWARDED_QUEST_VISIBLE_REASONS`). Remove the "rewarded-ad offer is web-only" comment.

**Shortfall button** in the Coin row of `components/unlock/unlock-rows.tsx` (used by
`plan-puhu-coin-sheet.tsx` and `recap-access-card.tsx`) and in the Coin parts of
`components/notebooks/notebook-capacity.tsx` and `components/panel/streak-rescue-sheet.tsx`. Shown only
when the student is short **and** the offer is `ELIGIBLE`; otherwise the existing "Coin nasıl birikir"
link. After a reward the sheet re-reads its own offer (balance, bar).

**Banner** `components/ads/ad-banner.tsx`: asks `GET /v1/ads/placements/:id` with the same context
params the web sends, renders the "Reklam" label + a 300×250 `BannerAd` only when `enabled`, collapses
on no fill or error, unmounts when the screen hides it. One per screen:

| Placement | Mobile screen | Context sent |
|---|---|---|
| `knowledge.article.end` | `components/knowledge/article-reader.tsx`, after the article | `contentSlug` |
| `knowledge.index` | `components/knowledge/knowledge-hub.tsx`, end of the list | `family`, `category`, `page` |
| `community.question.end` | `app/(app)/community-thread.tsx`, after the answers | `questionId`, `contentRevision` from the detail's `pageContext.adContentRevision`; hide while the reply composer is open |
| `community.announcement.end` | same screen for announcement threads | `threadId`, `contentRevision` |
| `community.overview` | `components/community/community-hub-view.tsx` (Keşfet) | `contentRevision` (hub) |

`community.overview` goes last. The server compares a rendered public snapshot (rooms, buddy safety);
if the mobile hub does not render the same snapshot, leave this placement out and report it rather than
loosen the proof.

**Paywall.** Bring back the "Reklamsız" benefit row in `lib/paywall.ts` (mirror the web's `adfree` row in
`premium-paywall-benefits.tsx`) and update the file comment.

**i18n.** TR + EN strings in `src/i18n/tr.ts` / `en.ts` for the row, gate, button, toasts and errors.

### 4. Release order

| Step | What |
|---|---|
| 0 · Spike | `react-native-google-mobile-ads` builds on Expo SDK 58 / RN 0.88 (New Architecture), shows a test rewarded and a test banner on Android emulator and iPhone dev build, and exposes SSV options and an age-treatment/rating setter. Plugin errors have been reported on other Expo versions. Stop and report if it does not build. **Spike result (2026-12-03):** `react-native-google-mobile-ads` 17.4.0 builds and runs on Expo SDK 58 / RN 0.88 (New Architecture), Android emulator: test banner renders, test rewarded logs LOADED, EARNED_REWARD, CLOSED; iOS not run (Task 10 device QA). Config plugin options used: `androidAppId`, `iosAppId`, `skAdNetworkItems` (also available: `userTrackingUsageDescription`, `androidSdk`, `delayAppMeasurementInit`, `optimizeInitialization`, `optimizeAdLoading`; we pass no ATT string). `setRequestConfiguration` has the age-treatment field `ageRestrictedTreatment: AgeRestrictedTreatment.CHILD \| TEEN \| UNSPECIFIED` (so no deprecated `tagForChildDirectedTreatment` / `tagForUnderAgeOfConsent` needed) plus `maxAdContentRating: MaxAdContentRating.G \| PG \| T \| MA`. SSV shape: per request, `RewardedAd.createForAdRequest(unitId, { serverSideVerificationOptions: { userId?: string, customData?: string } })`. Build route: `npx expo run:android` fails on this worktree path (Windows MAX_PATH in CMake/Ninja, plus Java needs a short TEMP, e.g. `TEMP=C:\jt`); `subst` did not help (paths resolve to the real location); what worked was a copy at `C:\m` with `nodeLinker: hoisted` and `externalNativeBuild.cmake.buildStagingDirectory "C:/b"` in the generated app/build.gradle. |
| 1 · First store release | Ships without ads (decision 3). Nothing here blocks it. |
| 2 · API | Everything in §2, deployed with ads flags still off. |
| 3 · Owner checklist | §5. |
| 4 · Mobile update | Everything in §3; new native build; store declarations updated with it. |
| 5 · Tester round trip | With the update live and rollout 0: set `ADMOB_REWARDED_AD_UNIT_IDS` and `ads.rewarded.tester_user_ids`, turn on the rewarded flags; a tester on a `development-store` build on a registered test device earns Coin through a real SSV callback; confirm from the API request log that app traffic carries `cf-ipcountry` (banner placements stay off until launch). |
| 6 · Launch | After AdMob approves the app and the tester round trip passed: turn on `ai.plan.coin_enabled` and `economy.streak_rescue.enabled` (production values unknown today, check `/config`); `ads.rewarded.enabled`, `ads.placement.dashboard_rewarded_coin.enabled`, rollout percent (e.g. 10 → 100); display: `knowledge.article.end` first, then the others. |
| 7 · After a month | Compare AdMob revenue and eCPM with AI cost per feature (`ai_usage.cost_micros`); retune 25 × 4; revisit adult personalization. |

### 5. Owner checklist (outside the code)

- Create the AdMob account with the owner's own Google account, payment profile and tax details.
- Register both apps in AdMob; create the rewarded unit and the banner units per platform; set the SSV
  callback URL (`https://api.puhukoc.com/v1/ads/admob/ssv`) on the rewarded units.
- Publish `https://puhukoc.com/app-ads.txt` with the AdMob seller line (the web already serves
  `/ads.txt`; the store listings must point at the developer website).
- After the first release is live, link each AdMob app to its store listing and wait for app readiness
  review.
- Store declarations in the ads update: App Store privacy (identifiers / usage data used for
  third-party advertising, **not** used to track), Play Console "Contains ads: Yes" and Data safety.
  Keep the Play target audience at 13+ (under-13 triggers the Families policy).
- KVKK aydınlatma metni: Google as a recipient and the foreign transfer for ads (legal review; UI copy
  does not explain it, per the UI-copy rule).
- Never tap real ads on own devices; register development devices as AdMob test devices.

### 6. Verification

- **API unit:** SSV verifier with a generated P-256 key pair and an injectable key source (valid,
  bad signature, unknown key, unit not allowed, user mismatch, expired, already rewarded, repeated
  transaction id); offer reasons including `STUDY_REQUIRED`; mobile vs web placement and verification
  mode; config defaults spec updated (`config.catalog.spec.ts`).
- **API e2e (Postgres):** create → SSV → REWARDED + one ledger row + reservation SETTLED; duplicate
  callback; close and expiry release the reservation; 4/day limit shared across platforms; gate on/off;
  tester allow-list bypasses rollout only; ad Coin is excluded from the cap: two invite payouts + four
  ads + the daily +10 all land, and ad reservations still succeed when organic Coin sits at the cap.
- **Mobile:** pure state mapping (offer → row state, shortfall visibility) in `src/lib/*.spec.ts`
  (`node --test`); typecheck and lint.
- **Devices:** Android emulator and iPhone dev build with test ads: earn, early close, no fill, limit,
  gate, Premium sees nothing, LGS account gets the G cap, each banner screen and its collapse.
  Production tester round trip (release step 5): one real SSV callback settles Coin.
- In the tester round trip, check that `api.puhukoc.com` receives `cf-ipcountry` from the app; without
  it every mobile DISPLAY placement is `REGION_NOT_ENABLED` (rewarded does not need the country).

### 7. Docs to update with the code

`sinav-kocluk-roadmap.md` (new decision; lines 14 and 452), `docs/features/ads.md` (mobile, SSV,
endpoints, config), `docs/features/economy.md` (ad Coin row, ad Coin outside the cap), `docs/core/integrations.md` (AdMob setup),
`docs/core/security-release-checklist.md` (rewarded line 52: production open on mobile via SSV only),
an "ads update" section for the store declarations next to `docs/plans/2026-12-01-app-review-prep.md`.

## Calls I made (owner may revisit)

- Config keys keep their `.web.` names; descriptions change.
- Verification mode follows whether `ADMOB_REWARDED_AD_UNIT_IDS` is set, instead of a new flag.
- The study gate reuses the daily +10 Coin active-day rule (UTC day), with the 00:00–03:00 edge above.
- Session TTL 15 minutes; the app polls about 20 s before showing "doğrulanıyor".
- Content rating caps: G for CHILD, PG otherwise.
- The shortfall button appears only when the offer is eligible (no gate hint inside unlock sheets).
- Unit ids live in the build, kill switches on the server.
- Web rewarded code is kept (closed); its removal is separate cleanup.
- COACH role joins the shared ad-free rule (web too), matching `docs/features/ads.md`.

## Left to the builder

Component and hook names, file split inside `modules/ads`, throttle numbers, exact poll interval,
4xx codes for refused callbacks, how the hook shares state between the quests row and an open sheet,
and test file layout. Final copy, following `voice.md`.

## Risks

| Risk | Handling |
|---|---|
| SDK does not build on Expo 58 / RN 0.88 | Step 0 spike before anything else |
| No TFAT setter in the RN library | Deprecated tags + rating cap, recorded |
| `cf-ipcountry` missing on the API host for app traffic | Tester round-trip check; fix at Cloudflare, never by loosening the gate |
| No staging: first real SSV happens in production | Tester allow-list with rollout 0; registered test devices only |
| SSV callback late or lost | 15-minute TTL, honest pending copy, admin metrics show expired sessions |
| Mobile hub snapshot differs from the web's | Keşfet placement left out until it matches |
| AdMob app review delays revenue | Expected; ads update can ship before approval with flags off |
| Ad revenue below AI cost of what Coin buys | One-month review; retune Coin per ad / daily limit |
