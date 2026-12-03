# Mobile ads (rewarded Coin + banners) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Free students earn Coin by watching AdMob rewarded ads on iOS/Android (settled only by Google's
signed server callback), and Free students see one AdMob banner on blog and community screens.

**Architecture:** Extend `modules/ads` instead of adding a module: the request's client (`X-Client-Platform:
mobile`) switches placements to AdMob, a new public SSV endpoint verifies Google's ECDSA callback and settles
the existing Coin reservation, and the economy exempts ad Coin from the rolling cap. Mobile adds
`react-native-google-mobile-ads`, one rewarded hook shared by the Görevler row and the shortfall buttons,
and one banner component that asks the same server gates the web asks.

**Tech Stack:** NestJS + Drizzle (Postgres, vitest unit + e2e), Node `crypto` (ECDSA P-256), Expo SDK 58 /
RN 0.88 (New Architecture), `react-native-google-mobile-ads`, react-query, `node --test` for mobile pure libs.

**Spec:** [`docs/plans/2026-12-03-mobile-ads-design.md`](./2026-12-03-mobile-ads-design.md) (owner-approved
2026-12-03). Read it with this plan; section numbers below (§2, §3…) point there.

**Branch:** `feature/APP-142-mobile-ads` off `master`, in the worktree `.claude/worktrees/mobile-ads`
(owner's choice; the main checkout keeps the uncommitted release-blocker work). Ads must not ride the
first store release (decision 3).

## Global Constraints

- Coin is written only after the server verifies Google's signed SSV callback (production). The app's
  `EARNED_REWARD` event is never trusted.
- Coin amount always comes from the session's reservation, never from the callback's `reward_amount`.
- The client never closes a session after `EARNED_REWARD`; it closes only when the ad closed without it or
  failed to load/show.
- Never show "Coin hesabına geçti" before the server reports `REWARDED`.
- Every ad request is non-personalized (`requestNonPersonalizedAdsOnly: true`); no ATT prompt; CHILD →
  age-treatment tag + max rating **G**; TEEN → age-treatment tag + **PG**; NONE → **PG**.
- `development` and `preview` builds use the library's `TestIds` and Google's sample app ids only. Real
  unit ids only in `APP_ENV=production` builds.
- Premium, trial, STAFF and COACH users never get an ad or an ad offer (web and mobile).
- No ad and no Coin offer in the Puhu chat zone, the focus session, the coach flow, notebooks or vision board.
- Config keys keep their `.web.` names; defaults: `reward_coin` **25**, `daily_limit` **4**,
  `session_ttl_seconds` **900**; new `ads.rewarded.require_active_day` (default `true`) and
  `ads.rewarded.tester_user_ids` (default `""`). Env: `ADMOB_REWARDED_AD_UNIT_IDS` (optional).
- `modules/economy` must not import anything from `modules/ads`.
- Web behaviour is unchanged except the COACH ad-free fix; web rewarded stays closed in production.
- UI copy: TR + EN, energetic Puhu voice for the quest row and gate, plain voice for amounts, balances and
  errors (`docs/copy/voice.md`); no copy explains gating rules beyond the study hint, nothing about legal.
- Never tap a real ad on own devices; development devices are AdMob test devices.

## Review Focus

1. **Raw query encoding in the SSV callback** (`reward_item=Coin%20%C3%B6d%C3%BCl`, any order): the signed
   message is the query text before `&signature=`, percent-decoded once (Google's Tink verifier), never a
   re-serialized `URLSearchParams` — pinned in
   Task 5 (`parses the signed message from the raw query`) and Task 6 e2e (raw URL with encoded values).
2. **A callback for a session that is no longer open** (closed by the client, expired, or rewarded with a
   different `transaction_id`): refused, no ledger row, reservation stays released — Task 6 e2e
   `refuses callbacks for closed and expired sessions`.
3. **Two entry points start an ad at once** (Görevler row and an open shortfall sheet): the second start is a
   no-op on the device and `ACTIVE_SESSION_EXISTS` on the server, shown as "doğrulanıyor", not an error —
   Task 7 `rewardedErrorKey` spec + module-level guard in the hook; Task 6 e2e `second create while one is
   open`.
4. **The app is backgrounded or killed while the ad shows or while polling:** the session stays `CREATED`,
   the row shows the pending state until the callback or the 15-minute expiry, then the right returns —
   Task 7 `rewardedRow(ACTIVE_SESSION_EXISTS) → pending`; existing expiry path in Task 6 e2e.
5. **Banner context not ready** (article slug or thread revision still loading, composer open): no placement
   request and no box until the context exists — Task 9 `bannerParams` spec.

---

## File map

| Area | Files |
|---|---|
| Economy | `apps/api/src/modules/economy/domain/economy.constants.ts`, `application/economy.service.ts`, `infrastructure/ledger.repository.ts` |
| Contracts | `packages/types/src/ads.ts`, `packages/validation/src/ads.ts`, `apps/api/src/common/config/config.catalog.ts` (+ spec), `apps/admin/src/app/(general)/config/config-hints.ts`, `apps/api/src/config/env.validation.ts`, `.env.example`, `apps/api/src/common/errors/error-code.ts`, `apps/api/src/i18n/locales/{tr,en}/errors.json` |
| Ads API | `apps/api/src/modules/ads/domain/ad-policy.ts`, `domain/admob-ssv.ts` (new), `infrastructure/admob-ssv-keys.ts` (new), `infrastructure/ad-reward-session.repository.ts`, `application/ads.service.ts`, `application/admob-ssv.service.ts` (new), `presentation/ads.controller.ts`, `ads.module.ts` |
| Mobile libs | `apps/mobile/src/lib/ads-api.ts`, `rewarded-ad.ts`, `ad-units.ts`, `mobile-ads.ts`, `use-rewarded-ad.ts` (all new) + specs |
| Mobile UI | `apps/mobile/src/components/ads/{rewarded-quest-row,watch-ad-button,ad-banner}.tsx` (new), `components/panel/quests-sheet.tsx`, `components/plan/puhu/plan-puhu-coin-sheet.tsx`, `components/recap/recap-access-card.tsx`, `components/notebooks/notebook-capacity.tsx`, `components/panel/streak-rescue-sheet.tsx`, `components/knowledge/{article-reader,knowledge-hub}.tsx`, `app/(app)/community-thread.tsx`, `components/community/community-hub-view.tsx`, `lib/paywall.ts`, `i18n/{tr,en,premium-tr,premium-en}.ts` |
| Native | `apps/mobile/package.json`, `apps/mobile/app.config.ts` |
| Docs | Task 6 (API docs), Task 10 (roadmap, store declarations) |

---

### Task 1: SDK spike + native config (stop gate)

Throwaway screen, kept dependency. If the SDK does not build or run on Expo 58 / RN 0.88, **stop and report**
to the owner; do not start Task 7.

**Files:**
- Modify: `apps/mobile/package.json` (dependency), `apps/mobile/app.config.ts` (plugin + `extra.admob`)
- Temporary (delete before commit): `apps/mobile/src/app/(app)/dev-ads.tsx`
- Modify: `docs/plans/2026-12-03-mobile-ads-design.md` §4 step 0 (one "Spike result" line)

**Interfaces:**
- Produces: `Constants.expoConfig.extra.admob.units: Partial<Record<string, string>>` with keys
  `${slot}_${os}` (slot ∈ `rewarded | article_end | knowledge_index | question_end | announcement_end |
  community_overview`, os ∈ `ios | android`), read from build env `EXPO_PUBLIC_ADMOB_<SLOT>_<OS>`
  (upper-case); empty object outside `APP_ENV=production`.

- [ ] **Step 1:** `cd apps/mobile && npx expo install react-native-google-mobile-ads`.
- [ ] **Step 2:** In `app.config.ts` add the library's config plugin with app ids: `APP_ENV=production` reads
  `ADMOB_APP_ID_IOS` / `ADMOB_APP_ID_ANDROID` and throws a clear error when either is missing; every other
  env uses Google's sample app ids `ca-app-pub-3940256099942544~1458002511` (iOS) and
  `ca-app-pub-3940256099942544~3347511713` (Android). Add the SKAdNetwork identifiers from the library's
  Expo docs. Do **not** add `NSUserTrackingUsageDescription`. Add `extra.admob.units` per the Interfaces
  block (loop slots × os over `process.env`).
- [ ] **Step 3:** Temporary `dev-ads.tsx`: a `BannerAd` (`TestIds.BANNER`, size `MEDIUM_RECTANGLE`) and a
  button that loads and shows a `RewardedAd` (`TestIds.REWARDED`) with
  `serverSideVerificationOptions: { userId: "spike", customData: "spike" }`; log `LOADED`,
  `EARNED_REWARD`, `CLOSED`, `ERROR`.
- [ ] **Step 4:** Build the dev client for Android (`npx expo run:android`, recipe in memory
  `mobile-emulator-run-recipe`), open `/dev-ads`, confirm: banner renders, rewarded shows and logs
  `EARNED_REWARD` then `CLOSED`. Screenshot both.
- [ ] **Step 5:** Read the installed library's types and record in the design doc's step 0 line: config
  plugin option names used, whether `setRequestConfiguration` has an age-treatment (TFAT) field (if not:
  use `tagForChildDirectedTreatment: false` + `tagForUnderAgeOfConsent: true` + the rating cap, per §3),
  and the exact SSV option shape. iOS: run an EAS `development` iOS build only if the owner asks now;
  otherwise iOS is covered in Task 10 device QA.
- [ ] **Step 6:** Delete `dev-ads.tsx`; `pnpm --filter @mentor/mobile typecheck` and `lint` pass.
- [ ] **Step 7: Commit** `feat(mobile): add google mobile ads sdk and config plugin` (package.json, lockfile,
  app.config.ts, design doc line).

---

### Task 2: Economy — ad Coin outside the global cap

**Files:**
- Modify: `apps/api/src/modules/economy/domain/economy.constants.ts`
- Modify: `apps/api/src/modules/economy/application/economy.service.ts:163-224` (`reserveCoinGrantInServiceTx`)
- Modify: `apps/api/src/modules/economy/infrastructure/ledger.repository.ts:120-160`
- Test: `apps/api/src/modules/economy/application/economy.service.spec.ts`,
  `apps/api/test/economy-earning-audit.e2e-spec.ts` (or a new `test/economy-ad-cap.e2e-spec.ts`)

**Interfaces:**
- Produces: `export const CAP_EXEMPT_COIN_SOURCES: readonly string[] = ["ad_reward"]` in
  `economy.constants.ts`, with a comment: sources with their own ceiling (rewarded ads: daily limit per
  Istanbul day) skip the rolling cap and do not consume it; listed here so economy never imports ads.

- [ ] **Step 1: Failing unit test** in `economy.service.spec.ts`, next to the existing reservation tests:
  `reserves ad_reward Coin when organic Coin already sits at the daily cap` — repo mocks return
  `coinEarnedSince = 500`, `activeCoinReservationAmountSince = 0`, `daily_cap = 500`; calling
  `reserveCoinGrantInServiceTx("u1", 25, { source: "ad_reward", refId, expiresAt }, tx)` resolves and
  `insertCoinReservation` is called once; the same call with `source: "quest"` still rejects with
  `ECONOMY_LIMIT_EXCEEDED`. Also: `min_xp_for_coin` still applies to `ad_reward` (xp below → rejects).
- [ ] **Step 2:** Run `pnpm --filter @mentor/api exec vitest run src/modules/economy/application/economy.service.spec.ts` → FAIL.
- [ ] **Step 3:** In `reserveCoinGrantInServiceTx`, skip the day/week cap comparisons (and their queries)
  when `CAP_EXEMPT_COIN_SOURCES.includes(opts.source)`; keep the min-XP check. In `coinEarnedSince` add
  `or(isNull(ledgerEntries.refType), notInArray(ledgerEntries.refType, [...CAP_EXEMPT_COIN_SOURCES]))`
  (`ref_type` is nullable: a bare `notInArray` would drop every null row). In
  `activeCoinReservationAmountSince` add `notInArray(coinGrantReservations.source, [...CAP_EXEMPT_COIN_SOURCES])`.
- [ ] **Step 4:** Unit test PASS.
- [ ] **Step 5: Failing e2e** (Postgres), using `EconomyService` from the Nest test app:
  `ad Coin neither hits nor consumes the rolling cap` — (a) organic grants bring the user to the 500
  daily cap; reserve + settle 4 × 25 with `source: "ad_reward"` (`ledgerRefType: "ad_reward"`) → all
  succeed, balance +100; (b) fresh user: settle 4 × 25 ad Coin, then organic grants up to 500 → the last
  organic grant (the +10 that reaches exactly 500) lands, the next organic +10 is refused as today.
- [ ] **Step 6:** Run the e2e file → PASS; run the whole economy folder
  `pnpm --filter @mentor/api exec vitest run src/modules/economy test/economy-` → PASS.
- [ ] **Step 7: Commit** `feat(economy): keep rewarded-ad coin outside the rolling coin cap`.

---

### Task 3: Shared contracts — types, validation, config, env, error code

**Files:**
- Modify: `packages/types/src/ads.ts`, `packages/validation/src/ads.ts`
- Modify: `apps/api/src/common/config/config.catalog.ts:342-384`, `config.catalog.spec.ts:24-35`
- Modify: `apps/admin/src/app/(general)/config/config-hints.ts:30-43`
- Modify: `apps/api/src/config/env.validation.ts:137`, `.env.example:177`
- Modify: `apps/api/src/common/errors/error-code.ts:146`, `apps/api/src/i18n/locales/{tr,en}/errors.json:114`

**Interfaces (produced, used by Tasks 4–9):**
```ts
// packages/types/src/ads.ts
export type AdProvider = "GOOGLE_AD_MANAGER" | "ADMOB";          // AdPlacementView.provider: AdProvider
export type AdRewardVerification = "SSV" | "CLIENT_EVENT";        // AdRewardOfferView.verification
export type AdClientPlatform = "IOS" | "ANDROID";
// AdEligibilityReason gains "STUDY_REQUIRED"
export interface AdRewardSessionStatusView extends AdRewardSessionView { balance: number | null }
// packages/validation/src/ads.ts
createAdRewardSessionSchema = z.object({
  placementId: z.literal("dashboard.rewarded.coin"),
  platform: z.enum(["IOS", "ANDROID"]).optional(),
});
```
- Config: `ads.rewarded.require_active_day` (same flag helper as `ads.rewarded.enabled`, default `true`,
  "Rewarded ads open only on a day the user completed a focus session or plan task (the daily +10 Coin
  rule)."); `ads.rewarded.tester_user_ids` (STRING, default `""`, schema
  `z.string().max(2000).regex(/^(?:[0-9a-f-]{36}(?:,[0-9a-f-]{36})*)?$/)`, "Comma-separated user ids that
  skip rollout only. Use plain Free test accounts.").
- `reward_coin` default 25, description "Coin for one rewarded ad, all platforms. Outside the global Coin
  cap; daily_limit is its ceiling."; `daily_limit` default 4, "Rewarded ads per user per Istanbul day,
  shared across platforms."; `session_ttl_seconds` default 900.
- Env: `ADMOB_REWARDED_AD_UNIT_IDS: z.string().regex(/^(?:[^,\s]+(?:,[^,\s]+)*)?$/).optional()`;
  `.env.example` line with a comment: our AdMob rewarded unit ids exactly as AdMob sends `ad_unit`;
  set ⇒ mobile rewarded uses SSV.
- Error code `ADS_SSV_REJECTED`; tr "Reklam doğrulaması reddedildi.", en "The ad verification was rejected."
- Admin hints (TR): `reward_coin` "Bir ödüllü reklam için verilen Coin (tüm platformlar). Genel Coin
  sınırına sayılmaz."; `daily_limit` "Kullanıcının İstanbul gününde izleyebileceği ödüllü reklam sayısı
  (platformlar ortak)."; `require_active_day` "Açıkken reklam hakkı yalnız oturum ya da plan görevi
  bitirilen gün açılır."; `tester_user_ids` "Kademeli açılışı atlayan test hesapları (virgülle kullanıcı
  id). Yalnız Premium olmayan test hesapları."

- [ ] **Step 1: Failing spec** in `config.catalog.spec.ts`: defaults `reward_coin` 25, `daily_limit` 4,
  `session_ttl_seconds` 900, `require_active_day` true, `tester_user_ids` ""; `tester_user_ids` accepts
  two uuids joined by a comma and rejects `"abc"`.
- [ ] **Step 2:** `pnpm --filter @mentor/api exec vitest run src/common/config/config.catalog.spec.ts` → FAIL.
- [ ] **Step 3:** Make the changes listed above.
- [ ] **Step 4:** Spec PASS; `pnpm typecheck` (turbo) passes for types, validation, api, web, admin, mobile
  (fix the compile errors the `provider` union and new reason cause; web code needs no behaviour change).
- [ ] **Step 5: Commit** `feat(ads): contracts and config for mobile rewarded ads`.

---

### Task 4: Ads policy — mobile client, SSV mode, study gate, testers, coach ad-free

**Files:**
- Modify: `apps/api/src/modules/ads/domain/ad-policy.ts` (+ `ad-policy.spec.ts`)
- Modify: `apps/api/src/modules/ads/application/ads.service.ts` (`placement`, `getPlacement`,
  `getRewardOffer`, `createRewardSession`, `completeRewardSession`) (+ `ads.service.spec.ts`)
- Modify: `apps/api/src/modules/ads/presentation/ads.controller.ts`, `apps/api/src/modules/ads/ads.module.ts`

**Interfaces:**
- Consumes: Task 3 types/config/env; `DailyQuestSignalService.getToday(userId)` (exported by
  `CoachingModule`; `today.weeklyActiveDates.includes(today.date)` is the active-day rule, as in
  `economy/application/quest.service.ts:140`).
- Produces:
  - `export type AdClient = "WEB" | "MOBILE"` and `adClientFromHeader(value: string | undefined): AdClient`
    (`"mobile"` → `MOBILE`) in `ad-policy.ts`.
  - `AdPolicyInput.rolloutBypass?: boolean` — skips only the rollout check.
  - `AdsService.getPlacement(..., announcement?, client: AdClient = "WEB")` (new last param),
    `getRewardOffer(placementId, userId, roles, countryCode, client: AdClient = "WEB")`,
    `createRewardSession(placementId, user, countryCode, idempotencyKey?, platform?: AdClientPlatform)`
    (`platform` set ⇒ client `MOBILE`).
  - Offer view carries `verification`: `"SSV"` when client is `MOBILE` and `ADMOB_REWARDED_AD_UNIT_IDS`
    has at least one id, else `"CLIENT_EVENT"`.

Rules for `placement()` (only these change; every other gate stays):

| Case | Configured? | `serverVerificationUnavailable` | View |
|---|---|---|---|
| WEB, any format | as today (GAM unit) | REWARDED && production | as today |
| MOBILE, DISPLAY | yes (no GAM lookup, no sample-unit block) | no | `provider: "ADMOB"`, `adUnitPath: null` |
| MOBILE, REWARDED | SSV ids set, or not production | no | `provider: "ADMOB"`, `adUnitPath: null`; production without ids → `PROVIDER_NOT_CONFIGURED` |

- Ad-free: `isPremium: entitlement.isPremium || roles.includes(COACH)` (existing role constant), reason stays
  `PREMIUM_AD_FREE`.
- Testers: `rolloutBypass = userId !== null && tester_user_ids.split(",").includes(userId)`.
- Offer reason order after `base`: `DAILY_LIMIT_REACHED` → `COOLDOWN_ACTIVE` → `ACTIVE_SESSION_EXISTS` →
  `STUDY_REQUIRED` (only when `require_active_day` is on and the earlier checks passed; call the signal
  service only then).
- Session create writes `platform: platform ?? "WEB"`, `provider: platform ? "ADMOB" : "GOOGLE_AD_MANAGER"`,
  `proofType: offer.verification`.
- `completeRewardSession` refuses a session whose `proofType === "SSV"` (`ADS_NOT_ELIGIBLE`, 409), checked
  after loading the session, before any settle.
- Controller: read `@Headers("x-client-platform")` on `placements/:placementId`, `reward-offers/:placementId`
  and pass `adClientFromHeader(...)`; `reward-sessions` passes `dto.platform`. `AdsModule` imports
  `CoachingModule`.

- [ ] **Step 1: Failing tests.** `ad-policy.spec.ts`: `rolloutBypass skips rollout 0 but not the rewarded
  flag, Premium or consent region`. `ads.service.spec.ts`:
  - `mobile display needs no GAM unit and reports ADMOB with a null unit path`
  - `mobile rewarded in production is SSV with AdMob ids and PROVIDER_NOT_CONFIGURED without them`
  - `mobile rewarded outside production without ids is CLIENT_EVENT and eligible`
  - `web rewarded in production stays SERVER_VERIFICATION_UNAVAILABLE`
  - `offer is STUDY_REQUIRED until today is an active day, ELIGIBLE after; flag off skips the signal call`
  - `daily limit wins over the study gate` (4 rewarded today + not studied → `DAILY_LIMIT_REACHED`)
  - `coach role gets PREMIUM_AD_FREE for display and rewarded`
  - `tester skips rollout 0; a non-tester stays ROLLOUT_EXCLUDED`
  - `session create stores IOS, ADMOB and SSV from the offer`
  - `complete refuses an SSV session without settling`
- [ ] **Step 2:** `pnpm --filter @mentor/api exec vitest run src/modules/ads` → FAIL.
- [ ] **Step 3:** Implement per the Interfaces block and the table.
- [ ] **Step 4:** `pnpm --filter @mentor/api exec vitest run src/modules/ads test/ads.e2e-spec.ts
  test/ads-question-review.e2e-spec.ts` → PASS (existing web behaviour unchanged).
- [ ] **Step 5: Commit** `feat(ads): mobile placements, study gate, testers and coach ad-free`.

---

### Task 5: SSV signature verification (pure + key source)

**Files:**
- Create: `apps/api/src/modules/ads/domain/admob-ssv.ts` (+ `admob-ssv.spec.ts`)
- Create: `apps/api/src/modules/ads/infrastructure/admob-ssv-keys.ts` (+ `admob-ssv-keys.spec.ts`)

**Interfaces:**
```ts
export interface AdmobSsvCallback {
  message: string;        // query text before "&signature=", percent-decoded once (Tink parity)
  signature: string; keyId: string; adUnit: string;
  customData: string; userId: string; transactionId: string;
}
export function parseAdmobSsv(rawQuery: string): AdmobSsvCallback | null;
export function verifyAdmobSignature(message: string, signature: string, publicKeyPem: string): boolean;

