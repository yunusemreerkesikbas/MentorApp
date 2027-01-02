# Coach chat history and "Puhu'nun ayarları" — design

Date: 2027-01-02 · Branch: `fix/app-review-readiness` (the owner commits) ·
Canvas: https://claude.ai/artifact/2kpqaGMQWp48vMKRwiU9cC · Status: approved by the owner and built on 2027-01-02 (the API always sent a message count of 0; fixed the same day on the owner's word, and a row still leaves out a 0 from an older API)

## Intent

The owner sent an iPhone screenshot of the "Sohbetlerin" sheet in Puhu's chat and asked for a redesign.
What is wrong today:

- One sheet does two jobs: finding a chat and setting how Puhu talks.
- Chats with the same title look the same. The API already sends the last activity time and the message
  count, and the app shows neither.
- The blue pill means five different things, and every row carries a red bin.
- Only the last 10 chats can be reached in the app, 20 on the web.
- In the app a failed load reads "Henüz kayıtlı bir sohbetin yok". A failed delete says nothing.
- On the web a student cannot change the support style or directness after the first calibration.
- The same two settings are worded differently in the calibration card and in the settings card.

**Success:** a student finds an older chat at a glance and opens it with one tap. Puhu's settings have one
place and one wording, in the app and on the web.

## Owner decisions (2027-01-02)

| Topic | Decision |
|---|---|
| Direction | A · "Alttan açılan liste" |
| Puhu's settings | Their own window, opened from a small "Puhu'nun ayarları" entry |
| New features | None. No rename, search or last-message preview, and no API change |
| Scope | Mobile app and web together |

## Approaches considered

| | What it is | Trade-off |
|---|---|---|
| **A (picked)** | Bottom sheet, date groups, flat two-line rows, "Yeni sohbet" pinned under the thumb | Fast to scan and uses the sheet we have. The plainest look |
| B | Left drawer, one-line rows, settings at the bottom | Fits the most chats. Needs a new drawer with gestures in the app |
| C | A diary with a day column and speech bubbles, Puhu on the edge | The warmest. Fewer chats fit and the web rail cuts titles |

## 1. The chat list

### App, and web below 1024 px

A bottom sheet, from top to bottom:

1. **Header.** "Sohbetlerin" on the left, the "Puhu'nun ayarları" pill with Puhu's face on the right. When
   the two do not fit side by side (narrow phone, large text), the pill wraps under the title.
2. **Groups**, newest first: Bugün · Dün · Son 7 gün · then one group per month ("Ekim"). A month of another
   year carries the year ("Aralık 2026"). Empty groups are not shown.
3. **Rows.** Title on one line, then one grey line. No card and no divider. Tapping the row opens the chat
   and closes the sheet.
4. **"Daha eskileri göster"** at the end of the list, only while the server has more.
5. **Pinned button** "Yeni sohbet".

The sheet is as tall as its content, up to 90% of the screen.

| Row | Grey line |
|---|---|
| Today, yesterday | `13:42 · 6 mesaj` |
| Last 7 days | `30 Ara Çar · 8 mesaj` |
| Older | `18 Ara · 14 mesaj` |
| Started from a community question | `18 Ara · Topluluktan · 6 mesaj` |
| The open chat | `Şu an açık · 4 mesaj`, on a soft blue row with blue text |

Days follow Europe/Istanbul, like the plan and the Coin history. "Son 7 gün" holds the chats from 2 to 6 days
ago. The open chat is also marked for screen readers, so colour is not the only sign.

### Web from 1024 px

The left rail stays, with its collapse button and its collapsed icon strip. Inside it: "Yeni sohbet" as the
ledge button on top, the same groups, one-line rows with the time or date on the right, "Daha eskileri göster",
and a pinned "Puhu'nun ayarları" row. The row does not repeat the current choices, because that would cost a
profile request on every visit. The ⋯ button takes the place of the time on hover and on keyboard focus.

### Deleting

