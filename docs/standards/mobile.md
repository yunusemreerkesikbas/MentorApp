# Mobile Standards (Expo / React Native — Phase 2)

> **Status:** Phase 2.0–2.6 active (`apps/mobile`).
> Canonical context: [`../../AGENTS.md`](../../AGENTS.md) · Reference skills: `mobile-design`, `appllama-app-design-skill`, `senior-architect`.

## Architecture
- [x] **Expo Router (file-based).** ⚠️ **Do NOT use API routes** (`+api.ts`) — single API = NestJS `/v1` (§8). A second
  backend breaks the single-API decision.
- [x] Data from the **single API**: `@mentor/api-client`. Types & validation: `@mentor/types` +
  `@mentor/validation` + pure presentation/navigation helpers in `@mentor/core` (shared with web).
- [x] **No business logic/calculations on mobile** (§principles) — backend computes, mobile shapes/displays.
  **User-facing messages come localized from the backend** and are shown directly (same contract as web).
- [x] Design: an **RN adaptation** of `@mentor/ui/tokens` (same color/spacing/radius/ledge/typography source; no magic numbers).

## Platform & UX
- [x] Respect platform conventions (iOS/Android navigation, one-way door `router.replace` on auth/onboarding, safe-area).
- [x] Touch targets ≥44px (`touchTargets.min = 44`); gestures/animations native-feeling (Reanimated); haptics in moderation (`src/lib/haptics.ts`).
- [x] Long lists virtualized (FlashList/FlatList); heavy work off the main thread.
- [x] **Latency tolerance:** TanStack Query v5 with `AppState` focus revalidation + offline banner and cached query fallback.

## Versioning & release
- [x] Mobile **can't be force-updated** → API `/v1` must be backward-compatible; the client tolerates old versions.
  For the rare break that cannot be avoided, the update screen sends old builds to the store (see Store release,
  "Retiring old builds"). It is not a reason to break `/v1`.
- [ ] Native push in Phase 2 (web bridges with web-push + email). Fast patches via OTA/EAS Update (wired
  2026-12-06, see Store release); store release for native changes.
- [x] Build/release via **EAS** (`apps/mobile/eas.json`); pipeline with `expo-cicd-workflows`.

## Store release
- **Profiles (`eas.json`).** `development` builds the dev client as an internal APK. `preview` builds an internal
  APK against staging. `production` builds an AAB and the App Store build with `autoIncrement`. Each profile
  pulls the EAS environment of the same name (`development`, `preview`, `production`). `appVersionSource:
  remote` keeps build numbers on EAS; `version` in `app.config.ts` is the marketing version.
  `submit.production` only targets Play's internal track as a draft, and holds no credentials.
  `development-store` is the dev client under the store bundle id (`com.puhukoc.app`): App Store sandbox and
  Play test purchases only work for the id that owns the products, so IAP QA runs on this profile.
- **EAS environment variables** (set on expo.dev, never in the repo): `EXPO_PUBLIC_API_URL`,
  `EXPO_PUBLIC_REVENUECAT_IOS_KEY`, `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY` (public SDK
  keys) and `GOOGLE_SERVICES_JSON` (a file variable; `app.config.ts` also reads a local `./google-services.json`).
  Crash reporting adds `EXPO_PUBLIC_SENTRY_DSN` (blank keeps it off) and, in `production` only, `SENTRY_ORG`,
  `SENTRY_PROJECT` and the secret `SENTRY_AUTH_TOKEN` for the source-map upload. A variable the app config or JS
  reads must not have `secret` visibility: `eas update` evaluates the config locally and cannot read secrets.
- **OTA updates (`expo-updates`, 2026-12-06).** `runtimeVersion: { policy: "fingerprint" }`: an update reaches
  only builds with the same native layer, so publishing after a native change reaches nobody instead of
  crashing old binaries. `fingerprint.config.js` skips the JS-only `extra` section, so an env change (API URL,
  ad units) does not cut installed apps off. Publish with `pnpm --filter @mentor/mobile update:preview` or
  `update:production` plus `--message "…"` (`scripts/eas-update.mjs`): `eas update` ignores the build profiles'
  `env`, so the script sets the channel's `APP_ENV` and then uploads the update's source maps to Sentry when
  `SENTRY_AUTH_TOKEN` is set. The upload runs in the local shell, which never sees EAS variables: set
  `SENTRY_AUTH_TOKEN`, `SENTRY_ORG` and `SENTRY_PROJECT` there before publishing (a token without the other two
  stops the script before anything ships; no token publishes with a warning and unreadable OTA stack traces).
  If only the upload fails, retry it from `apps/mobile` (where `dist` is) with
  `SENTRY_URL=https://sentry.io/ npx sentry-expo-upload-sourcemaps dist` (or your own `SENTRY_URL`). Production publishes need the owner's OK. A release build applies a new update
  on the next cold start. Check a build's runtime with `npx expo-updates runtimeversion:resolve --platform <os>`.
- **Retiring old builds (2027-01-02).** The config values `mobile.min_build.ios` and `mobile.min_build.android` name the
  oldest store build still supported (0 = off). An older build shows the update screen: no way around it signed out,
  closable once per app start signed in. The numbers are EAS build numbers, separate per platform. In order:
  1. The screen reaches installed builds by OTA and applies on their next cold start, so publish it some days before it
     is needed. It only reaches builds with the same native layer: publish before a native change (App Check in the
     `production` profile is one), or from the commit before it.
  2. Ship the new build in both stores and wait until it is available to everyone, not to a part of a staged rollout.
  3. Admin → Ayarlar: set each number to the first build that must keep working. A running API picks it up at once.
  4. Undo: set it back to 0. A signed-out phone recovers on the next app start, or when the app comes back to the
     foreground at least 60 seconds after its last availability check (`staleTime`).

  Each step needs the owner's OK. A `preview` build that talks to the production API has its own, lower numbers, so it
  shows the screen too. Rule: `src/lib/app-update.ts`; screen: `src/components/update-app-screen.tsx`.
- **Crash reporting (`@sentry/react-native`, 2026-12-06).** Errors only, no performance traces, no default
  PII; the account id is the only user field (`src/lib/crash-reporting-options.ts`). No DSN or a development
  bundle keeps it off. `metro.config.js` adds Sentry debug ids, which tie every bundle (build or OTA) to its
  source map. The `development` and `preview` profiles set `SENTRY_DISABLE_AUTO_UPLOAD`; a `production` build
  without the three `SENTRY_*` variables fails at the upload step.
- **Build archive (`.easignore`, repo root).** It replaces `.gitignore` for EAS, so it repeats those rules, and it
  keeps `apps/web/public` because `art.ts` imports from it. On Windows, write a nested folder rule without a
  trailing slash (`apps/web/src`, not `apps/web/src/`); EAS skips the slashed form. Check the archive with
  `eas build:inspect --stage archive --output <dir>`.
- **Native projects are generated** (`expo prebuild`); `apps/mobile/android/` and `apps/mobile/ios/` are ignored.
  Prebuild rewrites the `android`/`ios` scripts in `package.json`; do not commit that change.