@Injectable() export class AdmobSsvKeys {
  publicKeyPem(keyId: string): Promise<string | null>;
}
```
- `parseAdmobSsv`: `message = decodeURIComponent(rawQuery.slice(0, rawQuery.indexOf("&signature=")))`;
  data values only from that decoded message (duplicate keys refused), `signature`/`key_id` from the tail; `null` when `&signature=` is absent or any of `signature`, `key_id`,
  `ad_unit`, `custom_data`, `user_id`, `transaction_id` is empty.
- `verifyAdmobSignature`: `crypto.verify("sha256", Buffer.from(message), publicKeyPem,
  Buffer.from(signature, "base64url"))` (DER ECDSA is Node's default); any throw → `false`.
- `AdmobSsvKeys`: fetches `https://www.gstatic.com/admob/reward/verifier-keys.json`
  (`{ keys: [{ keyId: number, pem: string }] }`, `AbortSignal.timeout(5000)`), caches by `String(keyId)`,
  refetches on an unknown id at most once per 60 s, returns `null` on fetch/parse failure (warn log, no PII).

- [ ] **Step 1: Failing tests** with a key pair from `generateKeyPairSync("ec", { namedCurve: "prime256v1" })`
  and signatures from `crypto.sign("sha256", Buffer.from(message), privateKey).toString("base64url")`:
  - `parses the signed message from the raw query` — raw
    `ad_network=5450213213286189855&ad_unit=1234567890&custom_data=<uuid>&reward_amount=25&reward_item=Coin%20%C3%B6d%C3%BCl&timestamp=1764763200000&transaction_id=tx-1&user_id=<uuid>&signature=<sig>&key_id=3335741209`
    → `message` equals `decodeURIComponent` of the raw text before `&signature=` (Tink parity).
  - `accepts a valid signature`; `rejects a tampered message`; `rejects a signature from another key`;
    `returns false for a garbage signature without throwing`.
  - `returns null when signature, key_id or custom_data is missing`.
  - Keys: `caches keys and refetches an unknown key at most once a minute` (`vi.stubGlobal("fetch")`,
    fake timers: second unknown lookup inside 60 s makes no fetch); `returns null when the fetch fails`.
