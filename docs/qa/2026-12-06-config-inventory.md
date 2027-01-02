# QA config envanteri

İnceleme: 6 Aralık 2026 · `feature/APP-142-mobile-launch` · Kaynak kod ve depo yapılandırması

## Kapsam ve değerlerin okunması

- **Katalog** 212 çalışma zamanı anahtarı içerir. 63 bayrağın 12'si açık ve 51'i kapalıdır. Ayrıca 137 sayısal ve 12 metin ayarı vardır. Açık sayısına yalnız dev/staging için geçerli konsol e-postası da dahildir. API ortam şemasındaki 73 değişken ayrı tabloda listelenmiştir.
- **Etkin değer** API sürecindeki DB override'ı varsa o değerden, aksi halde katalog varsayılanından gelir. Ortam kilitleri ve kullanıcı koşulları ayrıca uygulanır. Kayıtlar süreç içinde önbelleğe alınır, admin API'sinden yapılan değişiklik ilgili süreçte önbelleği günceller.
- **Üretim durumu doğrulanmadı.** Herkese açık `GET /v1/app/availability` sorgusu bu ortamdan sonuç vermedi. Bu endpoint ürün yüzeylerinin durumunu gösterir. Tüm etkin anahtar ve limitler hedef ortamda `SUPER_ADMIN` yetkili `GET /v1/admin/config` yanıtıyla doğrulanır. Her iki durumda da aşağıdaki tablo, repodaki varsayılan değerlerin envanteridir.
- **Doğrulama** Sekiz hedefli Vitest dosyasında 186 test geçti. Ayrıca 212 varsayılanın tamamı Zod şemasına karşı doğrulandı. Canlı sağlayıcı testi ve tam regresyon bu kapsamda yapılmadı.

[Katalog](../../apps/api/src/common/config/config.catalog.ts) · [Registry](../../apps/api/src/common/config/config-registry.service.ts) · [Admin endpoint](../../apps/api/src/modules/admin/presentation/admin-config.controller.ts) · [Ürün durumu](../../apps/api/src/common/config/app-availability.service.ts) · [Ürün kararları](../../sinav-kocluk-roadmap.md) · [Bildirim ve config dokümanı](../features/notifications.md)

## Yayın hedefi

Bu tablo yayın gününde doğrulanacak hedefi gösterir. Mevcut üretim değerleri sorgulanmadı.

| Alan | Yayın hedefi | Ayar ve kabul kontrolü |
|---|---|---|
| Yeni öğrenci kaydı | Web ve mobilde herkese açık | App Store'a gönderene kadar mevcut web kayıt kısıtı sürer (sahip kararı 2027-01-01). Gönderimden hemen önce `signup.enabled=true`, `signup.pilot.enabled=false`. Web ve mobilde yeni öğrenci kaydını, ardından oturum açmayı doğrula. |
| Öğrenci aboneliği | Web checkout kapalı. Web'den abone olmak isteyen kullanıcı mağazaya yönlendirilir. | `payments.web.enabled=false`, `payments.mobile.enabled=true`, `payments.web.redirect_to_mobile=true`. Web build'inde canlı App Store ve Google Play adresleri gerekir. Mağaza ürünü, uygulama içi satın alma ve RevenueCat üzerinden Premium tanınması doğrulanır. |
| Telefon doğrulama | Kapalı | `identity.phone.enabled=false`, `SMS_PROVIDER=disabled`. Yayın kayıt akışı telefon kodu istemeden tamamlanır. |
| Koçluk | Kapalı | `mentorship.enabled=false`, `mentorship.applications.open=false`. Koç kaydı ve koç ekranları kapalı kalır. |
| Sponsorlu Premium | Kapalı | `mentorship.seats.sponsorship_enabled=false`. Normalde bir koçun öğrenciye ayırdığı uygun koltuk, öğrencinin ayrıca abonelik satın almasına gerek kalmadan Premium ve yapay zekâ hakları verir. Koltuk bağlantısı ve aktif, doğrulanmış telefonlar gerekir. |
| Forum ve ekonomi | Forum, ekonomi, sıralama ve kalıcı başarılar açık | `forum.enabled=true`, `economy.enabled=true`, `community.leaderboard.enabled=true`, `community.achievements.enabled=true`. Sosyal yüzey `community.social.enabled=true` kalır. Free hesapta forum, Coin kazanımı, sıralama ve başarı görünümünü doğrula. |
| Web reklamları | Display açık, ödüllü reklam kapalı | `ads.enabled=true`, `ads.display.enabled=true`. Üretim API'si web ödüllü reklamları sunucu tarafında ödül doğrulaması desteklenmediği için kapalı tutar. Display sunumu yerleşim bayrağı, GAM birimi, ülke ve içerik uygunluğuna bağlıdır. |
| Mobil reklamlar | Display ve ödüllü açık | Ortak display ayarlarına ek `ads.rewarded.enabled=true`, `ads.placement.dashboard_rewarded_coin.enabled=true`. Tüm uygun Free kullanıcılara açılış için `ads.rewarded.web.rollout_percent=100` gerekir; anahtarın adı web olsa da oran mobilden gelen isteklere de uygulanır. AdMob birimlerini ve ödülün sunucu doğrulamasından sonra tek kez Coin'e dönüşmesini test et. Mevcut varsayılan sınırlar 4 ödül/gün ve ödül başına 25 Coin. |
| Coin fiyatları | Plan önizlemesi 200 Coin, ek defter yuvası 200 Coin | `economy.coin.plan_preview_cost=200`, `economy.coin.notebook_slot_cost=200`. Plan önizlemesinin Coin ile açılması ayrıca `ai.plan.coin_enabled` ve günlük kota koşullarına bağlıdır. |

[Mağaza yönlendirmesi](../../apps/web/src/lib/purchase-mode.ts) · [Reklam uygunluğu](../../apps/api/src/modules/ads/application/ads.service.ts) · [Sponsorlu koltuk](../../apps/api/src/modules/payments/application/sponsored-seat.service.ts)

### İsimlendirme ve AI bütçesi

