# Web and Android account parity

## Scenarios

| ID | Action | Expected |
|---|---|---|
| SYNC-01 | Sign in with the same student on both clients. Create and complete a uniquely named task on web. Open or refresh Plan on Android. Undo completion on Android and reopen Plan on web. | One task appears with the same title, date and completion state. Both directions converge after refresh. |
| SYNC-02 | Send a message to Puhu on web. Open the saved thread on Android. Send a follow-up on Android, then reopen the thread on web. | Both messages and their replies are present once, in order. The shared allowance decreases once for each successful send. |
| SYNC-03 | Save an ALES mock result on web and open Analysis on Android. Edit the result on Android and reopen it on web. | The same title, score, section counts and calculated net appear. Editing updates the existing result. |
| SYNC-04 | Create a custom notebook and a text note on web. Find the note on Android and edit it. Check the notebook and slot quota on both clients. | Title, content and slot usage match. The note stays associated with the same notebook. |
| NEW-01 | Register two separate students, one on web and one on Android. Use the same exam and target during onboarding. Compare the first signed-in screens. | Both can register without SMS OTP. Exam, goal, free entitlements, initial balances, notebook capacity and empty states are equivalent for the selected settings. |
| NEW-02 | Sign into each fresh account on the other client. Create a uniquely named task in one account and check the other account's Plan after switching. | Each client resolves the right account. The task is visible only to its owner. |

The run uses two clients connected to one isolated local PostgreSQL copy and a fake AI provider.

## Results

| ID | Coverage | Observed result |
|---|---|---|
| SYNC-01 | Playwright and Android emulator, corroborated by both client API sessions | Web created and completed a unique December 7 task. Android showed the same title, date and `Tamamlandı` status. The reverse check edited its title on Android. Web showed the new title and `1 / 1 tamamlandı`. Both API sessions returned the same single task ID and `DONE`. Undoing completion remains open. |
| SYNC-02 | Playwright, Android emulator and both client API sessions | Web sent a message and got one stored reply. Android opened the thread with the identical message and reply. Remaining chat allowance changed from 4 on web to 3 on both clients. Android marked the reply helpful. The web API session read back the saved rating. A second send was gated because the account had 10 Coin and the chat price was 50 Coin. |
| SYNC-03 | API mutations and readback in both UIs | The web session created an ALES result with net 19.00. The mobile session read it and edited it to net 23.00. The web session read the new counts on the same result ID. Chromium and the emulator both displayed `QA Cross ALES`, December 7 and net 23.00 in Analysis. UI entry and edit remain open. |
| SYNC-04 | API mutations and readback in both UIs | The web session created a custom notebook and saved a text item. The mobile session read and edited that item. Both notebook contents screens displayed the updated text under page 1. The web notebook desk showed `Özel defter: 1 / 1`. UI editing and photo transfer remain open. |
| NEW-01 | Playwright and Android emulator plus API comparison | Two separate accounts registered without SMS OTP and completed ALES onboarding with a 60-minute target. Both had 100 Coin, 0 XP, a daily Puhu allowance of 5 at 50 Coin per message, no plan tasks, no mock results and one default notebook. Both notebook screens showed `Özel defter: 0 / 1`. |
| NEW-02 | Playwright and Android emulator plus API checks | Signed in to the Android-created account from web and to the web-created account from Android. Both showed the correct profile, 100 Coin and the 60-minute goal. Both opposite-client API sessions returned their own account and empty Plan. The earlier shared account's task was absent from both. |

On Android, the insufficient-Coin state shows `Kalan mesaj hakkın: 3` alongside a generic message saying new messages cannot be sent. The same account and API response explain the rejection as `INSUFFICIENT_COIN`. The generic copy does not tell the student why an apparently available allowance cannot be used.

## Insufficient balance retest

Reopened the same account in the updated Android debug app. With 10 Coin and a per-message cost of 50 Coin, the composer explained that the balance was too low, hid the unusable daily count and kept sending disabled. A saved conversation still opened and its reply was readable. Chromium showed the existing access gate with a profile action. The Android regression tests also verified that a sendable allowance appears after access is restored and that other blocked states retain their existing presentation.
