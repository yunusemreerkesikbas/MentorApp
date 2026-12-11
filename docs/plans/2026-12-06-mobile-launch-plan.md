# Mobil canlıya çıkış planı (2026-12-06)

Kaynak inceleme: master `6f8f4048`, canlı uçlar 2026-12-06'da ölçüldü. Konsol ve ortam işlerini **sahip** yapar.
Gizli değerler yalnız Render / EAS / Neon'a girer, repoya ve sohbete yazılmaz.
Önceki listeler: [`2026-11-27-store-release-checklist.md`](./2026-11-27-store-release-checklist.md),
[`2026-12-01-app-review-prep.md`](./2026-12-01-app-review-prep.md),
[`2026-12-03-ads-update-store-declarations.md`](./2026-12-03-ads-update-store-declarations.md).

## 1. Sahip kararları (2026-12-06)

| Konu | Karar | Sonucu |
|---|---|---|
| Reklam | **İlk sürümde web display, mobil display ve ödüllü reklam açık** | Reklam beyanları ilk sürüme uygulanır. Web'de ödüllü reklam kapalı. Yalnız uygun ve yapılandırılmış display yerleşimleri yayınlanır. |
| Puhu (yapay zekâ) | **Açık** | Anahtarlar Render'a, `ai.enabled=true`. Toplam aylık tavan 10 USD (`ai.budget.monthly_cap_usd_cents=1000`), 7 Aralık'ta onaylandı. |
| Kayıt | **İlk mobil yayınla web ve mobilde açık kayıt** | Yayın öncesi web kayıt kısıtı sürer. Yayında `signup.enabled=true` ve `signup.pilot.enabled=false`. Davet kodu ödül için kalır. |
| Koçluk ve SMS OTP | **Kapalı** | `mentorship.enabled=false`, `mentorship.applications.open=false`, `mentorship.seats.sponsorship_enabled=false`, `identity.phone.enabled=false`, `SMS_PROVIDER=disabled`. |
| Forum ve ekonomi | **Forum, ekonomi, sıralama ve kalıcı başarılar açık** | `forum.enabled=true`, `economy.enabled=true`, `community.leaderboard.enabled=true`, `community.achievements.enabled=true`. Plan önizlemesi ve ek defter yuvası ayrı ayrı 200 Coin. |
| Google Play | **Kişisel hesap, hemen açılacak** | Üretimden önce ≥12 testçiyle 14 gün kapalı test (elçiler). iOS önden gider |
| OTA + çökme raporu | **İkisi de ilk binary'de** | `expo-updates` + Sentry; gizlilik beyanlarına Diagnostics eklenir |
| Sandbox satın alma | **Canlıda kabul edilir** | Apple incelemesi ve TestFlight sandbox ile alır; yalnız TestFlight / Play lisans testçileri sandbox alabilir |
| Web | **Mobil yayınla aynı gün açılır** | `payments.web.enabled=false`, `payments.mobile.enabled=true`, `payments.web.redirect_to_mobile=true`. Web Premium butonları yayında olan mağazaya gider. |

## 2. Canlıda ölçülen durum

