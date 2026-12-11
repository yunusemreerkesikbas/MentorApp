# Motion — shared transitions (`@mentor/ui`)

> Cross-cutting UI motion layer. Recipes from transitions.dev, tokens aligned to DESIGN.md §9 (no elastic/bounce).

## What

CSS motion tokens + `t-*` recipe styles live under `packages/ui/src/transitions/`, imported by the web entry via `@import "@mentor/ui/transitions.css"` in `apps/web/src/app/globals.css` (alongside `theme.css`). Nested imports inside `theme.css` are unreliable with Tailwind/Next — do not rely on them.

## How to use

```tsx
import {
  DigitPopIn,
  NotificationBadge,
  TextSwap,
  ShimmerText,
  TextsReveal,
  ShakeField,
  SuccessCheck,
  SkeletonReveal,
  LikeBurst,
  CheckBox,
  SlidingTabs,
  Toggle,
} from "@mentor/ui";
```

- Prefer these primitives over ad-hoc Framer for chrome micro-motion (badges, tabs, shakes, digit updates, settings toggles).
- Infrequent numbers only for `DigitPopIn` (XP, days, goal minutes). **Not** live 1Hz session timers.
- `SegmentPillControl` and `PlanViewSwitcher` use `SlidingTabs` (CSS pill), not Framer `layoutId`.
- Notification drawer ALL/UNREAD uses `SlidingTabs` `variant="underline"`.
- Settings switches use `Toggle` (no bounce overshoot).

## Gotchas

- Nested `@import` inside package CSS is dropped by Tailwind/Next — `transitions/index.css` is a **flattened single file**, imported from `globals.css` as `@mentor/ui/transitions.css`.
- `SlidingTabs` sets pill `transition` inline so the slide still runs if recipe CSS is missing.
- `SlidingTabs` snap effect must key off stable tab **ids**, not `items` array identity — parents recreate that array every render and would snap-cancel the slide.
- Do not stack Framer scale and `LikeBurst` pop on the same node.
- `SkeletonGroup` optional `loading` + `revealed` enables `SkeletonReveal`; parent must reserve height.
- Deferred (YAGNI): input-clear dissolve, spinning counter, streaming text, full toast recipe swap.

## Related files

- `packages/ui/src/transitions/*.css`
- `packages/ui/src/components/transitions/*`
- `packages/ui/src/theme.css` (imports)
- `apps/web/src/components/segment-pill-control.tsx`
- DESIGN.md §9

## Geliştirmeler (timeline)

### 2026-12-07 — Mobile theme lamp and sheet dismissal

- **What changed.** The lamp and Puhu toggle the same light/dark preference. Each tap restarts the cord pull. Form and waitlist sheets use the shared drag handle in place of the close icon.
- **Usage.** Tap Puhu or the lamp to change the theme. Drag a sheet's handle down to dismiss it or release a short drag to return it to its open position.
- **Gotchas.** Keep the lamp scene beside the header so the overhanging mascot can receive touches. Reduced Motion skips the cord pull. Sheets with `closeDisabled` block dismissal while a submission is pending.
- **Related files.** `app-header.tsx`, `theme-lamp.tsx`, `draggable-sheet.tsx`, `panel/primitives.tsx`, `waitlist-sheet.tsx`.

### 2026-10-01 — "Işık Yandı": a seekable scene engine for the achievement celebration

- **What:** The achievement celebration is a time-driven scene, not a framer-motion tree. The
  prototype's engine was ported to TypeScript: `scene-engine.ts` (cubic-bezier, framer's own damped
  spring equation and units, velocity kicks, keyframes, seeded noise), `scene-choreography.ts`
  (beats, springs, light colours, sound cues, deck layout), `scene-poses.ts` (where every part is
  at time `t`, pure and unit-tested). React renders the structure and owns the phase; one
  requestAnimationFrame clock (`use-scene-clock.ts`) writes transforms and opacities through
  `data-scene` refs (`scene-frame.ts`) and repaints three canvases (stars, light behind the card,
  light in front, `paint-*.ts`). The clock stops when nothing moves. Overshoot is allowed here only
  (DESIGN.md §9.1).
- **Usage:** Change motion in `scene-choreography.ts` and keep `design/achievement-scene/timeline.mjs`
  in step; re-render the film when the timing changes. To look at a frame, drive the page with
  Playwright's clock (`page.clock.install()`, `pauseAt`, `runFor`): it fakes `performance.now`,
  timers and requestAnimationFrame, so every screenshot lands on an exact scene time.