⋯ → "Sohbeti sil" → the confirm dialog we have today. In the app ⋯ opens the action sheet, on the web the
small menu. While the delete runs the row fades and is busy. Deleting the open chat starts a new one, as today.

### States

| State | What the student sees |
|---|---|
| Loading, nothing cached | Five grey row shapes |
| Refreshing with rows on screen | The rows stay. No grey shapes |
| No chats | Puhu, "Henüz sohbetin yok", "İlk mesajını yazınca burada görürsün." |
| Load failed, nothing cached | "Sohbetlerin şimdi yüklenemedi." and "Tekrar dene". The web shows the API message first, as today |
| "Daha eskileri göster" failed | The rows stay, "Daha eski sohbetler yüklenemedi." above the same button |
| Delete failed | Toast: the API message, else "Sohbet silinemedi. Biraz sonra bir daha deneyelim." |

"Yeni sohbet" and "Puhu'nun ayarları" work in every state.

## 2. Puhu'nun ayarları

App and web phone: a sheet on top of the list, so closing it returns to the list. Web desktop: a centred
dialog with an X. From top to bottom:

1. Puhu with a bubble: "Sana nasıl eşlik etmemi istersin?" (the calibration title we have).
2. "Zorlandığında nasıl destek olayım?" → Önce sakinleştir · Dengele · Aksiyona geçir.
3. "Ne kadar doğrudan olayım?" → Yumuşak · Dengeli · Net.
4. "Tercihlerini hatırlayayım mı?" with a switch.
   On: "Yalnız çalışma tercihlerini saklarım. Mesajların hafızama kopyalanmaz."
   Off: "Yeni bir şey öğrenmem, kayıtlı olanları da cevaplarımda kullanmam."
5. "Puhu'nun bildikleri" with "Tümünü temizle" (asks first). One row per fact: name on the left, value on the
   right. Empty: "Puhu henüz bir çalışma tercihi kaydetmedi."

**Saving.** Every choice saves at once; there is no save button. The new choice shows immediately and goes back
if the save fails, with "Tercihlerin şimdi kaydolmadı. Biraz sonra bir daha deneyelim."

**A preference that was never set** shows as "Dengele" / "Dengeli". The chat treats an empty preference the
same way as those two.

**Before calibration is done** the window works the same and saves the single choice. It does not change
`calibrationStatus`, so the calibration card stays on the welcome screen with those choices filled in.

**Correcting a fact.** Tapping a row opens it in place. Facts with fixed options show them as chips, and a chip
saves at once. Free-text facts (Öncelikli ders) show a field of up to 80 characters with "Kaydet". Both have
"Unut", which removes that one fact without asking, as today. Only one row is open at a time.

**States.** Grey shapes while loading. If the profile or the facts fail to load, a calm sentence and "Tekrar
dene" in that part only; the switch and the segments are never drawn from a failed load.

## 3. Wording

Companion register: calm, *sen*, no exclamation mark. New or changed Turkish strings (the English twins are
written with them):

| Use | Text |
|---|---|
| Entry and window title | Puhu'nun ayarları |
| Groups | Bugün · Dün · Son 7 gün |
| Row | {count} mesaj · Şu an açık · Topluluktan |
| More | Daha eskileri göster |
| Menu | Sohbeti sil |
| Fact name | Çalışma zamanı (was "Tercih edilen çalışma zamanı") |
| Forget one fact | Unut (the app said "Sil") |
| Clear all, title | Bildiklerimin hepsi silinsin mi? |
| Clear all, text | Kayıtlı tüm çalışma tercihlerin silinir. Sohbetlerin durur. |
| Clear all, buttons | Evet, tümünü sil · Vazgeç |

Removed: "Puhu Tercihleri & Hafıza", "Puhu İletişim Tercihlerin", "Destek tarzı", "Üslup", "Duygusal destek",
"Çözüm odaklı", "Son sohbetler" and both old empty sentences. English needs "1 message" and "2 messages"; the
app's formatter has no plural rules, so it uses the `_one` key pattern.

## 4. How it is built