| Kontrol | Sonuç |
|---|---|
| API `/v1/health/ready` | 200, veritabanı bağlı |
| Web `/.well-known/apple-app-site-association`, `/assetlinks.json`, `/hesap-silme` | 404: canlı web master'ın gerisinde |
| `app-ads.txt` | Kodda yoktu (K2 ile eklendi) |
| `/v1/app/availability` | `aiCoach:false`, `studentSignup:false`, `studentPurchases:false`, `studyRooms:false` |
| `/v1/webhooks/revenuecat` | 503: `REVENUECAT_*` yok |
| Apple / Google girişi | İkisi de yapılandırılmamış |
| Trial maintenance → `dispatch-daily-reminders` | Her gün HTTP 500 (en az 2026-12-04'ten beri) |
| Master tam CI | 2026-12-03 koşusu kapsam seçiminde düştü, sertifikalı SHA yok |
| Sınav verisi | LGS'nin tarihi yok; KPSS önlisans/ortaöğretim Temmuz 2026'da kalmış |

## 3. Kod işleri (Claude, sırayla)

| # | İş | Not |
|---|---|---|
| K0 | ✅ Sandbox satın almayı production'da kabul et (2026-12-06) | Premium açılır; sandbox webhook gelir kaydı ve ilk ödeme ödülü yazmaz; `REVENUECAT_ACCEPT_SANDBOX` kaldırıldı (Render'da varsa silinmeli) |
| K1 | ✅ `dispatch-daily-reminders` 500 (2026-12-06) | Kök neden: `user_notifications` tablosunda servis bağlamının okuma politikası yoktu; canlı DB rolü RLS'e tabi olduğu için servisin yazdığı her uygulama içi bildirim `42501` ile düşüyordu. Migration `0147` ekler; API deploy'unda uygulanır |
| K2 | ✅ `app-ads.txt` rotası (2026-12-06) | Web `ADMOB_PUBLISHER_ID`'den okur; boşsa 404, `ads.txt` ile aynı kalıp (`google-seller-txt.ts`) |
| K3 | ✅ `expo-updates` + Sentry (mobil, 2026-12-06) | Runtime `fingerprint` (yerel değişiklikten sonraki güncelleme eski binary'ye gitmez); Sentry yalnız hata, kullanıcıdan yalnız hesap kimliği, DSN yoksa kapalı. Yayın: `pnpm --filter @mentor/mobile update:production --message "…"` |
| K4 | ✅ Sürüm `1.0.0` + beyan belgeleri (2026-12-06) | [App Review hazırlığı](./2026-12-01-app-review-prep.md) (review notu, App Privacy, Data safety: AdMob + Sentry) ve [reklam beyanları](./2026-12-03-ads-update-store-declarations.md) ilk sürüme göre |
| K5 | ✅ Master'da tam CI (2026-12-07) | PR #254 birleşmesi `6761b4f4`, run 47804855907 yeşil |
| K6 | ✅ Sınav takvimi (2026-12-07) | LGS 2027 = 13 Haziran 2027 09.30 (MEB); seed adları LGS/YKS 2027. Canlıda tarih API açılışında kendiliğinden eklenir, adlar için S10. KPSS Önlisans/Ortaöğretim 2027 takviminde yok (iki yılda bir): "takvim henüz yayımlanmadı" gösterilir |

## 4. Sahip işleri

| # | İş | Bağımlılık |
|---|---|---|
| S1 | Play Console kişisel hesap (25 $) + kimlik doğrulama → uygulama `com.puhukoc.app` → ödeme profili → hizmet hesabı (EAS submit + RevenueCat) → kapalı test kanalı, ≥12 testçi, 14 gün → üretim erişimi başvurusu | Hemen |
| S2 | Render API env: `OPENAI_API_KEY`, `GEMINI_API_KEY`, `REVENUECAT_SECRET_API_KEY`, `REVENUECAT_WEBHOOK_AUTH`, `APPLE_*` (4), `ADMOB_REWARDED_AD_UNIT_IDS`, `SMS_PROVIDER=disabled`, istenirse `GOOGLE_OAUTH_*` | K0 deploy'u ile |
| S3 | Render web: master deploy; `NEXT_PUBLIC_APP_STORE_URL` iOS yayını için, `NEXT_PUBLIC_PLAY_STORE_URL` Android yayını için. `ANDROID_APP_CERT_SHA256` (S1'den sonra); `ADMOB_PUBLISHER_ID` (`app-ads.txt` için). Mağaza URL'si değiştiğinde web yeniden derlenir. | K2 |
| S4 | **Gönderimden önce** (sahip kararı 2026-12-06, inceleme ekibi Puhu'yu ve reklamı görmeli): `payments.mobile.enabled=true`, `ai.enabled=true`, reklam bayrakları rollout %100; kayıt davetli kalır (`signup.pilot.enabled=true`). İlk mobil yayın gününde [QA yayın hedefindeki](../qa/2026-12-06-config-inventory.md#yayın-hedefi) ortak kayıt, topluluk, ödeme ve reklam bayraklarını uygula. Plan önizlemesi ve seri kurtarma için `ai.plan.coin_enabled` ve `economy.streak_rescue.enabled` ayarlarını ayrıca kontrol et. | S2, S3 |
| S5 | App Store Connect: Paid Apps Agreement banka onayı, App Store Server Notifications → RevenueCat, TestFlight iç grup, metin + 6,9" ekran görüntüleri, App Privacy (AdMob + Sentry dahil; Sentry: Crash Data + Other Diagnostic Data, hesap kimliğiyle bağlı, izleme yok), yaş anketi, review notu, demo hesap, `premium_monthly` sürüme ekli | K4 |
| S6 | RevenueCat: webhook + secret key; Play kimlik bilgileri ve Android ürünü (S1'den sonra) | S1 |
| S7 | Sentry'de React Native projesi aç. EAS production env: `EXPO_PUBLIC_API_URL=https://api.puhukoc.com`, `GOOGLE_SERVICES_JSON` + FCM v1 anahtarı, `EXPO_PUBLIC_SENTRY_DSN`, `SENTRY_ORG`, `SENTRY_PROJECT` (düz/hassas görünürlük), `SENTRY_AUTH_TOKEN` (gizli). Sentry değişkenleri olmadan production build kaynak haritası adımında durur | K3 |
| S8 | Hukuk: KVKK aydınlatma + gizlilik metni mobil, AdMob, RevenueCat, Expo, Apple/Google ve m.9 bölümüyle güncellendi (2026-12-07, `apps/web/src/lib/legal.ts`). Kalan: sağlayıcılarla Kurul standart sözleşmeleri + 5 iş günü içinde Kurum'a bildirim; hukukçu kontrolü | Gönderimden önce |
| S9 | Neon: canlı DB arşivlenebilir bir branch'te mi (2026-11-29 kesintisi)? Varsayılan branch'e taşı veya ücretli plan; yedek | Yayından önce |
| S10 | ✅ Canlı adlar Neon'da güncellendi 2026-12-07 (`lgs-2026` → LGS 2027, `yks-2026` → YKS 2027). LGS tarihi deploy sonrası API açılışında eklenir; LGS başvuru tarihleri MEB kılavuzu çıkınca eklenir | K6 |
| S11 | ~~`dispatch-daily-reminders` 500'ünün Render log satırı~~ Gerek kalmadı: hata yerelde canlı rolle üretildi (K1) | — |
| S12 | ✅ Başvuruldu 2026-12-07, onay e-postası bekleniyor. App Store Small Business Program başvurusu (komisyon %30 → %15, yıllık 1 M $ altı). Account Holder başvurur; Paid Apps Agreement önce kabul edilmiş olmalı. Onay sonrası RevenueCat'te Apple uygulama ayarında küçük işletme oranını işaretle (gelir raporu doğru olsun). Google Play'de ilk 1 M $ zaten %15 | S5 ile birlikte |
| S13 | ✅ DSA beyanı 2026-12-07: tacir değil, AB'de dağıtım yok. Uygulama 148 ülkede (27 AB ülkesi kapalı). AB'ye açılmak için tacir beyanı (herkese açık adres, telefon, e-posta) ve ülke listesine ekleme gerekir | — |
| — | Yapay zekâ aylık tavanı | Yayından önce etkin değerin 1.000 ABD senti olduğunu ve tavan dolduğunda yeni üretimin durduğunu doğrula. |

## 5. Yayın sırası

1. K0–K5 birleşir, tam CI yeşil → API + web deploy (S2, S3).
2. Bayraklar ve EAS env (S4, S7).
3. iOS production build → TestFlight: kayıt, onboarding, Puhu, satın alma + geri yükleme (sandbox), reklam (AdMob test cihazı), push, davet linki, hesap silme.
4. App Store Connect gönderimi (S5); gönderimden önce S4'teki inceleme bayrakları (Puhu, reklam, satın alma) açık.
5. **Açılış günü (iOS mağazada yayınlanınca):** S4'teki yayın bayrakları açılır. Web ve iOS'ta kayıt, Puhu, topluluk ve reklam akışlarını doğrula. Web checkout'un kapalı olduğunu ve Premium butonunun canlı App Store sayfasını açtığını test et.
6. Android: AAB kapalı teste (S1) → 14 gün → üretim. Google Play sayfası yayınlanınca mağaza URL'siyle web'i yeniden derle ve Android kayıt, satın alma, display ve ödüllü reklam akışlarını doğrula.
