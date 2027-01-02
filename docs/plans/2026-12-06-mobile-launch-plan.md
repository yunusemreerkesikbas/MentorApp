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
| Kayıt | **App Store'a gönderirken web ve mobilde açık kayıt** (sahip kararı 2027-01-01) | Gönderime kadar kayıt kısıtı sürer. Gönderimden hemen önce `signup.enabled=true` ve `signup.pilot.enabled=false`. Davet kodu ödül için kalır. |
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
| S4 | **Gönderimden önce** (sahip kararı 2026-12-06, inceleme ekibi Puhu'yu ve reklamı görmeli): `payments.mobile.enabled=true`, `ai.enabled=true`, reklam bayrakları rollout %100; kayıt da bu sırada açılır (sahip kararı 2027-01-01). İlk mobil yayın gününde [QA yayın hedefindeki](../qa/2026-12-06-config-inventory.md#yayın-hedefi) ortak kayıt, topluluk, ödeme ve reklam bayraklarını uygula. Plan önizlemesi ve seri kurtarma için `ai.plan.coin_enabled` ve `economy.streak_rescue.enabled` ayarlarını ayrıca kontrol et. | S2, S3 |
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

## 6. Kontrol 2026-12-10 (master `9fb814a0`)

Sahip kararları:

- **Puhu için ayrı izin adımı yok.** Uygulama yalnız sohbetteki bilgi notuyla gönderilir. Apple 5.1.2(i) nedeniyle ret gelirse tek seferlik bir izin ekranı eklenir.
- **iOS build master'dan alındı:** `1.0.0 (11)`, EAS build `8947c6a2`, otomatik TestFlight gönderimi `ef48363f`. Build 7 (`548b87f8`) gönderilmez; ASC'de build 11 seçilir.
- **Render ücretli plandayken Neon ücretsiz planda.** Açık kayıtla ücretsiz compute saati ay içinde bitebilir; açılıştan önce Neon Launch planı önerilir (S9).

Canlıda ölçülen durum:

| Kontrol | Sonuç | Yapılacak |
|---|---|---|
| `POST /v1/webhooks/revenuecat` | 503 | **S2:** `REVENUECAT_SECRET_API_KEY` ve `REVENUECAT_WEBHOOK_AUTH`. Bu ayarlar olmadan inceleme ekibinin satın alması Premium açmaz (2.1) |
| `/v1/app/availability` | `aiCoach:false` | **S2:** `OPENAI_API_KEY`, `AI_PROVIDER=openai`, `VISION_PROVIDER=openai`, `OPENAI_MODEL=gpt-6-luna`. `GEMINI_API_KEY` artık gerekmez |
| `https://puhukoc.com/destek` | 404 | **S3:** Web'i master'a deploy et. Mağazadaki Destek URL'si bu sayfa |
| API sürümü | Master deploy edilmeli | Deploy'dan **önce** Neon'da `0148_prelaunch_notifications` ve `0149_resend_daily_budget` migration'larını uygula (0147'deki gibi). 0148 olmazsa push token kaydı, 0149 olmazsa e-posta gönderimi çalışmaz. Değişiklikler geriye uyumlu |
| Apple / Google girişi | `enabled:false` | iOS'ta yalnız e-postayla giriş, 4.8 sorunu yok. Açmak için yalnız Render env gerekir, yeni build gerekmez |
| AASA, `app-ads.txt`, `/hesap-silme`, gizlilik, koşullar | 200 | — |
| `assetlinks.json` | `[]` | Android sonrası (S3 `ANDROID_APP_CERT_SHA256`) |
| EAS production env | 20 değişken tam | `community_overview` reklam birimi yok; Keşfet banner'ı zaten yok |
| Trial maintenance | 7 Aralık'tan beri yeşil | — |
| Play Console (`puhukoc@gmail.com`, kişisel) | Kurulum bitmemiş, uygulama oluşturulamıyor | **S1:** Play Console mobil uygulamasına gerçek bir Android cihazdan giriş yap, ardından iki telefon numarasını doğrula |

Uygulanan 2026-12-10 (Claude):