- [ ] **Step 2:** `pnpm --filter @mentor/api exec vitest run src/modules/ads/domain/admob-ssv.spec.ts
  src/modules/ads/infrastructure/admob-ssv-keys.spec.ts` → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** PASS.
- [ ] **Step 5: Commit** `feat(ads): admob ssv signature verification`.

---

### Task 6: SSV endpoint, session read, e2e, API docs

**Files:**
- Create: `apps/api/src/modules/ads/application/admob-ssv.service.ts`
- Modify: `apps/api/src/modules/ads/infrastructure/ad-reward-session.repository.ts` (new `markRewarded`)
- Modify: `apps/api/src/modules/ads/application/ads.service.ts` (new `getRewardSession`)
- Modify: `apps/api/src/modules/ads/presentation/ads.controller.ts`, `ads.module.ts`
- Create: `apps/api/test/ads-admob-ssv.e2e-spec.ts`
- Docs: `docs/features/ads.md`, `docs/features/economy.md`, `docs/core/integrations.md`,
  `docs/core/security-release-checklist.md:52`

**Interfaces:**
- Consumes: Task 5 (`parseAdmobSsv`, `verifyAdmobSignature`, `AdmobSsvKeys`); economy
  `settleCoinGrantInServiceTx` / `releaseCoinGrantInServiceTx` with the same options
  `completeRewardSession` uses today.
