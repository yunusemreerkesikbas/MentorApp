# Store release · sahibin konsol işleri (2026-11-27)

Kaynak: `docs/standards/mobile.md` § Store release, `docs/features/payments.md` (RevenueCat).
Bu işleri **sahip** yapar; Agent R konsollarda işlem yapmaz. Gizli anahtarlar ekrana, sohbete veya repoya
yazılmaz: mobil anahtarlar EAS env'e, API anahtarları Render env'e girer.

Durum: ✅ bitti · ⏳ sürüyor · ⬜ başlanmadı · ❓ sahipten bekleniyor

Sıra, bağımlılığa göre: önce sözleşmeler, sonra uygulama kayıtları, ürünler, RevenueCat, API.

## 0. Sözleşmeler (satışın ön şartı)

| # | İş | Nerede | Durum |
|---|---|---|---|
| 0.1 | Paid Apps Agreement + banka + vergi formu | App Store Connect → Business | ⏳ banka + vergi formları gönderildi, banka onayı bekleniyor (2026-11-28) |
| 0.2 | Ödeme profili (merchant) | Play Console → Ayarlar → Ödeme profili | ❓ |

## 1. App Store Connect

| # | İş | Adımlar | Durum |
|---|---|---|---|
| 1.1 | Uygulama kaydı | Apps → + → New App · Platform iOS · Bundle ID `com.puhukoc.app` · SKU `puhukoc-ios` · dil Türkçe | ✅ (App ID `com.puhukoc.app` Push + Associated Domains ile açıldı) |
| 1.2 | Abonelik ürünü | App → Monetization → Subscriptions → grup `Premium` → ürün id **`premium_monthly`**, süre 1 ay, fiyat (TR), TR + EN görünen ad/açıklama | ✅ grup "Premium Aylık" (ad: PuhuKoç Premium), 249,99 ₺; availability yalnız Türkiye önerildi |
| 1.3 | Sandbox test hesabı | Users and Access → Sandbox → Test Accounts → + (kullanılmayan bir e-posta) | ✅ |
| 1.4 | App Store Connect API anahtarı (EAS submit + RevenueCat için) | Users and Access → Integrations → App Store Connect API → anahtar oluştur (rol App Manager); `.p8` dosyasını kendin sakla | ❓ |
| 1.5 | In-App Purchase anahtarı (RevenueCat için) | Users and Access → Integrations → In-App Purchase → anahtar oluştur; `.p8` + Key ID + Issuer ID | ✅ |
| 1.6 | TestFlight iç test grubu | TestFlight → Internal Testing → grup oluştur, kendini ekle | ❓ |

## 2. Google Play Console

| # | İş | Adımlar | Durum |
|---|---|---|---|
| 2.1 | Uygulama kaydı | Tüm uygulamalar → Uygulama oluştur · paket `com.puhukoc.app` · ücretsiz · uygulama | ❓ |
| 2.2 | İlk AAB yükleme (ürün açmak için şart) | Agent R `eas build -p android --profile production` üretir; sen Dahili test kanalına yüklersin | ⬜ |
| 2.3 | Abonelik ürünü | Para kazanma → Abonelikler → ürün id **`premium_monthly`** → temel plan aylık, otomatik yenilenen, TR fiyatı | ⬜ (2.2'den sonra) |
| 2.4 | Lisans test kullanıcıları | Ayarlar → Lisans testi → Gmail adreslerin, yanıt `RESPOND_NORMALLY` | ❓ |
| 2.5 | Hizmet hesabı (RevenueCat + `eas submit`) | Google Cloud → IAM → Service account oluştur → JSON anahtar; Play Console → Kullanıcılar ve izinler → bu hesabı davet et (Finansal veriler + Siparişler ve abonelikler + Sürümler) | ❓ |
| 2.6 | Dahili test kanalı testçileri | Test → Dahili test → testçi listesi | ❓ |

## 3. RevenueCat (proje `Puhukoc`)

Hazır: entitlement `premium`, Play app, `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY` EAS'te (2026-11-23).

| # | İş | Adımlar | Durum |
|---|---|---|---|
| 3.1 | App Store app | Project → Apps → + App Store · bundle `com.puhukoc.app` · 1.5'teki IAP anahtarını yükle | ✅ Valid credentials |
| 3.2 | iOS public key → EAS | App Store app'in public SDK key'i → `eas env:create --name EXPO_PUBLIC_REVENUECAT_IOS_KEY --environment development,preview,production --visibility plaintext` (public key gizli değil ama yine sohbete yapıştırma) | ✅ üç ortamda |
| 3.3 | Play service credentials | Play app → Service account credentials → 2.5'teki JSON'u yükle (doğrulama 24–36 saat sürebilir) | ❓ |
| 3.4 | Ürünler + entitlement | Products → iki mağazadan `premium_monthly` içe aktar → ikisini de `premium` entitlement'ına bağla | ✅ iOS (Android ürünü 2.3 bekliyor) |
| 3.5 | Offering | Offerings → `default` (current) → package `$rc_monthly` → iki mağaza ürünü | ✅ `default` current, `$rc_monthly` → iOS `premium_monthly` |
| 3.6 | Secret API key (v1) | Project settings → API keys → Secret key oluştur → yalnız Render env'e `REVENUECAT_SECRET_API_KEY` | ❓ |
| 3.7 | Webhook | Integrations → Webhooks → URL `https://<api-host>/v1/webhooks/revenuecat` · Authorization header değeri: güçlü rastgele bir dize · aynı değeri Render'a `REVENUECAT_WEBHOOK_AUTH` | ❓ |

## 4. API (Render) ortam değişkenleri

| Değişken | Değer | Not |
|---|---|---|
| `REVENUECAT_SECRET_API_KEY` | 3.6 | gizli |
| `REVENUECAT_WEBHOOK_AUTH` | 3.7 | gizli |
| `REVENUECAT_ENTITLEMENT_ID` | `premium` | varsayılanı kontrol edilecek |

`REVENUECAT_ACCEPT_SANDBOX` 2026-12-06'da kaldırıldı: sandbox satın alma her ortamda Premium açar, gelir kaydı yazmaz.

Ardından bu dalın API'si deploy edilmeli: production API `POST /v1/notifications/mobile-push-tokens` için
hâlâ 404 veriyor (push teslimini de bu bloklar).

## 5. Canlıya alma sırası (değişmedi)

1. `REVENUECAT_*` API'de + deploy
2. Ürünler iki mağazada onaylı
3. `payments.mobile.enabled = true` (store kanalı açılır, mobil satış başlar)
4. `payments.web.redirect_to_mobile` yalnız web satışı durursa

## Sahipten istenen

Her satır için durum (✅ / ⏳ / ⬜). Özellikle 0.1, 0.2, 1.1, 2.1, 2.5, 3.1 ve 3.6–3.7: development
build'de sandbox satın alma (durak 2) bunlar olmadan çalışmaz.