- **Neon (`puhu-core-trial` / main):** `0148` ve `0149` tek bir `DO` bloğunda uygulandı. `drizzle.__drizzle_migrations` 150 satır; hash'ler LF git blob'unun sha256'sı, `created_at` journal'daki `when`. Yeni tablolarda RLS ve FORCE açık, politikalar kurulu. `puhu_trial_runtime` yetkileri varsayılan ACL'den geldi. Neon kullanımı 10 günde 42 CU-saat; aylık ücretsiz kotayı aşma yolunda.
- **Render:** `puhu-pilot-api` ve `puhu-pilot-web`, master `9fb814a` için manuel deploy edildi. Yeni API açılışta yeni env istemiyor.
- **CI:** master'da tam CI elle tetiklendi (run 48624626609). Sonuç yeşil.
- **Render env (sahip girdi, Claude deploy etti):** anahtarlar `puhu-pilot-api-secrets` grubunda (`OPENAI_API_KEY`, `REVENUECAT_SECRET_API_KEY`, `REVENUECAT_WEBHOOK_AUTH`). Servis tarafında `AI_PROVIDER`, `VISION_PROVIDER` ve `OPENAI_MODEL` ayarlandı. Ölçüm: `aiCoach:true`, webhook yanlış anahtara 401 dönüyor (önce 503). OpenAI anahtarı Restricted (Model capabilities); ilk gerçek Puhu yanıtı TestFlight'ta doğrulanacak.
- **RevenueCat webhook (sahip kurdu):** URL `/v1/webhooks/revenuecat`, Production + Sandbox, önerilen 16 olay. Test olayı `1F8C3878…` canlıda `payment_webhook_events` tablosuna yazıldı, Authorization eşleşiyor.
- **App Store Connect (2026-12-11):** App Store Server Notifications için Production ve Sandbox adresleri zaten RevenueCat'e bakıyordu. 1.0 sürümünde build 7, `1.0.0 (11)` ile değiştirildi. Taslak gönderimde **iOS 1.0 (11)**, **Premium Aylık** aboneliği ve **Premium Aylık** abonelik grubu var. Grup eksik olduğu için önce "subscription group" engeli çıkıyordu, artık engel yok. **Submit for Review'a basılmadı:** önce sahibin TestFlight testi. Yayın: **Manually release** (onaydan sonra yayın tuşu + açılış bayrakları birlikte).
- **iOS `1.0.0 (11)`:** EAS'ta derlendi ve ASC'ye yüklendi (gönderim `ef48363f` FINISHED).

Gönderimden önce sahip kontrolleri: ASC'de App Store Server Notifications → RevenueCat URL'si (S5), EAS'ta APNs anahtarı (TestFlight push testinde görünür), gönderilecek SHA'da `CI` workflow'unu elle tetikle.

Build notu: `eas env:exec`, `APP_ENV=production` dış kabukta verilirse config'i EAS env'i olmadan değerlendirip düşer. Windows'ta komut cmd ile çalışır:
`npx eas-cli env:exec production "set APP_ENV=production&& npx eas-cli build -p ios --profile production --non-interactive --no-wait --auto-submit"`.

## 7. Android açılışı (2026-12-13)

Sahip Play Console hesap doğrulamasını tamamladı. Konsolu Claude taslak olarak doldurur, beyan kabulü ve yayına gönderme sahibin onayıyla yapılır.

| Konu | Durum |
|---|---|
| Üretim paketi | Android `1.0.0 (5)`. `(4)` düştü: `GOOGLE_SERVICES_JSON` yalnız EAS'ta olduğu için runtime parmak izi yereldekiyle tutmadı; dosya artık parmak izinin dışında (`fingerprint.config.js`), OTA da Android'e ulaşır |
| Mağaza izinleri | Arka plan sesi kapatıldı: seans sesi yalnız uygulama açıkken çalıyor. Play'in ön plan hizmeti beyanı ve iOS'un `audio` arka plan modu gerekmez. `SYSTEM_ALERT_WINDOW` mağaza build'inde engelli |
| Görseller | `art-source.local/playstore/`: 8 ekran görüntüsü 1080×1920, `feature.png` 1024×500, `icon.png` 512. Üretici `art-source.local/social/tools/build_store_play.py` |
| Kapalı test | Kişisel hesapta en az 12 testçi, kesintisiz 14 gün ([Google](https://support.google.com/googleplay/android-developer/answer/14151465)). Testten çıkıp dönen kişinin 14 günü baştan sayılır |

**Testçi kaydı:** Davetli modda (`signup.pilot.enabled=true`) şifreyle kayıt her zaman reddedilir (`auth.service.ts`, `signup-admission.ts`), yalnız doğrulanmış Google veya Apple e-postası geçer. Android'de bu, Google girişi demektir ve canlıda yapılandırılmamıştır. Davetli kapalı test için sırayla:

1. Google Cloud'da web OAuth istemcisi. Render'a `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`, `GOOGLE_OAUTH_REDIRECT_URI` (sahip). Yönlendirme adresi `https://api.puhukoc.com/v1/auth/google/callback`.
2. `identity.google_oauth.enabled=true`, `signup.enabled=true`, `signup.pilot.enabled=true`.
3. Testçi e-postaları `signup_invitations` içinde `invited`.

**Play'den sonra:** Play uygulama imzalama + EAS yükleme anahtarının SHA-256'sı → Render web `ANDROID_APP_CERT_SHA256`; abonelik `premium_monthly` (aylık temel plan, 7 gün deneme) → RevenueCat Play kimlik bilgisi ve ürün; hizmet hesabı → EAS submit.