- Produces:
  - `AdRewardSessionRepository.markRewarded(id: string, providerTransactionId: string, tx: DatabaseTx): Promise<boolean>`
    — `CREATED → REWARDED`, sets `rewardedAt`, `providerTransactionId`, `updatedAt`; `true` if a row changed.
  - `AdmobSsvService.settle(rawQuery: string): Promise<"SETTLED" | "ALREADY_SETTLED">`; every refusal
    throws `DomainError(ErrorCode.ADS_SSV_REJECTED, HttpStatus.BAD_REQUEST)` and logs one `reason`
    (`MALFORMED | UNKNOWN_KEY | BAD_SIGNATURE | UNIT_NOT_ALLOWED | SESSION_NOT_FOUND | NOT_SSV |
    SESSION_NOT_OPEN | SESSION_EXPIRED | TRANSACTION_MISMATCH`), never in the response body.
  - `AdsService.getRewardSession(id: string, userId: string): Promise<AdRewardSessionStatusView>` —
    `balance` = `economy.getAdminBalance(userId).coinConfirmed` when `REWARDED`, else `null`; not owned → 404.
  - Routes: `GET /v1/ads/admob/ssv` (`@Public()`, throttle 120/min, reads the raw query from
    `req.originalUrl` after the first `?`, replies `200 { ok: true }`);
    `GET /v1/ads/reward-sessions/:id` (auth, uuid param, throttle 60/min).