- **Icons** (`apps/mobile/assets/`) come from the owner-picked avatar
  `marketing/social/profile/puhukoc-avatar-source.png`: a 1024 px opaque `icon.png`; an `adaptive-icon.png`
  with the avatar at 660 px inside the safe zone, on `#2A4ECB` (the avatar's own blue); a 512 px
  `splash-icon.png` on the same blue; and a 96 px white-silhouette `notification-icon.png`. Native icons are
  the one place images are copied into the app (`art.ts` still serves all in-app art from `apps/web/public`).
- **Signing lives in EAS credentials** (`eas credentials`): the Android upload keystore, the iOS distribution
  certificate and provisioning profile, the APNs key and the FCM V1 service account key. `.gitignore`
  covers keystores, `*.p8`/`*.p12`, service-account JSON, `google-services.json` and `credentials.json`.
- **Local Android release on Windows** (`eas build --local` does not run on Windows): `APP_ENV=production npx
  expo prebuild -p android --no-install`, then `gradlew bundleRelease`. The result is signed with the debug key,
  so it is a smoke test only and never an upload. If Gradle stops at "Unable to establish loopback
  connection", set `JAVA_TOOL_OPTIONS=-Djdk.net.unixdomain.tmpdir=<a writable folder>`. From a deep
  worktree path (2026-11-23, `.claude/worktrees/...`) the native C++ setup of `react-native-screens` and
  `react-native-worklets` fails (`prefab_command.bat` does not start, most likely the Windows path limit):
  build from a short checkout path or on EAS.
- **EAS project:** `@yemredevs-team/puhukoc` (`owner` + `extra.eas.projectId` in `app.config.ts`, created
  2026-11-23; the id is public). `EXPO_PUBLIC_EAS_PROJECT_ID` still overrides it.
- **Access still missing (2026-11-23), and what each one blocks:**

  | Access | Blocks |
  |---|---|
  | App Store Connect app (`com.puhukoc.app`). Apple Developer (team `QPS4C2DR25`, Individual), the owner's iPhone, ad hoc signing and APNs key `48PB8JGKKA` on all three profiles are done (2026-11-25); the iOS preview build installs and opens | TestFlight builds, IAP products, sandbox testers, review |
  | Google Play Console app + service account + license testers | Internal testing track, Play Billing products and base plans, sandbox purchases, `eas submit` |
  | Nothing for Android push: Firebase project `puhukoc-d7fdc` (three Android packages), `GOOGLE_SERVICES_JSON` in all EAS environments and the FCM V1 key on all three profiles are done (2026-11-24). Delivery on a device (Android or iOS) is still unverified: the production API answers 404 on `POST /v1/notifications/mobile-push-tokens` until this branch's API is deployed | API deploy |
  | RevenueCat (project `Puhukoc`; entitlement `premium`, Play app and `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY` in EAS done 2026-11-23): App Store app + iOS key, Play service credentials, secret key on the API, offering `default` with `premium_monthly`, webhook to `/v1/webhooks/revenuecat` | Any real purchase, restore or server sync |
  | Apple Paid Apps Agreement, Google payments profile | Selling at all |

- **Going live, in order** (nothing done yet): set `REVENUECAT_*` on the API and deploy → products approved in both
  stores → `payments.mobile.enabled = true` → `payments.web.redirect_to_mobile` only if the web stops selling.

## Don't
- ❌ Expo Router API routes (backend) · ❌ copying types/schemas between web and mobile · ❌ off-DESIGN values ·
  ❌ synchronous heavy work · ❌ importing `@mentor/ui` root in RN (always import `@mentor/ui/tokens`).

## Design parity with the web
- [x] **The web at phone width is the reference** for every screen: same layout, colours, Nunito, Puhu art
  and copy. Diverge only where the platform demands it (bottom tab bar, bottom sheets instead of popovers,
  keyboard handling, 44dp touch targets).
- [x] **Art comes straight from `apps/web/public`** through `apps/mobile/src/lib/art.ts`; do not copy images
  into the mobile app. The one exception is art the web draws in the browser (SVG turbulence, blur, a variable
  font axis), which React Native cannot draw: a script bakes it into `apps/mobile/assets/`, see the notebook
  entry below. Icons are Solar via `@solar-icons/react-native` (same import paths as the web).
- [x] **Premium is sold only on `/premium`, through App Store / Google Play** (`src/lib/store-purchases.ts`,
  RevenueCat). The buy button shows only while the backend opens the student store channel
  (`PlanDto.storePurchaseEnabled`) and the build carries a RevenueCat key; PREMIUM badges, trial cards and
  locked nudges elsewhere stay hidden until a design round adds them. Premium itself is always the
  backend's `GET /v1/subscription`, whichever channel sold it (web, store, coach seat).
  **One rule: mobile sells Premium only while the store channel is open** (`storePurchaseEnabled` + a
  RevenueCat key). Older entries that say "Premium satışı gizli" or "purchases stay off on mobile" mean the
  channel-closed case; with the channel closed no screen shows a price, a buy button or a Premium line.
- [x] **Never sell over an open subscription.** A web subscription or a pending web checkout reads "change it
  on puhukoc.com"; a store subscription reads "manage it in the store"
  (`storeScreenMode` in `src/lib/store-purchase-view.ts`). Store copy follows Apple 3.1.2: price, renewal
  period, auto-renew and how to cancel, with links to the Terms and the Privacy Policy.

- [x] **Reward scenes keep the web's art, copy, order and rules; only the motion is simpler.** One
  `SceneShell` stage (`src/components/celebrations/`) built on `Animated` with the native driver, a haptic
  where the web plays a sound. The queue rules are shared code in `@mentor/core`, never re-implemented.

## Local mobile tooling

- **Expo MCP** uses [Expo's OAuth server](https://docs.expo.dev/mcp/) for SDK documentation and EAS build and workflow inspection. Use the [official Expo plugin](https://docs.expo.dev/skills/) for the bundled Expo skills and MCP, or register `https://mcp.expo.dev/mcp` directly. Choose one registration per client.
- **Local Expo tools** require the `expo-mcp` dev dependency in `apps/mobile`. Sign in to the Expo CLI with the same account as the MCP connection. From the repository root in PowerShell, start Metro with `$env:EXPO_UNSTABLE_MCP_SERVER = "1"; pnpm --filter @mentor/mobile dev`. Reconnect the MCP client after starting or stopping Metro.
- **RevenueCat MCP** uses [RevenueCat OAuth](https://www.revenuecat.com/docs/tools/mcp/setup) for the APP-142 release worktree's product, offering and entitlement checks. Use the RevenueCat AI Toolkit or register `https://mcp.revenuecat.ai/mcp` directly. Use Firebase's plugin for Firebase project inspection and the EAS credentials workflow for Android FCM v1 setup. Keep provider credentials in their respective account settings.
- **Android device QA** uses [Maestro CLI and its MCP server](https://docs.maestro.dev/get-started/maestro-mcp). Start the Android emulator and confirm that `adb devices -l` lists it before using `maestro mcp`. On Windows, use the Android SDK `platform-tools` path when ADB is missing from PATH.

## Geliştirmeler (timeline)

- **2027-01-02 — "Sohbetlerin" and "Puhu’nun ayarları" sheets (`apps/mobile`).** Design:
  [`2027-01-02-coach-chat-history-redesign-design.md`](../superpowers/specs/2027-01-02-coach-chat-history-redesign-design.md).
  - Past chats are grouped by day, load in pages and are deleted from a ⋯ menu. Puhu’s style and memory have their own
    sheet and save on tap (`use-optimistic-save.ts`); a failed save goes back.
  - iOS only opens a second modal from the one on screen, so the settings sheet sits inside the history sheet.
  - Found on the Android emulator: a CTA label without `numberOfLines={1}` lost its second word, and a `Switch` thumb in
    `palette.surface` is invisible in the dark theme (use `colors.surface`).
  - **Related files:** `src/components/coach/{coach-history-sheet,coach-settings-sheet,coach-memory-facts}.tsx`,
    `src/components/coach/use-optimistic-save.ts`, `packages/core/src/chat-history.ts`.
- **2027-01-01 — Release QA fixes before the first App Store review (`apps/mobile`).** Findings and the iPhone checklist:
  [`2026-12-01-app-review-prep.md` §8](../plans/2026-12-01-app-review-prep.md).
  - Camera and photo permission texts live in `PERMISSION_TEXTS` (`app.config.ts`) in Turkish and English. Every image the
    share sheet can save needs the "add to photos" text. Editing them changes the runtime fingerprint: new build, no OTA.
  - Switching the language refetches server data, and a cold start asks the API in the saved language.
  - Settings → **Bize yaz** opens the support page. Community screens show the shared error text when offline.
  - On phones up to 380 pt wide the header pills sit left of Puhu (`app-header.tsx`).
- **2026-12-13 — Notebooks redesign (`apps/mobile`).** The desk, the book, the page editor, the mistake list and the
  review deck follow the web. Spec and plan: `docs/superpowers/{specs,plans}/2026-12-12-mobile-notebooks-redesign*.md`;
  what it does for a student is in [coaching.md](../features/coaching.md).
  - **Baked textures.** Wood, room, sun and cover materials in `assets/notebooks/` come from the web's own recipes. After
    changing `desk-backdrop.tsx`, `notebook-surface.tsx` or `notebook-desk.css` on the web, run
    `node scripts/bake-notebook-textures.mjs` from `apps/mobile`; after changing the printed face, run
    `python scripts/bake-notebook-font.py`. Never edit the outputs by hand.
  - **Scene frame.** `book-scene.tsx` owns the full-screen layout: `BookRoom` (backdrop and status bar), `BookFrame` (bar,
    body, footer) and `BookSlot`, which measures the space that is left so the page always fits it. New notebook screens
    go inside it and do not read window sizes.
  - **Page saver.** `lib/notebook-saver.ts` outlives the page on screen, keeps the newest copy until the server has taken
    exactly that one, and sends one page at a time. `use-page-saver.ts` flushes it on background and before leaving.
    Put every page write through it.
  - **Requests with a deadline.** `fetch` never gives up by itself on a phone. Wrap a write that blocks the screen in
    `withDeadline` (`lib/with-deadline.ts`), and only one that bears being sent again.
  - **Gotchas:** The last mounted `StatusBar` wins, also one on a screen still mounted underneath, so each scene sets its own.
    `adb shell input` bypasses TalkBack; drive it through the emulator console (`event mouse`) to test focus order.

- **2026-12-12 — Topluluk redesign (`apps/mobile`).** Akış first, three tabs, one bar, flat rows. Spec and plan:
  `docs/superpowers/{specs,plans}/2026-12-12-mobile-community-redesign*.md`; the visual rules are in `DESIGN.md` §11.
  - **Screens:** `(tabs)/community.tsx` (Akış · Masalar · Lig), `community-rooms`, `community-room`, `community-compose`
    (full screen, replaces the composer sheet), and the rebuilt `community-thread` and `community-comment`. Keşfet and the
    Odalar tab are gone: rooms open from the feed's strip. A link can carry `tab` (`feed|tables|league`) or `tag`; both are
    used once and then cleared.
  - **Shared parts:** `PostRow`, `ReplyRow`, `ReplyBar`, `DetailBar`, `PuhuBand`, `Pill`, `useCommunityNav`,
    `usePostActions`; `SlidingTabs variant="underline" fill` for equal columns; `NotificationBell` for bars other than
    the app header.
  - **Gotchas:** a list row must not paint `palette.bg` behind itself, or it covers the hairline of the row above at
    fractional heights (Android). A label sized to its own text inside a row can come out a pixel short on Android and lose
    its last word: give it `flex: 1`. A percent width on an absolute child ignores the parent's padding. `ActionSheet` runs
    its action after it has closed on iOS, because iOS drops a modal opened while another one is closing.
  - **Saved and search (same day):** `community-saved` lists posts with `PostRow` and replies with `ReplyRow onOpen`
    (two lines, the whole row opens its page). The saved feed sends only a `zoneId`, so `zoneOfThread` finds the room in
    the cached list. Only questions have a title: `community-thread` uses that to show a question as a question even when
    the link did not say so (a saved answer, "Gönderiye git"). `community-search` remembers a search once a result is
    opened or the keyboard's search key is pressed, and a popular tag opens the filtered feed.
  - **Member page and room management (same day):** `community-member` uses `PostRow` and `ReplyRow onOpen place` (the
    room beside "Yanıt"). Both rows take `onOpenMember` as optional: without it the avatar belongs to the row and
    screen readers skip it. `useCommunityNav().openReply` is the one place that decides where a reply opens. Level art
    has no transparent background, so it is always shown as a circle. In management the PENDING and OPEN lists always
    load, because their tabs show the counts; `Pill strong` marks the main action of a row.
  - **`SlidingTabs variant="underline"`:** the chosen tab scrolls into view; `inset` pads a strip that runs to the
    screen's edges. The bar is scaled from 100dp, not 1dp: 1dp rounds to whole pixels and came out 14% too long.

- **2026-12-13 — A display or font size change no longer signs the student out (`apps/mobile`).** Android rebuilds
  the activity on these changes and mounts a second `AuthProvider` in the same JS runtime. Both spent the same
  refresh token, and the API ended the session. `createTokenRotation` (`lib/auth-session-scope.ts`) now runs once per
  stored token for the whole app and saves the new token itself.
  - **Gotchas:** Call the refresh endpoint only through it, never from component state. Reproduce with
    `wm density` + `settings put system font_scale` about 0.8 s apart and roughly 800 ms of network latency.
- **2026-12-06 — OTA updates and crash reporting in the first store binary.** `expo-updates` with the
  fingerprint runtime policy and `@sentry/react-native` (errors only, account id only), per the owner's launch
  decisions. Updates publish through `scripts/eas-update.mjs`; details under Store release.

- **2026-12-03 — Accessible scrollable sheets on Android.** `DraggableSheet` uses React Native's
  `ScrollView` with an RNGH native gesture for scroll and dismiss coordination. The RNGH 3.3 scroll
  component adds a zero-height Android responder that hides the form body from the native
  accessibility hierarchy and prevents numeric entry in some sheet fields. Use the shared sheet
  for forms and keep the native scroll gesture simultaneous with the body pan.

- **2026-12-01 | Mobil sheet drag-to-dismiss & UI/UX animasyonları (`apps/mobile`).** Tüm alt sheet'ler (`BottomSheet`, `ActionSheet`, `FormSheet`, `AnalysisDateSheet`) ve tam ekran fotoğraf görüntüleyiciler (`AttachmentViewer`, `NotebookLightbox`) Reanimated 4 + RNGH v3 ile UI thread'de yaylı açılış ve aşağı sürükle-kapat (`DraggableSheet`, `DraggableLightbox`) kazandı. Çekirdek bileşenler (`ConfirmDialog` scale+fade, `ToastProvider` `FadeInDown`/`FadeOutDown`, `Button`/`LedgeButton`/`Chip` basış tepkisi, `ProgressLine` genişlik animasyonu, `Skeleton` nabız, `ThemeLamp` & Stack `useReducedMotion` uyumu) ve Panel/Plan/Topluluk/Defter mikro-animasyonları (`StaggerReveal`, `TodayPath` aktif nabız, `MoodRow` seçim yayı, hazır sandık salınımı, görev tik yayı, reaksiyon/yer imi tepkisi) eklendi. Saf hareket hesapları `src/lib/sheet-motion.ts` + `sheet-motion.spec.ts` içinde. Canlı Android emülatörde (`emulator-5554`) `QuestsSheet` (iç kaydırma + gövde/tutamak sürükleme), `FormSheet`, `ActionSheet`, `AnalysisDateSheet`, `AttachmentViewer` (`DraggableLightbox`), `ConfirmDialog` ve `ThemeLamp` doğrulandı.
  - **Gotcha:** React Native `<Modal>` ayrı native pencere açtığı için kök `_layout.tsx` `GestureHandlerRootView` modalları kapsamaz; `DraggableSheet` ve `DraggableLightbox` kendi `<GestureHandlerRootView>` sarmalayıcısını `<Modal>` içinde taşır. Kaydırılabilir `FormSheet`/`BottomSheet` gövdesinde RNGH `ScrollView` (`simultaneousWith={bodyPan}`, `disallowInterruption={false}`, `yieldsToContinuousGestures`) yalnız `scrollY <= 1` iken aşağı sürüklemeyi devralır (`dragHandleOnly` özel iç `ScrollView` kullanan sheet'lerde çakışmayı önler). Reanimated worklet içinde `useRef` yerine `useSharedValue` (`genSV`) kullanılmalı ve `scheduleOnRN`'e nesne metodu değil modül düzeyinde adlandırılmış fonksiyon (`triggerLightHaptic`) geçilmelidir. Saf matematik modülü `sheet-motion.ts` Node test çalıştırıcısı için RN/Reanimated import'u almaz.
- **2026-11-26 | APP-142 Mobil parite · doğrulama düzeltmeleri.** Çalışan seans artık ekrandan çıkınca kaybolmuyor: web'in `mentor.session.active` kaydı ve `resolveResume` kuralları mobile taşındı (`lib/session-view.ts` saf + spec, SecureStore anahtarı `mentor.session.active.v1`, `use-mobile-session-timer.ts` faz/duraklatma değişiminde yazar; geri dönüşte sayaç, duraklatılmış ve süresiz kaldığı yerden; süresi dolan odak bitişe kadar sayılıp kapanır). Avatar yüklemesi göreli bilet URL'sini API tabanına çözüyor (V-004). Yasal bağlantılar 44dp dokunma alanında. Kanıt `apps/mobile/.expo/qa/2026-11-26-verify/`.
- **2026-11-26 | APP-142 Mobil parite · Durak 3 Topluluk ekleri (A-011).** Paylaşım, soru, yorum ve cevaba görsel eki (Galeri/Kamera, en çok 4, ≤5 MB; `components/community/attachment-picker.tsx`), tüm kartlarda ek galerisi + tam ekran görüntüleyici, dosya ekleri çip olarak uygulama içi tarayıcıda (`attachment-gallery.tsx`), ortak alt yanıt çubuğu (`reply-bar.tsx`) ve yeni `community-comment` yorum detayı (iç içe yanıtlar, yorum yanıtı bildirimi). Dosya yükleme yok (sahip kararı). Plan `docs/plans/2026-11-26-mobile-topluluk-ekleri-plan.md`, kanıt `apps/mobile/.expo/qa/2026-11-26-topluluk/`.
  - **Gotcha:** API kullanıcı başına aynı anda tek yükleme bileti verir (`storage.upload.active_per_user` = 1); birden çok eki `Promise.all` ile değil sırayla yükle, yoksa ikincisi `upload_limit` alır.
- **2026-11-26 | APP-142 Mobil parite · Durak 2 Seans & masalar (A-005 + A-011).** Seans ekranı web `/seans`'a geldi: oda fotoğraflı sahne ve sade görünüm, süre çemberi, gömülü ortam sesi (`expo-audio`), ders seçici, Bugün kartı, yol arkadaşı, bitiş + ruh hâli + polaroid paylaşım kartı, ayrı geçmiş ekranı. Masalar: “Masaların” kartı seans ekranında ve Topluluk → Masalar'da aynı; masa kur/katıl/davet sheet'leri ve yeni `study-room` ekranında web'in masa/koltuk webp'leriyle masa sahnesi (koltuk yerleşimi `lib/room-view.ts`). Plan `docs/plans/2026-11-26-mobile-seans-plan.md`, kanıt `apps/mobile/.expo/qa/2026-11-26-{seans,masalar}/`.
  - **Gotcha:** zamanlayıcı açık seansı yalnız ekran durumunda tutar; masadan “Bu masadasın” yeni ekran açmaz, `router.dismissTo` ile süren seansa döner.

- **2026-11-26 | APP-142 Mobil parite · Durak 1 Profil & ayarlar (A-002).** Ayarlar ekranı web `/ayarlar` sırasına geldi: kimlik (kalem, e-posta doğrulama hapı, topluluk profili), profil düzenleme sheet’i (avatar `putDevicePhoto`), koç veri kapsamı, Google durumu (bağlama web’de), Uygulama kartı (dil/tema satır içi, tavsiye, yardım), Kazanımlar (Bakiye/Görevler/Davet sheet’leri), Hesap kartı (hedef sınav satırı, katılım, koçum, koç ol, silme) ve 6 yasal belge (`expo-web-browser`). Premium satışı gizli. Plan `docs/plans/2026-11-25-mobile-profil-plan.md`, kanıt `apps/mobile/.expo/qa/2026-11-25-profil/`.
  - **Gotcha:** `react-native-reanimated` Expo Go 58.0.5 ile aynı sürümde (4.7.1) kalmalı; 4.7.2 JS tarafı “Cannot convert undefined value to object” verir.

- **2026-11-23 | APP-142 Faz 5 (in-app purchase).** `/premium` buys and restores through `react-native-purchases` 11.0.1 (no config plugin; Expo Go runs it in preview mode, so a real purchase needs a development build). The app logs RevenueCat in as `users.id` before each purchase or restore, then calls `POST /v1/subscription/store/sync` and caches the returned view under `["subscription"]`. A user cancel stays silent. A pending payment (`PAYMENT_PENDING_ERROR`) says Premium opens once it is approved, and the webhook opens it. A store account that already owns the subscription (`PRODUCT_ALREADY_PURCHASED` / `RECEIPT_ALREADY_IN_USE`) is pointed to restore. Copy lives in `src/i18n/premium-{tr,en}.ts` (Companion register) and is not registered in the shared catalog. Unit: `store-purchase-view.spec.ts`. The backend path is covered by `apps/api/test/store-subscriptions.e2e-spec.ts` (sandbox webhooks against a stubbed RevenueCat).
  - **Not yet verified on a device:** the real store sheet, a sandbox purchase, restore, an Android pending payment and the account switch. These need RevenueCat keys, App Store Connect / Play Console products and a development build (see § Store release).
  - **Handoff (shared files):** the settings screen needs a row that pushes `/premium` (`src/app/(app)/(tabs)/settings.tsx`, Oturum 1).

- **2026-11-23 | APP-142 Phase 3.** The dashboard links to the notebook desk and goal board. Analysis and notifications open the matching notebook or review scope. The page editor uses the shared notebook document, while the collage uses the shared board coordinates, templates, palette and sticker assets. Camera permission is requested at capture. Private media binds reads to the signed-in session. Save errors leave the draft available for retry. See `apps/mobile/src/components/notebooks/` and `apps/mobile/src/components/vision-board/`.
  - **Android QA pending.** Expo produced an Android bundle. The `Puhu_Pixel` session could not start because ADB failed to initialize and the execution environment denied local connections. The remaining 411 dp TR Light and 360 dp EN Dark runs cover notebook photo save and reopen, the review fan, board save and reopen, community sharing, offline retry and Android Back.

- **2026-11-22 | APP-142 Phase 3 scope decision.** Mobile Vision Board parity covers the goal screen (`/vision-board`) and collage editor (`/vision-board/board`). The 3D campus tour and Street View on the web simulation route (`/vision-board/simulation`) are web-only. No native or WebView port is planned.

- **2026-11-22 — Faz 2: Mobile Human Coach Workspace & Student `İnsan Koçum` Web Parity (`apps/mobile`):**
  - **What was done:** Delivered mobile web parity for Student `İnsan Koçum` (`/(app)/my-coach`, `/(app)/my-coach-weekly-report`, `/(app)/coach-application`, `MyCoachCard` entry) and Human Coach Workspace (`(tabs)/students` seats/invite/actionable follow-up inbox/cohort brief/roster, `/(app)/coach-student` 4-tab Overview/Homework/Follow-ups/Weekly view with templates and AI drafts, role-aware `(tabs)/plan` `CoachPlanView` with batch homework and meetings, unified `CoachProfileView` on `(tabs)/students/profile` & `(tabs)/coach-profile`). Added `refreshSession` (`auth-provider.tsx`), `mentorship-{followups,weekly-reports,plan}-api.ts`, `mentorship-view.ts` pure helpers + tests, notification routing updates (`notifications-view.ts`), and coach guards in `AppHeader` (hide student Coin/XP pills) and `CelebrationProvider` (skip student level/reward/streak scenes for coaches).
  - **Usage:** `pnpm --config.verify-deps-before-run=false --filter @mentor/mobile test | typecheck | lint`.
  - **Gotchas:** Wire `reloadSignal` into local-state child cards on `RefreshControl` (`MyCoachFollowupsCard`); stack narrow week switchers above `Önceki`/`Sonraki` and wrap 2-button rows (`flexWrap: "wrap"`, `minWidth: 165`–`190`) so `360 dp` English/Turkish labels never truncate.
  - **Verified on Android emulator (`Puhu_Pixel`):** `411 dp TR Light` (student invite preview with separated verified vs declared claims, consent link acceptance, saved student note, shared follow-up approval without private coach note leak, live shared-data mirror, finalized weekly report view; coach 5-tab shell, zero Coin/XP pills in `AppHeader`, active student 4-tab workspace + note round-trip, `CoachPlanView`, sibling `(tabs)/students/profile` resolve + live headline save) and `360 dp EN Dark` (responsive invite/plan stacking fixes verified after full bundle reload + student `My Human Coach` view). Ephemeral QA DB data and captures cleaned after testing.
  - **Related files:** `apps/mobile/src/{providers/auth-provider,providers/celebration-provider,components/navigation/app-header,components/settings/my-coach-card}.tsx`, `apps/mobile/src/lib/{mentorship-api,mentorship-followups-api,mentorship-weekly-reports-api,mentorship-plan-api,mentorship-view,notifications-view}.*`, `apps/mobile/src/components/mentorship/**`, `apps/mobile/src/app/(app)/{my-coach,my-coach-weekly-report,coach-application,coach-student}.tsx`, `apps/mobile/src/app/(app)/(tabs)/{students,plan,coach-profile}.tsx`, `apps/mobile/src/app/(app)/(tabs)/students/profile.tsx`, `apps/mobile/src/i18n/{tr,en}.ts`.

- **2026-11-21 — Cross-screen student-core consistency, Streak Rescue & Weekly Chest, live OpenAI QA, native push wiring & store readiness audit (`apps/mobile`, `apps/api`, `@mentor/*`):**
  - **What was done:**
    - *Consistency & navigation:* Aligned `modules/content` `todayIso` to `Europe/Istanbul` (`31/31` unit tests) so Panel and Sınav Rehberi share exact countdowns; added `numberOfLines={1}` on Android Fabric single-line CTAs/links (`knowledge-hub`, `article-cards`, `quests-card`, `streak-rescue-sheet`, `chest-scene`, `ui/chip`, `ui/button`, `analysis-*`); added `maxHeight: "88%"` on `BottomSheet`; added `router.dismissAll()` before `router.replace` on tab switches (`role-tab-bar`, `app-header`) and `Deftere dön` inside `NotebookAddForm`; hardened Puhu chat states (`coach.tsx`, `coach-{chat-chrome,profile-memory-card,message-bubble}.tsx`) and deferred `StreakRescueSheet` behind active celebrations (`dashboard.tsx`).
    - *Native Push:* Added `mobile_push_tokens` (`0143_mobile_push_tokens.sql` with `FORCE ROW LEVEL SECURITY`), `ExpoPushAdapter`, `POST/DELETE /v1/notifications/mobile-push-tokens`, Web+Expo `SendPushHandler` fanout, KVKK erasure, and mobile `expo-notifications` (`PushNotificationsProvider`, Notification Center permission/registration toggle with graceful Expo Go fallback, logout unregister, and tap deep-link routing).
  - **Verified on Android emulator (`Puhu_Pixel`, `411 dp TR Light` & `360 dp EN Dark`):** Cross-screen countdown parity (`KPSS 39 gün`, `ALES 8 gün`), single-line links, Analysis Back stack (sub-sheets, Notifications bell, tab switch), unseen Puhu states + live OpenAI (`gpt-4o-mini`) official card / Companion turn (`50 -> 0 Coin`) / action confirmation / memory consent toggle / API-offline retry recovery, Streak Rescue (`canAfford: false/true` + `QuestsSheet`), Ready Weekly Chest (`ChestScene` video + Caveat note + `+100 Coin`), live `/v1/notifications/mobile-push-tokens` API checks, and Android 13 OS notification permission dialog + crash-free Expo Go push toggle. Temporary DB test state cleaned to baseline (`50 Coin`, `0 mobile_push_tokens`).
  - **Remaining unverified / pre-store gaps (explicitly separate):** (1) Remote push delivery via FCM v1 / APNs on an installed dev/preview/production build on a physical device; (2) iOS Simulator & physical iOS device QA (host is Windows, no local Xcode); (3) Production environment verification; (4) Pre-store prerequisites currently missing in repo/env: `apps/mobile/assets/` (app icon, adaptive icon, splash icon, notification icon), `EXPO_PUBLIC_EAS_PROJECT_ID`, Firebase `google-services.json`, Apple Developer/APNs key & signing credentials, Android upload keystore / Play Console service account, empty `eas.json` `submit.production`, and `eas-cli`. `STUDENT_CORE_ONLY = true` remains enforced with Community, Human Coach, and Premium purchase CTAs hidden.
  - **Related files:** `apps/mobile/src/**`, `apps/api/src/{database/schema-mobile-push,shared/adapters/push/expo-push.adapter*,modules/notifications/*,modules/content/*}`, `packages/{types,validation}/src/notifications.ts`.

- **2026-11-21. Notification Center and Exam Guide parity.** Notification Center now mirrors the phone-width web drawer (`All`/`Unread` underline `SlidingTabs`, `Bugün`/`Bu hafta`/`Daha eski` recency groups, unread tint/dot styling, `< 7d` relative timestamps, 44×44 row `ActionSheet`, Puhu empty state, and `BİLDİRİM AYARLARI` switches). Exam Guide mirrors `/bilgi` across all 5 exam families (`KPSS · YKS · LGS · ALES · DGS`) with `ExamDayCard`, featured/row cards with R2 covers, pagination, responsive Markdown tables (`<=3` cols fit full-width; `>=4` cols scroll), provenance trust row, and `Puhu’ya sor` composer bridge. See `apps/mobile/src/app/(app)/{notifications,knowledge}.tsx`, `apps/mobile/src/components/{notifications,knowledge,ui/sliding-tabs}.*`, and `apps/mobile/src/lib/{notifications-view,knowledge-view,content-api}.ts`.
  - **Android QA.** Compared loaded screens against phone-width `apps/web` captures for the same isolated student at 411 dp TR/light and 360 dp EN/dark (`720x1520 @ 320dpi`). Verified Notification Center switch toggle + rollback path, `Okunmadı/Okundu/Sil`, `Tümünü okundu işaretle` empty state, Settings entry, `/plan` and `/bilgi/<slug>` deep links + Back stack, Exam Guide `KPSS`, `ALES` (4-date official timeline, empty topic, fixed 3-col table, `Puhu’ya sor`), `LGS` (pending calendar + empty exam), `DGS` offline error + retry recovery, and clean zero-clipping fit at 360 dp EN/dark. Emulator R2 cover loading required `-dns-server 8.8.8.8,1.1.1.1`; temporary QA fixtures & captures remain gitignored under `apps/mobile/.expo/qa-nk-*`.
- **2026-11-20. Settings and identity visuals.** Settings uses the web profile’s centred identity and grouped action rows. Theme and language live in native sheets. Login, signup and password recovery use one scrollable, safe-area-aware panel with the existing theme gradients. Login and signup reuse the web’s Puhu sprites; the password sprite is selected by focus alone. See `apps/mobile/src/components/auth/auth-form-screen.tsx`, `apps/mobile/src/components/ui/ambient-backdrop.tsx` and `apps/mobile/src/app/(app)/(tabs)/settings.tsx`.
  - **Android QA.** Compared the same local student at 411 dp in Turkish/light and 360 dp in English/dark. Checked preference selection and sheet dismissal, notification navigation and return, sign-out, sign-in, recovery for an unknown address, and the signup consent gate. On the small screen the password field brings up the cover-eyes sprite and the keyboard leaves the primary action visible. Captures are gitignored under `apps/mobile/.expo/qa-identity-parity-*`.

- **2026-11-19 — Analysis content on mobile.** Progress uses the phone web’s report, improvement path, net and subject cards. Mistakes uses the API’s reason and location signals, review history, and filtered notebook. The mock exam flow adds a calendar and a saved result card. Open a history row to see its recorded sections and actions. Android Back dismisses an open sheet first. The entry’s Back listener remains scoped to the focused Analysis screen. See `apps/mobile/src/components/analysis/` and `apps/mobile/src/app/(app)/(tabs)/analysis.tsx`.
  - **Android QA.** Compared loaded screens for the same local student at 411 dp in Turkish/light and 360 dp in English/dark. At 411 dp the exam form applied the selected date and saved 8 correct, 2 wrong and 20 blanks as one subject and 7.50 net. The entry remained open when leaving to Settings and returning via Android Back. At 360 dp the populated trend and reason filter loaded, a focus task reached Plan, and a solved early review was recorded. The numeric keyboard was checked at 360 dp in Turkish/light. A cold app launch and entry navigation reproduced zero duplicate-key warnings after separating the form and history keys. Captures are gitignored under `apps/mobile/.expo/`.

- **2026-11-18 — Analysis header and entry navigation (`apps/mobile`):** Matched the phone-web header's title/exam caption, two-view sliding control and separate entry action. Entry returns to its source view through Analize dön or Android Back; both were verified on the isolated student account. This is a header/navigation slice; the progress and mistake cards still await visual parity. Related files: `src/app/(app)/(tabs)/analysis.tsx`, `src/components/analysis/analysis-header.tsx`, `src/i18n/{tr,en}.ts`.

- **2026-11-18 — Puhu chat layout at the web reference (`apps/mobile`):**
  - **What changed:** Same-account, Turkish/light, 411 dp web/Android comparison replaced stacked
    chat cards with the web's greeting, pastel scene, open calibration, history sheet and fixed
    composer. Replies use the plain transcript treatment; feedback has accessible Solar buttons.
    Existing preferences, consent, message/context handling and action APIs remain in use.
  - **Usage:** Open Puhu, answer or skip the first-chat card, or open history for New chat and
    memory controls. Suggested starters populate the input without sending. Privacy details open
    the existing policy in the app language; returning retains the draft.
  - **Android verification:** Offline preference save retains all three selections; reconnecting
    saves the exact values. Skip preserves saved preferences and memory decline. History, New chat,
    offline draft retention and one persisted real-provider reply were checked. At 360 dp in dark
    mode the send control clears the open keyboard and tabs hide; notices return after Back.
  - **Limits:** The real-provider check used the configured `gpt-4o-mini` model and one reply.
    Broader response-quality checks, the remaining screen comparisons, native push and iOS remain
    open. No provider setting or account role was changed.
  - **Related files:** `src/components/coach/coach-{chat-chrome,calibration-card,message-bubble}.tsx`,
    `src/app/(app)/(tabs)/coach.tsx`, `src/lib/signup-legal{,.spec}.ts`.

- **2026-11-17 — Android password recovery and Metro QA (`apps/mobile`):**
  - **Verified:** Empty/invalid email, enumeration-safe success for known/unknown addresses, offline
    error with the email retained, reconnect/retry, TR/EN email paths and password changes in Android
    Chrome, old-password rejection and new-password native login. Reuse of each link returns 400;
    both prior access/refresh session pairs return 401. A previously signed-in native session
    returns to Welcome on cold start. At 360 dp both buttons clear the keyboard; Android back
    closes the keyboard first, then returns to login. Only a dedicated local student was reset.
    Its current credentials and QA helpers stay gitignored under `.expo/qa-reset-*`.
  - **Development setup:** Removed pre-SDK-52 manual Metro workspace overrides. SDK 58's
    `getDefaultConfig` watches the imported workspaces without crawling the whole repository root.
    Keep the relative `.js` → TypeScript resolver. Restart Metro with `--clear` once after the change.
    The web reset page uses the existing browser flow; return to Expo Go manually.
  - **Related files:** `metro.config.js`, `src/app/(auth)/{login,forgot-password}.tsx`;
    see `docs/features/identity.md` for the session and password checks.

- **2026-11-17 — Android network recovery QA (`apps/mobile`)**
  - **Verified** With Wi-Fi and mobile data disabled on Puhu_Pixel, saving first-chat preferences
    shows the Turkish error, retains all three choices and re-enables Save. Reconnecting and saving
    again persists the exact support, tone and memory choices through the shared API.
  - **Session recovery** A cold app start and another retry while disconnected show the recoverable
    session screen. After reconnecting, the same student returns without entering credentials and
    both saved conversation pairs remain readable. The isolated QA profile and network settings
    were restored after the test.
  - **Related files** `src/components/coach/coach-profile-memory-card.tsx`,
    `src/providers/auth-provider.tsx`, `src/app/_layout.tsx`. Verified on the Android emulator.

- **2026-11-15 — Plan tab, Takvim (stop B2a) (`apps/mobile`, `@mentor/core`, `@mentor/ui`)**
  - **What was done** Takvim adds Ajanda and Ay, a shared 42-day board, a subject legend, public
    holidays and the event details sheet. The screen persists the view and scale in SecureStore.
    Ajanda follows its visible date while keeping the board month stable across spill days. Direct
    picks and the navigation buttons update the month according to their own rules. In Ay, the
    arrows step from the visible board month and retain the selected day-of-month across short months.
  - **Implementation** The app-root `GestureHandlerRootView` wraps `src/app/_layout.tsx`. A root
    around the board alone never started the pan on Android, reporting `didn't get starting ACTION_DOWN`.
    PanResponder stalled for 1.3 s in the spike. The gesture-handler pan and Reanimated worklets
    update the board height and row shift together on the UI thread.
  - **Gotchas** Remount the agenda on month changes so Fabric layout measurements belong to one
    visit. Wait for the end spacer to enter the native scroll range before pinning the last date.
    Preserve the native visible day when a late meeting changes earlier row heights. Disable task
    deletion in Takvim during another shared write so the second confirmation cannot be dropped.
    Use UTC for date-only week and month arithmetic so the device timezone cannot shift a date.
    At 360 dp, the day cell needs compact line heights to fit a holiday, two chips and the overflow
    count inside 84 dp. Scroll the outer page to reach the handle and legend when the tab bar covers
    the bottom of the expanded board. After a density change or force-stop, Expo Go may need the
    local deep link reopened before the Plan tab is available.
  - **Related files** `apps/mobile/src/components/plan/calendar/`, `apps/mobile/src/lib/plan-calendar.ts`,
    `apps/mobile/src/app/(app)/(tabs)/plan.tsx`, `packages/core/src/plan-calendar.ts`.

- **2026-11-14 — Plan tab, view switcher and Timeline (stop B1) (`apps/mobile`):**
  - **What was done:** The Plan tab gained the web's Liste / Timeline switcher (`SlidingTabs`, a reusable
    sliding pill in `components/ui`) and the Timeline view at phone width. The week sits on a rail inside
    its own scroller; the day nearest the top is active (springing date badge, rail fill) and drives the
    week card's selection, and a day picked on the strip, a rail dot or the date sheet scrolls into place.
    Each week opens pinned (today on entry, the week card's day after an arrow or the sheet) under a
    skeleton; the card stays mounted while an uncached week loads, so it never blinks. Rows are the dense `PlanTaskRow` (tick, menu and "Seans başlat" kept); done rows go last.
    In Timeline the week card hides its day progress and the past-day notice is not shown, so nothing above
    the card moves while scrolling. The view is saved in SecureStore (`mentor.plan.view.v1`; `calendar`
    and anything unknown open Liste). Tick and delete moved into `usePlanTaskActions`, shared by both views.
    Coach meetings are not on the Timeline (as on the web). Takvim is stop B2.
  - **Usage:** `pnpm --filter @mentor/mobile test | typecheck | lint`; the rules (pin target, active day,
    order, rail fill, snap stops, scroll sync, end space) are in `src/lib/plan-timeline.ts` with specs.
  - **Gotchas:** Snap stops are each day's top plus stops inside a day taller than the scroller, or its
    last rows are unreachable; inner stops are half a screen apart so any row up to half the scroller
    tall rests whole at one. RN treats the content's end as a snap stop (`snapToEnd={false}` instead
    scrolls freely past the last stop), so the end space is sized to the last day: it rests at the top and
    no further. Size that space from the scroller's set height, not its measured one: Fabric runs the pin's
    `scrollTo` before a taller content lands and clamps it (on a Sunday the entry pin stopped short).
    The timeline's own selection changes can render after the scroller has moved on, so never infer
    "picked outside" from a selection change (a timing-based queue went stale under batched renders).
    Picks from the strip, a dot, the date sheet or a saved task bump a `scrollRequest` counter; the
    scroller's own changes go through `onActiveDayChange` and bump nothing (`timelineSync`). The pin
    waits for the week's tasks and fresh measurements on every visit, and the badge only springs once the
    cover has lifted (otherwise it travels from the previous day on reveal). During our own `scrollTo`, `onScroll` must not update the active day (passing
    days flipped it). Active and idle day headers share one height (the web's idle one is 4px shorter),
    otherwise every later day re-measures on each change. Animate the badge and fill with
    `translateY`/`scaleY`: animated `top`/`height` lagged seconds behind on Fabric. Reanimated 4's spring
    defaults to `mass: 4`; pass `mass: 1` for framer-motion's feel. The day sections are `memo`ised so the
    first measurement pass does not redraw the week seven times. In Expo Go dev mode on the emulator a Plan
    screen render takes ~0.5–1 s (Liste too), so taps feel slow there; judge timing in a release build.
    A short `adb input swipe` that started on a row once opened its session; in QA, swipe in the card's
    right gutter.
  - **Related files:** `apps/mobile/src/components/plan/{plan-timeline,plan-timeline-day,plan-timeline-skeleton}.tsx`,
    `apps/mobile/src/components/plan/use-plan-task-actions.ts`, `apps/mobile/src/components/plan/{plan-task-row,plan-week-card}.tsx`,
    `apps/mobile/src/components/ui/sliding-tabs.tsx`, `apps/mobile/src/lib/{plan-timeline,plan-view-store}.ts`,
    `apps/mobile/src/app/(app)/(tabs)/plan.tsx`.

- **2026-11-14 — Plan tab, Puhu'yla planla at web parity (stop C) (`apps/mobile`, `@mentor/core`):**
  - **What was done:** "Puhu'yla planla" on the Plan tab follows the web's `PlanCoachAdaptationAction`:
    the Coin choice sheet (confirm block, allowance pips, "{n} Coin daha", retry clock, saved draft link),
    the four-step wizard (days, minutes, subjects, note) seeded from Puhu's brief, the "Şehrin üstünde"
    waiting scene (night sky, city layers, masked hero loop, dropping paper notes, progress bar, Vazgeç),
    and the draft preview (evidence list, day headings, tick boxes, apply, 409 regenerate). The panel's
    "Bugünü hafiflet" opens the MOOD flow through `/plan?coach=adapt&source=mood` for students who have
    `plan.ai`; everyone else lands on the plan as before. Access, brief seeding, stage notes and change
    selection come from `@mentor/core` (`planAccessView`, `seedBriefSubjects`, `stageNotes`,
    `flattenPlanAdaptationChanges`, `parsePlanAdaptationQuery`, `isPremiumFeatureAvailable`).
  - **Usage:** `pnpm --filter @mentor/mobile test | typecheck | lint`. The Coin path needs
    `ai.plan.coin_enabled` and `economy.enabled`; with the Coin path off the sheet says "Puhu’yla planlama
    şu an telefonda açık değil." and never shows the server's Premium line while the store channel is closed (see § Design parity, the one sale rule).
  - **Gotchas:** iOS drops a modal presented while another is closing, so every sheet → host → preview
    hand-off goes through `createDismissQueue` (flushed by the closing modal's `onDismiss`; Android runs at
    once). Inside a `Modal`, Android back reaches `onRequestClose`, not `BackHandler`: the host routes it to
    the stage's Vazgeç or the wizard's Back (`backRef`). The host covers the app's toast, so errors while
    the wizard is up are said in the wizard. `VideoView` in a Modal needs `surfaceType="textureView"`. A
    rounded tick box whose fill changes in place stays square on Android: remount it with a `key`.
    Edge-to-edge Android does not resize for the keyboard, so `KeyboardAvoidingView` uses `"padding"` on
    both platforms. Touches follow the React tree, not the native one: a Modal rendered inside a
    `ScrollView` with the default `keyboardShouldPersistTaps="never"` loses its first tap to closing the
    keyboard, so the Plan `ScrollView` is `"handled"`. A video player started before its texture view has a
    surface (the modal still opening, the keyboard still closing) moves to it mid-play, and the emulator's
    `c2.goldfish.h264` decoder then draws black (logcat: "remote graphic buffer migration N/N"); the stage
    loads its clip 600 ms after mount and keeps the clip's first frame on top until `onFirstFrameRender`.
  - **Related files:** `apps/mobile/src/components/plan/puhu/*`, `apps/mobile/src/components/unlock/unlock-rows.tsx`,
    `apps/mobile/src/lib/{plan-puhu,plan-previews-api}.ts`, `apps/mobile/src/app/(app)/(tabs)/{plan,dashboard}.tsx`,
    `packages/core/src/{plan-access,plan-adaptation}.ts`.

- **2026-11-14 — Plan tab, Liste view at web parity (stop A) (`apps/mobile`, `@mentor/core`):**
  - **What was done:** The Plan tab was rebuilt as the web's `PlanShell` Liste view at phone width: week
    card (week arrows, "Tarih seç" month sheet, day circles with dots, progress), task card (rows with
    checkbox, subject, duration, "Koçundan" badge, coach note, "Seans başlat →", "⋯" menu), coach meetings
    as read-only rows with a details sheet, add/edit task sheet (all-day, start/end time sheet, taxonomy
    chips, duration, description), delete through `ConfirmDialog`, past days read-only. The view switcher
    and the Puhu planning button stay hidden until stops C and B. Grouping, time and form rules moved to
    `@mentor/core` (`plan-items.ts`, `plan-task-form.ts`) and the web imports them from there
    (`endTimeAfterStart`, `planTaskLockedFocus`, …). An analysis or weekly-report task keeps its subject
    in the edit sheet (read-only box, as on the web). Failed writes show the API's message or the
    Turkish fallback, never a raw `TypeError`.
  - **Usage:** `pnpm --filter @mentor/core build` after touching the core files; specs in
    `packages/core/src/plan-{items,task-form}.spec.ts` and `apps/mobile/src/lib/plan-view.spec.ts`.
  - **Gotchas (Android, density 2.625):** fit-content text in a wrapping row measures a pixel short and
    wraps or clips ("TYT Matematik" → "TYT"): give such labels `numberOfLines={1}`. A rounded view whose
    background changes after mount draws a square: remount it with a `key` per colour. A 1/7-width
    flex-wrap grid fits six cells: lay a month out as explicit week rows. Pull to refresh must invalidate
    `["plan-events"]` as well, or a new coach meeting stays hidden while the tab stays mounted. A second
    tap can land before the re-render: derive the next week from the previous state (`shiftPlanWeek`),
    and guard writes with a ref, not state. Keep the week card up while a week loads or fails.
  - **Related files:** `apps/mobile/src/app/(app)/(tabs)/plan.tsx`, `apps/mobile/src/components/plan/*`,
    `apps/mobile/src/components/ui/confirm-dialog.tsx`, `apps/mobile/src/lib/plan-view.ts`,
    `packages/core/src/plan-{items,task-form}.ts`, `docs/plans/2026-11-13-mobile-plan-list-{design,plan}.md`.

- **2026-11-13 — Expired access token after the app sat in the background (`apps/mobile`, `@mentor/api-client`):**
  - **What was done:** Android stops JS timers while the app is in the background, so the refresh timer
    never ran and the first queries after return went out with an expired token: every one got
    401 `AUTH_TOKEN_EXPIRED`, the late refresh then succeeded, but 4xx is not retried and the screen showed
    an error until "Tekrar dene". `httpRaw` now takes an optional `refreshAccessToken` hook: on a 401
    `AUTH_TOKEN_EXPIRED` for a request that carried a token, it renews the session once (or just resends
    if another request already renewed it) and sends the request again. The mobile `AuthProvider` passes
    its single-flight `silentRefresh`, so a burst of 401s costs one `/v1/auth/refresh`. The web passes no
    hook and is unchanged.
  - **Usage:** nothing to call; `pnpm --filter @mentor/api-client test` runs `src/http.spec.ts` against `dist`
    (build first).
  - **Gotchas:** to reproduce quickly, run the local API with `JWT_ACCESS_TTL=120`, send the app home for
    over two minutes and bring it back from recents (not a fresh `am start`).
  - **Related files:** `packages/api-client/src/{http,http.spec}.ts`, `apps/mobile/src/providers/auth-provider.tsx`.

- **2026-11-13 — Weekly recap story ("Haftanın hikâyesi") at web parity, story only (`apps/mobile`):**
  - **What was done:** A READY last week puts the coral `RecapTeaserCard` under the countdown on the panel
    (a PARTIAL week shows nothing); once opened it turns to its "tekrar izle" face (a secure-store flag per
    week). `/(app)/weekly-recap` shows the web's access card: gift, member, owned, the Coin choice (ready,
    short with a progress line, limit) with the inline "Onaylarsan bakiyen" confirm, and retry/notice
    states; the copy is the web's. A Coin open is one `POST /v1/coach/weekly-recaps` with an
    Idempotency-Key and a success haptic. The story plays the web's eight slides with the same clock,
    beats, colours, decor, Puhu art and bundled clips (`expo-video`, muted, following the story clock;
    the still is the poster and the fallback): progress bars, play/pause/replay and close, tap halves, a
    press held past 300 ms pauses, a sideways swipe, background pauses it, Android back closes it. The
    last slide shows the share card and "Tekrar izle" / "Bitti"; when they show, the week is marked
    reviewed once (`PUT /v1/coaching/weekly-review/completion`), then the app asks for unseen
    celebrations so the "week_reflected" achievement is waiting. The lakap reveal gives one haptic. Reward
    scenes wait while the story is open and play after it closes. Headlines shrink with the window below a
    411 dp width, so a long Turkish word keeps its line (`headlineScale`). Story composition, playback, share
    facts and the access view moved to `@mentor/core` (`weekly-recap.ts`); the web re-exports them.
  - **Reduced motion:** the story starts paused, slides and beats fade in 120 ms, decor stands still; the
    last slide's actions show as soon as it is reached.
  - **Follow-up:** the mobile story now supports sharing the PNG card, viewing Puhu's note and deep
    analysis, adding a suggested task to Plan and opening past reports from the archive. The Coin
    limit, retry and notice states are checked by the web's
    `weekly-recap-access-view.spec.ts` (it runs the core function), not on a device. Checked on Android
    only, at 411×914 and 360×760 dp.
  - **Gotchas:** `Pressable` holds `onPressOut` back for a tap shorter than 130 ms (`minPressDuration`), so
    a tap that changes the slide never calls it: time a press with `event.nativeEvent.timestamp` and let go
    in `onPress`. Keep the tap zones outside the keyed slide, or a tap queued on a busy JS thread lands on
    the zone the last tap unmounted. `PanResponder` zeroes `dx` at the grant, and a busy JS thread grants
    late: measure a swipe from the touch-down `pageX`. Read a player's status from `player.status` when
    subscribing too (`useEvent` from `expo` is missing at runtime in Expo Go). expo-video's Android
    `currentTime` getter blocks on the UI thread: never read it on every clock tick (the clips check drift
    once a second, and only when `readyToPlay`).
  - **QA gotchas:** a video URL the emulator cannot reach stays "loading" (ExoPlayer retries); test the
    fallback with a URL that answers text, such as Metro's `/status`. `uiautomator dump` cannot finish
    while the story or a scene animates and `qa.sh ui` then reads the previous dump: trust screenshots.
    `useReducedMotion` is read once at app start: restart the app after changing the animation scale.
    Expo Go's dev gear sits over the story's close button. The API only lets the last week be newly
    opened; an older week opens to `NOT_FOUND`. On the local dev DB a READY week is three completed
    `study_sessions` on two or more days (plus `daily_activity`), PARTIAL is one; the Coin choice needs the
    earned allowance used (move the user's `EARNED` row in `ai_weekly_recaps` to another `week_start`);
    Coin is a `ledger_entries` row (`unit = 'COIN'`).
  - **Related files:** `apps/mobile/src/app/(app)/weekly-recap.tsx`,
    `apps/mobile/src/components/recap/*` (the panel card is `recap-teaser-card.tsx`; the pure steps,
    tested by `src/lib/recap-flow.spec.ts`, are `recap-flow.ts`),
    `apps/mobile/src/app/(app)/(tabs)/dashboard.tsx`, `apps/mobile/src/lib/{coaching-api,recap-opened,request-id,art}.ts`,
    `packages/core/src/weekly-recap.ts`, `docs/plans/2026-11-13-mobile-weekly-recap-{design,plan}.md`.

- **2026-11-13 — Reward scenes, part 1: Coin, achievement and level (`apps/mobile`):**
  - **What was done:** `CelebrationProvider` (`src/providers/celebration-provider.tsx`) asks the server what
    is still unseen on entry, on every screen change and when the app returns to the front, then plays one
    scene at a time and acknowledges it: Coin first, achievements in the order earned, level-ups last. Everyday
    XP and the daily Coin are a toast (`ToastProvider`), never a scene. Nothing plays over a running study
    session. The queue and receipt rules moved to `@mentor/core` (`celebration-queue.ts`, `reward-sync.ts`);
    the web files re-export them.
  - **Gotchas:** A glow must be a radial gradient (`react-native-svg`); a flat tinted disc reads as a grey
    plate on the night sky. Level art is square with a white ground: cut it round under the progress tint
    like the web's `JourneyLevelMedallion`. Turkish upper-casing dots the I of "Coin" (`COİN`); the Coin
    eyebrow restores `COIN`.
  - **Part 2 (same day): streak celebration + Puhu's thought cloud.** `StreakScene` is the web's
    `StreakCelebration` (peaked orange sheet, flame with the day count, seven-day row, "Devam ediyorum");
    the provider reads it off the `["coaching","today"]` query: the first value after sign-in is the
    baseline, any later growth (`didStreakCreditToday`, now in `@mentor/core`) plays it, so screens need
    no wiring. It goes before Coin and the server queue, but never replaces a scene already on screen.
    The web's animated `fire-anime.svg` cannot play in React Native, so the flame is drawn with
    `react-native-svg`. The mood reply moved from an inline card into `PuhuSpeechModal`
    (`components/panel/`): the web's cloud outline, the two-dot trail, Puhu's speaking frames (masked for
    Premium), letter-by-letter words; Premium gets `POST /v1/coach/mood-reflection` with Puhu "writing"
    until it lands, everyone else the rule-based line. The cloud waits while a reward scene is on screen
    (`useCelebrations().active`). The Plan screen now asks for unseen rewards after every change.
  - **Part 3 (same day): the weekly chest's opening scene.** `ChestScene` (`components/celebrations/`) is
    the web's `ChestScene` upright set: the 9:16 desk covers the screen from the desk up, one lamp per
    target day on the brass strip (lit ones twinkle), the title over the shelves and "Sandığı aç" /
    "Sonra" on the desk. Opening: the lamps flow into the lock, `chest-open-tall.mp4` plays (`expo-video`,
    muted, tap to skip, a clip that cannot play skips to the note), then the open still dims and blurs
    under the taped note (Caveat handwriting, `@expo-google-fonts/caveat`, glasses or mask signature) and
    the reward: Coin or XP, the cap-held message, or Puhu's "Pazartesi" bubble. One haptic where the
    web plays the Coin chime. A ready or opened chest on the panel opens the scene (an opened one goes
    straight to the note); a chest still filling does nothing yet. The chest's Coin receipt is held from
    the reward queue again (`isHeldChestReceipt`); `POST /v1/economy/weekly-chest/open` acknowledges it.
  - **Reduced motion:** every scene and the cloud read Reanimated's `useReducedMotion`: everything stands
    in place, no loops, words appear at once; the haptic stays. The chest skips the clip and crossfades the
    two stills.
  - **Not yet:** the weekly recap story; the chest's info sheet for a chest still filling and the app's
    "chest is ready" notice. Toasts replace each other instead of stacking and stay 2.6 s, or
    60 ms per character for a longer text (`toastMs`). After a study session the streak scene plays once the
    student leaves the session screen (the web shows it on the session's done screen); not yet checked on a
    device. The chest scene is checked on Android only.
  - **Gotchas (chest):** `VideoView` inside a `Modal` must be `surfaceType="textureView"` and stay at full
    opacity: Android's default surface view, or a texture view set to opacity 0, punches a hole through
    the Modal's window and the panel shows through. A player with no source (reduced motion, revisit)
    reports `playToEnd` at once, so only the flow/clip phases react to it. Caveat leans right: the note's
    text keeps 4dp of right padding or Android clips the last letter.
  - **QA gotchas:** start Expo without `CI=1` (CI mode turns file watching off and the phone keeps an old
    bundle). `uiautomator dump` hangs while the streak scene's loops run; take a screenshot instead. A ready
    chest needs five active days: on the local dev DB, `daily_activity` rows (`has_session = true`) for the
    week's earlier days do it, and clearing `user_quest_progress.revealed_at` for
    `weekly.effort-allowance` puts an opened chest back to ready.
  - **Related files:** `apps/mobile/src/components/celebrations/{scene-shell,scenes,streak-scene,chest-scene}.tsx`,
    `apps/mobile/src/components/panel/{mood-row,puhu-speech-modal,chest}.tsx`,
    `apps/mobile/src/providers/{celebration,toast}-provider.tsx`,
    `apps/mobile/src/lib/{rewards-api,premium,art,fonts}.ts`, `apps/mobile/src/lib/chest-note.spec.ts`,
    `packages/core/src/{celebration-queue,reward-sync,streak-celebration}.ts`.

- **2026-11-21 — Faz 1: Full-Scope Mobile Topluluk Web-Parity & Android QA (`apps/mobile`):**
  - **What was done:** Enabled full student community scope (`STUDENT_CORE_ONLY = false` in `src/lib/release-scope.ts`, restoring the 5-tab `RoleTabBar` with `Topluluk` and moving `Ayarlar` behind the top-left avatar). Extended `resolveMobileNotificationDestination` (`src/lib/notifications-view.ts`) for `/community/{member,question,message,saved}` routes and forwarded `roomId` into `startStudySession` (`study-session.tsx`). Added `src/lib/{forum-api,forum-api-types,community-view}.ts`, upgraded `src/lib/community-api.ts` (`fetchPublicProfile`, `fetchProfileAchievements`, `followUser`, `unfollowUser`, `fetchFocusingNow`), built modular Community components (`src/components/community/{community-avatar,moderation-sheets,forum-poll-card,feed-post-card,community-composer-sheet,community-reply-card,community-hub-view,community-feed-view,forum-zones-view,study-rooms-view,leaderboard-view}.tsx`), rebuilt `(tabs)/community.tsx` (5-tab underline `SlidingTabs`: `Keşfet`, `Akış`, `Odalar`, `Masalar`, `Lig`), and added 4 Stack screens (`community-{thread,member,search,saved}.tsx`).
  - **Usage:** `pnpm --config.verify-deps-before-run=false --filter @mentor/mobile test | typecheck | lint`. Community tab opens Hub/Feed/Zones/Study Tables/League; Search & Saved open from the top header icons; threads, Q&A answers, comments, and member profiles push cleanly onto the `(app)` Stack with Android back unwinding.
  - **Gotchas:** (1) `(tabs)/_layout.tsx` already mounts `<AppHeader />`, so tab screens like `(tabs)/community.tsx` must NOT add `paddingTop: insets.top`. (2) `ForumQaService.getQuestion` omits `capabilities` on `question`/`answers`, so `FeedPostCard`/`CommunityReplyCard` combine `capabilities?.canDelete` with `user?.id === authorId` to display author Delete (and suppress self-Report). (3) On narrow `360 dp` screens inside a `20 dp`-padded `PanelCard`, `community-hub-view.tsx` stacks `heroActions` vertically (`useWindowDimensions().width < 390`) so `"Share something"` never truncates. (4) `SlidingTabs` accepts `items` (`{ id, label }`) + required `accessibilityLabel`, and `AppText` uses `variant="micro"` (no `"eyebrow"` variant).
  - **Verified on `Puhu_Pixel`:** `411 dp TR Light` (5-tab bar, Hub, Feed tabs/filters, Zones join/leave, Composer post creation + `Selam Topluluk!` celebration trigger, Q&A thread reply + emoji reaction + coach bridge + bookmark + Saved + delete + back navigation, Study Table create/invite/seats/close, All-Time & Weekly League + reset countdown, Search, Member Profile tabs/stats, Settings via avatar) and `360 dp EN Dark` (`Discover`, `Feed`, `Rooms`, `League`, `Chat` detail). Note: first-time `first_hello` achievement modal showed a transient dismiss error on device before succeeding (`204`) on direct API check.
  - **Related files:** `apps/mobile/src/lib/{release-scope,notifications-view,forum-api,forum-api-types,community-api,community-view}.ts`, `apps/mobile/src/i18n/{tr,en}.ts`, `apps/mobile/src/components/community/*`, `apps/mobile/src/app/(app)/(tabs)/community.tsx`, `apps/mobile/src/app/(app)/community-{thread,member,search,saved}.tsx`, `apps/mobile/src/app/(app)/study-session.tsx`.

- **2026-11-12 — Expo SDK 58, device function tour, design foundation & the Panel ("Bugün") at web parity (`apps/mobile`):**
  - **What was done:** Upgraded Expo SDK 53 → 58 (React Native 0.88, React 19.3, Reanimated 4) and taught Metro
    to resolve the monorepo's `./x.js` imports; the app had never booted before. Added the `STUDENT_CORE_ONLY`
    release flag (`src/lib/release-scope.ts`: community and the coach workspace hidden, coach accounts see
    `coach-on-web-screen.tsx`). Walked the student core loop on the Android emulator and fixed the blockers
    (signup payload, session restore on network errors, keyboard avoidance, reminder body, paginated memories,
    persisted theme/language, query cache cleared on account switch). Built the design foundation (Nunito in
    `src/lib/fonts.ts`, `AppHeader` + `ThemeLamp` + icon-only floating `RoleTabBar` in `src/components/navigation/`)
    and rebuilt the Panel from the web's phone layout in `src/components/panel/` (mood row, "Bugünün yolu" path
    card, week band, daily quests + weekly chest row, countdown, goal, journey, quest sheet, streak-rescue sheet,
    card-shaped skeleton). The path model moved to `@mentor/core` (`today-path.ts`) and the web re-exports it.
  - **Usage:** `pnpm --filter @mentor/mobile dev | test | typecheck | lint`. After editing `packages/ui/src/tokens.ts`
    or `packages/core`, rebuild them (`pnpm --filter @mentor/ui build`, `pnpm --filter @mentor/core build`):
    the mobile app consumes both from `dist`.
  - **Gotchas:** The API's `AuthOriginGuard` lets the native app through only for non-admin paths with
    `X-Client-Platform: mobile`, no `Origin` and no `Cookie`. Mobile copy has no ICU plurals (the formatter only
    substitutes `{name}`). On Android, remount a rounded view whose fill changes from transparent to a colour
    (`key`), or it stays square. Restart Expo with `--clear` after installing packages.
  - **Not yet on mobile:** reward scenes (coin, achievement, streak, chest opening, weekly recap), notebooks,
    vision board editor, push notifications, in-app purchase; iOS is untested.
  - **Related files:** `apps/mobile/src/components/{navigation,panel}/*`, `apps/mobile/src/lib/{art,fonts,layout,premium,release-scope}.ts`,
    `apps/mobile/src/app/(app)/(tabs)/dashboard.tsx`, `packages/core/src/today-path.ts`, `packages/ui/src/tokens.ts`,
    `apps/api/src/common/auth/auth-origin.guard.ts`.

- **2026-11-09 — Phase 2.6 Friend Invites (`PUHU-XXXXXXXX`), Coin Notebook Slot Unlocks, Puhu Memory Preferences, Weekly Rhythm Recap & EAS Build Profiles (`apps/mobile`):**
  - **What was done:** Added mobile Friend Invite card (`apps/mobile/src/components/settings/friend-invite-card.tsx` in `settings.tsx` calling `GET /v1/economy/invite` and `POST /v1/economy/invite/redeem` with `normalizeInviteCode` from `@mentor/validation` and native `Share.share`), `+1` Custom Notebook Slot Coin unlock in `apps/mobile/src/components/dashboard/economy-quests-card.tsx` (`GET/POST /v1/economy/notebook-slots` with `Idempotency-Key`), Puhu communication style & consent memory card (`apps/mobile/src/components/coach/coach-profile-memory-card.tsx` in `coach.tsx` calling `GET/PATCH /v1/coach/profile` and `GET/DELETE /v1/coach/memories`), Weekly Rhythm Recap (`Mentor Wrapped` in `weekly-ritual-and-vision-card.tsx` calling `GET /v1/coaching/weekly-review`), virtualized `FlatList` in `notifications.tsx`, and EAS build/release profiles (`apps/mobile/eas.json` for `development`, `preview`, and `production`).
  - **Usage:** `pnpm --filter @mentor/mobile dev | test | typecheck | lint`.
  - **Gotchas:** Coach accounts are excluded from `FriendInviteCard` (`!isCoach(user)`), matching backend invite eligibility rules. Notebook slot purchases must include both `Idempotency-Key` header and `{ expectedCost, expectedPurchasedSlots }` body.
  - **Related files:** `apps/mobile/eas.json`, `apps/mobile/src/lib/{coaching-api,coach-api}.ts`, `apps/mobile/src/components/settings/friend-invite-card.tsx`, `apps/mobile/src/components/coach/coach-profile-memory-card.tsx`, `apps/mobile/src/components/dashboard/{economy-quests-card,weekly-ritual-and-vision-card}.tsx`, `apps/mobile/src/app/(app)/notifications.tsx`.

- **2026-11-09 — Phase 2.5 Notification Center (`linkUrl` Deep-Link Router), Weekly Effort Chest, Vision Board & `Puhu’yla Planla` (`apps/mobile`):**
  - **What was done:** Extracted notification deep-link router (`resolveNotificationMobileRoute` in `packages/core/src/notifications.ts`) to map web/server notification `linkUrl`s (`/tr/panel`, `/koc/sohbet`, `/topluluk/oda/...`, `/plan`, `/analiz`, `/kocum`) to internal mobile routes while rejecting external URLs. Implemented `apps/mobile/src/lib/notifications-api.ts`, the mobile Notification Center & Channel Preferences screen (`apps/mobile/src/app/(app)/notifications.tsx`), the Dashboard Weekly Effort Chest & Goal/Vision Board card (`apps/mobile/src/components/dashboard/weekly-ritual-and-vision-card.tsx`), and the `Puhu’yla Haftalık Planı Uyarla` card (`apps/mobile/src/components/plan/puhu-plan-adapt-card.tsx` in `plan.tsx`).
  - **Usage:** `pnpm --filter @mentor/mobile dev | test | typecheck | lint`. Open Notification Center from Dashboard header chip or Settings (`/(app)/notifications`).
  - **Gotchas:** Always resolve notification `linkUrl`s through `resolveNotificationMobileRoute` (`@mentor/core`) so external URLs cannot hijack in-app routing. `applyCoachPlanAdaptation` requires strict `MOVE`/`ADD` payloads with `planRevision` hash.
  - **Related files:** `packages/core/src/{notifications,core.spec}.ts`, `apps/mobile/src/lib/{notifications-api,coaching-api,coach-api}.ts`, `apps/mobile/src/app/(app)/notifications.tsx`, `apps/mobile/src/components/dashboard/weekly-ritual-and-vision-card.tsx`, `apps/mobile/src/components/plan/puhu-plan-adapt-card.tsx`, `apps/mobile/src/app/(app)/(tabs)/{dashboard,plan,settings}.tsx`.

- **2026-11-09 — Phase 2.4 Community (Study Tables, Forum & Effort League) & Human Coach (`Mentorship`) Workspace (`apps/mobile`):**
  - **What was done:** Extracted study-room error classification and invite code normalization helpers (`classifyStudyRoomJoinErrorCode`, `normalizeStudyRoomCode`, `STUDY_ROOM_THEMES`, `STUDY_ROOM_CAPACITIES`) into `@mentor/core` (`packages/core/src/community.ts`, re-exported in `apps/web/src/lib/study-rooms.ts`). Implemented `apps/mobile/src/lib/{community-api,mentorship-api}.ts`, the 3-tab mobile Community screen (`apps/mobile/src/app/(app)/(tabs)/community.tsx` + `src/components/community/{study-rooms-view,forum-zones-view,leaderboard-view}.tsx` covering `MASA-XXXXXX` study tables, exam-scoped Forum zones/threads/comments/positive emoji reactions, and effort-only XP Weekly League), the Human Coach mobile workspace (`apps/mobile/src/app/(app)/(tabs)/{students,coach-profile}.tsx` + `src/components/mentorship/{coach-overview-header,student-report-panel}.tsx` covering seat usage, rotating invite codes, cohort/student AI briefs, risk-sorted student roster, attention marks, standing notes, and homework assignment), and the Student's `"İnsan Koçum"` card (`apps/mobile/src/components/settings/my-coach-card.tsx` in `settings.tsx` with transparent KVKK data-scope preview & double opt-in accept).
  - **Usage:** `pnpm --filter @mentor/mobile dev | test | typecheck | lint`.
  - **Gotchas:** Effort League ranks strictly XP (`Guardrail §0`); Forum carries zero Coin UI (`Guardrail §4 #3`); Human Coach views never receive raw Puhu chat, mood struggle notes, or notebook text (`Guardrail §4 #5`).
  - **Related files:** `packages/core/src/{community,core.spec}.ts`, `apps/mobile/src/lib/{community-api,mentorship-api}.ts`, `apps/mobile/src/components/{community,mentorship}/*`, `apps/mobile/src/components/settings/my-coach-card.tsx`, `apps/mobile/src/app/(app)/(tabs)/{community,students,coach-profile,settings}.tsx`.

- **2026-11-09 — Phase 2.3 Mock Exam Analysis, Mistake Notebook (`2/7/21` Days) & Puhu AI Coach Chat (`apps/mobile`):**
  - **What was done:** Extracted pure mock exam analysis & taxonomy helpers (`withScore`, `parseAnalysisTab`, `shouldNavigateAnalysisTab`, `paperSubjects`, `emptyScores`, `scoresFromMockExam`, `formatTrendDate`, `formatShortDate`, `trendForSparkline`, `subjectTotal`, `validateSubjectCounts`, `groupTopicsBySubjectName`) into `@mentor/core` (re-exported in `apps/web`). Implemented `apps/mobile/src/lib/{analysis-api,coach-api}.ts`, the 3-tab mobile Analysis & Mistake Notebook screen (`apps/mobile/src/app/(app)/(tabs)/analysis.tsx` + `src/components/analysis/{analysis-progress-view,mock-exam-entry-view,mistake-notebook-view}.tsx` covering Personal Record & Ghost comparison, Next Study Focus 1-click plan task, subject net averages, mock exam entry with auto-calculated blanks, and the `2/7/21`-day Mistake Notebook spaced review loop), and the mobile Puhu AI Coach Chat (`apps/mobile/src/app/(app)/(tabs)/coach.tsx` + `src/components/coach/coach-message-bubble.tsx` with conversation threads, starter & follow-up chips, verbatim `officialCountdown` data card, confirmable `ACCEPT`/`CANCEL` plan/session actions, RAG source badges, and `👍`/`👎` feedback).
  - **Usage:** `pnpm --filter @mentor/mobile dev | test | typecheck | lint`. From recent mock exam cards in Analysis, tapping `"Puhu ile değerlendir"` navigates to `/(app)/(tabs)/coach` with a prefilled prompt.
  - **Gotchas:** Zero Coin UI in the Puhu chat zone (`Guardrail §4 #3`); only the sheet a refused send opens (`components/coach/coach-unlock-sheet.tsx`) may show it. The composer never locks on a missing right: the API decides, because serious distress is answered for free. Official exam countdowns inside chat replies always render as verbatim data cards (`Guardrail §4 #1`). Net scores are computed exclusively by the backend (`POST /v1/mock-exams`); mobile only auto-calculates `blank = total - correct - wrong` on input rows via `withScore` from `@mentor/core`.
  - **Related files:** `packages/core/src/{analysis,core.spec}.ts`, `apps/mobile/src/lib/{analysis-api,coach-api}.ts`, `apps/mobile/src/components/{analysis,coach}/*`, `apps/mobile/src/app/(app)/(tabs)/{analysis,coach}.tsx`.

- **2026-11-09 — Phase 2.2 Daily Ritual (Dashboard), Weekly Plan, Study Session (Pomodoro) & Streak Rescue (`apps/mobile`):**
  - **What was done:** Extracted pure `Europe/Istanbul` plan calendar helpers (`todayInIstanbul`, `todayIso`, `isPastDate`, `shiftDate`, `weekStart`, `weekDates`, `monthIsoBounds`, `formatDateLabel`, `formatWeekdayShort`, `formatDayNumber`, `formatMonthDayShort`, `formatWeekRangeLabel`, `monthStart`, `shiftMonth`, `stepMonth`, `formatMonthTitle`, `formatTimeRange`, `taskStats`, `weekCompletionStats`, `groupPlanTasksByDate`) and Pomodoro session helpers (`DEFAULT_SESSION_PRESETS`, `parseInitialMinutes`, `parseInitialBreakMinutes`, `parseInitialPreset`, `parseInitialSelectedPresetId`, `formatTimerDisplay`) into `@mentor/core` (re-exported in `apps/web`). Implemented `apps/mobile/src/lib/coaching-api.ts` and modular mobile screens for Dashboard (`mood-checkin-card.tsx`, `streak-and-countdown-row.tsx` with verbatim official countdown data card and Coin-based Streak Rescue, `today-tasks-card.tsx`, `economy-quests-card.tsx`), Weekly Plan (`week-strip.tsx`, `plan-task-composer.tsx`, `plan-task-list.tsx` with origin badges and past-date read-only guard), and Study Session (`use-mobile-session-timer.ts` with `AppState` foreground timestamp sync across `25_5`, `50_10`, `custom`, and `stopwatch` modes, `session-done-card.tsx` micro-reflection, and `study-session.tsx`).
  - **Usage:** `pnpm --filter @mentor/mobile dev | test | typecheck | lint`. Tasks on Dashboard and Weekly Plan deep-link directly into `/(app)/study-session` with task ID, title, subject, and focus minutes pre-populated.
  - **Gotchas:** Official exam countdown is strictly rendered from server `CountdownDto` (`Guardrail §4 #1`). Timer calculation uses wall-clock `Date.now()` deltas + `AppState` active listeners so backgrounding never causes countdown drift.
  - **Related files:** `packages/core/src/{plan-dates,session,core.spec}.ts`, `apps/mobile/src/lib/coaching-api.ts`, `apps/mobile/src/components/{dashboard,plan,session}/*`, `apps/mobile/src/app/(app)/(tabs)/{dashboard,plan}.tsx`, `apps/mobile/src/app/(app)/study-session.tsx`.

- **2026-11-09 — Phase 2.1 Auth, Pilot Waitlist, 5-Exam Onboarding & SMS OTP Phone Verification (`apps/mobile`):**
  - **What was done:** Extracted onboarding step state machine (`nextOnboardingStep`, `previousOnboardingStep`, `onboardingProgress`, `ONBOARDING_MOTIVATION_KEYS`, `ONBOARDING_DAILY_GOALS`) and auth/waitlist flow helpers (`hasCompletedOnboarding`, `safeNextPath`, `postAuthDestination`, `isWaitlistOn`, `opensWaitlist`, `isWaitlistEmail`) into `@mentor/core` (re-exported in `apps/web`). Implemented full mobile `(auth)` screens (`welcome.tsx` 4-slide Puhu carousel, `login.tsx`, `signup.tsx` for Student & Coach with KVKK/terms consent, `forgot-password.tsx`, `waitlist.tsx`), the multi-step exam-agnostic Onboarding Wizard (`apps/mobile/src/app/(onboarding)/index.tsx` + `src/components/onboarding/*` across `KPSS · YKS · LGS · ALES · DGS`, KPSS variants, goal vision board upsert, daily focus goal, coach self-service registration, and `@username` setup), and Settings live 5-Exam switcher + Turkey SMS OTP verification (`src/components/settings/{exam-switcher-card,phone-verification-card}.tsx`).
  - **Usage:** `pnpm --filter @mentor/mobile dev | test | typecheck | lint`. Both Student and Coach accounts without `username && examType` are automatically routed to `/(onboarding)` via `hasCompletedOnboarding`.
  - **Gotchas:** Keep onboarding step files decomposed under `src/components/onboarding/*` (<250 lines per file). Never duplicate onboarding step order or waitlist admission checks outside `@mentor/core`.
  - **Related files:** `packages/core/src/{onboarding,auth-flow,core.spec}.ts`, `apps/mobile/src/app/(auth)/*`, `apps/mobile/src/app/(onboarding)/index.tsx`, `apps/mobile/src/components/onboarding/*`, `apps/mobile/src/components/settings/*`.

- **2026-11-09 — Phase 2.0 Shared Core & Mobile Foundation (`apps/mobile`):**
  - **What was done:** Extracted pure platform-agnostic navigation (`APP_NAV_ITEMS`, `filterVisibleNavItems`, `getMobileTabItemsForRole`, `isNavActive`), role surface routing (`isCoach`, `homePathForUser`, `isStudentOnlyPath`), feature availability gating (`blockedAppFeature`, `availableAppDestination`), and Turkish formatting (`greetingKeyForHour`, `firstName`, `dativeOf`, `genitiveOf`, `toLocaleUpper`) into `@mentor/core` (re-exported in `apps/web`). Added DOM-free `@mentor/ui/tokens` subpath export with `DESIGN.md` light/dark/scene tokens, radii, 3D play-ledge tokens, touch targets, and typography scale. Scaffolded `apps/mobile` (Expo SDK 58 + React Native 0.88 + Expo Router; upgraded from SDK 53 on 2026-11-11) with hardware-backed `expo-secure-store` refresh token rotation (`X-Client-Platform: mobile`), TanStack Query v5 (`AppState` focus sync), Zustand preferences, TR/EN voice-checked i18n catalog, base UI primitives (`AppText`, `Button`, `Card`, `Chip`, `TextField`, `Skeleton`, `StateView`), and role-aware `STUDENT` + `COACH` tab shell (`RoleTabBar`).
  - **Usage:** `pnpm --filter @mentor/mobile dev | typecheck | lint | test`. Configure `EXPO_PUBLIC_API_URL` for physical device testing.
  - **Gotchas:** Never import `@mentor/ui` root in `apps/mobile` (it depends on `react-dom` and `framer-motion`); always import `@mentor/ui/tokens`. Never create `+api.ts` routes in `apps/mobile/src/app`.
  - **Related files:** `packages/core/src/*`, `packages/ui/src/tokens.ts`, `packages/api-client/src/http.ts`, `apps/api/src/modules/identity/presentation/auth.controller.ts`, `apps/mobile/*`.

- **2026-11-27 — Android parity polish (`APP-142`):** System Back returns from student tabs to Panel before exiting. Unsaved mock exam results prompt before discarding, and disabled save explains the reason. Notebook sheets take precedence over queued reward scenes. Net and focus minute formatting use shared core rules. Profile fields show localized username validation and the keyboard can submit sign-in.
  - **Usage:** Verify on 360 dp with both themes. Open a weekly chest on web, then return to Android. Sign out on web to check that Android stays signed in. Delete a disposable account on web to check that the next Android request returns to Welcome.
  - **Gotchas:** Android can download DOCX, but opening contents requires an installed viewer. A general authenticated 401 checks the mobile refresh token without replaying the rejected operation.
  - **Related files:** `apps/mobile/src/app/(app)/(tabs)/{_layout,analysis}.tsx`, `apps/mobile/src/components/{analysis,navigation,onboarding,settings,vision-board}`, `packages/core/src/{analysis,session,plan-dates}.ts`, `packages/api-client/src/http.ts`.

- **2026-12-01 — Sign in with Apple on iOS (`APP-142`, App Store rule 4.8):** iOS login and signup show the official Apple button next to Google at the same size (both full-width pills); Android keeps the round Google icon and never shows Apple. The app sends a random nonce to the API and its SHA-256 to Apple. `POST /v1/auth/apple/mobile` verifies the identity token against Apple's JWKS (iss, aud = `APPLE_SIGN_IN_CLIENT_IDS`, exp, nonce), signs in a linked Apple ID, links an existing account only when both emails are verified, and otherwise follows the Google signup rules (consents + invite, else the waitlist code). Account deletion removes provider identities and revokes the stored Apple refresh token.
  - **Usage:** Set `APPLE_SIGN_IN_CLIENT_IDS` on the API (`GET /v1/auth/apple/status` turns the button on). Production also needs `APPLE_TEAM_ID`, `APPLE_SIGN_IN_KEY_ID`, `APPLE_SIGN_IN_PRIVATE_KEY`: without them no refresh token is stored and deletion cannot revoke. Needs a new iOS dev build (`expo-apple-authentication`, `expo-crypto`, `ios.usesAppleSignIn`).
  - **Gotchas:** Apple sends the name only on the first authorization; later sign-ins fall back to the email local part, or "Yoldaş" for a Hide My Email relay. A relay address never matches an invite, so it lands on the waitlist. Expo Go is skipped (its bundle id is not an accepted audience). Migration `0145_apple_sign_in` adds `user_auth_accounts.refresh_token` + `client_id`.
  - **Related files:** `apps/mobile/src/components/auth/{apple-auth-button,social-auth-buttons,google-auth-button}.tsx`, `apps/api/src/modules/identity/application/apple-auth.service.ts`, `apps/api/src/modules/identity/presentation/apple-auth.controller.ts`, `apps/api/src/modules/account/application/account-erasure.service.ts`, `apps/api/drizzle/0145_apple_sign_in.sql`.
- **2026-12-01 | APP-142 Faz 5–6 (release: invite links, push delivery).**
  - **Invite links open the app:** `src/app/davet/[code].tsx` (and `src/app/en/invite/[code].tsx`, the same screen) is the web invite landing in the app. A visitor or a student mid-onboarding sees the welcome; its buttons remember the code in SecureStore (`src/lib/pending-referral.ts`), and `(app)/_layout` brings the student back to the accept card once they are in (no silent redeem after onboarding). An onboarded student accepts with one button; one who already came with an invite, or can no longer use one, gets the standing card. There is no discount line, because the invite discount is a web checkout promise. Copy is in `src/i18n/invite-{tr,en}.ts`. The web serves `/.well-known/apple-app-site-association` and `/.well-known/assetlinks.json` (the fingerprints come from web env `ANDROID_APP_CERT_SHA256`, comma-separated). `app.config.ts` adds `associatedDomains` and the `autoVerify` intent filter for production only.
  - **Push delivery verified on devices:** an Expo push to a dev build arrived on the owner's iPhone (APNs) and on `Puhu_Pixel` (FCM; dev build `924c433d`, the first with `google-services.json`). Both tickets and receipts were `ok`.
  - **Fixes:** the Android channel no longer sets `sound: "default"`. That value names a bundled file, so it logged "Custom sound 'default' not found". `POST /v1/subscription/store/sync` now allows 30 calls a minute, up from 10. The app's wait after the store sheet asks every 3 s instead of 2 s, because 19 of 51 syncs had been answered with 429.
  - **Gotchas:** dev builds made before 2026-11-24 have no Firebase config, so `getExpoPushTokenAsync` fails on Android. To check an APK, search `resources.arsc` for `google_app_id`. An existing account whose push preference is on still has no token until the OS permission is granted: toggle Bildirimler → Push off and on.
- **2026-12-01 | APP-142 Faz 6 (App Review: community blocking)**
  - **Why:** App Store guideline 1.2 asks apps with user content to let people block abusive users. Before this, the app had reporting only. The review prep lives in `docs/plans/2026-12-01-app-review-prep.md`.
  - **What:** the post and reply menus have "Kullanıcıyı engelle" with a confirm dialog. Ayarlar → Engellenen kullanıcılar (`app/(app)/blocked-users.tsx`) lists blocks and removes them. Copy is in `src/i18n/blocks-{tr,en}.ts`. The API side is migration `0146_user_blocks` and `GET|PUT|DELETE /v1/forum/blocks`.
  - **Where the filter lives:** the `forum_threads_read` and `forum_posts_read` RLS policies skip authors the viewer blocked, which covers every user-context read. The discovery feed runs in SERVICE context and adds the same `not exists` check in `ForumDiscoveryRepository.listDiscoveryThreads`. Search and pinned threads use the same check (`notBlockedBy`); only the supporter/contributor name lists ignore blocks.
  - **Gotchas:** local `mentor` is a superuser, so RLS never applies to it. Prove a policy under `set local role` to a temporary non-superuser inside a rolled-back transaction. `forum.enabled` defaults to off; turn it on through `config_overrides` and restart the API, because the config cache only refreshes on write. Merging master moved it from `0144` to `0146`, after `0144_google_mobile_attempts` and `0145_apple_sign_in`.
- **2026-12-01 | APP-142 Faz 5 (push: drop dead tokens from receipts)**
  - **Why:** Expo's send ticket rarely says an app was uninstalled; Apple and Google report it later, in the receipt. Before this, those tokens stayed and every push to them failed quietly.
  - **What:** `MobilePushPort.send` returns the Expo ticket id and the port gained `getReceipts`. After a push, `SendPushHandler` queues `notifications.check-push-receipts` 15 minutes later (best effort: a queue error does not resend the push). `CheckPushReceiptsHandler` deletes tokens whose receipt says `DeviceNotRegistered` and logs other receipt errors. No migration: the job rides the existing `jobs` table.
  - **Gotchas:** receipts are kept for about a day, and a missing receipt is not retried. The API's job runner wakes itself when the 15 minutes are over.
