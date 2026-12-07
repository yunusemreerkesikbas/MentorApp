# Reklamlar · mağaza beyanları ve konsol listesi (2026-12-03; 2026-12-06 itibarıyla ilk sürüme uygulanır)

Mobil reklamlar (rewarded reklam → Coin, blog ve Topluluk banner'ları) **ilk mağaza sürümünde (`1.0.0`) açık**
(sahip kararı 2026-12-06; 3 Aralık'taki "ilk sürüm reklamsız" kararının yerine). Bu belgedeki beyanlar ilk sürüme
uygulanır; App Privacy ve Data safety tabloları [`2026-12-01-app-review-prep.md`](./2026-12-01-app-review-prep.md)
§4–§5'te reklam ve Sentry satırlarıyla birlikte tek yerde. Konsol işlerini **sahip** yapar.
Tasarım: [`2026-12-03-mobile-ads-design.md`](./2026-12-03-mobile-ads-design.md) §4–§5. Teknik: [`../features/ads.md`](../features/ads.md),
[`../core/integrations.md`](../core/integrations.md) (AdMob).

## 1. App Store Connect (ilk sürüm)

- [ ] **App Privacy** (review-prep §4 tablosu): AdMob SDK'sı için "Identifiers" (Device ID), "Usage Data" (Product Interaction, Advertising Data),
      "Diagnostics" (Crash Data, Performance Data) ve "Location" (Coarse Location) toplanıyor işaretlenir; amaç
      **Third-Party Advertising** (Diagnostics için ayrıca Analytics); **"Used to track you" = Hayır**. Göndermeden
      önce Google'ın güncel iOS veri beyanı kılavuzuyla karşılaştır.
- [ ] **ATT istemi yok.** Reklamlar kişiselleştirilmez (non-personalized) ve uygulama kullanıcıyı takip etmez;
      `NSUserTrackingUsageDescription` eklenmedi, `userTrackingUsageDescription` plugin seçeneği verilmedi.
- [ ] SKAdNetwork kimlikleri `app.config.ts` içinde (`skAdNetworkItems`); ek işlem gerekmez.
- [ ] Yaş derecelendirmesi anketi güncel kalır (reklam içerik sınırı G/PG).

## 2. Google Play Console (ilk sürüm)

- [ ] **App content → Ads → "Contains ads: Yes".**
- [ ] **Data safety**: SDK'nın ima ettiği girdiler eklenir: Device or other IDs (reklam kimliği; amaç Advertising or
      marketing), App interactions ve Diagnostics (amaç Advertising, fraud prevention). Üçüncü tarafla paylaşım:
      Evet (Google). Veri aktarımda şifreli. Mevcut girdiler (hesap, içerik) değişmez.
- [ ] **Hedef kitle: 13+ kalır.** 13 yaş altı seçilirse Families politikası devreye girer ve AdMob kısıtları değişir;
      seçmeyin.
- [ ] Manifestte AD_ID izni SDK ile gelir; App content'teki "Advertising ID" beyanı buna uymalı.

## 3. Çocuk / genç muamelesi (kodda yapılı, beyanla uyumlu olmalı)

| Öğrenci sınavı | AdMob yaş muamelesi | En yüksek içerik |
|---|---|---|
| LGS | CHILD | G |
| YKS | TEEN | PG |
| Diğer (KPSS, ALES, DGS) | belirtilmemiş | PG |

Kişiselleştirme herkes için kapalı. Premium, koç ve STAFF reklam görmez. Yetişkin kişiselleştirme bir ay veri
toplandıktan sonra yeniden değerlendirilir (design §4 adım 7).

## 4. Site ve hukuk

- [ ] `https://puhukoc.com/app-ads.txt` yayında (AdMob satıcı satırı; web `/ads.txt` zaten var). Rota kodda var
      (2026-12-06); Render web'e `ADMOB_PUBLISHER_ID` (AdMob uygulama kimliğindeki `pub-…` kısmı) girilince yayına çıkar.
      Mağaza künyesindeki geliştirici web sitesi bu alan adına bakmalı.
- [ ] **KVKK aydınlatma metni** (hukuk incelemesi): Google'ın alıcı olarak anılması ve reklam için yurt dışına aktarım
      (m.9). Uygulama içi metinlerde hukuki açıklama yazılmaz (UI copy kuralı).
- [ ] Gizlilik politikasında reklam SDK'sı ve Google'a aktarım cümlesi (aydınlatma metniyle aynı kaynaktan).

## 5. AdMob konsolu (sahip)

- [ ] Hesap sahibin kendi Google hesabı, ödeme profili ve vergi bilgisiyle açılır; iki uygulama kaydedilir (Android, iOS).
- [ ] **Rewarded birimi** (her OS'ye bir): ödül öğesi adı düz ASCII `Coin`. Neden: SSV doğrulayıcısı yüzde-çözülmüş
      sorguyu okur; düz ASCII ham ve çözülmüş metni aynı tutar (karar R6). Miktar yok sayılır, API oturumda ayrılan
      25 Coin'i öder.
- [ ] Rewarded birimlerinde **SSV callback URL**: `https://api.puhukoc.com/v1/ads/admob/ssv`.
- [ ] **Banner birimleri**, yerleşim başına ve OS başına: `article_end`, `knowledge_index`, `question_end`,
      `announcement_end`, `community_overview` (Keşfet, mobil merkez tüm anlık görüntüyü çizene kadar kapalı kalır).
- [ ] **Test cihazları** kayıtlı (ekip telefonları, emülatör). Kendi cihazda gerçek reklama dokunulmaz.
- [ ] Sürüm yayına çıkınca her AdMob uygulaması mağaza künyesine bağlanır; uygulama hazırlık incelemesi beklenir.

## 6. Ortam değişkenleri (değerler yalnız EAS/Render'da, repoda asla)

EAS `production` ve `development-store` profilleri (`apps/mobile/app.config.ts`, `src/lib/ad-units.ts`).
`development-store`, `development` profilini genişletir (`apps/mobile/eas.json`) ve EAS **development** ortamını okur:
`ADMOB_APP_ID_IOS/ANDROID` ile `EXPO_PUBLIC_ADMOB_*` değerleri orada da tanımlı olmalı; yoksa her development-store
build'i hata verir (bu profildeki IAP testi de bozulur). Tester build'inin `EXPO_PUBLIC_API_URL` değeri
`https://api.puhukoc.com` olmalı; yoksa gerçek callback hiçbir oturumu kapatamaz.


| Ad | Ne |
|---|---|
| `ADMOB_APP_ID_IOS`, `ADMOB_APP_ID_ANDROID` | AdMob uygulama kimlikleri (`ca-app-pub-…~…`). `APP_ENV=production` bunlar olmadan build vermez. |
| `EXPO_PUBLIC_ADMOB_REWARDED_IOS` / `_ANDROID` | Rewarded birim kimliği (`ca-app-pub-…/…`) |
| `EXPO_PUBLIC_ADMOB_ARTICLE_END_IOS` / `_ANDROID` | Blog yazısı sonu banner'ı |
| `EXPO_PUBLIC_ADMOB_KNOWLEDGE_INDEX_IOS` / `_ANDROID` | Blog ana sayfası banner'ı |
| `EXPO_PUBLIC_ADMOB_QUESTION_END_IOS` / `_ANDROID` | Topluluk soru detayı banner'ı |
| `EXPO_PUBLIC_ADMOB_ANNOUNCEMENT_END_IOS` / `_ANDROID` | Oda duyurusu banner'ı |
| `EXPO_PUBLIC_ADMOB_COMMUNITY_OVERVIEW_IOS` / `_ANDROID` | Topluluk genel bakış banner'ı |

`APP_ENV=production` dışındaki build'ler yalnız Google test birimlerini kullanır.

API (Render): `ADMOB_REWARDED_AD_UNIT_IDS` = rewarded birim kimliklerinin sayı kısmı (eğik çizgiden sonrası), Android ve iOS,
virgülle ayrılmış. Boş liste her SSV çağrısını reddeder; production'da rewarded'ı kapalı tutar.

## 7. Yayına alma ayarları (Admin `/config`, design §4 adım 5–6)

- [ ] API deploy edildi. **Tester turu gönderimden önce biter; gönderimden önce** bayraklar açılıştaki değerleriyle
      açılır, rollout %100 (sahip kararı 2026-12-06: inceleme ekibi demo hesapla reklamı görmeli). AdMob'un uygulama
      onayı mağaza yayınından sonra gelir; o zamana kadar reklam dolumu sınırlı olabilir.
- [ ] **Genel anahtarlar:** `ads.enabled` (kapalıyken teklif `GLOBAL_DISABLED` döner, hiçbir reklam çıkmaz) ve
      `economy.enabled` (Coin ödülü için) açık olmalı.
- [ ] **Tester turu (rollout 0):** `ADMOB_REWARDED_AD_UNIT_IDS` ve `ads.rewarded.tester_user_ids` ayarla; rewarded
      bayraklarını (`ads.rewarded.enabled`, `ads.placement.dashboard_rewarded_coin.enabled`) aç. `development-store` build'inde kayıtlı test cihazıyla gerçek SSV çağrısı Coin'i yazmalı.
      API istek günlüğünde uygulama trafiğinde `cf-ipcountry` görünmeli (yoksa mobil banner'lar
      `REGION_NOT_ENABLED` olur; rewarded ülkeyi istemez).
- [ ] Tester turu geçtikten sonra, gönderimden önce: `ads.rewarded.enabled`,
      `ads.placement.dashboard_rewarded_coin.enabled`, rollout %100. `ads.rewarded.require_active_day` açık kalır.
- [ ] Banner: `ads.display.enabled` ve yerleşim bayrakları (`ads.display.allowed_countries` varsayılan `TR`); önce
      `ads.placement.knowledge_article_end.enabled`, sonra diğerleri:
      - blog yazısı sonu: `ads.placement.knowledge_article_end.enabled`
      - blog ana sayfası: `ads.placement.knowledge_index.enabled`
      - topluluk sorusu: `ads.placement.community_question_end.enabled`
      - oda duyurusu: `ads.placement.community_announcement_end.enabled`
      - Keşfet: `ads.placement.community_overview.enabled` ve `ads.placement.community_overview.review_approved`
- [ ] Production'da `ai.plan.coin_enabled` ve `economy.streak_rescue.enabled` değerleri `/config` üzerinden kontrol edilir
      ve açılır (bugünkü değerleri bilinmiyor); reklam Coin'i bu harcamalarda geçer.