`settle` order: parse (→ MALFORMED; `custom_data` and `user_id` must be uuids) → key (→ UNKNOWN_KEY) →
signature (→ BAD_SIGNATURE) → `ad_unit` in the env allow-list (→ UNIT_NOT_ALLOWED; empty list refuses
all) → in one service transaction: user lock, `findOwned(customData, userId)` (→ SESSION_NOT_FOUND),
`proofType === "SSV"` (→ NOT_SSV), `REWARDED` with the same transaction id → `ALREADY_SETTLED`, with
another → TRANSACTION_MISMATCH, status not `CREATED` → SESSION_NOT_OPEN, expired → release + `EXPIRED`
then SESSION_EXPIRED, else settle + `markRewarded`. The transaction **returns** its outcome and the
service throws after commit, so the expiry release is not rolled back. Ads flags are not re-checked at
callback time (the student already watched); the env allow-list is the hard stop.

- [ ] **Step 1: Failing e2e** `ads-admob-ssv.e2e-spec.ts` (Postgres; `AdmobSsvKeys` overridden with a
  fake holding a generated P-256 key; env `ADMOB_REWARDED_AD_UNIT_IDS=1234567890`; config overrides turn
  on the ads/rewarded/placement flags with rollout 100 and `require_active_day` false unless a test says
  otherwise; requests send `x-client-platform: mobile`; callbacks are signed raw URLs):
  - `settles a mobile session once from a signed callback` — offer `verification: "SSV"`; create with
    `platform: "ANDROID"`; callback → 200; session `REWARDED`; exactly one ledger row
    `ref_type = 'ad_reward'`, amount 25; reservation `SETTLED`; `GET reward-sessions/:id` → `balance` +25.
  - `replayed callback returns 200 without a second grant`.
  - `percent-encoded reward_item in the raw query still verifies`.
  - `rejects bad signature, foreign ad unit, other user's session and unknown session` — each 400, no ledger row.
  - `refuses callbacks for closed and expired sessions` — close then callback → 400, reservation
    `RELEASED`; session past `expires_at` then callback → 400, status `EXPIRED`, reservation `RELEASED`.
  - `complete endpoint refuses an SSV session`.
  - `second create while one is open is ACTIVE_SESSION_EXISTS` — 422 `ADS_NOT_ELIGIBLE`, one reservation.
  - `four rewarded per Istanbul day shared across platforms` — 2 ANDROID + 2 IOS settled → offer
    `DAILY_LIMIT_REACHED`, 5th create 422 `ADS_NOT_ELIGIBLE`.
  - `tester skips rollout 0` — rollout 0, tester id listed → `ELIGIBLE`; another Free user →
    `ROLLOUT_EXCLUDED`.
  - `study gate` — `require_active_day` true: `STUDY_REQUIRED` before, `ELIGIBLE` after the user completes
    a focus session (reuse the session-completion helper the economy quest e2e uses).