- **Gotchas:** Phase changes run on timers, never on frames (a background tab stops rAF and the CTA
  must still arrive). Canvases cap their backing store at 1.5× and 2.5 M pixels. Sound is
  synthesised once per session (`lib/achievement-scene-sfx.ts`); the voices the opening needs are
  rendered at mount, while the curtain is still invisible, and the rest in idle slots; the room is a
  convolver with the film's reverb as impulse response.
- **Related:** `apps/web/src/components/achievements/scene/*`, `apps/web/src/lib/achievement-scene-*.ts`.

### 2026-09-26 — ShimmerText ekran okuyucuya iki kez okunuyordu

- **What:** Parlama bandı `.t-shimmer::before { content: attr(data-text) }` ile çiziliyor; Chromium üretilmiş içeriği erişilebilirlik ağacına koyduğu için bekleme satırı ("Asistanın bakıyor…", "Hazırlık yazılıyor…") iki kez okunuyordu (`ariaSnapshot`: `paragraph: Asistanın bakıyor… Asistanın bakıyor…`, CDP'de 2 StaticText). `::before` artık boş alternatif metin taşır: `content: attr(data-text) / "";`. Görünüm piksel piksel aynı, azaltılmış hareket kuralı yerinde.
- **Usage:** değişmedi, `ShimmerText`.
- **Gotchas:** Önce düz `content: attr(data-text);` satırı kalır: alt metin sözdizimini tanımayan tarayıcı (Firefox) ikinci satırı atar, düz satıra düşer (orada tekrar okunma sürer). Görsel içerik taşıyan yeni bir `::before/::after` da aynı `/ ""` kuralını alır.
- **Related:** `packages/ui/src/transitions/index.css` (`shimmer-text.css` bölümü), `apps/web/e2e/coach-home.spec.ts` ("bir kez okunur").

### 2026-09-26 — Koç ekranlarında hareket (APP-111, Durak F)

- **What:** `/kocluk` ve `/kocluk/[studentId]` hareket aldı (tablo: DESIGN.md §9.1 "The coach's screens"). Tur ilerleme anı (✓ çizimi, bağlayıcı dolumu, sıradaki düğümün büyümesi, tek "Sıradaki" etiketinin kayması, sayının DigitPopIn'i), grafiklerin tek seferlik çizimi, bölümlerin iskeletten gelişi, panel başarı anı, planlayıcıda kayan gün vurgusu ve sırayla gelen taslaklar, akordeon ve alanların yükseklikle açılması, React `<ViewTransition>` ile yönlü sayfa kayması.
- **Usage:** `CoachCheck draw` (✓, `.coach-check` = SuccessCheck'in ≈350 ms hali), `useSuccessMoment().play()` (✓'yi gösterir, sonra çözülür; azaltılmış harekette hemen), `CountPop` (sayfa açıldığındaki sayı sabit, değişince DigitPopIn; başlığı cümleyi `aria-label` olarak taşır), `drawOrder(i)` + `.coach-draw-rise/grow-x/cell/pop`, `.coach-reveal`, `.coach-flash`, `.coach-glow`, `.coach-stagger`. Sayfa geçişi: `CoachPageTransition` her `page.tsx`'i sarar; bağlantılar `transitionTypes={["nav-forward"]}` ya da `["nav-back"]` taşır, `router.push(href, { transitionTypes })` da çalışır. Paylaşılan parçalar yeni hareketi isteğe bağlı prop'la alır, `/panel` değişmez: `PathItem animateReach`, `CompanionBubble reveal`, `ProgressLine fillClassName`.
- **Gotchas:** SkeletonReveal iki katmanı kalıcı olarak tek grid hücresinde tutar; iskeletinden kısa bir bölüm iskeletin yüksekliğinde kalır, bu yüzden koç bölümleri `.coach-reveal` kullanır. Çizim sınıfları `backwards` doldurur: bitmiş bir animasyon kalıcı `filter`/`scale` bırakmaz (kalıcı `filter`, `fixed` torunlar için içerme bloğu olur). `layout` animasyonu CSS `transition-transform` taşıyan bir öğeye konmaz (framer ile `transform` için çekişir); tur düğümünün boyut adımı bu yüzden sarmalayıcıda bir CSS `scale` animasyonu (`.coach-node-grow/shrink`). `AnimatePresence mode="wait"` ile gelen alanın odağı effect'le değil `autoFocus` ile verilir (alan eskisi çıktıktan sonra mount olur). Sürümü anahtarında taşıyan satırlar (takip) değişince yeniden mount olur; "az önce" bilgisi listeden gelir. View transition sırasında adlı öğeler (sayfanın kendisi ve kabuk) isabet testine girmez; kaymanın 300 ms'sinde anlamlı bir tık alınmaz, süre bu yüzden kısa. Kabuğun sabitleme kuralları `globals.css`'te, adların yanında: başka bir yüzey view transition kullanırsa kabuk yine yerinde kalır. Bir `Link`, önceden getirmesi bitmeden tıklanırsa sayfa tipsiz bir geçişte gelir ve kaymaz (kabul edildi). Tipsiz gezinme (tarayıcı geri tuşu, menü sekmesi) kaymaz. `layout` taşıyan liste satırlarına `layoutDependency` verin; yoksa üstlerindeki her yükseklik değişimi onları kaydırır. framer'ın `layout="size"`'ı kutuyu köşesinden büyütür; ortalanmış bir düğüm için CSS `scale` kullanın. framer, yükseklik animasyonu yeniden başlarsa `transitionEnd`'i uygulamayabilir.
- **Related:** `(coach)/_components/{coach-theme.css, coach-motion-config.tsx, coach-page-transition.tsx, count-pop.tsx}`, `components/mentorship/{coach-check.tsx, coach-motion.ts}`, `components/panel/{path-item,companion-bubble,progress-line}.tsx`, `components/app-nav.tsx` (`viewTransitionName`), `src/types/react-canary.d.ts`.

### 2026-09-08 — Bulut geçişi hiç ilerlemiyordu (APP-089'da bulundu)

`CloudTransitionProvider` faz makinesi doğruydu (`cloud-transition.spec.ts` onu zaten
doğruluyordu) ama bileşen makineyi hiç çeviremiyordu: dıştaki overlay `initial={false}` ile
mount oluyordu, bu da framer-motion'a *"animate hedefine animasyonsuz atla"* demek. Animasyon
olmayınca **`onAnimationComplete` hiç ateşlenmiyor** — ve o callback, `"covered"` event'ini
dispatch eden ve `navigate()` çağıran **tek** yer.

Sonuç: faz sonsuza kadar `"covering"` kalıyor, yönlendirme hiç olmuyordu. `ROUTE_CHANGE_TIMEOUT_MS`
kaçış kapısı da kurtarmıyordu, çünkü o effect yalnız `"covered"` fazında arm ediliyor ve o faza
hiç ulaşılmıyordu.

**Sahadaki belirti:** onboarding'i bitiren kullanıcı, tam ekran bulut overlay'inin altında
tamamlama ekranında kalıyordu. `startCloudTransition` çağıran her yer etkileniyordu; APP-089'un koç
dalı `/kocluk`'a inmediği için fark edildi, ama **öğrenci akışı da aynı şekilde takılıyordu.**

**Düzeltme:** dış `motion.div` `initial={{ opacity: 0 }}` aldı, yani gerçek bir mount animasyonu
var ve tamamlanınca callback ateşleniyor. İçteki `CloudFallbackLayer` transform'ları `initial={false}`
kalmaya devam ediyor — onlar callback'e bağlı değil.

**Gotcha:** faz geçişi bir animasyon callback'ine bağlı olduğu sürece, bu overlay'de
`initial={false}` kullanılamaz. Regresyon koruması unit testte değil (reducer zaten yeşildi),
`apps/web/e2e/coach-onboarding.spec.ts` içindeki URL assertion'ında.

**İlgili:** `apps/web/src/lib/cloud-transition.tsx` · `apps/web/e2e/coach-onboarding.spec.ts`


### 2026-09-06 — CoinCelebration modularity & multi-flow integration

- **What:** Modüler `CoinCelebrationVisual` (3D Lottie coin + tek seferlik burst + altın aura) ve `CoinCelebrationCard` (yerleşik zafer kartı) bileşenleri geliştirildi. `CoinCelebration` tam ekran modalı bu görsel çekirdekle sadeleştirildi (<250 satır). `economy-quests-card.tsx` içindeki `QuestSection` tamamlanma durumuna yerleşik 3D zafer kartı entegre edildi. `EconomyInviteCard`, `verify-email`, `checkout-result-content`, `panel-shell` ve `session-done-state` temas noktalarındaki coin kazanımları `notifyCoinCelebration` ile bağlandı. `CoinCelebrationProvider` kök `layout.tsx` seviyesine taşınarak evrensel hale getirildi.
- **Usage:** Modal için `notifyCoinCelebration(amount, label?)`; kart/ekran içi yerleşik zafer durumu için `<CoinCelebrationCard ... />`.
- **Gotchas:** `prefers-reduced-motion: reduce` altında yay animasyonları sıfırlanır, `motion.ul` exit prop'u `undefined` döner; görsel zenginlik ve tebrik metinleri statik olarak korunur.
- **Related:** `coin-celebration.tsx`, `coin-celebration-visual.tsx`, `coin-celebration-card.tsx`, `quest-section.tsx`, `economy-quests-card.tsx`, `coin-celebration-context.tsx`.

### 2026-09-04 — SlidingTabs slide fix

- **What:** Pill now animates on tab change. Root cause: `useLayoutEffect` depended on `items` array identity; consumers recreate that array every render, so the pill snapped before paint and the slide never showed.
- **Usage:** unchanged — `SlidingTabs` / `SegmentPillControl`.
- **Gotchas:** Snap only on mount/resize/structure (`itemsKey` of ids); animate on `value` change.
- **Related:** `sliding-tabs.tsx`.

### 2026-09-04 — Drawer underline tabs + Toggle

- **What:** Notification drawer ALL/UNREAD → `SlidingTabs` `variant="underline"` (sliding bar, same measure/tween as pills). New `Toggle` primitive + CSS (smooth travel, no bounce) wired on profile notification preference rows.
- **Usage:** `SlidingTabs` `variant="underline"` for underline chrome; `Toggle` from `@mentor/ui` for settings switches (`.is-init` only after first click).
- **Gotchas:** Gallery toggle bounce mapped to `--ease-smooth-out` / zero overshoot. Flatten `transitions/index.css` after recipe edits (no nested `@import`).
- **Related:** `notification-drawer-panel.tsx`, `sliding-tabs.tsx`, `toggle.tsx`, `toggle.css`, `notification-settings.tsx`.

### 2026-09-04 — SkeletonReveal expansions (client shells)

- **What:** Wired `SkeletonGroup` `loading`+`revealed` (SkeletonReveal) on community hub, knowledge, analysis, community member profile, leaderboard (summary + window board), and zone sidebar room list. Extracted shared skeleton blocks where Suspense fallbacks remain (`KnowledgeSkeletonBlocks`; analysis blocks for shell reuse). Subscription shell already compiled with the same pattern (verified, no change).
- **Usage:** Keep disabled/error early returns; drop `if (loading) return <Skeleton/>`; outer layout stays mounted; `readyBody` uses a min-height placeholder until data exists.
- **Gotchas:** Suspense-only fallbacks (e.g. knowledge page) stay mount/unmount — no shared parent tree. Multi-column layouts must wrap grid/flex inside the reveal layers (not on the outer `main` alone).
- **Related:** `hub-shell.tsx`, `knowledge-shell.tsx`, `analysis-shell.tsx`, `community/member/.../profile-shell.tsx`, `leaderboard-screen.tsx`, `zone-sidebar.tsx`, `subscription-shell.tsx`.

### 2026-09-04 — Shared transitions layer (transitions.dev → @mentor/ui)

- **What:** Motion tokens + recipe CSS (flattened `transitions/index.css`) + React primitives; wired notification badge, auth shake/checkbox, dashboard shimmer/text swap/reveal, SlidingTabs (plan/analysis/feed/calendar/roster), LikeBurst on community heart, DigitPopIn on XP/coin/countdown/session goal, SuccessCheck on session done / coach action / goal reached. SkeletonReveal live on my-coach, profile, and mentorship roster (grid-stack CSS + one-frame reveal delay).
- **Usage:** Import primitives from `@mentor/ui`; styles via `@import "@mentor/ui/transitions.css"` in web `globals.css`. `SkeletonGroup` `loading`+`revealed` for in-place skeleton→content.
- **Gotchas:** No live-timer digit animation; no bounce easings; nested CSS `@import` broken under Tailwind/Next — use flattened file; Suspense fallbacks stay mount/unmount (no shared tree); Framer remains for overlays/pickers.
- **Related:** files listed above.

### 2026-10-02 — Spotlight name, beam and neighbour travel

- **What:** The level name is a visible heading beneath the badge; wall lettering stays decorative with a slightly stronger ambient ink. The warm cone and cool penumbra now reach the viewport floor with a soft distance fade. Neighbour travel uses the clicked badge rectangle to enter from its actual position and size, with a 250 ms beam reach and 450 ms badge settlement.
- **Usage:** Open a level badge from the panel/profile, then select the adjacent level. Navigation waits until the initial sweep or current travel settles; close/Escape and focus restoration stay available.
- **Gotchas:** Reduced-motion replay keeps a fixed light and immediate badge travel; celebration retains its calm card fallback. No new assets or runtime.
- **Related:** `components/journey-levels/spotlight/{journey-spotlight-scene,stage-backdrop,spotlight-lamp,spotlight-choreography}.tsx` (choreography is `.ts`), `e2e/panel.spec.ts`.
