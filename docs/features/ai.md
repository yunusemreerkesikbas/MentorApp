# AI Companion — Puhu (`modules/ai` · W3)

> Puhu AI companion (`/koc/sohbet`), `Puhu’yla planla`, daily greeting, mood & session reflections,
> Weekly Recap & Deep Analysis narration, Vision topic classification, and pgvector RAG.

---

## 1. Overview & Architecture

`AIModule` is the intelligence layer of PuhuKoç. It uses **structured context injection (never model
training or fine-tuning)** over a provider-neutral `LlmPort` (`OpenAI` default) and `VisionPort`
(`OpenAI` in production; `Gemini` kept as an env-switch fallback).

- **Identity & Voice (`docs/copy/voice.md`):**
  - In user-facing UI and chrome, the AI coach is named **Puhu** (`"Puhu, yapay zekâ koçun"`, `"Puhu’yla planla"`; Turkish writes `"yapay zekâ"`, never `"AI"`).
  - Inside chat replies and reflections (`modules/ai/prompts/`), Puhu speaks in the **Companion** register: calm, warm, first-person (`"Ben buradayım"`), without exclamation marks or bird/mascot jokes.
- **Hard Guardrails (`AGENTS.md` §4):**
  1. **Official exam facts (§4 #1):** A deterministic intent resolver intercepts official dates, processes, and placement rules *before* any LLM call, budget check, or quota spend, returning verified data cards or Knowledge Center articles.
  2. **Vision = Classification Only (§4 #2):** `PhotoCategorizeService` maps a question photo to its exam `subject`/`topic` and **never** solves or explains the question.
  3. **No Unconditional Free AI (§4 #4):** Every student AI endpoint requires Premium (`PremiumGuard`), an earned/Coin-unlocked right (`EconomyService`), a coach-sponsored seat, or a configured feature taste.
  4. **Student → Coach Privacy (§4 #5):** Chat messages (`coach_messages`) and structured memories (`coach_memory_facts`) are strictly self-only (RLS `app.user_id`) and are never exposed to a human coach (`MentorshipModule`).
  5. **KVKK (§4 #6):** `CoachEvidenceService` strips PII before building prompts; provider calls use no-training APIs; `ai_usage` and memory tables cascade on account erasure.

---

## 2. Core Capabilities & Current Rules

### 2.1 Puhu Chat & Structured Memory (`/koc/sohbet`, `/v1/coach/chat*`)
- **Turn Planning (`CoachTurnPlanner`):** Deterministically selects turn intent, tone, up to 3 verified study facts (`usedEvidence`), and at most 1 user-confirmable Coaching action (`POST /v1/coach/messages/:id/action`). The student's support style sets how the reply opens and their directness sets how plainly the step is said. Low mood, anxiety, progress and procrastination decide the tone before either preference.
- **Dual Rolling Quotas (`2026-11-04`, migration `0140`):** Premium chat (`chat`, `chat/stream`, `regenerate/stream`) enforces both `ai.chat.daily_limit` (rolling 24h) and `ai.chat.monthly_limit` (rolling 30d). Exhaustion returns `429 AI_CHAT_QUOTA_EXCEEDED` with `details.retryAt`; `GET /v1/coach/access` exposes `dailyMessagesRemaining`, `monthlyMessagesRemaining`, and `retryAt`.
- **Consent-Based Memory (`/v1/coach/profile`, `/v1/coach/memories`):** Stores only allowlisted, normalized facts when the student opts in; students can inspect, edit, or delete individual facts at any time.

### 2.2 `Puhu’yla planla` (Adaptive Planning & Coin Previews)
- **Premium Path:** `GET /v1/coach/plan-adaptation/brief` seeds the 4-step wizard (no model call); `POST /v1/coach/plan-adaptation` generates a non-mutating 7-day `MOVE`/`ADD` preview with `usedEvidence` (displayed on the falling-notes `.plan-coach-night` stage).
- **Coin Unlock Path (`/v1/coach/plan-previews/*`):** Opens the shared `UnlockChoice` sheet before the wizard (`200 Coin` default, 1 per rolling 24h). Reserves AI budget before generation and settles Coin only after a valid preview is persisted (`Idempotency-Key` required).

### 2.3 Weekly Recap (`Wrapped`) & Deep Analysis Narration (`/v1/coach/weekly-recaps/*`)
- **Single Owned Report (`2026-11-01..04`):** One acquisition (Premium, earned quest right, or `250 Coin` via `UnlockChoice`) generates and freezes both the Weekly Recap story narration and the `deepAnalysis` comparison snapshot (`schema-weekly-recaps.ts`).
- **Recommendation Follow-Up (`GET .../follow-up`, `POST .../plan-task`):** Turns the report's suggested focus subject into a tracked plan task and measures next week's progress without an extra LLM call.

### 2.4 Daily Greeting, Mood & Session Reflections, Ghost & Vision Notes
- **Per-Feature Concurrency & Regeneration Guards (`ai-generation-guard.ts`, `2026-11-05`):** Every generation service (`DailyGreetingService`, `MoodReflectionService`, `SessionReflectionService`, `GhostNarrationService`, `VisionNoteService`, `WeeklyReviewNarrationService`, `PlanAdaptationService`, `PhotoCategorizeService`, and Mentorship brief/suggestion services) runs inside `withUserFeatureLock` and enforces `assertWithinFeatureDailyCap`. Concurrent requests coalesce onto cache, and locale/state thrashing cannot bypass daily generation ceilings.

### 2.5 Budget & Kill-Switches
- **Global Kill-Switch:** `AI_PROVIDER=disabled` (env) or `ai.enabled=false` (admin config) disables all model calls cleanly (`GET /v1/app/availability` reports `aiCoach: false`).
- **Monthly Budget Cap:** `ai.budget.monthly_cap_usd_cents` reserves and settles estimated `cost_micros` in `ai_usage` across all LLM, embedding, and Vision calls (returning `503 AI_BUDGET_EXCEEDED` when reached).

---

## 3. API Surface

| Endpoint | Purpose |
|---|---|
| `GET /v1/coach/access` | Chat access mode (`PREMIUM`\|`COIN`\|`NONE`), daily/monthly remaining, `retryAt` |
| `POST /v1/coach/chat`, `POST /v1/coach/chat/stream` | Multi-turn or SSE streaming chat with Puhu |
| `POST /v1/coach/conversations/:id/regenerate/stream` | Regenerate last reply (SSE; shares chat quota) |
| `GET\|DELETE /v1/coach/conversations{,/:id,/:id/messages}` | Conversation list, message history, and thread deletion |
| `POST /v1/coach/messages/:id/action`, `PATCH .../feedback` | Accept/cancel suggested plan/session action; 👍/👎 feedback |
| `GET\|PATCH /v1/coach/profile`, `GET\|PATCH\|DELETE /v1/coach/memories{,/:id}` | Communication preferences and structured cross-thread memory |
| `GET /v1/coach/plan-adaptation/brief`, `POST /v1/coach/plan-adaptation` | Premium `Puhu’yla planla` wizard brief and 7-day adaptation preview |
| `GET /v1/coach/plan-previews/{access,brief,:id}`, `POST .../{,/:id/confirm}` | Coin-unlocked `Puhu’yla planla` preview & settlement |
| `GET /v1/coach/weekly-recaps/access`, `GET\|POST /v1/coach/weekly-recaps/*` | Owned Weekly Recap + Deep Analysis report & follow-up task |
| `POST /v1/coach/{daily-greeting,mood-reflection,ghost-narration,vision-note}` | Cached contextual Puhu reflections and notes |
| `GET /v1/coach/photo-access`, `POST /v1/mock-exams/:id/categorize-photo` | Vision topic classification (`VisionPort`) |
| `POST /v1/admin/ai/reembed`, `GET /v1/admin/metrics/{ai,coach-feedback}` | Admin RAG re-embedding, LLM spend metrics, and feedback stats |

---

## 4. Geliştirmeler (Condensed Milestone Timeline)

- **2027-01-02 — One place for past chats, one for Puhu’s settings (app and web).** “Sohbetlerin” groups chats by day, shows the time and message count, loads older pages and deletes from a ⋯ menu. “Puhu’nun ayarları” opens from it and holds the support style, directness, memory switch and saved facts. Each choice saves on tap and goes back when the save fails. Below 1024 px the web uses the same bottom sheet as the app; the left drawer and the memory dialog are gone. No API change. See [day groups](../../packages/core/src/chat-history.ts), [app sheet](../../apps/mobile/src/components/coach/coach-history-sheet.tsx), [app settings](../../apps/mobile/src/components/coach/coach-settings-sheet.tsx), [web list](../../apps/web/src/app/%5Blocale%5D/(app)/coach/_components/coach-conversation-list.tsx) and [web settings](../../apps/web/src/app/%5Blocale%5D/(app)/coach/_components/coach-settings-window.tsx).

- **2027-01-02 — Every Puhu style choice changes the chat (`mentor-v2.2`).** Nine support and directness pairs used to give three tones: `ACTION` and `GENTLE` directness did nothing, and `EMOTIONAL` hid `DIRECT`. Now `EMOTIONAL` opens with reassurance, `ACTION` opens with the step, `GENTLE` offers the step as an option and `DIRECT` states it plainly. `BALANCED` and a missing preference add nothing to the prompt. Low mood, anxiety, progress, procrastination and serious distress ignore the preferences and keep their prompts. In the admin feedback breakdown, `tone=DIRECT` now counts only procrastination turns, so compare before and after by `strategyVersion`. See [turn planning](../../apps/api/src/modules/ai/domain/coach-turn-planner.ts) and [the chat prompt](../../apps/api/src/modules/ai/domain/mentor-prompt.ts).

- **2026-12-12 — Puhu chat uses context relevant to the current message.** Greet Puhu or ask who it is to get a direct reply. Bring up your own mood to let Puhu consider your recorded check-in where it helps. The API removes fixed mood openings from new replies and from the history sent to the model. Previously saved messages still appear as written. See [turn planning](../../apps/api/src/modules/ai/domain/coach-turn-planner.ts) and [reply rendering](../../apps/api/src/modules/ai/domain/personalization-marker.ts).

- **2026-12-11 — Compact mobile Puhu chat.** Open Puhu to see the solid theme canvas and the short privacy reminder with an inline policy link. The policy explains message transfers. The composer shows the remaining allowance from five messages and keeps access messages visible when chat is blocked. See [Coach chat chrome](../../apps/mobile/src/components/coach/coach-chat-chrome.tsx).

- **2026-12-11 — Android chat parity.** The chat uses the same light and dark canvas tokens as web. Starter and follow-up prompts keep a visible outline on the solid canvas. Premium Puhu is scaled to the web's phone layout, and the smaller send icon keeps the native 44 dp tap area. See [mobile chat](../../apps/mobile/src/app/%28app%29/%28tabs%29/coach.tsx) and [chat chrome](../../apps/mobile/src/components/coach/coach-chat-chrome.tsx).

- **2026-12-07 — Puhu chat uses a solid canvas.** Open Puhu on web or mobile to see the white light-theme background. The composer footer reminds students that personal details are optional and links to the privacy policy, which explains how messages may be transferred. Text can wrap when space is limited. See [web composer](../../apps/web/src/app/%5Blocale%5D/%28app%29/coach/_components/coach-composer.tsx) and [mobile composer](../../apps/mobile/src/components/coach/coach-chat-chrome.tsx).

- **2026-12-07 — Mobile chat explains insufficient balance.** When the API denies a new message because of insufficient balance, the composer explains the reason and hides the remaining daily count until sending is available again. Saved conversations stay readable, and the composer does not display a balance or per-message price. See [mobile composer access](../../apps/mobile/src/lib/coach-composer-access.ts) and [composer](../../apps/mobile/src/components/coach/coach-chat-chrome.tsx).

- **2026-12-09 — One provider: OpenAI `gpt-6-luna` for text and vision.** `gemini-2.0-flash` (the old vision default) was shut down by Google on 2026-06-01 and `gpt-4o-mini` retires on 2027-01-14. render.yaml now sets `OPENAI_MODEL=gpt-6-luna` and `VISION_PROVIDER=openai`. GPT-5 and later reasoning models reject `temperature`, so the OpenAI adapters send `reasoning.effort` (`minimal` for the GPT-5 family, `none` for newer models) instead, which keeps the small output caps for the answer. Prompt eval (20 cases, 3 runs) showed at most 2 hard fails (one, `plan-adaptation-note-free-days-tr`, fails on every model) and fewer review warnings than `gpt-4o-mini` at about two-thirds of the cost. See [sampling params](../../apps/api/src/modules/ai/infrastructure/adapters/openai-responses.util.ts) and [model pricing](../../apps/api/src/config/ai-model-pricing.ts).
- **2026-12-07 — Puhu chat chrome and copy parity.** Web hides the Coin balance on the Puhu chat route in desktop and mobile chrome. XP remains visible when enabled. Android and iOS show a Copy reply button on saved Puhu replies with localized clipboard feedback. The Expo Clipboard dependency must be present in the installed binary. See [web app navigation](../../apps/web/src/components/app-nav.tsx) and [mobile copy action](../../apps/mobile/src/components/coach/coach-copy-reply-button.tsx).
- **2026-12-07 — Web history scroll position.** Load older messages from the top of a Puhu thread to read previous pages. The first existing message stays in place after React commits the older page, including when the last page removes the load button. The scroll anchor is discarded on failed requests or when switching threads. See [web transcript](../../apps/web/src/app/%5Blocale%5D/%28app%29/coach/_components/coach-transcript.tsx) and [history smoke cases](../../apps/web/e2e/coach.spec.ts).
- **2026-12-07 — Shared monthly AI budget defaults to USD 10.** The application uses `ai.budget.monthly_cap_usd_cents=1000` in environments with no override. Verify the effective value under Admin → Config before rollout, since a persisted override takes precedence. The guard uses a UTC calendar month and reserves capacity before provider requests. See [the config catalog](../../apps/api/src/common/config/config.catalog.ts) and [the budget guard](../../apps/api/src/modules/ai/application/ai-budget.guard.ts).
- **2026-12-06 — Mobile Puhu message history.** Open a long Puhu conversation and scroll to its oldest loaded message to use “Load older messages.” If that request fails, the transcript stays visible and offers a retry. The list keeps the reading position during a reply and exposes “Jump to latest messages” when scrolled away. Tapping a prompt focuses the draft, which still needs an explicit send. History uses the existing paginated messages endpoint. Related files include `apps/mobile/src/components/coach/coach-transcript.tsx`, `apps/mobile/src/lib/coach-message-history.ts`, and `apps/mobile/src/app/(app)/(tabs)/coach.tsx`.

- **2026-11-27 — Puhu copy parity.** Open Puhu chat to see the localized privacy and chat allowance copy. On the Panel, the mood reply uses Puhu’s name in its badge on web and Android. Quota rules and data sharing behavior are unchanged. See the web message catalogs, `puhu-speech-modal.tsx`, and mobile `src/i18n/{tr,en}.ts`.

- **2026-11-21 — Puhu mobile state hardening & controlled live OpenAI Android verification (`apps/mobile`):**
  - **What was done:** Eliminated initial `<CoachWelcome />` flash on thread hydration, bounded `<ScreenLoadingSkeleton />` inside `flex: 1; overflow: "hidden"` so `CoachComposer` stays above `RoleTabBar` on `360×760 dp`, gated starter/follow-up chips while loading or errored, added `StateView` retry recovery on `messagesQuery.isError`, disabled `TextInput` when `!canChat`, localized memory fact keys/values in TR & EN, surfaced `deleteMemoryMutation.error` and bubble `actionError` states, invalidated `["economy", "balance"]` in `refreshCoach` so `AppHeader` Coin updates right after a turn, and added bottom breathing room (`space.xl`) on `CoachWelcome`.
  - **Verification (Android `Puhu_Pixel`, live `AI_PROVIDER=openai` / `gpt-4o-mini`):** Verified official countdown interception (`0 Coin`, verbatim KPSS `39 gün · 30 Aralık 2026 · ÖSYM` card), live `gpt-4o-mini` turn (`607` prompt + `76` completion tokens, `50 -> 0 Coin`, calm `Companion` register without `!`), real `CREATE_PLAN_TASK` action confirmation (`Uygula -> Uygulandı`), automatic post-spend composer lock (`0 Coin < 50`), calibration & live `Açık/Kapalı` memory consent persistence, and API-offline `StateView` error recovery (`Yeniden dene` -> recovered transcript); temporary conversation/profile/ledger records cleaned afterward.
  - **Related files:** `apps/mobile/src/app/(app)/(tabs)/coach.tsx`, `apps/mobile/src/components/coach/{coach-chat-chrome,coach-profile-memory-card,coach-message-bubble}.tsx`, `apps/mobile/src/components/panel/primitives.tsx`, `apps/mobile/src/i18n/{tr,en}.ts`.

- **2026-11-18 — Mobile Puhu chat layout:** Matched the phone-width web hierarchy with a pastel backdrop, greeting and Puhu art, immediately visible first-chat preferences, plain reply transcript, history sheet and fixed composer. Suggestions fill the draft; Send remains explicit. History includes New chat and the existing memory controls. The composer clears the floating tabs and keyboard; long notices and starter chips return when the keyboard closes. Privacy details open the localized public policy in the browser. Android QA covered preference-save failure/retry, exact persisted choices, skip without consent changes, history/new-chat state and offline draft retention. One configured OpenAI `gpt-4o-mini` reply was received and persisted; this is a smoke test, not a completed provider-quality evaluation. Related files: `apps/mobile/src/components/coach/coach-{chat-chrome,calibration-card,profile-memory-card,message-bubble}.tsx`, `apps/mobile/src/app/(app)/(tabs)/coach.tsx`, `apps/mobile/src/lib/signup-legal{,.spec}.ts`.

- **2026-11-17 — Mobile first-chat preferences:** On the Puhu tab, new students can skip the setup or open Puhu Style & Memory, choose support style, directness and memory consent, then save. Skipping keeps the saved preferences and memory consent. Both paths persist through `PATCH /v1/coach/profile`. The Puhu screen waits for session restoration before loading chat history and profile on a cold start. See `apps/mobile/src/components/coach/coach-profile-memory-card.tsx` and `apps/mobile/src/app/(app)/(tabs)/coach.tsx`.

- **2026-11-17 — Mobile Puhu chat entry and retries:** Open “Puhu ile değerlendir” from a deneme to start a draft with that result. A successful send consumes the linked context. A failed send keeps the draft and shows localized feedback. “Yeni sohbet” and history selection open their own thread state. See `apps/mobile/src/app/(app)/(tabs)/coach.tsx` and `apps/mobile/src/lib/coach-chat-state.spec.ts`.

- **2026-11-09 — Phase 2.5..2.6 Mobile `Puhu’yla Planla` & Puhu Style/Memory Preferences (`apps/mobile`):** Added mobile `Puhu’yla Haftalık Planı Uyarla` (`puhu-plan-adapt-card.tsx` calling `GET /v1/coach/plan-adaptation/brief`, `POST /v1/coach/plan-adaptation`, and `POST /v1/plan-tasks/adapt`) and Puhu communication preferences & consent-based memory management (`coach-profile-memory-card.tsx` calling `GET/PATCH /v1/coach/profile` and `GET/DELETE /v1/coach/memories`).

- **2026-11-09 — Phase 2.3 Mobile Puhu AI Coach Chat (`apps/mobile`):** Implemented `apps/mobile/src/lib/coach-api.ts` (`fetchCoachAccess`, `listCoachConversations`, `listCoachMessages`, `sendCoachMessage`, `decideCoachAction`, `setCoachMessageFeedback`) and the mobile Puhu chat experience (`apps/mobile/src/app/(app)/(tabs)/coach.tsx` + `src/components/coach/coach-message-bubble.tsx`) in Companion register, featuring multi-thread history, starter & ephemeral follow-up chips, deep-link `prompt` prefill from Mock Exam Analysis, verbatim `officialCountdown` data cards (`Guardrail §4 #1`), confirmable `ACCEPT`/`CANCEL` plan/session action cards, 1-click `suggestedTask` plan addition, RAG source badges, `👍`/`👎` message feedback, and strict zero-Coin chat zone separation (`Guardrail §4 #3`).
- **2026-11-05 — Per-Feature Concurrency Locks, Daily Regeneration Caps & Vision Settlement Order:** Added `ai-generation-guard.ts` (`withUserFeatureLock` + `assertWithinFeatureDailyCap`) across all 13 AI generation services, enforced embedding budget checks, validated notebook photo keys, and settled Vision `ai_usage` immediately after provider response.
- **2026-11-04 — Dual Daily/Monthly Premium Chat Quota & Combined Recap + Deep Analysis (`APP-135`):** Added `ai.chat.monthly_limit` alongside `daily_limit` (`0140_premium_chat_quota.sql`), unified Weekly Recap and Deep Analysis into one owned report, and added recommendation follow-up endpoints.
- **2026-11-01..03 — `UnlockChoice` Sheet for Wrapped & Plan Previews:** Built shared `UnlockChoice` (`components/unlock-choice.tsx`) for Coin/Premium unlocking of Weekly Recap (`250 Coin`) and `Puhu’yla planla` (`200 Coin`) with idempotent claim/settlement fences.
- **2026-10-29..30 — Provider Kill-Switch & Disabled-AI Startup:** Enabled zero-key startup when `AI_PROVIDER=disabled` and wired `AppAvailabilityDto.aiCoach`.
- **2026-09-23..26 — Adaptive Planning Brief & Mentorship Coach AI:** Shipped `plan-adaptation/brief` and human-coach AI briefs/homework suggestions (`MentorshipModule`).
- **2026-08-01..02 — Personalized Mentor V2 & Community Coach Bridge:** Shipped `CoachTurnPlanner`, consent-based structured `coach_memory_facts`, confirmable message actions, and `/v1/forum/threads/:id/coach-bridge`.
- **2026-07-15..20 — W3 MVP Foundation (`0012–0014`):** Shipped `LlmPort`/`VisionPort`, SSE streaming, pgvector RAG, official-info data card interceptor, and OpenAI Responses API eval suite.

### 2026-12-08 · Mobile prelaunch hardening

Official chat now searches published, verified articles by family and intent without a provider embedding. Date questions use the verified calendar. Active text and vision models require configured positive prices at boot. Editorial re-index jobs and incomplete provider responses still require billing reconciliation. See ChatService and ai-model-pricing.ts.

Gemini adapters send credentials in the API-key header and omit upstream response bodies and exception text from diagnostics.

### 2026-12-09 · Editorial indexing during the pilot

Editorial embeddings default off. Publication and backfill skip enqueueing, and existing queued jobs finish without provider calls. Official answers continue using verified editorial records. Set EDITORIAL_EMBEDDINGS_ENABLED=true only for an approved indexing run and restart the API. The admin backfill processes missing vectors. Re-publish edited articles with stale vectors after enabling indexing. See EmbeddingService, ArticleEmbeddingListener and EmbedArticleHandler.

- 2026-12-09 · Interrupted text completions. With the monthly cap enabled, text requests reserve the configured allowance until the next UTC month. Successful calls settle through the existing usage transaction. An interrupted call with reported tokens updates the same reservation using model pricing. Unknown provider usage retains the allowance, including on stream cancellation. Local quota rejection releases it. These holds affect admission and are excluded from the historical usage dashboard. See the privacy-preserving LLM adapter, OpenAI LLM adapter and AI budget guard.

### 2027-01-02 · Mobile: a refused chat send opens the next step

With too little Coin the mobile chat used to lock its field and show a grey line that led nowhere. The field now stays open, and the API decides on every send, so a message with serious distress is answered for free even with no right left. A refusal the student can act on opens `CoachUnlockSheet` over the chat: `INSUFFICIENT_COIN` (rewarded ad or a first session, quests, Premium), `AI_RATE_LIMITED` (Premium, or tomorrow), `AI_CHAT_QUOTA_EXCEEDED` (a Premium member, nothing is sold) and `PAYMENT_PREMIUM_REQUIRED`. Every other refusal keeps the API's own sentence above the field. The typed message is kept. Decisions: `apps/mobile/src/lib/coach-composer-access.ts`; design: [`docs/superpowers/specs/2027-01-02-coach-chat-unlock-sheet-design.md`](../superpowers/specs/2027-01-02-coach-chat-unlock-sheet-design.md). The web keeps its own gate.

The same round widened the serious distress list (`serious-distress.ts`), because a missed message would now meet an ad offer instead of a locked field. Phrases and message are both folded with `foldTopic`, so text without Turkish letters, in capitals or with a curly apostrophe matches. New phrases: `intihar etmek isti…`, `intihar etmeyi düşün…`, `intihar edeceğim`, `canıma kıy…`. The bare word `intihar` stays out on purpose: it is also a study topic (Durkheim).