**Shared (`packages/core`).** One pure module, `chat-history.ts`, with a spec: it takes the chats, now and the
locale, and returns the groups with each row's time text. Both apps use it. It builds on `todayInIstanbul`.

**App.**
- `coach.tsx`: the chat list becomes an infinite query of 20 per page under the same key. Pages are merged by id,
  because a new message can push a row onto the next page. The newest chat still opens by default.
- The history sheet leaves `coach-chat-chrome.tsx` for its own file, on `DraggableSheet` with a pinned footer.
- `coach-profile-memory-card.tsx` splits: the calibration part stays for the welcome screen, the rest becomes
  the settings sheet on `FormSheet` and `SlidingTabs`. The old card goes away.
- `fetchCoachProfile` and `listCoachMemories` turn a failure into `null` and `[]` today. The settings sheet must
  see the failure, so they throw and the callers handle it. `coach.tsx` must keep opening the chat when the
  profile fails.

**Web.**
- `coach-session-context.tsx` gains "has older" and "load older". A refresh merges the first page into the rows on
  screen instead of replacing them, so loaded older chats stay. The next page comes from the number of loaded
  rows, so a delete cannot skip a chat.
- Below 1024 px the left drawer becomes a bottom sheet through the existing `CoachOverlay`, which already has the
  handle, focus trap, Escape and focus return. `coach-history-drawer.tsx` and `CoachSessionPortal` are deleted.
  The sheet needs a close button that screen readers and the keyboard can reach, and must cover the bottom tabs.
- `coach-memory-dialog.tsx` becomes the settings window, also on `CoachOverlay` (list `layer="detail"`, settings
  `layer="form"`, so the settings sit on top). The centred variant stops at 60% of a phone's height, which is too
  short here; on phones it gets the 90% of the other variant. The analytics events stay.
- The row menu uses the shared `PopoverMenu`.

**Reused as they are:** `ActionSheet`, `ConfirmDialog`, `LedgeButton`, `SheetError`, `Skeleton`, the toast,
`useMentorDialog`, `Toggle`, `SlidingTabs` from `@mentor/ui`.

**Accessibility.** Touch targets of at least 44 px. Group names are headings. A row reads its title and grey line
together; ⋯ reads `"{title}" sohbet seçenekleri`. Reduced motion follows the sheet components. Both themes use
tokens only.

## 5. Checks

- `packages/core` spec: group edges around midnight in Istanbul, yesterday, day 6 and day 7, the year change,
  both locales, an empty list.
- App: unit test for the page merge; typecheck and lint; Android emulator pass over every state in light and dark,
  with large text and a 360 dp width. iPhone check by the owner.
- Web: `coach.spec.ts` updated for the sheet (`coach-history-drawer` test id becomes `coach-history-sheet`) plus
  new cases: groups, load older, failed delete, changing a setting, failed setting save. Phone and desktop widths.

## Out of scope

- Rename, search, pinning, last-message preview, any API or database change.
- The calibration card, the welcome screen and the chat itself.
- The collapsed rail does not get a settings icon.

## Found on the way, not part of this work

In the chat only two of the six choices change Puhu's tone (`coach-turn-planner.ts`, `selectTone`):
"Önce sakinleştir" and "Net". With "Önce sakinleştir" on, "Net" has no effect either. "Aksiyona geçir" and
"Yumuşak" only reach the plan adaptation prompt. This is why the window has a fixed sentence and not a sample
that changes with the choices, which round 1 of the canvas had. Once the chat follows all six, the sample can
come back.

Update, 2027-01-02: fixed in a separate change (`mentor-v2.2`), all six choices now change the chat. The window
keeps the fixed sentence.

## My calls, approved with this document

1. Web on a phone gets the same bottom sheet as the app; the left drawer goes away.
2. Older chats load with a button, not by scrolling.
3. ⋯ replaces the red bin, and the confirm question stays.
4. The app's "Kapat" button goes away. The sheet closes by pulling down, tapping outside, or Android back.
5. Settings save at once, with no save button.
6. A chip corrects a fact in one tap, and "Unut" does not ask first.