- [ ] **Step 2:** `pnpm --filter @mentor/api exec vitest run test/ads-admob-ssv.e2e-spec.ts` → FAIL.
- [ ] **Step 3:** Implement the repository method, service, routes; register `AdmobSsvService` and
  `AdmobSsvKeys` in `AdsModule`.
- [ ] **Step 4:** e2e PASS; then `pnpm --filter @mentor/api test` and `pnpm --filter @mentor/api lint` PASS.
- [ ] **Step 5: Docs.** `ads.md`: mobile client, AdMob provider, SSV flow + endpoint, session read,
  verification mode, study gate, testers, coach ad-free, new defaults. `economy.md`: ad Coin row (25 × 4
  per Istanbul day) and "outside the global cap". `integrations.md`: AdMob section (app ids, unit envs,
  SSV URL `https://api.puhukoc.com/v1/ads/admob/ssv`, `ADMOB_REWARDED_AD_UNIT_IDS`, test devices).
  `security-release-checklist.md:52`: rewarded open in production on mobile only, via verified SSV.
- [ ] **Step 6: Commit** `feat(ads): admob ssv callback settles rewarded coin`.

---

### Task 7: Mobile ads libs + rewarded hook

**Files:**
- Create: `apps/mobile/src/lib/ads-api.ts`
- Create: `apps/mobile/src/lib/rewarded-ad.ts` (+ `rewarded-ad.spec.ts`) — pure, no React Native imports
- Create: `apps/mobile/src/lib/ad-units.ts` (+ `ad-units.spec.ts`) — pure
- Create: `apps/mobile/src/lib/mobile-ads.ts`, `apps/mobile/src/lib/use-rewarded-ad.ts`

**Interfaces:**
```ts
// ads-api.ts (http pattern of lib/plan-previews-api.ts)
fetchAdPlacement(id: AdPlacementId, params: Record<string, string>): Promise<AdPlacementView>
fetchRewardOffer(): Promise<AdRewardOfferView>                       // dashboard.rewarded.coin
createRewardSession(idempotencyKey: string): Promise<AdRewardSessionView> // platform from Platform.OS
fetchRewardSession(id: string): Promise<AdRewardSessionStatusView>
closeRewardSession(id: string): Promise<AdRewardSessionView>
completeRewardSession(id: string): Promise<AdRewardCompletionView>   // CLIENT_EVENT only

// rewarded-ad.ts
export type RewardedRow =
  | { kind: "hidden" } | { kind: "ready"; rewardCoin: number; remaining: number }
  | { kind: "study" } | { kind: "done" } | { kind: "pending" };
export function rewardedRow(offer: AdRewardOfferView | undefined): RewardedRow;
export function showShortfallAd(offer: AdRewardOfferView | undefined, balance: number, price: number): boolean;
export function nextAfterClose(earned: boolean, verification: AdRewardVerification): "poll" | "complete" | "close";
export function rewardedErrorKey(reason: string | undefined): "pending" | "limit" | "not_ready";
export function adAudienceConfig(t: AdAudienceTreatment): { maxAdContentRating: "G" | "PG"; ageTreatment: boolean };
export const REWARD_POLL = { intervalMs: 2000, timeoutMs: 20_000 } as const;

// ad-units.ts
export type AdSlot = "rewarded" | "article_end" | "knowledge_index" | "question_end" | "announcement_end" | "community_overview";
export function resolveAdUnitId(slot: AdSlot, os: "ios" | "android", appEnv: string,
  units: Partial<Record<string, string>>, testIds: { banner: string; rewarded: string }): string | null;

// mobile-ads.ts (RN)
export function ensureMobileAds(treatment: AdAudienceTreatment): Promise<void>; // init once, then request config
export function adUnitId(slot: AdSlot): string | null;  // Constants extra + Platform.OS + TestIds

// use-rewarded-ad.ts (RN)
export function useRewardedAd(opts?: { onRewarded?: () => void }): {
  offer: AdRewardOfferView | undefined; row: RewardedRow; busy: boolean; watch: () => Promise<void>;
};
```
- `rewardedRow`: `ELIGIBLE` → ready, `STUDY_REQUIRED` → study, `DAILY_LIMIT_REACHED` → done,
  `ACTIVE_SESSION_EXISTS` → pending, anything else or `undefined` → hidden (§3; `COOLDOWN_ACTIVE` hidden,
  cooldown is 0).