- **İsim önerisi.** Ürünün adı **PuhuKoç**, yapay zekâ karakteri **Puhu**, insanla yürütülen koçluk özelliğinin kullanıcıya görünen adı **Koç**. İlk karşılaşmada “Puhu, yapay zekâ koçun”, devamında “Puhu” veya “Puhu’yla konuş”. Bu, mevcut ürün diliyle uyumlu öneridir.
- **AI bütçesi.** 7 Aralık'ta onaylanan ilk yayın tavanı **tüm kullanıcılar için toplam 10 USD / UTC takvim ayı** (`ai.budget.monthly_cap_usd_cents=1000`). Katalog varsayılanı güncellendi. Canlı override ayrıca doğrulanır. Panel %80'de uyarı gösterir. %70 ve %90 otomatik bildirimleri ayrı öneridir. Varsayılan istek başı rezervasyon 5 ABD senti. [Bütçe koruması](../../apps/api/src/modules/ai/application/ai-budget.guard.ts) · [OpenAI harcama limitleri](https://help.openai.com/en/articles/9186755-managing-projects-in-the-api-platform) · [Gemini harcama limitleri](https://aistudio.google.com/docs/billing#spend-caps)

## Bayrakların birleşik etkisi

| Alan | Depo varsayılanı | Çalışma koşulu ve QA kontrolü |
|---|---|---|
| Yeni öğrenci kaydı | Açık, davetli mod kapalı | `signup.enabled=true` ve `signup.pilot.enabled=false` herkese açık kayıt; ikisi de açıkken davetli kayıt; ana bayrak kapalıyken yeni hesap kapalı. Davetli ve kapalı modda bekleme listesi görünür. Mevcut kullanıcı girişi ayrı akıştır. |
| İnsan koçluğu | Koç alanı ve yeni koç kaydı kapalı | Koç alanı `mentorship.enabled`, kendin kaydolma `mentorship.applications.open` ve genel kayıt ile kontrol edilir. Aktif öğrenci tavanı 25, ücretsiz takip koltuğu 3. |
| Puhu | Ana bayrak açık, genel ücretsiz tadım bayrakları kapalı | AI ve vision sağlayıcıları birlikte `disabled` olduğunda registry Puhu'yu kapalı gösterir. Gerçek üretim kullanıcı hakkı, özellik kotası ve bütçe kontrolünden geçer. |
| Öğrenci ödemesi | Web bayrağı açık, mobil kanal ve yönlendirme kapalı | Render tanımında ödeme sağlayıcısı `disabled`; bu tanım uygulanırsa web checkout kapalıdır. Mağaza kanalı kendi bayrağına bağlıdır. Web mağaza yönlendirmesi için ilgili mağaza kanalı ve yönlendirme bayrağı da gerekir. |
| Topluluk / ekonomi | Sosyal ilişkiler açık; forum, ekonomi, sıralama ve kalıcı başarılar kapalı | Davet yüzeyi için sosyal ve ekonomi birlikte gerekir. Kişisel ilerleme ve kişisel XP ayrı erişim kurallarına tabidir. |
| Haftalık Wrapped | Erişim politikası, kazanılmış ilk rapor, Coin ve AI bayrakları açık | Doğrulanmış ve yeterli haftalık verisi olan kullanıcı için 1 kazanılmış rapor. Coin ile 250 Coin/rapor, kayan 30 günde en çok 2. Coin satın alma ekonomi bayrağına da bağlıdır. Yeni AI üretimi genel AI bayrağına ve bütçeye bağlıdır. |
| Hata defteri | Ücretsiz fotoğraf yükleme açık | Free sınırları 5 saklanan fotoğraf, 1 özel defter, defter başına 20 sayfa ve kullanıcı başına 50 kayıt. Dosya yükleme ile AI konu sınıflandırması ayrı akışlardır. |
| Reklam | Ana, display, ödüllü ve yerleşim bayrakları kapalı | Ödüllü reklam ayrıca %0 rollout ile başlar. Etkinleştirilirse platformlar ortak İstanbul günü başına 4 reklam, başarılı ödül başına 25 Coin. Display için ülke uygunluğu, birim yolu ve ilgili içerik onayı kontrol edilir. |
| Telefon OTP / sponsorlu Premium | İki bayrak da kapalı | OTP için `SMS_PROVIDER=netgsm`, gönderici ve anahtarlar gerekir. Sponsorlukta iki tarafın aktif hesabı ve doğrulanmış telefonu ile koçun doğrulanmış e-postası aranır. |

[Kayıt politikası](../../apps/api/src/modules/identity/application/signup-admission.ts) · [Ödeme kanalları](../../apps/api/src/modules/payments/domain/purchase-channel.ts) · [Wrapped](../../apps/api/src/modules/ai/application/weekly-recap-policy.service.ts) · [Defter kotası](../../apps/api/src/modules/coaching/application/notebook-quota.service.ts) · [Sponsorlu koltuk](../../apps/api/src/modules/payments/application/sponsored-seat.service.ts)

## QA bulguları

| Bulgu | Beklenen kontrol | Kaynak |
|---|---|---|
| **Maliyet denetimi.** Global AI açık ve aylık bütçe varsayılanı 1.000 ABD senti. Persist edilen bir 0 override'ı tavanı ve rezervasyonu devre dışı bırakır. | Hedef ortamın etkin değerini okuyup tavanı ve yeni üretimin 503 ile engellenmesini test et. Ekim QA notundaki 100 ABD senti, o kabul çalışmasının seçilen değeridir. | [Bütçe kodu](../../apps/api/src/modules/ai/application/ai-budget.guard.ts) · [QA notu](2026-10-28-free-first-launch.md) |
| **Admin Coin açıklamaları düzeltildi.** Plan önizlemesi ve ek defter yuvası için eski 20 Coin metni kaldırıldı. İki katalog varsayılanı 200 Coin. | Hedef ortamda admin değerini fiyat/teklif, onay ve ledger hareketiyle karşılaştır. | [İpuçları](../../apps/admin/src/app/%28general%29/config/config-hints.ts) · [Katalog](../../apps/api/src/common/config/config.catalog.ts#L665) |
| **Davetli kayıt açıklaması güncel değil.** Katalog açıklaması Google'ı tek sağlayıcı olarak anıyor. Apple'ın yeni hesap akışı da ortak davet kontrolünü çağırıyor. | Google ve Apple'da doğrulanmış davetli adresi, eşleşmeyen adresi ve mevcut hesap girişini ayrı test et. | [Katalog](../../apps/api/src/common/config/config.catalog.ts#L435) · [Apple akışı](../../apps/api/src/modules/identity/application/apple-auth.service.ts#L138) |
| **Eski haftalık analiz anahtarları hâlâ katalogda.** `ai.features.deep.analysis.free_*` etkin davranışı değiştirmiyor. | Haftalık anlatım testlerinde etkin `ai.features.weekly.narration.free_*` anahtarlarını kullan. | [Katalog](../../apps/api/src/common/config/config.catalog.ts#L1038) |
| **Mobil doğrulama modu.** `enforced` Firebase App Check kanıtı istiyor ve kanıt göndermeyen eski uygulama sürümlerini reddediyor. Üretim build'lerinde App Check kapalı, mod `rate_limit_only`. | Geçiş sırasını, cihaz testini ve geri dönüşü rehberden uygula. | [Geçiş rehberi](../plans/2027-01-02-app-check-rollout.md) · [Doğrulayıcı](../../apps/api/src/modules/identity/infrastructure/firebase-app-check.verifier.ts) |
| **İş kuyruğu zamanlaması.** Poll aralığı runner başlatılırken okunuyor. | Değişen aralığın etkisini API yeniden başlatıldıktan sonra ölç. | [Job runner](../../apps/api/src/modules/notifications/application/job-runner.service.ts#L42) |

## Çalışma zamanı kataloğu

Aralıklar kayıt şemasının kabul ettiği değerlerdir. Sayısal değerler, plan tamamlama oranı hariç tam sayıdır. Metinlerde azami uzunluk ve biçim ayrıca uygulanır. Her anahtar tıklanabilir kaynak satırına bağlıdır.

### Kimlik, kayıt ve SMS (32)

| Anahtar | Varsayılan | İzin verilen değer | İşlev |
|---|---|---|---|
| [`identity.google_oauth.enabled`](../../apps/api/src/common/config/config.catalog.ts#L427) | Kapalı | Açık / kapalı | Google ile girişi açar. Ortamda GOOGLE_OAUTH_* olmalı. |
| [`signup.enabled`](../../apps/api/src/common/config/config.catalog.ts#L431) | Açık | Açık / kapalı | Kayıt modunu belirler (signup.pilot.enabled ile birlikte). Açık: true/false · Davetli: true/true · Kapalı: false/–. Davetli ve kapalı modda web bekleme listesi formunu gösterir. |
| [`signup.pilot.enabled`](../../apps/api/src/common/config/config.catalog.ts#L435) | Kapalı | Açık / kapalı | Kayıt açıkken davetli moda geçirir. Yeni hesap için davet kaydı ve doğrulanmış sağlayıcı e-postası gerekir. Google ve Apple aynı backend kontrolünü kullanır; parola ile yeni kayıt reddedilir. |
| [`signup.pilot.max_invited_emails`](../../apps/api/src/common/config/config.catalog.ts#L439) | 50 | 0–1.000 | Kayıt olmamış açık davet tavanı. Yalnız yeni davetleri durdurur, davetli olanların kaydını kapatmaz. |
| [`identity.verification_email.resend_limit`](../../apps/api/src/common/config/config.catalog.ts#L538) | 1 | 0–100 | Doğrulama penceresinde kullanıcı başına en fazla kaç doğrulama maili gider. |
| [`identity.verification_email.resend_window_seconds`](../../apps/api/src/common/config/config.catalog.ts#L543) | 180 | 0–86.400 | Doğrulama maili hız sınırının penceresi, saniye. |
| [`identity.verification_email.token_ttl_seconds`](../../apps/api/src/common/config/config.catalog.ts#L548) | 180 | 0–86.400 | Doğrulama linkinin ömrü, saniye. |
| [`identity.auth.reauthentication_seconds`](../../apps/api/src/common/config/config.catalog.ts#L1056) | 600 | 1–600 | E-posta değişikliği ve hesap silme için son girişin geçerli olduğu pencere (sn). |
| [`identity.auth_rate.ip_window_seconds`](../../apps/api/src/common/config/config.catalog.ts#L1057) | 60 | 1–3.600 | Kimlik doğrulamada IP bazlı sabit pencere (sn). |
| [`identity.auth_rate.account_window_seconds`](../../apps/api/src/common/config/config.catalog.ts#L1058) | 900 | 1–86.400 | Kimlik doğrulamada hesap bazlı sabit pencere (sn). |
| [`identity.auth_rate.login_account_limit`](../../apps/api/src/common/config/config.catalog.ts#L1059) | 10 | 1–100 | Web ve admin toplamında hesap penceresi başına parola denemesi. |
| [`identity.auth_rate.forgot_account_limit`](../../apps/api/src/common/config/config.catalog.ts#L1060) | 3 | 1–20 | Hesap penceresi başına parola sıfırlama e-postası. |
| [`identity.auth_rate.forgot_send_gap_seconds`](../../apps/api/src/common/config/config.catalog.ts#L1061) | 60 | 1–3.600 | Parola sıfırlama e-postaları arası asgari bekleme (sn). |
| [`identity.auth_rate.login_ip_limit`](../../apps/api/src/common/config/config.catalog.ts#L1062) | 10 | 1–1.000 | IP penceresi başına giriş isteği. |
| [`identity.auth_rate.signup_ip_limit`](../../apps/api/src/common/config/config.catalog.ts#L1063) | 5 | 1–1.000 | IP penceresi başına kayıt isteği. |
| [`identity.auth_rate.forgot_ip_limit`](../../apps/api/src/common/config/config.catalog.ts#L1064) | 5 | 1–1.000 | IP penceresi başına parola sıfırlama talebi. |
| [`identity.auth_rate.reset_ip_limit`](../../apps/api/src/common/config/config.catalog.ts#L1065) | 10 | 1–1.000 | IP penceresi başına parola sıfırlama işlemi. |
| [`identity.auth_rate.verify_ip_limit`](../../apps/api/src/common/config/config.catalog.ts#L1066) | 20 | 1–1.000 | IP penceresi başına doğrulama isteği. |
| [`identity.auth_rate.refresh_ip_limit`](../../apps/api/src/common/config/config.catalog.ts#L1067) | 30 | 1–1.000 | IP penceresi başına token yenileme isteği. |
| [`identity.auth_rate.oauth_ip_limit`](../../apps/api/src/common/config/config.catalog.ts#L1068) | 20 | 1–1.000 | IP penceresi başına OAuth isteği. |
| [`identity.auth_rate.waitlist_ip_limit`](../../apps/api/src/common/config/config.catalog.ts#L1069) | 5 | 1–1.000 | IP penceresi başına bekleme listesine katılım. |
| [`identity.auth_rate.other_ip_limit`](../../apps/api/src/common/config/config.catalog.ts#L1070) | 300 | 1–1.000 | IP penceresi başına diğer kimlik doğrulama istekleri. |
| [`identity.phone.enabled`](../../apps/api/src/common/config/config.catalog.ts#L1073) | Kapalı | Açık / kapalı | Kullanıcının telefon doğrulamasını açar. SMS sağlayıcısının hazır olması ve iki telefon anahtarının tanımlanması gerekir. |
| [`identity.phone.code_ttl_seconds`](../../apps/api/src/common/config/config.catalog.ts#L1074) | 300 | 0–600 | Telefon doğrulama kodunun ömrü (sn). |
| [`identity.phone.resend_seconds`](../../apps/api/src/common/config/config.catalog.ts#L1075) | 60 | 0–3.600 | Telefon kodu gönderimleri arasındaki asgari süre (sn). |
| [`identity.phone.challenge_attempts`](../../apps/api/src/common/config/config.catalog.ts#L1076) | 5 | 0–10 | Doğrulama isteği başına yanlış kod tavanı. |
| [`identity.phone.failed_daily_limit`](../../apps/api/src/common/config/config.catalog.ts#L1077) | 20 | 0–100 | Kayan 24 saatte hesap başına yanlış kod tavanı. |
| [`identity.phone.send_daily_limit`](../../apps/api/src/common/config/config.catalog.ts#L1078) | 10 | 0–100 | Kayan 24 saatte hesap ve numara başına SMS tavanı. |
| [`identity.phone.global_daily_limit`](../../apps/api/src/common/config/config.catalog.ts#L1079) | 100 | 0–10.000 | Kayan 24 saatte platform geneli SMS tavanı. |
| [`identity.phone.global_monthly_limit`](../../apps/api/src/common/config/config.catalog.ts#L1080) | 1.000 | 0–100.000 | UTC takvim ayında platform geneli SMS tavanı. |
| [`identity.phone.provider_timeout_ms`](../../apps/api/src/common/config/config.catalog.ts#L1081) | 5.000 | 0–15.000 | Netgsm istek zaman aşımı (ms). Sonucu belirsiz gönderimler otomatik tekrarlanmaz. |
| [`identity.phone.reauthentication_seconds`](../../apps/api/src/common/config/config.catalog.ts#L1082) | 600 | 0–600 | Doğrulanmış telefonu değiştirmek için son girişin geçerli olduğu pencere (sn). Oturum yenilemesi süreyi uzatmaz. |

### Ödeme ve promosyon (7)

| Anahtar | Varsayılan | İzin verilen değer | İşlev |
|---|---|---|---|
| [`payments.web.enabled`](../../apps/api/src/common/config/config.catalog.ts#L314) | Açık | Açık / kapalı | Öğrenci planında web ödemesini açar. Kapalıyken yeni checkout reddedilir; açık abonelik durmaz. |
| [`payments.mobile.enabled`](../../apps/api/src/common/config/config.catalog.ts#L318) | Kapalı | Açık / kapalı | Öğrenciler için App Store / Google Play satın alma kanalını açar. Mağaza ürünleri ve RevenueCat entegrasyonu ayrıca gerekir. |
| [`payments.web.redirect_to_mobile`](../../apps/api/src/common/config/config.catalog.ts#L322) | Kapalı | Açık / kapalı | Web ödeme kapalıyken mağaza butonlarını gösterir. Yalnız mağaza kanalı açık kitlede işe yarar. |
| [`promotions.enabled`](../../apps/api/src/common/config/config.catalog.ts#L326) | Kapalı | Açık / kapalı | Kampanyaları açar. Kapalıyken her ödeme liste fiyatıdır. |
| [`promotions.max_percent`](../../apps/api/src/common/config/config.catalog.ts#L330) | 50 | 1–90 | Tek indirimin liste fiyatına göre tavan yüzdesi. Sabit tutarlı kuponu da keser. |
| [`promotions.max_discount_periods`](../../apps/api/src/common/config/config.catalog.ts#L336) | 1 | 1–24 | İndirimin kaç tahsilatı kapsayacağı. Çok dönemli fiyat yoksa 1 bırak. |
| [`payments.trial.phone_verification_required`](../../apps/api/src/common/config/config.catalog.ts#L1071) | Kapalı | Açık / kapalı | Yeni kartlı denemede doğrulanmış telefon ister. Kapalıysa hesap bazlı uygunluk geçerlidir. Mevcut denemenin koşulu korunur. |

### Puhu ve yapay zekâ (39)

| Anahtar | Varsayılan | İzin verilen değer | İşlev |
|---|---|---|---|
| [`ai.enabled`](../../apps/api/src/common/config/config.catalog.ts#L393) | Açık | Açık / kapalı | Platform geneli yapay zekâ anahtarı. Sağlayıcılar `disabled` ise çalışma zamanında kapalıdır. |
| [`ai.plan.coin_daily_limit`](../../apps/api/src/common/config/config.catalog.ts#L666) | 1 | 0–100.000 | Kullanıcı başına son 24 saatte Coin ile hazırlanabilecek plan taslağı sayısı. Varsayılan 1. Devam eden istekler de sayılır; 0 yeni üretimleri kapatır. |
| [`ai.plan.coin_enabled`](../../apps/api/src/common/config/config.catalog.ts#L667) | Kapalı | Açık / kapalı | Koçla planla için açık onayla Coin kullanımını açar. Varsayılan kapalı. Günlük not, ruh hali ve seans uyarlamalarını açmaz; kapatmak kaydedilmiş taslakları silmez. |
| [`ai.chat.daily_limit`](../../apps/api/src/common/config/config.catalog.ts#L770) | 20 | 0–100.000 | Son 24 saatte üretilebilecek Premium koç yanıtı sayısı. 0, model yanıtlarını durdurur. |
| [`ai.chat.monthly_limit`](../../apps/api/src/common/config/config.catalog.ts#L775) | 100 | 1–100.000 | Son 30 günde üretilebilecek Premium koç yanıtı sayısı. |
| [`ai.plan_draft.daily_limit`](../../apps/api/src/common/config/config.catalog.ts#L780) | 5 | 0–100.000 | Premium kullanıcının günde üretebileceği AI plan taslağı. |
| [`ai.chat.free_coin_daily_limit`](../../apps/api/src/common/config/config.catalog.ts#L785) | 5 | 0–100.000 | Ücretsiz kullanıcının Coin ile günde gönderebileceği koç sohbeti. Premium tavanı ayrı. |
| [`ai.coach.history_max_messages`](../../apps/api/src/common/config/config.catalog.ts#L790) | 10 | 1–40 | Aktif koç dizisinden prompta alınan en fazla kayıtlı mesaj. |
| [`ai.coach.history_max_characters`](../../apps/api/src/common/config/config.catalog.ts#L795) | 6.000 | 1–40.000 | Aktif dizi geçmişinden prompta alınan en fazla karakter. |
| [`ai.coach.memory.transient_ttl_days`](../../apps/api/src/common/config/config.catalog.ts#L800) | 30 | 1–365 | Geçici zorluk ve öncelikli konu belleklerinin gün cinsinden ömrü. |
| [`ai.photo.monthly_limit`](../../apps/api/src/common/config/config.catalog.ts#L805) | 30 | 0–100.000 | Premium kullanıcının 30 günde yapabileceği fotoğraf-konu sınıflandırması. |
| [`ai.budget.monthly_cap_usd_cents`](../../apps/api/src/common/config/config.catalog.ts#L810) | 1.000 | 0–100.000.000 | UTC takvim ayı için platform geneli yapay zekâ maliyet tavanı (ABD senti). 0 sınırsız; pozitif tavan aşılırsa yeni üretim engellenir. |
| [`ai.budget.reservation_usd_cents`](../../apps/api/src/common/config/config.catalog.ts#L815) | 5 | 1–1.000 | Pozitif aylık bütçe tanımlandığında üretim başlamadan istek başına ayrılan tutar (ABD senti). |
| [`ai.features.coach.chat.free_enabled`](../../apps/api/src/common/config/config.catalog.ts#L939) | Kapalı | Açık / kapalı | Ücretsiz kullanıcıya sınırlı koç sohbeti tadımı verir. |
| [`ai.features.coach.chat.free_limit`](../../apps/api/src/common/config/config.catalog.ts#L943) | 1 | 0–100.000 | Tadım açıkken ücretsiz kullanıcının günlük koç sohbeti sayısı. |
| [`ai.features.photo.categorize.free_enabled`](../../apps/api/src/common/config/config.catalog.ts#L948) | Kapalı | Açık / kapalı | Ücretsiz kullanıcıya sınırlı fotoğraf-konu sınıflandırması tadımı verir. |
| [`ai.features.photo.categorize.free_limit`](../../apps/api/src/common/config/config.catalog.ts#L952) | 1 | 0–100.000 | Tadım açıkken ücretsiz kullanıcının 30 günde sınıflandırma hakkı. |
| [`ai.features.plan.ai.free_enabled`](../../apps/api/src/common/config/config.catalog.ts#L957) | Kapalı | Açık / kapalı | Ücretsiz kullanıcıya sınırlı AI plan taslağı tadımı verir. |
| [`ai.features.plan.ai.free_limit`](../../apps/api/src/common/config/config.catalog.ts#L961) | 1 | 0–100.000 | Tadım açıkken ücretsiz kullanıcının günlük plan AI çağrısı. |
| [`ai.features.mood.reflection.free_enabled`](../../apps/api/src/common/config/config.catalog.ts#L966) | Kapalı | Açık / kapalı | Ücretsiz kullanıcıya sınırlı ruh hali AI yansıması tadımı verir. |
| [`ai.features.mood.reflection.free_limit`](../../apps/api/src/common/config/config.catalog.ts#L970) | 1 | 0–100.000 | Tadım açıkken ücretsiz kullanıcının günlük ruh hali yansıması. |
| [`ai.features.ghost.narration.free_enabled`](../../apps/api/src/common/config/config.catalog.ts#L975) | Kapalı | Açık / kapalı | Ücretsiz kullanıcıya sınırlı hayalet AI anlatımı tadımı verir. |
| [`ai.features.ghost.narration.free_limit`](../../apps/api/src/common/config/config.catalog.ts#L979) | 1 | 0–100.000 | Tadım açıkken ücretsiz kullanıcının günlük hayalet anlatımı. |
| [`ai.features.vision.note.free_enabled`](../../apps/api/src/common/config/config.catalog.ts#L984) | Kapalı | Açık / kapalı | Ücretsiz kullanıcıya sınırlı vizyon tahtası AI notu tadımı verir. |
| [`ai.features.vision.note.free_limit`](../../apps/api/src/common/config/config.catalog.ts#L988) | 1 | 0–100.000 | Tadım açıkken ücretsiz kullanıcının günlük vizyon notu. |
| [`ai.features.session.reflection.free_enabled`](../../apps/api/src/common/config/config.catalog.ts#L993) | Kapalı | Açık / kapalı | Ücretsiz kullanıcıya sınırlı seans AI yansıması tadımı verir. |
| [`ai.features.session.reflection.free_limit`](../../apps/api/src/common/config/config.catalog.ts#L997) | 1 | 0–100.000 | Tadım açıkken ücretsiz kullanıcının günlük seans yansıması. |
| [`ai.features.weekly.narration.free_enabled`](../../apps/api/src/common/config/config.catalog.ts#L1002) | Kapalı | Açık / kapalı | Eski akışın haftalık AI tadımı. Yeni Wrapped erişimi açıkken etkisizdir; coaching.weekly_recap.free_enabled kullan. |
| [`ai.features.weekly.narration.free_limit`](../../apps/api/src/common/config/config.catalog.ts#L1006) | 1 | 0–100.000 | Eski akışın 7 günlük tadım sınırı. Yeni Wrapped erişimi açıkken etkisizdir; coaching.weekly_recap.free_limit tek seferlik toplam hakkı belirler. |
| [`ai.features.mentorship.brief.free_enabled`](../../apps/api/src/common/config/config.catalog.ts#L1011) | Kapalı | Açık / kapalı | Pro'suz koça sınırlı öğrenci brifi tadımı verir. Maliyet koça yazılır. |
| [`ai.features.mentorship.brief.free_limit`](../../apps/api/src/common/config/config.catalog.ts#L1015) | 1 | 0–100.000 | Tadım açıkken koçun günlük öğrenci brifi. Öğrenciye değil koça fatura edilir. |
| [`ai.features.mentorship.cohort_brief.free_enabled`](../../apps/api/src/common/config/config.catalog.ts#L1020) | Kapalı | Açık / kapalı | Pro'suz koça sınırlı kadro brifi tadımı verir. Koç Pro'nun somut karşılığıdır, varsayılan kapalı. |
| [`ai.features.mentorship.cohort_brief.free_limit`](../../apps/api/src/common/config/config.catalog.ts#L1024) | 1 | 0–100.000 | Tadım açıkken koçun günlük kadro brifi. Bir çağrı tüm kadroyu kapsar. |
| [`ai.features.mentorship.suggestions.free_enabled`](../../apps/api/src/common/config/config.catalog.ts#L1029) | Kapalı | Açık / kapalı | Pro'suz koça sınırlı AI ödev taslağı tadımı verir. Görevi yine koç gönderir. |
| [`ai.features.mentorship.suggestions.free_limit`](../../apps/api/src/common/config/config.catalog.ts#L1033) | 1 | 0–100.000 | Tadım açıkken koçun günlük öneri seti. Önbellek yok, yeniden çekim bu sayıya bağlı. |
| [`ai.features.daily.greeting.free_enabled`](../../apps/api/src/common/config/config.catalog.ts#L1038) | Kapalı | Açık / kapalı | Ücretsiz kullanıcıya sınırlı günlük AI selamı tadımı verir. |
| [`ai.features.daily.greeting.free_limit`](../../apps/api/src/common/config/config.catalog.ts#L1042) | 1 | 0–100.000 | Tadım açıkken ücretsiz kullanıcının günlük selam hakkı. |
| [`ai.features.deep.analysis.free_enabled`](../../apps/api/src/common/config/config.catalog.ts#L1047) | Kapalı | Açık / kapalı | Eski ayar, çalışma zamanında etkisiz. Haftalık anlatım için `ai.features.weekly.narration.free_enabled` kullanılır. |
| [`ai.features.deep.analysis.free_limit`](../../apps/api/src/common/config/config.catalog.ts#L1051) | 1 | 0–100.000 | Eski ayar, çalışma zamanında etkisiz. Haftalık anlatım kotası `ai.features.weekly.narration.free_limit` üzerinden okunur. |

### Çalışma, haftalık özet ve defter (29)

| Anahtar | Varsayılan | İzin verilen değer | İşlev |
|---|---|---|---|
| [`coaching.preference_simulation.enabled`](../../apps/api/src/common/config/config.catalog.ts#L445) | Kapalı | Açık / kapalı | Ücretsiz YKS 3D kampüs ve tercih karşılaştırması betasını açar. |
| [`coaching.study_rooms.enabled`](../../apps/api/src/common/config/config.catalog.ts#L449) | Kapalı | Açık / kapalı | Seans ekranındaki davet kodlu çalışma masalarını açar. |
| [`coaching.weekly_recap.access_enabled`](../../apps/api/src/common/config/config.catalog.ts#L678) | Açık | Açık / kapalı | Tam Wrapped raporunda edinim/erişim politikasını uygular. Temel haftalık istatistikler ücretsiz kalır. |
| [`coaching.weekly_recap.free_enabled`](../../apps/api/src/common/config/config.catalog.ts#L679) | Açık | Açık / kapalı | E-postasını doğrulayan ve yeterli haftalık veri oluşturan kullanıcıya tek seferlik tam rapor hakkı verir. Her hafta yenilenmez. |
| [`coaching.weekly_recap.free_limit`](../../apps/api/src/common/config/config.catalog.ts#L680) | 1 | 0–100 | Kullanıcı başına toplam kazanılmış ücretsiz rapor hakkı. Varsayılan 1; Premium ve Coin kullanımları ayrı sayılır. 0 yeni ücretsiz hak vermez. |
| [`coaching.weekly_recap.coin_enabled`](../../apps/api/src/common/config/config.catalog.ts#L681) | Açık | Açık / kapalı | Yeni Coin ile Wrapped alımlarını açar. Önceden açılmış raporlar arşivde kalır. |
| [`coaching.weekly_recap.coin_limit`](../../apps/api/src/common/config/config.catalog.ts#L682) | 2 | 0–100 | Kayan süre içinde, tüm sınavlar toplamında Coin ile alınabilen rapor sayısı. Varsayılan 2; 0 yeni alımları kapatır. Tekrar izleme sayılmaz. |
| [`coaching.weekly_recap.coin_window_days`](../../apps/api/src/common/config/config.catalog.ts#L683) | 30 | 1–365 | Coin limitinin hesaplandığı kayan gün sayısı. Varsayılan son 30 gün; takvim ayının başında sıfırlanmaz. |
| [`coaching.weekly_recap.ai_enabled`](../../apps/api/src/common/config/config.catalog.ts#L684) | Açık | Açık / kapalı | Yeni Wrapped AI anlatımı üretimini açar. Genel AI bütçesi ayrıca geçerlidir. Kayıtlı raporlar kapanmaz; her rapor tek başarılı anlatım içerir. |
| [`coaching.session.min_focus_seconds`](../../apps/api/src/common/config/config.catalog.ts#L820) | 300 | 60–3.600 | Seansın seri, XP görevi ve emek eşiğine sayılması için gereken net odak saniyesi. |
| [`coaching.public_pulse.min_people`](../../apps/api/src/common/config/config.catalog.ts#L826) | 100 | 1–1.000.000 | Son 24 saatte çalışan kişi sayısı bu eşiğin altında kalırsa açılış sayfasındaki sayaç gizlenir. |
| [`coaching.weekly_recap.ready_mock_exam_count`](../../apps/api/src/common/config/config.catalog.ts#L832) | 1 | 1–20 | Haftalık özetin hazır sayılması için bitmiş haftadaki deneme sayısı. |
| [`coaching.weekly_recap.ready_session_count`](../../apps/api/src/common/config/config.catalog.ts#L838) | 2 | 1–50 | Haftalık özetin hazır sayılması için gereken nitelikli odak seansı. |
| [`coaching.weekly_recap.ready_plan_task_count`](../../apps/api/src/common/config/config.catalog.ts#L844) | 3 | 1–100 | Haftalık özetin hazır sayılması için gereken bitmiş plan işi. |
| [`coaching.weekly_recap.comparison_min_focus_minutes_delta`](../../apps/api/src/common/config/config.catalog.ts#L850) | 15 | 1–600 | Haftalık karşılaştırmada öne çıkacak asgari odak dakikası artışı. |
| [`coaching.weekly_recap.comparison_min_longest_session_minutes_delta`](../../apps/api/src/common/config/config.catalog.ts#L856) | 5 | 1–180 | Haftalık karşılaştırmada öne çıkacak asgari en uzun seans artışı, dakika. |
| [`coaching.weekly_recap.comparison_min_active_days_delta`](../../apps/api/src/common/config/config.catalog.ts#L863) | 1 | 1–7 | Haftalık karşılaştırmada öne çıkacak asgari aktif gün artışı. |
| [`coaching.weekly_recap.comparison_min_plan_tasks_delta`](../../apps/api/src/common/config/config.catalog.ts#L869) | 1 | 1–100 | Haftalık karşılaştırmada öne çıkacak asgari bitmiş iş artışı. |
| [`coaching.weekly_recap.title_rhythm_run_days`](../../apps/api/src/common/config/config.catalog.ts#L875) | 4 | 1–7 | Seri Canavarı unvanı için gereken ardışık aktif gün. |
| [`coaching.weekly_recap.title_deep_focus_minutes`](../../apps/api/src/common/config/config.catalog.ts#L881) | 50 | 1–240 | Odak Makinesi unvanı için gereken en uzun nitelikli odak, dakika. |
| [`coaching.weekly_recap.title_plan_task_count`](../../apps/api/src/common/config/config.catalog.ts#L887) | 3 | 1–100 | Görev Avcısı unvanı için gereken bitmiş plan işi. |
| [`coaching.weekly_recap.title_focused_subject_count`](../../apps/api/src/common/config/config.catalog.ts#L893) | 3 | 1–30 | Ders Avcısı unvanı için gereken, taksonomide doğrulanmış odak konu. |
| [`coaching.weekly_recap.title_mock_exam_count`](../../apps/api/src/common/config/config.catalog.ts#L899) | 1 | 1–20 | Korkusuz Denemeci unvanı için gereken deneme. |
| [`coaching.weekly_recap.title_balanced_channel_count`](../../apps/api/src/common/config/config.catalog.ts#L905) | 2 | 2–3 | İsviçre Çakısı unvanı için gereken kanıt kanalı. |
| [`coaching.notebook.photo.free_enabled`](../../apps/api/src/common/config/config.catalog.ts#L911) | Açık | Açık / kapalı | Ücretsiz kullanıcının Yanlış Defteri'ne fotoğraf (soru ve çözüm) yükleyebilme şalteri. |
| [`coaching.notebook.photo.free_limit`](../../apps/api/src/common/config/config.catalog.ts#L915) | 5 | 0–500 | Ücretsiz kullanıcının Yanlış Defteri'nde tutabileceği toplam fotoğraf (soru + çözüm) üst sınırı (0 = kapalı). |
| [`coaching.notebook.custom.free_limit`](../../apps/api/src/common/config/config.catalog.ts#L921) | 1 | 0–50 | Ücretsiz plana dahil özel defter kapasitesi. Yanlış Defteri ayrıca durur. Coin ile alınan kalıcı ek kapasite bu değere eklenir; 0 yalnız dahil kapasiteyi kaldırır. |
| [`coaching.notebook.pages.free_limit`](../../apps/api/src/common/config/config.catalog.ts#L927) | 20 | 1–200 | Ücretsiz kullanıcının defter başına açabileceği maksimum sayfa sayısı (Premium için 200). |
| [`coaching.notebook.entries.free_limit`](../../apps/api/src/common/config/config.catalog.ts#L933) | 50 | 1–1.000 | Ücretsiz kullanıcının Yanlış Defteri'nde tutabileceği toplam soru kartı üst sınırı. |

### İnsan koçluğu (18)

| Anahtar | Varsayılan | İzin verilen değer | İşlev |
|---|---|---|---|
| [`mentorship.enabled`](../../apps/api/src/common/config/config.catalog.ts#L453) | Kapalı | Açık / kapalı | İnsan koç yüzeyini açar: kadro, davet kodu, eşleme. Kapalıyken W8 uçları 403 döner. |
| [`mentorship.followups.enabled`](../../apps/api/src/common/config/config.catalog.ts#L457) | Kapalı | Açık / kapalı | Koç takip kaydı ve paylaşılan kararları açar. |
| [`mentorship.weekly_reports.enabled`](../../apps/api/src/common/config/config.catalog.ts#L458) | Kapalı | Açık / kapalı | Bitmiş hafta koç raporunu, AI bulgularını ve yazdırılabilir öğrenci görünümünü açar. |
| [`mentorship.coach.max_active_students`](../../apps/api/src/common/config/config.catalog.ts#L462) | 25 | 1–500 | Koç başına aktif öğrenci tavanı, kendi Premium'unu ödeyenler dahil. Davet kodu suistimal sınırı da budur. En büyük koltuk paketine (+20) ve ücretsiz koltuklara yetmeli. |
| [`mentorship.phone_verification_required`](../../apps/api/src/common/config/config.catalog.ts#L470) | Kapalı | Açık / kapalı | Koç daveti, öğrenci erişimi ve bildirimler için koçta doğrulanmış telefon ister. Sponsorluk kendi telefon koşulunu ayrıca uygular. |
| [`mentorship.seats.sponsorship_enabled`](../../apps/api/src/common/config/config.catalog.ts#L472) | Kapalı | Açık / kapalı | Uygun koç koltuğundan öğrenciye Premium verir. Aktif koç ve öğrenci, her ikisinde doğrulanmış telefon ve koçta doğrulanmış e-posta gerekir. Kapatmak etkin sponsorlukları sonlandırır. |
| [`mentorship.seats.billing_enabled`](../../apps/api/src/common/config/config.catalog.ts#L476) | Kapalı | Açık / kapalı | Koç koltuk planında web ödemesini açar. Kapalıyken ve mağaza da kapalıysa katalogda görünmez. |
| [`mentorship.seats.mobile_billing_enabled`](../../apps/api/src/common/config/config.catalog.ts#L480) | Kapalı | Açık / kapalı | Koç koltuk planını mağazadan satar. Web ödeme kapalıyken de listeler; fiyat mağazayla aynı olmalı. |
| [`mentorship.coach.free_seats`](../../apps/api/src/common/config/config.catalog.ts#L484) | 3 | 0–50 | Koçun ücretsiz takip ettiği öğrenci sayısı. Sponsorluk açıkken bu öğrenciler Premium da alır: koç × bu sayı = LLM maliyeti. Azaltmak mevcut koltuklara dokunmaz. 0 = her öğrenci ücretli koltuk ister. |
| [`mentorship.invite_code.ttl_days`](../../apps/api/src/common/config/config.catalog.ts#L490) | 14 | 1–365 | Koç davet kodunun kaç gün geçerli kalacağı. |
| [`mentorship.risk.inactive_days`](../../apps/api/src/common/config/config.catalog.ts#L496) | 3 | 1–60 | Seans veya bitmiş görev olmayınca öğrencinin INACTIVE sayılacağı gün. |
| [`mentorship.risk.plan_completion_floor`](../../apps/api/src/common/config/config.catalog.ts#L502) | 0,5 | 0–1 | Son haftanın plan görevlerinden tamamlanan pay (0–1). Altı PLAN_SLIPPING işaretler. |
| [`mentorship.risk.low_mood_ceiling`](../../apps/api/src/common/config/config.catalog.ts#L506) | 2 | 1–5 | Haftalık ortalama ruh hali (1–5). Bu değer ve altı LOW_MOOD işaretler. |
| [`mentorship.risk_digest.enabled`](../../apps/api/src/common/config/config.catalog.ts#L512) | Kapalı | Açık / kapalı | Koça günlük risk özetini (uygulama + e-posta) açar. Koç yüzeyinden bağımsızdır. |
| [`mentorship.risk_digest.repeat_after_days`](../../apps/api/src/common/config/config.catalog.ts#L516) | 7 | 1–90 | Daha önce bildirilen aynı risk için, tekrar bildirimden önce beklenecek gün sayısı. |
| [`mentorship.applications.open`](../../apps/api/src/common/config/config.catalog.ts#L522) | Kapalı | Açık / kapalı | Koç kaydını herkese açar. Koç yüzeyinden bağımsız musluk; kapatınca yeni kayıt durur. |
| [`mentorship.brief.history_limit`](../../apps/api/src/common/config/config.catalog.ts#L526) | 20 | 1–100 | Koç-öğrenci ilişki dönemi başına saklanan yapay zekâ brifi sayısı. 1 yalnız son brifi tutar ve önceki brifle karşılaştırmayı kaldırır. |
| [`mentorship.attention.ttl_days`](../../apps/api/src/common/config/config.catalog.ts#L532) | 7 | 1–90 | Koçun «ilgilendim» işaretinin ihtiyaç sayacından ve günlük özette kaç gün duracağı. |

### Coin, XP ve görevler (24)

| Anahtar | Varsayılan | İzin verilen değer | İşlev |
|---|---|---|---|
| [`economy.enabled`](../../apps/api/src/common/config/config.catalog.ts#L397) | Kapalı | Açık / kapalı | Hafif ekonomiyi açar: bakiye, hak kazanımı, kullanıcı yüzü. |
| [`economy.streak_rescue.enabled`](../../apps/api/src/common/config/config.catalog.ts#L401) | Kapalı | Açık / kapalı | Coin ile seri dondurmayı açar. |
| [`economy.coin.daily_cap`](../../apps/api/src/common/config/config.catalog.ts#L576) | 500 | 0–100.000 | Kullanıcının günde kazanabileceği Coin tavanı. |
| [`economy.coin.weekly_cap`](../../apps/api/src/common/config/config.catalog.ts#L581) | 2.000 | 0–1.000.000 | Kullanıcının haftada kazanabileceği Coin tavanı. |
| [`economy.coin.min_xp_for_coin`](../../apps/api/src/common/config/config.catalog.ts#L586) | 0 | 0–1.000.000 | Coin kazanmak için gereken asgari XP. |
| [`economy.invite.reward_coin`](../../apps/api/src/common/config/config.catalog.ts#L591) | 200 | 0–100.000 | Davet edilen kullanıcı dönüşünce davet edene verilen Coin. |
| [`economy.invite.redeem_window_days`](../../apps/api/src/common/config/config.catalog.ts#L596) | 7 | 1–90 | Davet kodunun, hesap açıldıktan sonra kaç gün içinde kullanılabildiği. |
| [`economy.quest.onboarding_reward_coin`](../../apps/api/src/common/config/config.catalog.ts#L601) | 100 | 0–100.000 | Tamamlanan her onboarding görevi için Coin. |
| [`economy.quest.daily_ritual_reward_xp`](../../apps/api/src/common/config/config.catalog.ts#L606) | 50 | 0–100.000 | Tamamlanan her günlük ritüel görevi için XP. |
| [`economy.quest.streak_milestone_reward_xp`](../../apps/api/src/common/config/config.catalog.ts#L611) | 250 | 0–100.000 | Tamamlanan her seri eşiği görevi için XP. |
| [`economy.quest.effort_milestone_reward_xp`](../../apps/api/src/common/config/config.catalog.ts#L616) | 250 | 0–100.000 | Tamamlanan her emek eşiği görevi için XP. |
| [`economy.quest.weekly_ritual_reward_xp`](../../apps/api/src/common/config/config.catalog.ts#L621) | 200 | 0–100.000 | Tamamlanan her haftalık ritüel görevi için XP. |
| [`economy.quest.weekly_allowance_reward_coin`](../../apps/api/src/common/config/config.catalog.ts#L626) | 100 | 0–100.000 | Haftalık emek hakkı görevinin Coin'i. Ücretsiz kademenin kazandığı AI hakkı musluğu. |
| [`economy.quest.daily_active_reward_coin`](../../apps/api/src/common/config/config.catalog.ts#L631) | 10 | 0–100.000 | Ücretsiz kullanıcıya tamamlanmış odak seansı veya plan görevi olan gün başına Coin verir. |
| [`economy.quest.weekly_allowance_active_days_target`](../../apps/api/src/common/config/config.catalog.ts#L636) | 5 | 1–7 | Haftalık emek hakkı için ISO haftasında gereken aktif gün. |
| [`economy.quest.weekly_focus_sessions_target`](../../apps/api/src/common/config/config.catalog.ts#L641) | 5 | 1–100 | Haftalık odak görevi için gereken bitmiş seans. |
| [`economy.quest.weekly_plan_tasks_target`](../../apps/api/src/common/config/config.catalog.ts#L646) | 10 | 1–500 | Haftalık plan görevi için gereken bitmiş plan işi. |
| [`economy.quest.disabled_ids`](../../apps/api/src/common/config/config.catalog.ts#L651) | `onboarding.first-subscription,onboarding.invite-redeemed` | En çok 2.000 karakter | Virgülle ayrılmış görev kimlikleri. Listenen görev gizlenir ve hak düşmez. |
| [`economy.coin.ai_chat_cost`](../../apps/api/src/common/config/config.catalog.ts#L660) | 50 | 0–100.000 | Ücretsiz kazançlı hak yolunda bir koç sohbeti mesajının Coin maliyeti. |
| [`economy.coin.plan_preview_cost`](../../apps/api/src/common/config/config.catalog.ts#L665) | 200 | 1–100.000 | Başarıyla kaydedilen plan taslağı başına Coin bedeli. Tekrar okuma ve uygulama ek Coin kullanmaz. |
| [`economy.coin.streak_freeze_cost`](../../apps/api/src/common/config/config.catalog.ts#L668) | 200 | 0–100.000 | Kırılan seriyi o günü dondurarak kurtarmanın Coin maliyeti. |
| [`economy.coin.deep_analysis_cost`](../../apps/api/src/common/config/config.catalog.ts#L673) | 250 | 0–100.000 | Bir tam haftalık Wrapped + AI raporunun Coin maliyeti. Premium ve kazanılmış ilk rapor Coin harcamaz. Yeni Wrapped akışında 0 yeni Coin alımlarını kapatır. |
| [`economy.coin.notebook_slot_cost`](../../apps/api/src/common/config/config.catalog.ts#L685) | 200 | 1–100.000 | Ücretsiz kullanıcı için bir kalıcı özel defter yuvasının Coin bedeli. Sayfa, kayıt ve fotoğraf kotaları ayrı uygulanır. |
| [`economy.notebook_slots.max_per_user`](../../apps/api/src/common/config/config.catalog.ts#L690) | 2 | 0–50 | Kullanıcı başına Coin ile alınabilecek toplam ek defter kapasitesi. 0 yeni alımları kapatır. Düşürmek önceden alınan kapasiteyi geri almaz. |

### Topluluk ve forum (19)

| Anahtar | Varsayılan | İzin verilen değer | İşlev |
|---|---|---|---|
| [`community.social.enabled`](../../apps/api/src/common/config/config.catalog.ts#L402) | Açık | Açık / kapalı | Kullanıcı ilişkilerini, diğer kullanıcıların profillerini ve sosyal aktivite sinyallerini açar. Kişisel ilerleme erişilebilir kalır. |
| [`community.leaderboard.enabled`](../../apps/api/src/common/config/config.catalog.ts#L403) | Kapalı | Açık / kapalı | XP emek panosunu gösterir. Kişisel XP her zaman durur. |
| [`forum.enabled`](../../apps/api/src/common/config/config.catalog.ts#L404) | Kapalı | Açık / kapalı | Topluluğu açar: odalar, tartışmalar, moderasyon. |
| [`forum.discovery_question_ids`](../../apps/api/src/common/config/config.catalog.ts#L408) | Boş | En çok 2.000 karakter | Herkese açık dizin ve indeksleme için moderatörün seçtiği en fazla 50 soru UUID'si. |
| [`community.achievements.enabled`](../../apps/api/src/common/config/config.catalog.ts#L419) | Kapalı | Açık / kapalı | Kalıcı başarıları, kutlamayı ve başarı bildirimlerini açar. |
| [`forum.coach_bridge.enabled`](../../apps/api/src/common/config/config.catalog.ts#L423) | Kapalı | Açık / kapalı | Topluluk tartışmasından kişisel koça giden, PII'siz köprüyü açar. |
| [`forum.xp.accepted_answer`](../../apps/api/src/common/config/config.catalog.ts#L695) | 250 | 0–1.000 | Forum cevabı kabul edilince yazara verilen XP. |
| [`forum.xp.thread_posted`](../../apps/api/src/common/config/config.catalog.ts#L700) | 20 | 0–1.000 | Forum gönderisi yazınca verilen XP. Emek panosuna gider, günlük tavanı var. |
| [`forum.xp.thread_posted_daily_cap`](../../apps/api/src/common/config/config.catalog.ts#L705) | 10 | 0–1.000 | Günde XP kazandıran en fazla gönderi sayısı. |
| [`forum.discovery.trending_window_hours`](../../apps/api/src/common/config/config.catalog.ts#L710) | 72 | 1–720 | Trend akışının baktığı hareket penceresi, saat. |
| [`forum.discovery.top_window_days`](../../apps/api/src/common/config/config.catalog.ts#L716) | 30 | 1–365 | En iyiler akışının baktığı hareket penceresi, gün. |
| [`forum.discovery.edit_window_minutes`](../../apps/api/src/common/config/config.catalog.ts#L722) | 30 | 1–1.440 | Sahibin tartışmayı veya iletisini düzenleyebileceği dakika. Dokunulmazsa kilitlenir. |
| [`forum.discovery.featured_default_days`](../../apps/api/src/common/config/config.catalog.ts#L728) | 7 | 1–90 | Elle öne çıkarılan tartışmanın varsayılan ömrü, gün. |
| [`forum.discovery.score.participant_weight`](../../apps/api/src/common/config/config.catalog.ts#L734) | 3 | 0–100 | Trend/en iyi skorunda her benzersiz katılımcının ağırlığı. |
| [`forum.discovery.score.reaction_weight`](../../apps/api/src/common/config/config.catalog.ts#L740) | 1 | 0–100 | Trend/en iyi skorunda her olumlu tepkinin ağırlığı. |
| [`forum.discovery.score.bookmark_weight`](../../apps/api/src/common/config/config.catalog.ts#L746) | 2 | 0–100 | Trend/en iyi skorunda her kaydın ağırlığı. |
| [`forum.discovery.score.helpful_weight`](../../apps/api/src/common/config/config.catalog.ts#L752) | 2 | 0–100 | Trend/en iyi skorunda her faydalı oyun ağırlığı. |
| [`forum.discovery.score.accepted_answer_bonus`](../../apps/api/src/common/config/config.catalog.ts#L758) | 5 | 0–100 | Kabul edilmiş cevabı olan soruya ek skor. |
| [`forum.discovery.score.unanswered_question_bonus`](../../apps/api/src/common/config/config.catalog.ts#L764) | 2 | 0–100 | Henüz cevabı olmayan soruya küçük ek skor. |

### Reklam (29)

| Anahtar | Varsayılan | İzin verilen değer | İşlev |
|---|---|---|---|
| [`ads.enabled`](../../apps/api/src/common/config/config.catalog.ts#L342) | Kapalı | Açık / kapalı | Tüm reklamları açar. |
| [`ads.display.enabled`](../../apps/api/src/common/config/config.catalog.ts#L343) | Kapalı | Açık / kapalı | Bağlama göre gösterilen reklam envanterini açar. |
| [`ads.display.allowed_countries`](../../apps/api/src/common/config/config.catalog.ts#L344) | `TR` | En çok 256 karakter | Display reklamları için büyük harfli, virgülle ayrılmış ülke kodları. Boş liste, bilinmeyen ülke ve CMP gerektiren ülkeler için sunum kapalı. |
| [`ads.rewarded.enabled`](../../apps/api/src/common/config/config.catalog.ts#L352) | Kapalı | Açık / kapalı | İsteğe bağlı ödüllü reklamı açar. |
| [`ads.placement.knowledge_article_end.enabled`](../../apps/api/src/common/config/config.catalog.ts#L353) | Kapalı | Açık / kapalı | Bilgi yazısının sonundaki tek reklam alanını açar. |
| [`ads.placement.dashboard_rewarded_coin.enabled`](../../apps/api/src/common/config/config.catalog.ts#L357) | Kapalı | Açık / kapalı | Paneldeki isteğe bağlı Coin ödülü teklifini açar. |
| [`ads.placement.knowledge_article_end.ad_unit_path`](../../apps/api/src/common/config/config.catalog.ts#L361) | Boş | En çok 1.024 karakter | Google reklam birimi yolu, örnek: /123456/blog. Boşsa mevcut GAM_KNOWLEDGE_ARTICLE_END_AD_UNIT sunucu ayarı kullanılır. Reklamı durdurmak için alanı kapat. |
| [`ads.placement.notebooks_overview.enabled`](../../apps/api/src/common/config/config.catalog.ts#L364) | Kapalı | Açık / kapalı | Defterlerim listesinin ardından tek reklam gösterir. Google içerik ve giriş gerektiren sayfa uygunluğu doğrulanmadan açma. |
| [`ads.placement.notebooks_overview.ad_unit_path`](../../apps/api/src/common/config/config.catalog.ts#L365) | Boş | En çok 1.024 karakter | Defterlerim için Google reklam birimi yolu, örnek: /123456/notebooks. Boşsa reklam gösterilmez. Sonraki sayfa girişinde uygulanır. |
| [`ads.placement.vision_overview.enabled`](../../apps/api/src/common/config/config.catalog.ts#L366) | Kapalı | Açık / kapalı | Vision Board keşif panelinin sonunda tek reklam gösterir. Mobilde yalnız panel açıkken hazırlanır. Google uygunluğu doğrulanmadan açma. |
| [`ads.placement.vision_overview.ad_unit_path`](../../apps/api/src/common/config/config.catalog.ts#L367) | Boş | En çok 1.024 karakter | Vision Board için Google reklam birimi yolu, örnek: /123456/vision. Boşsa reklam gösterilmez. Sonraki sayfa girişinde uygulanır. |
| [`ads.placement.knowledge_index.enabled`](../../apps/api/src/common/config/config.catalog.ts#L368) | Kapalı | Açık / kapalı | Blog ana sayfasında tek reklam alanını açar. Boş/hatalı listede veya açıklamalı yayımlanmış içerik yoksa gösterilmez. Google envanter ve gizlilik değerlendirmesi tamamlanmadan açma. |
| [`ads.placement.knowledge_index.ad_unit_path`](../../apps/api/src/common/config/config.catalog.ts#L369) | Boş | En çok 1.024 karakter | Blog ana sayfası için Google reklam birimi yolu, örnek: /123456/blog-index. Boşsa reklam gösterilmez. Sonraki uygunluk isteğinde uygulanır. |
| [`ads.placement.forum_question_end.enabled`](../../apps/api/src/common/config/config.catalog.ts#L370) | Kapalı | Açık / kapalı | Yalnız yönetici tarafından incelenmiş herkese açık soru-cevapların sonunda tek reklam gösterir. Soru veya cevap değişirse yeniden onay gerekir. Google envanter ve gizlilik incelemesi tamamlanmadan açma. |
| [`ads.placement.forum_question_end.ad_unit_path`](../../apps/api/src/common/config/config.catalog.ts#L371) | Boş | En çok 1.024 karakter | Soru-cevap için Google reklam birimi yolu, örnek: /123456/forum-question. Boşsa reklam gösterilmez. Topluluk panelinden ayrıca içerik onayı gerekir. |
| [`ads.placement.community_question_end.enabled`](../../apps/api/src/common/config/config.catalog.ts#L372) | Kapalı | Açık / kapalı | Mevcut Topluluk soru detayında cevapların ardından tek reklamı açar. Herkese açık metin onayına ek olarak yazarlar, görseller ve yan panel için ayrı görünüm onayı gerekir. Google ve gizlilik incelemesi tamamlanmadan açma. |
| [`ads.placement.community_announcement_end.enabled`](../../apps/api/src/common/config/config.catalog.ts#L373) | Kapalı | Açık / kapalı | Yalnız incelenmiş herkese açık duyuru detayında yorumların ardından tek reklamı açar. Sohbet ve özel odalarda çalışmaz. Google envanter/tarama/gizlilik incelemesi tamamlanmadan açma. |
| [`ads.placement.community_announcement_end.ad_unit_path`](../../apps/api/src/common/config/config.catalog.ts#L374) | Boş | En çok 1.024 karakter | Duyuru detayı için Google reklam birimi yolu. Boşsa reklam yoktur, ortam ayarına dönüş yapılmaz. Topluluk panelinde görünüm onayı da gerekir. |
| [`ads.placement.community_overview.enabled`](../../apps/api/src/common/config/config.catalog.ts#L375) | Kapalı | Açık / kapalı | Keşfet ana ekranında tek reklam alanını hazırlar. Varsayılan kapalıdır. Ayrı uygunluk onayı ve güvenli sayfa bağlamı da gerekir. |
| [`ads.placement.community_overview.review_approved`](../../apps/api/src/common/config/config.catalog.ts#L376) | Kapalı | Açık / kapalı | Keşfet reklamı için gereken ayrı operasyonel uygunluk onayını kaydeder. |
| [`ads.placement.community_overview.ad_unit_path`](../../apps/api/src/common/config/config.catalog.ts#L377) | Boş | En çok 1.024 karakter | Keşfet için Google reklam birimi yolu, örnek: /123456/community. Boşsa reklam gösterilmez. Üretim uygunluğu doğrulanmadan açma. |
| [`ads.placement.community_question_end.ad_unit_path`](../../apps/api/src/common/config/config.catalog.ts#L378) | Boş | En çok 1.024 karakter | Topluluk soru detayı için Google birim yolu. Boşsa reklam gösterilmez. Örnek: /123456/community-question. Yerleşim yalnız oturumlu kullanıcılara uygundur. |
| [`ads.rewarded.web.reward_coin`](../../apps/api/src/common/config/config.catalog.ts#L379) | 25 | 1–500 | Bir ödüllü reklam için verilen Coin (tüm platformlar). Genel Coin sınırına sayılmaz. |
| [`ads.rewarded.web.daily_limit`](../../apps/api/src/common/config/config.catalog.ts#L380) | 4 | 0–10 | Kullanıcının İstanbul gününde izleyebileceği ödüllü reklam sayısı (platformlar ortak). |
| [`ads.rewarded.require_active_day`](../../apps/api/src/common/config/config.catalog.ts#L381) | Açık | Açık / kapalı | Açıkken reklam hakkı yalnız oturum ya da plan görevi bitirilen gün açılır. |
| [`ads.rewarded.tester_user_ids`](../../apps/api/src/common/config/config.catalog.ts#L382) | Boş | En çok 2.000 karakter | Kademeli açılışı atlayan test hesapları (virgülle kullanıcı id). Yalnız Premium olmayan test hesapları. |
| [`ads.rewarded.web.cooldown_seconds`](../../apps/api/src/common/config/config.catalog.ts#L390) | 0 | 0–86.400 | İki ödüllü reklam arasındaki bekleme, saniye. |
| [`ads.rewarded.web.session_ttl_seconds`](../../apps/api/src/common/config/config.catalog.ts#L391) | 900 | 30–900 | Ödül oturumunun ömrü, saniye. |
| [`ads.rewarded.web.rollout_percent`](../../apps/api/src/common/config/config.catalog.ts#L392) | 0 | 0–100 | Ücretsiz kullanıcılara sabit hash ile açılma yüzdesi. |

### Bildirim ve geliştirme (6)

| Anahtar | Varsayılan | İzin verilen değer | İşlev |
|---|---|---|---|
| [`dev.email.console_enabled`](../../apps/api/src/common/config/config.catalog.ts#L292) | Açık (dev/staging) | Açık / kapalı | Açıkken e-posta gönderilmez; alıcı, şablon ve link API konsoluna basılır. Kapatınca prod gibi Resend'le gider. Yalnız stage/dev'de görünür. |
| [`notifications.jobs.poll_interval_seconds`](../../apps/api/src/common/config/config.catalog.ts#L553) | 10 | 1–3.600 | API'nin bekleyen işleri yoklama aralığı (sn). Süre runner başlarken okunur. |
| [`notifications.jobs.running_timeout_seconds`](../../apps/api/src/common/config/config.catalog.ts#L558) | 900 | 60–86.400 | Son heartbeat üzerinden bu kadar saniye geçen işi DEAD durumuna alır. Sonuç operatör incelemesine gider. |
| [`notifications.daily_reminder.email_enabled`](../../apps/api/src/common/config/config.catalog.ts#L562) | Kapalı | Açık / kapalı | Günlük öğrenci hatırlatmasının e-posta kanalını açar. Uygulama içi kutu ve izinli push ayrı çalışır. |
| [`notifications.push.max_subscriptions`](../../apps/api/src/common/config/config.catalog.ts#L566) | 5 | 1–20 | Kullanıcı başına saklanan tarayıcı push kaydı tavanı. |
| [`notifications.push.request_timeout_ms`](../../apps/api/src/common/config/config.catalog.ts#L571) | 10.000 | 1–30.000 | Push DNS veya sağlayıcı teslimatı için azami süre, milisaniye. |

### Depolama ve medya (9)

| Anahtar | Varsayılan | İzin verilen değer | İşlev |
|---|---|---|---|
| [`storage.upload.active_per_user`](../../apps/api/src/common/config/config.catalog.ts#L303) | 1 | 1–4 | Kullanıcı başına aynı anda kaç yükleme bileti veya akışı açık kalabilir. |
| [`storage.upload.daily_bytes`](../../apps/api/src/common/config/config.catalog.ts#L304) | 104.857.600 | 1.048.576–1.073.741.824 | Kullanıcının gün içinde (UTC) yükleyebileceği bayt tavanı. Başarısız yükleme de rezervi yer. |
| [`storage.upload.ticket_seconds`](../../apps/api/src/common/config/config.catalog.ts#L305) | 300 | 30–300 | Tek kullanımlık yükleme biletinin saniye cinsinden ömrü. |
| [`storage.upload.stream_seconds`](../../apps/api/src/common/config/config.catalog.ts#L306) | 60 | 10–120 | Yetkili yükleme akışının en uzun süresi, saniye. |
| [`storage.budget.max_stored_bytes`](../../apps/api/src/common/config/config.catalog.ts#L307) | 524.288.000 | 1–524.288.000 | Deneme genelinde depolanan bayt tavanı. Sonucu belirsiz yazmalar dahildir. Limit değişince kullanım sıfırlanmaz. |
| [`storage.budget.max_class_a`](../../apps/api/src/common/config/config.catalog.ts#L308) | 10.000 | 1–10.000 | Deneme boyunca tüm kullanıcılar için Class A işlem tavanı. Otomatik yenilenmez. |
| [`storage.budget.max_class_b`](../../apps/api/src/common/config/config.catalog.ts#L309) | 100.000 | 1–100.000 | Deneme boyunca tüm kullanıcılar için Class B işlem tavanı. Otomatik yenilenmez. |
| [`storage.budget.max_transfer_bytes`](../../apps/api/src/common/config/config.catalog.ts#L310) | 1.073.741.824 | 1–1.073.741.824 | Deneme boyunca okuma ve yazma medya aktarım tavanı (bayt). Silme limiti iade etmez. |
| [`storage.media.read_seconds`](../../apps/api/src/common/config/config.catalog.ts#L311) | 300 | 30–300 | Kullanıcıya ve oturuma bağlı medya okuma yetkisinin ömrü (sn). |

## API ortam ayarları

Varsayılan sütunu Zod şemasını, Render sütunu repodaki Blueprint'i gösterir. Render Dashboard değerleri ayrı doğrulanır. Sağlayıcı anahtarları ve diğer sırlar için yalnız değişken adları ve doğrulama koşulları listelenmiştir.

| Alan | Değişkenler | Varsayılan / sınır | İşlev ve çalışma koşulu |
|---|---|---|---|
| API süreci | `NODE_ENV`, `APP_ENV`, `PORT` | `development`, boş, `3001` (pozitif tam sayı) | Render her iki ortamı `production` tanımlar. `APP_ENV` yoksa dev tooling kararı `NODE_ENV` üzerinden alınır. |
| Web, admin ve CORS | `APP_URL`, `ADMIN_APP_URL`, `CORS_ORIGINS` | Web `localhost:3000`, admin `localhost:3002`, liste boş | Üretimde iki uygulamanın HTTPS origin'i açıkça CORS listesinde bulunur. |
| Postgres | `DATABASE_URL`, `DATABASE_MIGRATION_URL` | URL zorunlu; migration URL'si API şemasında opsiyonel | Runtime ve migration erişim yolları. Migration aracı kendi bağlantı doğrulamasını uygular. |
| Auth ve edge sırları | `JWT_ACCESS_SECRET`, `AUTH_RATE_LIMIT_SECRET`, `EDGE_ORIGIN_SECRET` | Her biri en az 32 karakter; edge üretimde zorunlu | JWT imzası, kalıcı auth sayaçlarının HMAC anahtarı ve origin doğrulaması. Üretimde üçü farklı olmalı. |
| Oturum | `JWT_ACCESS_TTL`, `JWT_REFRESH_TTL` | 900 sn (15 dk), 2.592.000 sn (30 gün); pozitif tam sayılar | Access ve refresh token ömrü. |
| Google giriş | `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`, `GOOGLE_OAUTH_REDIRECT_URI` | Üçü birlikte tanımlanır, varsayılan boş | Sağlayıcı ayarlarıyla beraber `identity.google_oauth.enabled` gerekir. |
| Apple giriş | `APPLE_SIGN_IN_CLIENT_IDS`, `APPLE_TEAM_ID`, `APPLE_SIGN_IN_KEY_ID`, `APPLE_SIGN_IN_PRIVATE_KEY` | Varsayılan boş | Client ID listesi kabul edilen token audience'larını tanımlar. Üretimde Apple girişini yapılandırmak anahtar üçlüsünü de gerektirir. |
| Metin ve görsel AI | `AI_PROVIDER`, `VISION_PROVIDER` | İkisi `fake` (dev/test); üretimde gerçek sağlayıcı veya ikisi birlikte `disabled` | Blueprint 2026-12-09'dan beri ikisi için de `openai` ve `OPENAI_MODEL=gpt-6-luna` seçiyor. Görsel akış fotoğrafı konuya sınıflandırır. |
| OpenAI | `OPENAI_API_KEY`, `OPENAI_MODEL`, `OPENAI_EMBED_MODEL` | Anahtar boş, `gpt-4o-mini`, `text-embedding-3-small` | OpenAI seçildiğinde anahtar zorunlu. Yanıt ve embedding modelleri ayrı. |
| Gemini | `GEMINI_API_KEY`, `GEMINI_MODEL`, `GEMINI_EMBED_MODEL` | Anahtar boş, `gemini-3.5-flash-lite`, `gemini-embedding-001` | Gemini seçildiğinde anahtar zorunlu. Embedding, 1536 boyutlu depolama ile uyumlu olmalı. |
| Medya sağlayıcısı | `STORAGE_PROVIDER`, `STORAGE_ACCESS_MODE`, `MEDIA_READ_SECRET` | `fake`, `direct`, boş | Blueprint sağlayıcıyı `r2` seçiyor. `bounded` modu Blueprint'te tanımlı değil. Bounded kullanımında ayrık imza anahtarı ≥32 karakter, iki ayrı bucket, EU kapsamı ve `/v1/storage/media/public` ile biten API gateway gerekir. |
| Cloudflare R2 | `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_PUBLIC_BUCKET`, `R2_PRIVATE_BUCKET`, `R2_PUBLIC_BASE_URL`, `R2_JURISDICTION` | Kimlik, bucket ve URL boş; bölge `auto` | R2 seçildiğinde hesap, erişim çifti, bucket'lar ve URL zorunlu. Blueprint bölgeyi `eu` olarak tanımlar. |
| Web ödeme | `PAYMENTS_PROVIDER`, `PAYMENTS_WEBHOOK_SECRET`, `IYZICO_API_KEY`, `IYZICO_SECRET_KEY`, `IYZICO_BASE_URL` | `fake` (dev/test); fake webhook anahtarı ≥16 karakter; iyzico URL'si sandbox | Blueprint `disabled` seçiyor. Üretimde `fake` reddedilir. `iyzico` gerçek API anahtar çiftini gerektirir. |
| Mağaza satın alma | `REVENUECAT_SECRET_API_KEY`, `REVENUECAT_WEBHOOK_AUTH`, `REVENUECAT_ENTITLEMENT_ID`, `REVENUECAT_API_BASE_URL` | Anahtar ≥8, webhook auth ≥16 karakter (opsiyonel); `premium`; RevenueCat API URL'si | Sunucuda mağaza aboneliği senkronizasyonu, webhook yetkilendirmesi ve Premium entitlement eşlemesi. |
| Bot koruması | `TURNSTILE_SECRET_KEY`, `TURNSTILE_EXPECTED_HOSTNAME`, `TURNSTILE_EXPECTED_ACTION`, `TURNSTILE_VERIFY_TIMEOUT_MS`, `MOBILE_ATTESTATION_MODE`, `FIREBASE_APP_CHECK_PROJECT_ID`, `FIREBASE_APP_CHECK_IOS_APP_ID`, `FIREBASE_APP_CHECK_ANDROID_APP_ID`, `GOOGLE_APPLICATION_CREDENTIALS` | Host en çok 253, action 1–32 karakter; `signup`; 5.000 ms (100–15.000); `rate_limit_only` | Üretimde Turnstile sırrı ve web hostname'i zorunlu. Native `enforced` modunda üç `FIREBASE_APP_CHECK_*` değeri zorunlu, servis hesabı dosyası olmadan her kanıt reddedilir. |
| Admin erişimi | `ADMIN_ACCESS_MODE`, `CLOUDFLARE_ACCESS_TEAM_DOMAIN`, `CLOUDFLARE_ACCESS_AUD` | `cloudflare`; issuer/URL ve audience (8–256 karakter) | Üretimde Cloudflare Access issuer ve audience kontrol edilir. `disabled` admin HTTP uçlarını kapatır. |
| İşlemsel e-posta | `RESEND_API_KEY`, `RESEND_FROM` | Varsayılan boş; gönderici geçerli e-posta | Üretimde her ikisi zorunlu. Dev/staging konsol modu registry'den ayarlanır. |
| SMS | `SMS_PROVIDER`, `NETGSM_USERCODE`, `NETGSM_API_PASSWORD`, `NETGSM_MSGHEADER`, `PHONE_OTP_SECRET`, `PHONE_FINGERPRINT_SECRET` | `disabled`; Netgsm başlığı 3–11, telefon anahtarları ≥32 karakter | `netgsm` seçildiğinde diğer değişkenler zorunlu. OTP ve fingerprint anahtarları ayrı olmalı. |
| Zamanlanmış işler | `CRON_SECRET` | ≥32 karakter; üretimde zorunlu | İç cron uçlarını yetkilendirir. Blueprint günlük hatırlatmayı 09.00, koç risk özetini 10.00, abonelik sona erdirme kontrolünü 06.30 İstanbul saatiyle tanımlar. |
| Push | `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `EXPO_ACCESS_TOKEN` | Varsayılan boş | Tarayıcı Web Push için VAPID. Expo token, native push'un Enhanced Push Security seçeneğine ait. |
| Gözlem | `SENTRY_DSN` | Varsayılan boş, URL | API hata izleme hedefi. |
| Reklam sunucusu | `GAM_KNOWLEDGE_ARTICLE_END_AD_UNIT`, `GAM_DASHBOARD_REWARDED_COIN_AD_UNIT`, `ADMOB_REWARDED_AD_UNIT_IDS`, `ADS_LOCAL_TEST_ENABLED` | Birim değerleri boş; yerel test `false` | GAM birimi ve mobil ödüllü birim izin listesi. Yerel test yalnız development ve HTTP loopback adresinde geçerli. |

[API ortam şeması](../../apps/api/src/config/env.validation.ts) · [Üretim kilitleri](../../apps/api/src/config/env-production-locks.ts) · [Medya kilitleri](../../apps/api/src/config/env-storage-locks.ts) · [Örnek ortam dosyası](../../.env.example) · [Render Blueprint](../../render.yaml)

## Web, admin, mobil ve veritabanı ayarları

| Alan | Ayar | Kullanım |
|---|---|---|
| Web / admin | `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_SITE_URL`, `WEB_CSP_STORAGE_ORIGINS` | API kökü, web site kökü, CSP'de izin verilen medya origin'leri. Blueprint web/admin API için `/v1` içeren üretim URL'sini tanımlar. |
| Web güvenlik / push | `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | Tarayıcı Turnstile widget'ı ve Web Push abonelik anahtarı. |
| Web ölçüm / arama | `NEXT_PUBLIC_GA_MEASUREMENT_ID`, `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION`, `NEXT_PUBLIC_SENTRY_DSN`, `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` | Analytics, arama mülkü doğrulaması, hata izleme ve harita entegrasyonu. |
| Web reklam metadata | `GOOGLE_ADS_PUBLISHER_ID`, `ADMOB_PUBLISHER_ID` | Yayıncı metadata'sı için tanımlayıcılar. Yayın izni ve yerleşimler registry ve reklam uygunluk kurallarından gelir. |
| Web mağaza bağlantıları | `NEXT_PUBLIC_APP_STORE_URL`, `NEXT_PUBLIC_PLAY_STORE_URL` | İndirme/yönlendirme hedefleri. Checkout yetkisi API üzerinden belirlenir. |
| Web / mobil destek ve sosyal | `NEXT_PUBLIC_PROFILE_FEEDBACK_URL`, `NEXT_PUBLIC_MENTOR_{INSTAGRAM,TIKTOK,X,YOUTUBE}_URL`, `EXPO_PUBLIC_PROFILE_FEEDBACK_URL`, `EXPO_PUBLIC_MENTOR_{INSTAGRAM,TIKTOK,YOUTUBE}_URL` | Destek formu ve sosyal profil bağlantıları. |
| Mobil API / EAS | `EXPO_PUBLIC_API_URL`, `APP_ENV`, `EXPO_PUBLIC_EAS_PROJECT_ID`, `GOOGLE_SERVICES_JSON` | API kökü, derleme ortamı, proje ve Android Google Services girdileri. API şeması boş değerde `localhost:3001` kullanır. |
| Mobil satın alma | `EXPO_PUBLIC_REVENUECAT_IOS_KEY`, `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY` | Platform başına istemci SDK anahtarı. API mağaza kanal politikası ve sunucu senkronizasyonu ayrı ayarlanır. |
| Mobil reklam | `ADMOB_APP_ID_IOS`, `ADMOB_APP_ID_ANDROID`, `EXPO_PUBLIC_ADMOB_<SLOT>_<OS>` | Platforma ait uygulama ve yerleşim birimi tanımları. Derlemede üretim dışı yerleşimler için prod birimleri yüklenmez. |
| EAS profilleri | `development`, `development-store`, `preview`, `production` | Geliştirme iç dağıtımı; production app env ile özel geliştirme profili; staging/APK preview; production kanal ve artan build numarası. Android store gönderim tanımı internal track ve draft. |
| YKS ithalatı | `YKS_OFFICIAL_PREFERENCE_LIMIT`, `YKS_PROGRAM_DATASET_SOURCE_URL`, `YKS_PROGRAM_DATASET_VERIFIED_AT` | Program ithalatında resmi tercih limiti, kaynak ve doğrulama tarihi birlikte kullanılır. |
| Plan kataloğu | `plans.price_minor`, `currency`, `period_months`, `trial_days`, `seat_count`, `is_active` | Fiyat, para birimi, tahsilat dönemi, deneme süresi, koç koltuğu sayısı ve plan durumu DB'deki plan satırına aittir. `trial_days` sütununun şema varsayılanı 7 gündür. Etkin plan satırları sorgulanmadı. |

[Web yapılandırması](../../apps/web/next.config.ts) · [Mobil build config](../../apps/mobile/app.config.ts) · [EAS profilleri](../../apps/mobile/eas.json) · [Mobil ortam kodu](../../apps/mobile/src/lib/env.ts) · [YKS ithalatı](../../apps/api/scripts/import-programs.mjs) · [Plan şeması](../../apps/api/src/database/schema.ts#L2147)
