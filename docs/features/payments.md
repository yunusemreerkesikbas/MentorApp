# Payments & Subscriptions (`modules/payments` · W4)

> Subscriptions, `EntitlementService` + `PremiumGuard`, serialized paid/trial checkout reservations,
> phone-optional / phone-verified carded trials, `PremiumPaywallModal`, purchase channels, and
> append-only transaction ledger.

---

## 1. Overview & Architecture

`PaymentsModule` owns subscription billing and the global Premium entitlement check (`PremiumGuard` /
`EntitlementService`).

- **State Machine:** `INCOMPLETE` (pending hosted checkout) → `TRIALING` (one carded trial per account/phone) → `ACTIVE` → `PAST_DUE` (access continues for `GRACE_PERIOD_DAYS = 3`) → `CANCELED` (renewal stopped; access continues until `currentPeriodEnd`) → `EXPIRED` (via `subscription_canceled` webhook or the daily `03:30` UTC `expire-subscriptions` cron sweeper).
- **Special Entitlement Paths:**
  - **`STAFF` Role:** Always returns `isPremium: true` (`reason: 'STAFF'`) without creating a `subscriptions` row, keeping financial metrics and trial-once history clean.
  - **Coach-Sponsored Seat (`provider = 'SPONSOR'`, `plan_id = 'coach-seat'`):** Grants `ACTIVE` Premium to a seated student (`priceMinor = 0`, no ledger entry, never consumes the student's own carded trial). Gated by `mentorship.seats.sponsorship_enabled` (`false` until SMS OTP is live).
- **Serialized Checkout Reservations & Phone-Optional Trials (`0120`, `0122`, `0126`):**
  - Paid and trial checkouts lock the `ACTIVE` Identity account, persist the `INCOMPLETE` subscription + promotion reservation + optional phone fingerprint claim *before* provider HTTP, and expose `pendingCheckoutUrl` on `GET /v1/subscription` for safe resumption.
  - `payments.trial.phone_verification_required` (`default: false`) controls whether carded trials require a verified phone or run in account-only mode.
- **Audience × Channel Flags (`APP-096`):**
  - Student: `payments.web.enabled` (`true`), `payments.mobile.enabled`.
  - Coach (`seat_count > 0` plans `coach-plus-5/10/20`): `mentorship.seats.billing_enabled`, `mentorship.seats.mobile_billing_enabled`.
  - Shared: `payments.web.redirect_to_mobile` (renders App Store / Google Play `StoreButtons` when web checkout is off and mobile is on).
- **App Store / Google Play through RevenueCat (`APP-142` Faz 5):**
  - The app sells only on `/premium` (`react-native-purchases`), only while the plan's audience has its mobile switch on (`PlanDto.storePurchaseEnabled`, independent of `PAYMENTS_PROVIDER`) and the build carries `EXPO_PUBLIC_REVENUECAT_IOS_KEY` / `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY`. Coach seat plans have no in-app purchase yet. Products are named by convention: `premium-monthly` ↔ `premium_monthly` (`PlanDto.storeProductId`; a Play `product:base-plan` id keeps the product part).
  - The RevenueCat app user id is our `users.id`: the app calls `Purchases.logIn(user.id)` before every purchase or restore, so a sign-out and another sign-in on the same phone never buys for the previous account.
  - Premium stays the backend's decision. Every webhook and every `POST /v1/subscription/store/sync` (the app calls it after a purchase or a restore) re-reads `GET /v1/subscribers/{id}` and applies that snapshot under the account lock, so replays, out-of-order events and `TRANSFER`s (a restore moving a purchase between accounts) converge on the same row. The row is `provider = APP_STORE | PLAY_STORE`, `providerRef = revenuecat:{userId}`, and follows the same state machine (`unsubscribe` → `CANCELED`, billing issue → `PAST_DUE`, refund or end of period → `EXPIRED`).
  - Webhook idempotency: `payment_webhook_events (provider = REVENUECAT, event_id)`; ledger rows carry `providerEventId = revenuecat:{event.id}`. Charges (`INITIAL_PURCHASE`, `RENEWAL`, `NON_RENEWING_PURCHASE`) book `RENEWAL` (or `TRIAL_START` at 0); a `CANCELLATION` with `cancel_reason = CUSTOMER_SUPPORT` books the `REFUND`. No e-Arşiv invoice: the store is the merchant of record.
  - Sandbox purchases (App Review, TestFlight, Play license testers) open Premium in every environment, production included: App Review buys in the sandbox against the production server. A `SANDBOX` webhook updates the row but writes no `payment_transactions` row and no first-payment reward. Sandbox subscriptions end on their own within days.
  - A store subscription is cancelled and refunded in the store: `POST /v1/subscription/cancel` and the admin refund answer `409 PAYMENT_STORE_MANAGED`, and `/abonelik` swaps the cancel button for a link to the store's subscription settings. A store purchase over an open web row keeps the web row and logs a warning (the app never sells over a web subscription or a pending web checkout); one over a coach seat retires the seat.
- **Paywall & Identity UX (`PremiumPaywallModal`, `PremiumIdentityMark`):**
  - Scoped `.premium-paywall-theme` with asymmetric open/close motion (`250ms` → `150ms`), zero-CLS `PaywallCheckoutSkeleton`, aurora `PREMİUM` pill, 4 live benefit rows (`coach` Puhu chat, `daily`, `analysis`, `plan` — dynamically lifting the triggered feature to row 1), per-month price breakdown + `%N tasarruf` badge, accordion coupon input, and live CTA (focuses consent checkbox if unchecked).
  - Premium users display Puhu's night-blue hero domino mask (`PremiumIdentityMark`) next to their name.

---

## 2. API Surface

| Endpoint | Purpose |
|---|---|
| `GET /v1/plans` | Public active student & coach plans with channel flags (`purchaseEnabled`, `redirectToMobile`, `storePurchaseEnabled`) and `storeProductId` |
| `GET /v1/subscription` | Current entitlement, `features` policy map, `discount`, `trialEligibility`, and `pendingCheckoutUrl` |
| `POST /v1/subscription/offers` | Resolve automatic or coded (`{ code? }`) promotion discounts (`422` on invalid coupon) |
| `POST /v1/subscription/checkout` | Start or resume checkout (`{ planId, code?, useTrial? }`) |
| `POST /v1/subscription/cancel` | Cancel confirmed pending checkout or stop auto-renewal at period end |
| `POST /v1/subscription/store/sync` | Re-read the caller's App Store / Google Play purchase from RevenueCat and answer with the updated view (after a purchase or a restore) |
| `POST /v1/webhooks/payments` | Raw-body signature-verified provider webhook (`idempotent`) |
| `POST /v1/webhooks/revenuecat` | RevenueCat webhook, `Authorization` = `REVENUECAT_WEBHOOK_AUTH` (`401` otherwise, `503` while unset); idempotent per `event.id` |
| `POST /v1/internal/cron/expire-subscriptions` | Daily `03:30` UTC sweeper retiring naturally ended subscriptions (`SUBSCRIPTION_EXPIRED`) |

---

## 3. Geliştirmeler (Condensed Milestone Timeline)

- **2027-01-01 · Free trial on iOS only for eligible buyers.** The App Store lists the introductory offer for everyone, also for someone who already used it and would pay at once. `loadStorePackages` now asks RevenueCat and drops the trial unless the buyer is confirmed eligible; a failed check shows the plain price. Google Play already filters its offers. See `confirmedTrialsOnly` in `store-purchase-view.ts`.

- **2026-12-15 · Mobile settings.** The Premium link now shows the star directly on the card in `components/settings/premium-card.tsx`. Tap the row as before. Store availability and subscription visibility are unchanged.

- **2026-12-13 | Student Premium copy.** Open Premium from web or mobile to see the same five default benefits as the welcome email. The web landing page reuses the paywall labels and also describes the weekly story. Chat has a usage cap, and Premium notebooks still have a maximum page count per notebook. Update the TR/EN catalogs together and verify them with `apps/web/src/lib/paywall-benefits.spec.ts`. The display order lives in `packages/core/src/premium-benefits.ts`.

- **2026-12-11 Mobile UI and web parity.** Open Settings → Premium to see the plan and the applicable status chip. Manage Subscription opens the native store, then syncs in the background without holding the card in a waiting state. The deadline uses wall-clock time, and only a focused Premium page dismisses when a change is received. See `premium.tsx` and `store-confirmation.ts`.

- **2026-12-06 · APP-142 sandbox purchases count in production.** App Review buys the subscription in the
  sandbox against the production API, which used to ignore it, so Premium never opened (a 2.1 rejection).
  A sandbox purchase now opens Premium everywhere. Its webhook books no charge and pays no invite reward.
  `REVENUECAT_ACCEPT_SANDBOX` is gone; remove it from Render if it is set. To check, buy Premium on a
  TestFlight build against production: Premium opens and `payment_transactions` gets no row. See
  `domain/store-subscription.ts` (`resolveStoreSnapshot`) and `store-subscriptions.service.ts` (`recordLedger`).

- **2026-12-03 · APP-142 mobile Premium loading recovery.** If the subscription or plan request fails
  before it has data, open Premium and tap **Try again** to retry the unavailable request. A failed
  background refresh keeps the last loaded data. See `apps/mobile/src/app/(app)/premium.tsx` and
  `apps/mobile/src/lib/premium.ts`.

- **2026-12-03 · APP-142 store subscriptions and account erasure.** `DELETE /v1/account` proceeds when
  App Store or Google Play owns renewal. Members manage renewal in the store. Web billing cancellation
  still precedes erasure and genuine cancellation failures stop it. The standalone subscription cancellation
  and admin refund endpoints still return `PAYMENT_STORE_MANAGED` for store purchases.
  See `apps/api/src/modules/account/application/account-erasure.service.ts`.

- **2026-11-23 — App Store / Google Play via RevenueCat (`APP-142` Faz 5):** `POST /v1/webhooks/revenuecat` + `POST /v1/subscription/store/sync` (snapshot re-read under the account lock), `APP_STORE` / `PLAY_STORE` rows, `PAYMENT_STORE_MANAGED`, sandbox lock, mobile `/premium` purchase + restore, `/abonelik` store-managed state. Unverified on a device until the store, RevenueCat and Expo accounts exist (see `docs/standards/mobile.md` § Store release).
- **2026-10-25..11-04 — Puhu Hero Mask (`PremiumIdentityMark`), Zero-CLS Paywall Polish & `INVITED` Promotion Seam:** Replaced the crown icon with Puhu's night-blue domino mask (`0140`/DESIGN §7), added `PaywallCheckoutSkeleton` and open/close choreography to `PremiumPaywallModal`, updated paywall copy to name **Puhu** (`yapay zekâ`), and wired `InviteSignalRegistry` + `findInviteOffer` / `previewInviteOffer` for friend-invite discounts.
- **2026-10-02..15 — Serialized Checkout Reservations, Automatic Web Trials & Phone-Optional Trial Switch (`0120–0126`):** Serialized paid/trial reservations under account locks, removed the manual trial/paid toggle (eligible accounts automatically start with the 7-day trial), aligned paywall benefit rows with live web features, and added `payments.trial.phone_verification_required`.
- **2026-09-01..27 — Natural-Expiry Cron Sweeper, Purchase Channel Flags & Coach Seat Plans (`APP-096`):** Added `/v1/internal/cron/expire-subscriptions` (`hasRunOut` vs. `hasLostAccess`), student/coach web-to-store channel flags, `PaymentRefunded.sourcePaymentId` job integration, and `coach-plus-5/10/20` seat plans.
- **2026-07-15..08-30 — W4 Foundation, Paywall Visual Parity & Promotions Wiring (`0015`, `0040`, `WP-I`):** Shipped `PaymentsPort` (`fake`/`iyzico`), `EntitlementService` + `PremiumGuard`, `INCOMPLETE` verification gate, provider refund + `payments.payment.refunded` event, `/abonelik` + `/abonelik/sonuc` overlay, and `PromotionsModule` checkout/webhook pricing integration.

### 2026-12-08 · Mobile prelaunch hardening

Mobile Premium uses an account-specific subscription query. Store actions trigger bounded confirmation polling with one request in flight. StoreSubscriptionsService shares simultaneous sync calls for the same account on one API instance.