- `nextAfterClose`: not earned → `close`; earned + SSV → `poll`; earned + CLIENT_EVENT → `complete`.
- `rewardedErrorKey`: `ACTIVE_SESSION_EXISTS` → pending, `DAILY_LIMIT_REACHED` → limit, else not_ready.
- `adAudienceConfig`: CHILD → G + true; TEEN → PG + true; NONE → PG + false. `ensureMobileAds` maps
  `ageTreatment` to the setter Task 1 recorded.
- `resolveAdUnitId`: `appEnv === "production"` → `units[`${slot}_${os}`] ?? null`; else
  `testIds.rewarded` for `rewarded`, `testIds.banner` for every other slot.
- Hook: query key `["ads", "reward-offer"]` (shared by every caller), `staleTime` 30 s. `watch()` returns
  at once when a module-level `watching` flag is set (one ad at a time across entry points); creates the
  session with `newRequestId()` as Idempotency-Key; `ensureMobileAds(offer.audienceTreatment)`; loads a
  `RewardedAd` for `adUnitId("rewarded")` with `requestNonPersonalizedAdsOnly: true` and
  `serverSideVerificationOptions: { userId: <signed-in user id from useAuth()>, customData: session.id }`;
  shows on `LOADED`; tracks `EARNED_REWARD`; on `CLOSED` follows `nextAfterClose`; `ERROR` before earn →
  close session + `not_ready` toast. Poll `fetchRewardSession` every `REWARD_POLL.intervalMs` until
  `REWARDED` (toast `rewarded_toast`, invalidate `["ads"]` and `["economy"]`, call `onRewarded`) or
  `timeoutMs` (toast `pending`). Create errors map through `rewardedErrorKey` and refetch the offer.

- [ ] **Step 1: Failing specs** `rewarded-ad.spec.ts` (node:test + assert): every row mapping above incl.
  `undefined` → hidden and `ACTIVE_SESSION_EXISTS` → pending; `showShortfallAd` true only when
  `balance < price` and reason `ELIGIBLE` (80/200 ELIGIBLE → true; 210/200 → false; 80/200
  STUDY_REQUIRED → false); all `nextAfterClose` cases; `rewardedErrorKey` cases; `adAudienceConfig`
  three treatments. `ad-units.spec.ts`: production with ids → id; production missing → `null`;
  development → test ids by kind.
- [ ] **Step 2:** `pnpm --filter @mentor/mobile test` → FAIL.
- [ ] **Step 3:** Implement the five files.
- [ ] **Step 4:** `pnpm --filter @mentor/mobile test`, `typecheck`, `lint` → PASS.
- [ ] **Step 5: Commit** `feat(mobile): rewarded ad libs and hook`.

---

### Task 8: Rewarded entry points — Görevler row + shortfall buttons

**Files:**
- Create: `apps/mobile/src/components/ads/rewarded-quest-row.tsx`, `apps/mobile/src/components/ads/watch-ad-button.tsx`
- Modify: `components/panel/quests-sheet.tsx` (daily section; remove the "web-only" comment),
  `components/plan/puhu/plan-puhu-coin-sheet.tsx`, `components/recap/recap-access-card.tsx`,
  `components/notebooks/notebook-capacity.tsx`, `components/panel/streak-rescue-sheet.tsx`
- Modify: `apps/mobile/src/i18n/tr.ts`, `en.ts` (new `ads` namespace)

**Interfaces:**
- Consumes: `useRewardedAd`, `rewardedRow`, `showShortfallAd` (Task 7).
- Produces: `<RewardedQuestRow onStartSession={() => void} />`;
  `<WatchAdButton balance={number} price={number} onRewarded={() => void} />` (renders `null` unless
  `showShortfallAd`).

Placement: `RewardedQuestRow` is the last row of the quests sheet's daily section; "Oturuma başla" uses the
same navigation the focus-session quest row uses. `WatchAdButton` sits directly under the Coin row/bar in
each of the four files and only where that file already knows the student is short (`short` state /
INSUFFICIENT_COIN); otherwise the existing "Coin nasıl birikir" link stays. `onRewarded` refetches that
sheet's own access query.

Copy (`ads` namespace, `{x}` interpolation):

| Key | TR | EN |
|---|---|---|
| `quest_title` | Kısa bir reklam izle | Watch a short ad |
| `quest_reward` | +{coin} Coin | +{coin} Coin |
| `quest_remaining` | Bugün {count} hakkın var | {count} left today |
| `quest_study` | Bir oturum bitir, reklam hakların açılsın! | Finish a session to unlock today's ads! |
| `quest_study_cta` | Oturuma başla | Start a session |
| `quest_done` | Bugünkü reklam hakların bitti, yarın yenileri gelir! | That's today's ads, more tomorrow! |
| `watching` | Coin geliyor… | Coin on the way… |
| `pending` | Coin doğrulanıyor, birkaç dakika içinde hesabına geçer. | Verifying your Coin, it lands in a few minutes. |
| `rewarded_toast` | {coin} Coin hesabına geçti! | {coin} Coin added! |
| `not_completed` | Reklam tamamlanmadı, Coin eklenmedi. | The ad didn't finish, no Coin this time. |
| `not_ready` | Reklam şu an hazır değil, biraz sonra tekrar dene. | No ad ready right now, try again soon. |
| `limit` | Bugünkü reklam hakların bitti. | No more ads today. |
| `watch_button` | Reklam izle · +{coin} Coin | Watch an ad · +{coin} Coin |
| `watch_button_hint` | bugün {count} hak | {count} left today |
| `label` | Reklam | Ad |

- [ ] **Step 1:** Add the i18n keys (TR + EN); `pnpm --filter @mentor/mobile test` (i18n parity spec) PASS.
- [ ] **Step 2:** Build both components and wire the five files.
- [ ] **Step 3:** `typecheck` + `lint` PASS.
- [ ] **Step 4:** Android emulator (dev build, test ads, local API in CLIENT_EVENT mode with the rewarded
  flags on and rollout 100): not studied → study row; finish a session → ready row; watch to the end →
  toast + row "3"; close early → `not_completed`, still 4 − watched; 80 Coin on Puhu'yla planla →
  button under the Coin row; Premium account → no row, no button. Screenshot each.
