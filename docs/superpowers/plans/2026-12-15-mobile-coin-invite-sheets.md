# Mobile "Coin ve XP" and "Davet et" Sheets Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Replace the two settings sheets on mobile with the approved "Coin rafı" and "Masaya çağır" designs.

**Architecture:** Every decision a sheet takes from API data lives in one pure module, `lib/economy-sheets.ts`, with a spec. The sheets only draw its result. `economy-card.tsx` shrinks to the three rows and which sheet is open.

**Tech Stack:** Expo SDK 58, React Native, TanStack Query, `node --test`. No new dependency, no API change.

**Spec:** [`../specs/2026-12-15-mobile-coin-invite-sheets-design.md`](../specs/2026-12-15-mobile-coin-invite-sheets-design.md)

## Global Constraints

- `voice.md`: never "bakiye / ücret / satın al" for Coin, no em dash, no "lütfen", no "AI" in Turkish.
- Friends are named, payers never. Conversions are a count only.
- Colours from `useThemeTokens()` only. Touch targets of 48 or more.
- Turkish and English keys stay in step (`i18n.spec.ts`).
- The working tree holds the owner's uncommitted work. Touch only the files below and commit nothing.

## Review Focus

- A Premium member sees a price, because the API sends `cost` with `PREMIUM_INCLUDED` → "Açık", no price (Task 1).
- A Premium member out of messages gets `UNAVAILABLE` with `dailyRemaining: 0` → "Mesaj hakkın doldu" (Task 1).
- Friends joined but none is named (erased accounts): `joinedCount: 2, joined: []` → Puhu keeps a seat, the count still shows (Task 1).
- A ledger entry at 00:30 Istanbul time is still the previous day in UTC → grouped under "Bugün" (Task 1).
- On iOS a sheet opened while another is closing is dropped → the next one waits for `onDismiss` (Tasks 2 and 3, read in code; needs a real iPhone).

## Tasks

### Task 1: View logic and copy

**Files:** create `src/lib/economy-sheets.ts`, `src/lib/economy-sheets.spec.ts`, `src/i18n/earned-tr.ts`, `src/i18n/earned-en.ts`; modify `src/i18n/tr.ts`, `src/i18n/en.ts` (register `earned`), `src/components/panel/info-cards.tsx` (use `formatCount`).

**Produces:**

```ts
formatCount(value: number, locale: AppLocale): string            // 1000 → "1.000" / "1,000"
toUseRow(item: EconomyUseView, coin: number): UseRow             // { id, side, cost, missing, progress, line, count, canOpen }
type UseSide = "price" | "short" | "open" | "none"
groupLedgerByDay(entries, now: Date, locale): LedgerDay[]        // { key, day: "today" | "yesterday" | null, label, entries }
inviteSeats(joined: { displayName: string }[]): InviteSeat[]     // always 3: friend | puhu | empty
```

- [x] Write the spec: every `EconomyUseStatus` for every `EconomyUseId` gives a `line` that exists in the `earned` catalog; the first four Review Focus lines; 180 Coin against 200 → `missing: 20`, `progress: 0.9`.
- [x] Run `pnpm --filter @mentor/mobile test`, see it fail on the missing module.
- [x] Implement, run again, see it pass.

### Task 2: Coin ve XP sheet

**Files:** create `src/components/settings/coin-sheet.tsx`, `src/components/settings/coin-history.tsx`; modify `src/components/settings/economy-card.tsx`, `src/components/panel/quests-sheet.tsx` (pass `onDismiss` through), `src/lib/art.ts` (`peekRight`).

**Produces:** `<CoinSheet visible onClose onDismiss onQuests />`

- [x] Hero, level strip, pill tabs, rows, footnote, pinned button, Premium variant, skeleton, and a separate "Tekrar dene" for hero, rows and history.
- [x] `economy-card.tsx` opens the next sheet through `createDismissQueue(Platform.OS)`.
- [x] `pnpm --filter @mentor/mobile typecheck`.

### Task 3: Davet et sheet

**Files:** create `src/components/settings/invite-sheet.tsx`, `src/components/settings/invite-table.tsx`; delete `src/components/settings/friend-invite-card.tsx` and the old `settings` keys.

**Produces:** `<InviteSheet visible onClose onDismiss />`, `<InviteTable joined onInvite />`

- [x] Table, headline, code row with copy, share, code entry in the same sheet, redeemed line, skeleton, retry.
- [x] A malformed code shows "Geçerli bir davet kodu yaz." without a request. A server error shows under the field and keeps what was typed.
- [x] `pnpm --filter @mentor/mobile typecheck`.

### Task 4: Proof and docs

- [x] Test, typecheck and lint for `@mentor/mobile`.
- [x] Android emulator, light and dark: enough Coin, short of Coin, Premium, no friends, friends joined, wrong code, request failed.
- [x] One entry in `docs/features/economy.md`.
