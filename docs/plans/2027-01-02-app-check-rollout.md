# Mobilde Firebase App Check · staging, üretim ve geri dönüş (2027-01-02)

App Check, korunan isteğin gerçek bir telefondaki gerçek PuhuKoç uygulamasından geldiğini kanıtlar: iPhone'da
App Attest, Android'de Play Integrity. Koruduğu istekler: e-posta ile giriş, kayıt, bekleme listesi, şifre sıfırlama ve
telefon doğrulama. Apple ve Google ile giriş bu kontrolden geçmez. Kod açıklaması:
[`identity.md`](../features/identity.md) (2026-12-09 ve 2027-01-02).

**Durum (2027-01-02).** Kod hazır, `production` profilinde App Check kapalı. **Gerçek telefonda doğrulama yapılmadı.**
Yerelde denenen:

- Android sürüm derlemesi App Check açıkken kuruldu. Kanıt üretemeyen emülatörü `enforced` reddetti (`missing`), aynı
  kurulum `rate_limit_only` modda kayıt oldu ve giriş yaptı.
- iOS'ta `pod install` tamamlanıyor. Xcode derlemesi ilk EAS build'inde görülecek.

## Değişmeyen kurallar

- Native katman değişir. İlk App Store incelemesindeki build'e girmez.
- Üretim API'si, App Check'li sürümler **iki mağazada da** yayına girene kadar `rate_limit_only` kalır.
- `enforced`, kanıt göndermeyen her eski sürümde yukarıdaki istekleri reddeder. Açık oturumlar ve Apple/Google ile
  giriş çalışmaya devam eder. Eski sürümü mağazaya yönlendiren ekran
  [PR 273](https://github.com/yunusemreerkesikbas/MentorApp/pull/273)'te ve varsayılan kapalı; sırası 3. bölümde.
- Build, deploy, ortam değişkeni ve mağaza adımlarının her biri sahibin açık onayını ister.
- Servis hesabı anahtarı ve Firebase dosyaları repoya, PR'a ve sohbete girmez.

## 1. Staging hazırlığı

Staging, `puhukoc-staging` Firebase projesini kullanır. İkinci bir Play uygulaması veya TestFlight yüklemesi gerekmez:
`pilot` profili iki platformda da EAS bağlantısıyla kurulan, imzalı paket üretir.

| # | Adım | Kim |
|---|---|---|
| 1 | Google Cloud `puhukoc-staging`: Play Integrity API'yi aç | Sahip onayıyla |
| 2 | Aynı projede yalnız **Firebase App Check Token Verifier** rolü olan bir servis hesabı aç | Sahip onayıyla |
| 3 | Servis hesabının JSON anahtarını indir, repo dışında bir klasöre koy | **Sahip** |
| 4 | EAS `preview`: `GOOGLE_SERVICES_JSON` → `puhukoc-staging` içindeki Android uygulamasının dosyası | Sahip onayıyla |
| 5 | Staging API'yi `enforced` modda HTTPS ile aç (aşağıda) | Sahip onayıyla |
| 6 | `pilot` build'leri al. iOS build'i App Attest yetkisini açıp profili yeniler, Apple girişi ve iki aşamalı kod ister | **Sahip** giriş yapar |
| 7 | Firebase App Check → Android uygulaması → Play Integrity: APK imzasının SHA-256'sını ekle (`apksigner verify --print-certs`), `PLAY_RECOGNIZED` şartını **yalnız staging'de** kaldır. Paket Play'den kurulmadığı için bu şart onu reddeder | Sahip onayıyla |
| 8 | Firebase App Check → iOS uygulaması: App Attest kaydını ve Apple Team ID'yi kontrol et | Herkes |

4. adımdan sonra staging Android'de push çalışmaz; çünkü Expo'daki FCM anahtarı diğer projeye ait. Testten sonra dosyayı
geri koy veya `puhukoc-staging` FCM V1 anahtarını Expo'ya yükle.

**Staging API.** Sürekli bir staging sunucusu yok ([`deferred-staging.md`](../core/deferred-staging.md)). Test boyunca API
ve geçici bir Postgres bu branch'ten yerelde çalışır, sabit bir HTTPS tünel adresiyle telefona açılır. Yalnız uydurma
hesap kullanılır, test bitince hepsi kapanır. API ortamı:

```
MOBILE_ATTESTATION_MODE=enforced
FIREBASE_APP_CHECK_PROJECT_ID=puhukoc-staging
FIREBASE_APP_CHECK_IOS_APP_ID=<Firebase iOS App ID>
FIREBASE_APP_CHECK_ANDROID_APP_ID=<Firebase Android App ID>
GOOGLE_APPLICATION_CREDENTIALS=<repo dışındaki anahtar dosyası>
```

**Pilot build.** API adresi build'e gömülür. `eas.json` içindeki `pilot.env` alanına
`"EXPO_PUBLIC_API_URL": "https://<staging adresi>"` ekle, build'i al, satırı commit etme. Adres boşsa, HTTPS değilse veya
üretim API'siyse yapılandırma hata verir ve build başlamaz.

## 2. Cihaz testi

**Kurulum.** Expo'daki build sayfası telefonda Expo girişi ister. Sayfadaki **Install** penceresinin karekodu istemez:
telefonun kamerasıyla okut. Uygulamanın adı "PuhuKoç (staging)"; mağaza uygulamasının yanına ayrı kurulur. Kayıt yerine
davet veya bekleme listesi ekranı çıkıyorsa ya mağaza uygulaması açıktır ya da uygulama staging API'sine ulaşamıyordur.
Bir adım ancak isteği API log'unda görününce yapılmış sayılır.

Gerçek bir iPhone'da ve gerçek bir Android telefonda, `pilot` build'i ile. Her satırda platform, build numarası, saat,
HTTP kodu ve API log olayını kaydet. E-posta, şifre ve kanıt metnini kaydetme.

| # | Yapılan | Beklenen |
|---|---|---|
| 1 | Yeni e-posta ile kayıt | Hesap açılır |
| 2 | Çıkış, aynı hesapla giriş | Giriş olur |
| 3 | Yanlış şifreyle giriş | Şifre hatası görünür, güvenlik hatası görünmez |
| 4 | Şifremi unuttum | İstek kabul edilir |
| 5 | Bekleme listesi (`signup.pilot.enabled=true`) | Kayıt kabul edilir |
| 6 | Aynı kanıtı yeniden gönder: isteği tünel ile API arasında kaydet, aynen tekrarla | 400, `app_check.refused.replayed` |
| 7 | Başka uygulamanın kanıtı: API'de o platformun App ID'sini başka bir kimlikle değiştir, yeniden başlat, telefondan gir | 400, `app_check.refused.wrong_app` |
| 8 | Kanıtsız istek: yalnız mobil başlıkla giriş isteği | 400, `app_check.refused.missing` |
| 9 | Geri dönüş: `rate_limit_only` yap, yeniden başlat, telefondan gir | Giriş olur |

API bir kanıtı reddettiğinde telefona tek bir genel hata döner. Sebep yalnız log'dadır:

| `app_check.refused.…` | Anlamı |
|---|---|
| `missing` | Telefon kanıt göndermedi: eski sürüm veya kanıt üretemeyen telefon |
| `replayed` | Kanıt daha önce kullanılmış |
| `wrong_app` | Kanıt geçerli ama API'de kayıtlı uygulamalardan gelmiyor |
| `invalid_argument`, `app_check_token_expired` | Bozuk, süresi geçmiş veya başka Firebase projesine ait kanıt |
| `permission_denied`, `unauthenticated`, `invalid_credential`, `unavailable` | Bizim ayarımız: servis hesabı, rol, anahtar dosyası veya Google'a erişim |

Kanıt üretemeyen telefon isteği yine gönderir ve sebebi Sentry'ye yazar. Kanıt için en çok 10 saniye beklenir.

## 3. Üretim

Başlama şartı: 2. bölüm iki telefonda geçti **ve** ilk App Store sürümü onaylandı.

| # | Adım | Kim |
|---|---|---|
| 1 | Firebase `puhukoc-d7fdc`: iOS uygulaması `com.puhukoc.app` + App Attest (Apple Team ID) | Sahip onayıyla |
| 2 | Play Console → Play Integrity: `puhukoc-d7fdc` Cloud projesini bağla | **Sahip** |
| 3 | Firebase → Android `com.puhukoc.app` → Play Integrity: **Play uygulama imzalama** sertifikasının SHA-256'sı. `PLAY_RECOGNIZED` şartı açık kalır | Sahip onayıyla |
| 4 | EAS `production`: iOS dosyası `GOOGLE_SERVICES_PLIST` (dosya, `sensitive`; `secret` olmaz) | Sahip onayıyla |
| 5 | PR 273 birleşmiş, API deploy edilmiş, güncelleme ekranı OTA ile yayınlanmış. **6. adımdan önce olmalı**: sonraki OTA eski build'lere ulaşmaz | Sahip onayıyla |
| 6 | `apps/mobile/eas.json` → `production.env` içine `"EXPO_PUBLIC_APP_CHECK_ENABLED": "true"` (ayrı PR) | Claude, sahip birleştirir |
| 7 | Production build'leri, TestFlight ve Play dahili test: e-posta ile giriş, Sentry'de App Check hatası yok, Google Cloud'daki Firebase App Check API grafiğinde başarılı istek var | Sahip onayıyla |
| 8 | Mağaza incelemesi ve yayın | **Sahip** |
| 9 | Render `puhu-pilot-api`: servis hesabı anahtarı secret file, `GOOGLE_APPLICATION_CREDENTIALS` ve üç `FIREBASE_APP_CHECK_*`. Mod hâlâ `rate_limit_only` | **Sahip** anahtarı girer |
| 10 | Yeni sürüm iki mağazada da **herkese** açık (kademeli yayın bitmiş) → yönetim paneli → Ayarlar: `mobile.min_build.ios` ve `mobile.min_build.android` = App Check'li ilk build numarası | Sahip onayıyla |
| 11 | Eski sürümün payı düşük (App Store Connect ve Play Console sürüm dağılımı) → `MOBILE_ATTESTATION_MODE=enforced` önerilir | **Sahip** karar verir |
| 12 | Geçişten sonra iki telefondan giriş yap, 30 dakika `app_check.refused.*` olaylarını izle | Birlikte |

- **OTA.** 6. adım uygulamanın runtime sürümünü değiştirir. Sonraki `update:production` yalnız App Check'li build'lere
  ulaşır. Eski mağaza sürümüne acil düzeltme gerekirse 6. adımdan önceki commit'ten yayınla.
- **Play Integrity kotası.** Varsayılan günde 10.000 istek, korunan her istek bir tane harcar. Kota dolarsa telefon
  kanıtsız gönderir ve `enforced` reddeder. Artış Play Console'dan istenir, bir haftayı bulabilir.
- **Ek çağrı.** `enforced` her korunan istekte Google'a bir doğrulama çağrısı yapar. Google'a ulaşılamazsa istek
  reddedilir. Firebase, tek kullanımlık kanıt kontrolünü hâlâ beta olarak adlandırıyor.
- **Tek kullanım.** Firebase'in "kullanıldı" işareti geç oturuyor: gerçek iPhone ile ölçümde ilk 100 saniyede aynı kanıt
  için bazen "kullanılmadı" dedi. Bu yüzden API her kanıtı kendi veritabanında da bir kez kabul eder.

## 4. Geri dönüş

Belirti: giriş veya kayıtta "Güvenlik doğrulaması tutmadı" şikâyeti, ya da yeni sürümlerden gelen `missing`,
`permission_denied`, `unavailable` artışı.

1. Render → `puhu-pilot-api` → Environment → `MOBILE_ATTESTATION_MODE=rate_limit_only` → kaydet ve yeniden başlat.
2. Bir telefondan e-posta ile giriş yap.

Uygulama güncellemesi gerekmez: bu modda API kanıta bakmaz, kanıt üretemeyen telefon da isteğini gönderir. IP sınırı ve
saatlik ortak tavan her iki modda da çalışır.
