# Mobile coach chat: the "no message right left" sheet — design

Date: 2027-01-02 · Mobile only · Approved by the owner on 2027-01-02 from a three-state mockup
("evet, sohbet penceresini bu tasarımla yap").

## Intent

The owner tested TestFlight build 1.0.0 (16). With too little Coin the chat shows a grey line, "Yeni mesaj için bakiyen
yeterli değil. Profilinden sohbet hakkı kazanabilirsin.", and locks the message field. Nothing on the
screen can be tapped. The owner's words: the student should act on the screen they are on, through a sheet
that explains and guides.

**Success:** a student who cannot send sees, without leaving the chat, what it costs and the next thing to
tap, and the message they typed is still there.

## Behaviour

- The grey line and the inline Premium button go. The field and the send button stay usable.
- The sheet opens only when the API refuses a send (or a "write again"). The API decides, not the phone: a
  message with serious distress is answered for free, also with no Coin. While the phone already
  knows the right is missing, the text stays in the field during the request instead of jumping into a bubble.
- The typed message is kept in every state.

| API answer | What the student sees |
|---|---|
| `INSUFFICIENT_COIN`, studied today | "Puhu'yla devam edelim" · cost · progress bar · **Reklam izle** · Görevlere bak · Premium'u gör |
| `INSUFFICIENT_COIN`, not studied today | The same, but the first row is "Önce kısa bir seans" · **Seans başlat** |
| Enough Coin reached while the sheet is open | "Coin'in hazır" · **Mesajı gönder** |
| `AI_RATE_LIMITED` (free daily limit) | "Bugünkü mesajların bitti" · Premium'u gör · Tamam |
| `AI_CHAT_QUOTA_EXCEEDED` (a Premium member) | "Mesaj hakkın doldu" · Tamam. No Premium row, no "tomorrow": the monthly limit can be the one |
| `PAYMENT_PREMIUM_REQUIRED` (economy off) | "Puhu'yla devam edelim" · Premium'u gör · Tamam |
| `AI_DISABLED`, `AI_BUDGET_EXCEEDED`, others | No sheet: the API's own sentence above the field, as today |

- Ad row: shown for `ready` and `study`; a reward being checked shows its line without a button; used-up
  or hidden offers show no row. The first row with a button is the primary one.
- Premium row only while the store sells (`usePaywall().canSell`).
- Coin, limits and reward amounts come from the API.

## Guardrail

AGENTS.md §4 #3 keeps Coin out of the chat zone. Approved exception: Coin may appear in the sheet that opens over
the chat after a refused send. The chat page itself still shows no Coin, no balance and no upsell. The
wording changes in AGENTS.md, DESIGN.md, `docs/features/economy.md` and `packages/types/src/ai.ts`.

Register: Companion (chat and payments), no exclamation marks.

## Approaches

| | Trade-off |
|---|---|
| **Sheet on the send tap (picked)** | One moment, the message is safe, distress is never blocked |
| Sheet as soon as the chat opens | Blocks reading old chats, and upsells to someone who may need help |
| Buttons in the chat page | Breaks the guardrail, and is always in view |

## Not included

The web's full-page gate (`coach-access-gate.tsx`) and the other "Coin kazanabilirsin" lines in the app.
