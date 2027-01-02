# Coach chat unlock sheet Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A refused chat send opens a sheet with the next action instead of a dead-end line.

**Architecture:** Pure decisions live in `apps/mobile/src/lib/coach-composer-access.ts` and are tested with node:test. `CoachUnlockSheet` draws them with the shared unlock rows and owns the swap to the quests sheet. `coach.tsx` opens it from the two send error paths.

**Tech Stack:** Expo SDK 58, React Query, existing `FormSheet`, `UnlockRow`, `ProgressLine`, `useRewardedAd`, `usePaywall`, `QuestsSheet`.

**Spec:** docs/superpowers/specs/2027-01-02-coach-chat-unlock-sheet-design.md

## Global Constraints

- Companion register: no `!`, no "lütfen", no em dash, "sen". Never "bakiye / ücret / satın al" for Coin.
- No Coin, balance or upsell on the chat page itself.
- Every number comes from the API. TR and EN keys match.
- Shared checkout: `coach.tsx`, `coach-chat-chrome.tsx`, `tr.ts`, `en.ts` carry another session's uncommitted work. Edit in place, never restore or stage them. No commits (the owner decides).

## Review Focus

- Serious distress with 0 Coin: the message is sent and answered (no client-side block). → Task 2
- The refusal arrives for "write again", where no message was typed: the sheet must not claim one is waiting. → Task 1
- A Premium member over the quota must not be offered Premium or "tomorrow". → Task 1
- Coin arrives while the sheet is open (ad): the send button appears without reopening. → Task 1
- iOS: two modals may not overlap, so quests and the paywall wait for the sheet to close. → Task 2

### Task 1: Decisions

**Files:** Modify `apps/mobile/src/lib/coach-composer-access.ts`, test `coach-composer-access.spec.ts`.

**Interfaces — Produces:**
- `messagesLeft(access?: CoachAccessDto | null): number | undefined`
- `type CoachGate = "coin" | "spent" | "quota" | "premium"`
- `coachGate(code: string | undefined): CoachGate | null`
- `coachUnlockView(input: { gate: CoachGate; access?: CoachAccessDto | null; coin?: number; ad: RewardedRow; canSell: boolean }): { kind: "ready" | "short" | "spent" | "quota" | "premium"; cost?: number; coin?: number; ad: RewardedRow | null; quests: boolean; premium: boolean; lead: "send" | "ad" | "quests" | "premium" | null }`

- [x] Write the failing tests for the table in the spec, run `npm test` in `apps/mobile`, see them fail, implement, see them pass.

### Task 2: The sheet and the chat

**Files:** Create `components/coach/coach-unlock-sheet.tsx`, `i18n/coach-unlock-{tr,en}.ts`; modify `coach.tsx`, `coach-chat-chrome.tsx`, `i18n/{tr,en}.ts` (namespace `coachUnlock`, remove `access_unavailable`, `access_insufficient_balance`), `premium-{tr,en}.ts` (remove `coachUpgrade`).

**Interfaces — Produces:** `CoachUnlockSheet({ gate, kept, onSend, onClose })`, `gate: CoachGate | null`, `kept: boolean` (a typed message is waiting).

- [x] Build it, then `npx tsc --noEmit`, eslint on the changed files, `npm test`.
- [x] See every state of the spec's table on a screen (Android emulator, 2027-01-02). Not seen: the row for an ad still being checked; it is covered by `coach-composer-access.spec.ts`.

### Task 3: Docs

- [x] Guardrail wording in AGENTS.md, DESIGN.md, economy.md, mobile.md, ai.ts comments; a dated line in `docs/features/ai.md`.
