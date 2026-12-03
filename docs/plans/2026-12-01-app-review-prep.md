# App Review hazırlığı · App Store + Google Play (2026-12-01)

Agent R · Durak 6. Konsol işlerini **sahip** yapar; bu belge ne yazılacağını söyler.
Önceki adımlar: [`2026-11-27-store-release-checklist.md`](./2026-11-27-store-release-checklist.md).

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
| Takip (ATT) | Gerekmez | Uygulamada reklam veya analitik SDK'sı yok |
| iPad | Gerekmez | `supportsTablet: false`, iPad ekran görüntüsü istenmez |

## 2. İncelemeden önce kapanması gerekenler

1. **Google ile giriş ve Apple (4.8).** İmzalı iOS build’inde giriş ve kayıtta Apple ile Google’ı
   test et. Apple kullanılamadığında Google düğmesi gizlenir. Android’de Google bağımsız çalışır.
2. **Satın alma açık olmalı.** İnceleme sırasında production'da `payments.mobile.enabled = true` olmalı.
   Kapalıysa Premium ekranı "satın alınamıyor" der ve Apple IAP'yi göremeyip reddeder (2.1).
3. **Abonelik ürünü sürümle birlikte gönderilir.** İlk abonelik, uygulama sürümüyle aynı incelemeye girer:
   App Store Connect → sürüm sayfası → "In-App Purchases and Subscriptions" → `premium_monthly` seç.
4. **Demo hesap (production).** Kayıt davetle açıldığı için inceleme ekibi kendi hesabını açamaz.
   Sahip production'da bir öğrenci hesabı açar: onboarding bitmiş, **Premium değil** (satın almayı denesinler),
   birkaç plan/görev verisi olsun. E-posta + şifre yalnız konsoldaki "Sign-in information" alanına girilir;
   repoya ve sohbete yazılmaz.
5. **Deploy'lar.** Web (`.well-known` dosyaları) ve API (store/sync sınırı, push token uç noktası) canlıda olmalı.

## 3. App Review notu (App Store Connect → App Review Information → Notes)

İngilizce yaz; inceleme ekibi çoğunlukla İngilizce okur.

```
PuhuKoç is a study companion for Turkish national exams (YKS, LGS, KPSS, ALES, DGS).
The app UI is Turkish; English can be selected in Ayarlar (Settings) → Dil ayarları.

Sign-up is invite-only during launch, so please use the demo account in Sign-in information.
The demo account is a free student account so you can test the subscription.

Subscription (In-App Purchase): Ayarlar → Premium, or tap any locked feature.
"Satın alımları geri yükle" (Restore Purchases) is at the bottom of the same screen.

Account deletion: Ayarlar → Hesabımı sil.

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

"Data Used to Track You": **Yok.** Toplanan her veri **kullanıcıya bağlı**, amacı **App Functionality**.

| Veri türü | Topluyor mu | Not |
|---|---|---|
| Contact Info → Name | Evet | Ad, kullanıcı adı |
| Contact Info → Email Address | Evet | Giriş |
| Contact Info → Phone Number | Evet | Davet kodu için doğrulama |
| User Content → Photos or Videos | Evet | Defter ve hedef panosu fotoğrafları |
| User Content → Other User Content | Evet | Puhu sohbeti, notlar, topluluk gönderileri, çalışma kayıtları |
| Purchases → Purchase History | Evet | Abonelik durumu (RevenueCat) |
| Identifiers → User ID | Evet | Hesap kimliği |
| Identifiers → Device ID | Evet | Bildirim için push token |
| Usage Data, Diagnostics, Location, Contacts, Health, Financial Info | Hayır | Mobilde analitik/çökme SDK'sı ve konum yok |

### Yaş derecelendirmesi (anket)

- User-Generated Content: **Evet** (topluluk).
- Messaging and Chat: **Evet** (topluluk, koç sohbeti).
- AI chatbot / generated content: **Evet** (Puhu).
- Şiddet, cinsellik, kumar, alkol, korku vb.: **Hayır**.
- Beklenen sonuç: 13+ civarı. LGS öğrencileri 13–14 yaşında; anket sonucu bundan yüksek çıkarsa sahibe bildir.

## 5. Google Play Console

| Bölüm | Cevap |
|---|---|
| App access | "All or some functionality is restricted" → §3'teki demo hesap + kısa not (davetle kayıt) |
| Ads | Uygulamada reklam yok |
| Content rating (IARC) | Kullanıcılar etkileşir: Evet · Kullanıcı içeriği paylaşılır: Evet · Konum paylaşılmaz · Dijital satın alma: Evet |
| Target audience | 13–15, 16–17, 18+ (13 altı seçme: Families politikası devreye girer) |
| News app | Hayır |
| Health / Financial features | Hayır |
| Government app | Hayır |
| Account deletion URL | `https://puhukoc.com/hesap-silme` (public instructions and sign-in return to the delete action) + in-app deletion |
| Privacy policy | `https://puhukoc.com/yasal/gizlilik-politikasi` |

### Data safety

Veri **aktarımda şifreli** (HTTPS): Evet. Kullanıcı **silme isteyebilir**: Evet. Üçüncü tarafla **paylaşım**: Hayır
(işleyiciler, ör. yapay zekâ sağlayıcısı ve RevenueCat, Play tanımında "paylaşım" sayılmaz).

| Veri | Toplanır | Zorunlu mu | Amaç |
|---|---|---|---|
| Ad, e-posta | Evet | Zorunlu | Hesap yönetimi |
| Telefon | Evet | İsteğe bağlı | Hesap yönetimi |
| Fotoğraflar | Evet | İsteğe bağlı | Uygulama işlevi |
| Uygulama içi mesajlar | Evet | İsteğe bağlı | Uygulama işlevi |
| Diğer kullanıcı içeriği | Evet | İsteğe bağlı | Uygulama işlevi |
| Satın alma geçmişi | Evet | İsteğe bağlı | Uygulama işlevi |
| Kullanıcı kimliği, cihaz kimliği | Evet | Zorunlu | Uygulama işlevi, bildirim |
| Konum, kişiler, sağlık, finans, analitik, çökme | Hayır | | |

## 6. Sahibin sırası

1. §2'deki Apple ve Google giriş yapılandırmasını doğrula (iOS).
2. Web + API deploy; production'da `payments.mobile.enabled = true` (inceleme günü).
3. Production demo hesabı.
4. `eas build -p ios --profile production` → TestFlight'ta kendin dene (satın alma, geri yükleme, davet linki).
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