- [ ] **Step 5: Commit** `feat(mobile): rewarded ad row and shortfall buttons`.

---

### Task 9: Banners + paywall "Reklamsız" row

**Files:**
- Create: `apps/mobile/src/components/ads/ad-banner.tsx`; add `bannerParams` to `apps/mobile/src/lib/ad-units.ts` (+ spec)
- Modify: `components/knowledge/article-reader.tsx` (before `RelatedPostsCard`, ~:189),
  `components/knowledge/knowledge-hub.tsx` (end of the list, ~:186), `app/(app)/community-thread.tsx`
  (after the answers; hidden while the reply composer is open), `components/community/community-hub-view.tsx` (last)
- Modify: `apps/mobile/src/lib/paywall.ts` (+ `paywall.spec.ts`), `src/i18n/premium-tr.ts`, `premium-en.ts`

**Interfaces:**
```ts
// ad-units.ts
export type BannerContext =
  | { placement: "knowledge.article.end"; contentSlug?: string }
  | { placement: "knowledge.index"; family?: string; category?: string; page?: number }
  | { placement: "community.question.end"; questionId?: string; contentRevision?: string }
  | { placement: "community.announcement.end"; threadId?: string; contentRevision?: string }
  | { placement: "community.overview"; contentRevision?: string };
export function bannerParams(ctx: BannerContext): Record<string, string> | null; // null = not ready
// ad-banner.tsx
export function AdBanner(props: { context: BannerContext; slot: AdSlot; hidden?: boolean }): JSX.Element | null;
```
- `bannerParams` returns `null` when a required field is missing (`contentSlug`; `questionId` +
  `contentRevision`; `threadId` + `contentRevision`; `contentRevision` for overview); `knowledge.index`
  sends whatever list context the web sends for the same list (check the web caller) and is never `null`.
  Param names match the web's query for each placement.
- `AdBanner`: no request while `bannerParams` is `null` or `hidden`; query `["ads", "placement", ...]`;
  renders the `label` text + `BannerAd` (`MEDIUM_RECTANGLE`, `requestNonPersonalizedAdsOnly: true`,
  `adUnitId(slot)`) only when `enabled` and the unit id is non-null; calls `ensureMobileAds(view.audienceTreatment)`
  first; collapses to `null` on `onAdFailedToLoad`.
- Community question/announcement revision: `questionQuery.data?.pageContext.adContentRevision` and the
  thread's `adContext` (`packages/types/src/forum.ts:306/552`); Keşfet: `ForumHubView.adContext` (`:481`).
  **Keşfet goes last:** if the mobile hub does not render the snapshot the server compares (rooms, buddy
  safety) the placement stays `CONTEXT_UNVERIFIED` — then leave it out and report it, never loosen the server.
- Paywall: `PaywallBenefit` gains `"adfree"`, `DEFAULT_ROWS` = `["coach", "notebook", "analysis", "plan",
  "adfree"]`, file comment no longer says the app shows no ads; i18n `benefit_adfree` copied from the web
  (`apps/web/messages/*.json` `benefit_adfree_title`).

- [ ] **Step 1: Failing specs:** `bannerParams` — article without slug → `null`; question with id but no
  revision → `null`; question with both → `{ questionId, contentRevision }`; overview without revision →
  `null`. `paywall.spec.ts` — default rows end with `adfree`; a highlighted feature still comes first.
- [ ] **Step 2:** `pnpm --filter @mentor/mobile test` → FAIL.
- [ ] **Step 3:** Implement `bannerParams`, `AdBanner`, the four placements, the paywall row.
- [ ] **Step 4:** `test`, `typecheck`, `lint` PASS.
- [ ] **Step 5:** Android emulator (local API with `ADS_LOCAL_TEST_ENABLED=true`, which opens the display
  flags and assumes TR locally; Free account): article end, blog list, approved question, announcement → one test banner each; open the
  reply composer → banner gone; Premium → none; no-fill (airplane mode) → no empty box. Screenshots.
- [ ] **Step 6: Commit** `feat(mobile): admob banners on blog and community, ad-free paywall row`.

---

### Task 10: Release docs + device QA

**Files:**
- Modify: `sinav-kocluk-roadmap.md:14`, `:452` (new decision, date 2026-12-03)
- Create: `docs/plans/2026-12-03-ads-update-store-declarations.md` (App Store privacy, Play "Contains ads:
  Yes", Data safety, target audience 13+, AdMob app-ads.txt, KVKK note for legal) — next to
  `2026-12-01-app-review-prep.md`, which stays "no ads"; it also lists the EAS env names the
  `production` and `development-store` profiles need (`ADMOB_APP_ID_IOS/ANDROID`,
  `EXPO_PUBLIC_ADMOB_<SLOT>_<OS>`); values live in EAS env, never in the repo

- [ ] **Step 1:** Write the roadmap lines and the store-declarations doc from design §4–§5.
- [ ] **Step 2: Device QA** on the Android emulator (and the owner's iPhone dev build if available), test
  ads only: earn, early close, no fill, 4/day limit, study gate, Premium sees nothing, LGS account → G cap
  in the request configuration log, each banner screen and its collapse. Record pass/fail in the PR body.
- [ ] **Step 3:** Full checks: `pnpm typecheck`, `pnpm lint`, `pnpm --filter @mentor/api test`,
  `pnpm --filter @mentor/mobile test`, `pnpm --filter @mentor/web test`.
- [ ] **Step 4: Commit** `docs: mobile ads release notes and store declarations`.

Production tester round trip (design §4 step 5) and launch (step 6) happen after the store update is live;
they are owner steps with flags and envs, not code tasks.
