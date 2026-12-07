# App Review hazırlığı · App Store + Google Play (2026-12-01)

Agent R · Durak 6. Konsol işlerini **sahip** yapar; bu belge ne yazılacağını söyler.
Önceki adımlar: [`2026-11-27-store-release-checklist.md`](./2026-11-27-store-release-checklist.md).

**2026-12-06 güncellemesi (ilk sürüm `1.0.0`):** reklam ilk sürümde açık, Sentry çökme raporu var; inceleme
boyunca Puhu, reklam ve satın alma açık, kayıt açılış gününe kadar davetli (sahip kararları,
[`2026-12-06-mobile-launch-plan.md`](./2026-12-06-mobile-launch-plan.md)). Aşağıdaki tablo ve notlar buna göre.

## 1. Kod taraması (App Review kurallarına göre)

| Kural | Durum | Nerede |
|---|---|---|
| 3.1.2 Abonelik bilgisi: ad, süre, fiyat, otomatik yenileme, Koşullar + Gizlilik linki | ✅ | `components/premium/paywall-view.tsx` (alt bilgi + iki link) |
| 3.1.1 Satın alımları geri yükle | ✅ | paywall alt satırı + Premium ekranı |
| 3.1.1 Uygulama dışı ödemeye yönlendirme yok | ✅ | Web abonesine yalnız düz metin; koç hesabına "Web'de aç" (satış yok, yalnız koç paneli) |
| 5.1.1(v) Uygulama içinden hesap silme | Kod hazır | Ayarlar → Hesabımı sil. App Store veya Google Play aboneliği olan kullanıcı hesabını hemen silebilir ve yenilemeyi mağazada yönetebilir. İmzalı build’de doğrulanacak. |
| 5.1.2(i) Üçüncü taraf yapay zekâya veri aktarımı | İnceleme bekliyor | Sohbette açıklama ve gizlilik bağlantısı var. Sağlayıcıya iletilen serbest metinde kişisel veri kalıp kalmadığı ve gerekiyorsa aktarım öncesi açık izin, inceleme öncesi doğrulanacak. |
| 4.8 Apple ile giriş | Kod hazır | iOS, Google girişini yalnızca Apple girişi de sunulabildiğinde gösterir. İki sağlayıcı imzalı build’de doğrulanacak. |
| 1.2 Kullanıcı içeriği: şikâyet | ✅ | Gönderi/yanıt → Diğer işlemler → Şikâyet et; admin gizler, kullanıcıyı askıya alır/yasaklar |
| 1.2 Kullanıcı içeriği: kullanıcı engelleme | ✅ (2026-12-01) | Gönderi/yanıt → Diğer işlemler → Kullanıcıyı engelle; Ayarlar → Engellenen kullanıcılar |
| 1.2 Kötü içerik için kullanım koşulları | ✅ | Kullanım Koşulları "taciz edici, hukuka aykırı içerik paylaşamaz… kaldırılabilir" |
| İzin metinleri | ✅ | Kamera + fotoğraflar (`app.config.ts`); mikrofon ve konum istenmiyor |
| Şifreleme beyanı | ✅ | `ITSAppUsesNonExemptEncryption: false` (her build'de soru sorulmaz) |
| Reklam (AdMob) | ✅ İlk sürümde açık | Blog ve topluluk banner'ları; bugün ekranında isteğe bağlı ödüllü reklam → Coin. Premium, koç ve STAFF reklam görmez. Beyanlar: [`2026-12-03-ads-update-store-declarations.md`](./2026-12-03-ads-update-store-declarations.md) |
| Çökme raporu (Sentry) | ✅ | Yalnız hata, performans izi yok; kullanıcıdan yalnız hesap kimliği. DSN yoksa kapalı |
| Takip (ATT) | Gerekmez | Reklamlar kişiselleştirilmez, uygulama kullanıcıyı takip etmez; `NSUserTrackingUsageDescription` yok |
| iPad | Gerekmez | `supportsTablet: false`, iPad ekran görüntüsü istenmez |

## 2. İncelemeden önce kapanması gerekenler

1. **Google ile giriş ve Apple (4.8).** İmzalı iOS build’inde giriş ve kayıtta Apple ile Google’ı
   test et. Apple kullanılamadığında Google düğmesi gizlenir. Android’de Google bağımsız çalışır.
2. **İnceleme sırasında canlı ortam açılıştaki gibi (sahip kararı 2026-12-06).** Gönderimden önce production'da
   `ai.enabled`, reklam bayrakları (reklam belgesi §7, rollout %100) ve `payments.mobile.enabled = true` açılır.
   Satın alma kapalıysa Premium ekranı "satın alınamıyor" der ve Apple IAP'yi göremeyip reddeder (2.1); Puhu veya
   reklam onaydan sonra açılırsa 2.3.1 (gizli özellik) riski doğar. Yalnız kayıt açılış gününe kadar davetli kalır
   (`signup.pilot.enabled=true`).
3. **Abonelik ürünü sürümle birlikte gönderilir.** İlk abonelik, uygulama sürümüyle aynı incelemeye girer:
   App Store Connect → sürüm sayfası → "In-App Purchases and Subscriptions" → `premium_monthly` seç.
4. **Demo hesap (production).** Kayıt açılış gününe kadar davetli olduğu için inceleme ekibi kendi hesabını açamaz.
   Sahip production'da bir öğrenci hesabı açar: onboarding bitmiş, **Premium değil** (satın almayı ve reklamı görsünler),
   **e-posta + şifreyle** girilebilen (Apple formu kullanıcı adı + şifre ister). Davetli modda şifreyle kayıt kapalı
   (`signup.pilot.enabled=true` yalnız e-postası doğrulanmış davetliye izin verir, `signup-admission.ts`). Yol:
   `signup.enabled=true` olduğunu doğrula (kapalıysa her kayıt reddedilir), `signup.pilot.enabled=false` yap,
   demo hesabı şifreyle aç, hemen `true`'ya geri al (birkaç dakikalık açık pencere). API bayrakları süreç içinde
   önbellekler ve doğrudan SQL yazımını görmez: her SQL değişikliğinden sonra Render'da API'yi yeniden başlat ve
   `GET /v1/app/availability` → `signupWaitlist` ile etkin durumu doğrula (açıkken `false`, geri alınca `true`);
   ya da 2026-11-06 öncesinden kalan şifreli bir test hesabını kullan.
   birkaç plan/görev verisi olsun. E-posta + şifre yalnız konsoldaki "Sign-in information" alanına girilir;
   repoya ve sohbete yazılmaz.
5. **Deploy'lar.** Web (`.well-known` dosyaları) ve API (store/sync sınırı, push token uç noktası) canlıda olmalı.
   API'de `AI_PROVIDER` ve `VISION_PROVIDER` `disabled` olmamalı (`render.yaml`: `openai` / `gemini`); `disabled`
   iken `ai.enabled=true` Puhu'yu açmaz. Deploy sonrası `GET /v1/app/availability` → `aiCoach: true`.

## 3. App Review notu (App Store Connect → App Review Information → Notes)

İngilizce yaz; inceleme ekibi çoğunlukla İngilizce okur.

```
PuhuKoç is a study companion for Turkish national exams (YKS, LGS, KPSS, ALES, DGS).
The app UI is Turkish; English can be selected in Ayarlar (Settings) → Dil ayarları.

Public sign-up opens on our launch day; until then only invited email addresses can sign up, so please
use the demo account in Sign-in information. It is a free student account so you can test the subscription.

Subscription (In-App Purchase): Ayarlar → Premium, or tap any locked feature.
"Satın alımları geri yükle" (Restore Purchases) is at the bottom of the same screen.

Account deletion: Ayarlar → Hesabımı sil.

Ads: the app shows non-personalized Google AdMob ads: banners at the end of blog articles and in the
community, and an optional rewarded ad on the home screen that grants in-app Coins. Premium subscribers
see no ads. We do not track users, so there is no App Tracking Transparency prompt.

AI: "Puhu" is an AI coach. Messages are sent to our AI provider to generate replies;
this is disclosed under the chat input with a link to the privacy policy.
Email, phone, ID and payment details are masked before sending.

Community (user-generated content): each post and reply has "Diğer işlemler" (More actions) with
"Şikâyet et" (Report) and "Kullanıcıyı engelle" (Block user). Reports go to our moderators, who hide content
and suspend or ban users. A blocked member's posts and replies disappear for the blocker;
blocks are listed and removable in Ayarlar → Engellenen kullanıcılar.

Human-coach accounts manage students on our website; the demo account is a student and does not need it.
Contact: destek@puhukoc.com
```


## 4. App Store Connect metin ve linkleri

| Alan | Değer |
|---|---|
| Privacy Policy URL | `https://puhukoc.com/yasal/gizlilik-politikasi` |
| Support URL | `https://puhukoc.com` (veya destek sayfası) |
| Terms of Use (EULA) | Açıklamanın sonuna: `Kullanım Koşulları: https://puhukoc.com/yasal/kullanim-kosullari` (3.1.2 bunu istiyor) |
| Kategori | Education (birincil), Productivity (ikincil) |
| Ekran görüntüleri | iPhone 6,9" (1320×2868), en az 3. iPad yok |
| Fiyat | Uygulama ücretsiz; satış yalnız abonelikte |
| Ülke | Yalnız Türkiye (sahip kararı) |

### App Privacy (beslenme etiketi)

"Data Used to Track You": **Yok.** Hesap verileri **kullanıcıya bağlı**, amacı **App Functionality**. AdMob ve
Sentry satırları amacını ayrıca söyler. AdMob satırlarını göndermeden önce Google'ın güncel iOS veri beyanı
kılavuzuyla karşılaştır (kullanıcıya bağlılık dahil).

| Veri türü | Topluyor mu | Not |
|---|---|---|
| Contact Info → Name | Evet | Ad, kullanıcı adı |
| Contact Info → Email Address | Evet | Giriş |
| Contact Info → Phone Number | Evet | Davet kodu için doğrulama |
| User Content → Photos or Videos | Evet | Defter ve hedef panosu fotoğrafları |
| User Content → Other User Content | Evet | Puhu sohbeti, notlar, topluluk gönderileri, çalışma kayıtları |
| Purchases → Purchase History | Evet | Abonelik durumu (RevenueCat) |
| Identifiers → User ID | Evet | Hesap kimliği |
| Identifiers → Device ID | Evet | Push token (App Functionality); AdMob (Third-Party Advertising) |
| Usage Data → Product Interaction, Advertising Data | Evet | AdMob · Third-Party Advertising |
| Diagnostics → Crash Data | Evet | Sentry (hesap kimliğiyle bağlı, App Functionality); AdMob (Third-Party Advertising, Analytics) |
| Diagnostics → Performance Data | Evet | AdMob (Third-Party Advertising, Analytics); Sentry performans toplamaz |
| Diagnostics → Other Diagnostic Data | Evet | Sentry hata kayıtları ve cihaz/OS bilgisi (hesap kimliğiyle bağlı, App Functionality) |
| Location → Coarse Location | Evet | AdMob · Third-Party Advertising |
| Precise Location, Contacts, Health, Financial Info, Browsing/Search History | Hayır | |

### Yaş derecelendirmesi (anket)

- User-Generated Content: **Evet** (topluluk).
- Messaging and Chat: **Evet** (topluluk, koç sohbeti).
- AI chatbot / generated content: **Evet** (Puhu).
- Şiddet, cinsellik, kumar, alkol, korku vb.: **Hayır**.
- Beklenen sonuç: 13+ civarı. LGS öğrencileri 13–14 yaşında; anket sonucu bundan yüksek çıkarsa sahibe bildir.

## 5. Google Play Console

| Bölüm | Cevap |
|---|---|
| App access | "All or some functionality is restricted" → §3'teki demo hesap + kısa not (kayıt açılış gününe kadar davetli) |
| Ads | **Contains ads: Yes** (AdMob; reklam belgesi §2) |
| Content rating (IARC) | Kullanıcılar etkileşir: Evet · Kullanıcı içeriği paylaşılır: Evet · Konum paylaşılmaz · Dijital satın alma: Evet |
| Target audience | 13–15, 16–17, 18+ (13 altı seçme: Families politikası devreye girer) |
| News app | Hayır |
| Health / Financial features | Hayır |
| Government app | Hayır |
| Account deletion URL | `https://puhukoc.com/hesap-silme` (public instructions and sign-in return to the delete action) + in-app deletion |
| Privacy policy | `https://puhukoc.com/yasal/gizlilik-politikasi` |

### Data safety

Veri **aktarımda şifreli** (HTTPS): Evet. Kullanıcı **silme isteyebilir**: Evet. Üçüncü tarafla **paylaşım**: Evet,
yalnız Google (AdMob, reklam). İşleyiciler (yapay zekâ sağlayıcısı, RevenueCat, Sentry) Play tanımında "paylaşım"
sayılmaz. AdMob girdilerini Google'ın güncel Play veri beyanı kılavuzuyla karşılaştır.

| Veri | Toplanır | Zorunlu mu | Amaç |
|---|---|---|---|
| Ad, e-posta | Evet | Zorunlu | Hesap yönetimi |
| Telefon | Evet | İsteğe bağlı | Hesap yönetimi |
| Fotoğraflar | Evet | İsteğe bağlı | Uygulama işlevi |
| Uygulama içi mesajlar | Evet | İsteğe bağlı | Uygulama işlevi |
| Diğer kullanıcı içeriği | Evet | İsteğe bağlı | Uygulama işlevi |
| Satın alma geçmişi | Evet | İsteğe bağlı | Uygulama işlevi |
| Kullanıcı kimliği, cihaz kimliği | Evet | Zorunlu | Uygulama işlevi, bildirim |
| Cihaz veya diğer kimlikler (reklam kimliği) | Evet | Zorunlu | Reklam (AdMob, paylaşılır) |
| Uygulama etkileşimleri | Evet | Zorunlu | Reklam, dolandırıcılık önleme (AdMob, paylaşılır) |
| Çökme kayıtları, tanılama | Evet | Zorunlu | Analitik (Sentry, hata ayıklama); reklam, dolandırıcılık önleme (AdMob) |
| Kesin konum, kişiler, sağlık, finans | Hayır | | |

## 6. Sahibin sırası

1. §2'deki Apple ve Google giriş yapılandırmasını doğrula (iOS).
2. Web + API deploy; gönderimden önce production'da `ai.enabled`, reklam bayrakları ve `payments.mobile.enabled = true`.
   Kayıt davetli kalır; açılış günü `signup.enabled=true` + `signup.pilot.enabled=false`.
3. Production demo hesabı.
4. `eas build -p ios --profile production` → TestFlight'ta kendin dene (satın alma, geri yükleme, davet linki, reklam,
   Puhu sohbeti; Sentry → Releases'ta `1.0.0` oturumları görünmeli).
5. App Store Connect: metin, ekran görüntüleri, App Privacy, yaş, review notu, sürüme `premium_monthly` ekle → Submit.
6. Play: AAB dahili teste → formlar (§5) → kapalı test → üretim.

## 7. Engelleme (2026-12-01, sahip onayıyla eklendi)

- **DB:** `user_blocks` (migration `0146_user_blocks`). `forum_threads_read` / `forum_posts_read` politikaları
  engellenen yazarı atlar. Servis bağlamındaki keşif akışı (`listDiscoveryThreads`) aynı kuralı kodda uygular.
- **API:** `GET /v1/forum/blocks`, `PUT|DELETE /v1/forum/blocks/:userId` (204, idempotent; kendini engelleme 400, olmayan üye 404).
- **Mobil:** gönderi ve yanıt menüsünde "Kullanıcıyı engelle" + onay; Ayarlar → Engellenen kullanıcılar (engeli kaldır).
- Arama sonuçları ve sabitlenen gönderiler de engeli uygular (`notBlockedBy`).
- **Kapsam dışı (ponytail):** "haftanın destekçileri" ve oda katkıcıları listesi yalnız isim gösterir, engeli uygulamaz. Web'de engelleme yok (web topluluğu mobil incelemede görünmez). Gerekirse sonra eklenir.
- **Migration numarası:** master'da `0144_google_mobile_attempts` ve `0145_apple_sign_in` vardı; engelleme `0146_user_blocks` oldu (2026-12-02).
