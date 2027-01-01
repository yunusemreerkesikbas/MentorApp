/**
 * Legal document registry (launch prerequisite).
 *
 * Turkish documents are the binding product copy; English documents are informational translations.
 * The registry is the single content source for both public and authenticated legal routes.
 *
 * GUARDRAIL: a `FINAL` document may not still contain `{{`. `assertPublishable` enforces it and
 * runs while generating the sitemap at build time and when rendering legal pages. Legal
 * HTML is dynamic for CSP nonces; the publication guard must not depend on prerendering it.
 *
 * The product owner requested FINAL publication before counsel review. Future legal review should
 * revise this registry in place so consent links, public pages, and settings never drift apart.
 */

export const LEGAL_SLUGS = [
  "kvkk-aydinlatma",
  "gizlilik-politikasi",
  "kullanim-kosullari",
  "mesafeli-satis-sozlesmesi",
  "on-bilgilendirme-formu",
  "iade-ve-cayma-hakki",
] as const;

export type LegalSlug = (typeof LEGAL_SLUGS)[number];

/** DRAFT → visible draft banner + noindex. FINAL → indexable, banner gone. */
export type LegalStatus = "DRAFT" | "FINAL";

export interface LegalDocContent {
  title: string;
  description: string;
  /** Markdown. Rendered by the shared ArticleMarkdown (no raw HTML). */
  body: string;
}

export interface LegalDoc {
  slug: LegalSlug;
  status: LegalStatus;
  /** ISO date shown to the reader — "son güncelleme". */
  updatedAt: string;
  tr: LegalDocContent;
  en: LegalDocContent;
}

/** Build guard retained so future revisions cannot accidentally publish placeholders. */
export const PLACEHOLDER_MARKER = "{{";

const CONTROLLER_TR =
  "Yunus Emre Erkesikbaş, Mustafa Sabri Küçükaşçı Caddesi No: 28/B, Karatay/Konya, destek@puhukoc.com";
const CONTROLLER_EN =
  "Yunus Emre Erkesikbaş, Mustafa Sabri Küçükaşçı Avenue No: 28/B, Karatay/Konya, Türkiye, destek@puhukoc.com";

const LEGAL_COPY = {
  kvkk: {
    tr: `## Veri Sorumlusunun Kimliği

6698 sayılı Kişisel Verilerin Korunması Kanunu (KVKK) kapsamında veri sorumlusu ${CONTROLLER_TR} adresindeki Yunus Emre Erkesikbaş'tır. Bu metin, PuhuKoç web sitesi ile iOS ve Android mobil uygulamalarındaki kişisel veri işleme faaliyetleri hakkında ilgili kişileri bilgilendirir.

## İşlenen Kişisel Veriler

Hesap ve iletişim verileri (ad soyad, kullanıcı adı, e-posta), üyelik ve güvenlik kayıtları, sınav türü ve hedefleri, çalışma planı ve seansları, deneme sonuçları, duygu check-in'leri, yüklenen görseller, yanlış defteri ve hedef panosu içerikleri, AI koç görüşmeleri, topluluk gönderileri ve etkileşimleri, insan koçluğu bağlantı ve ilerleme sinyalleri, abonelik ve ödeme işlem referansları, cihaz ve teknik günlükler işlenebilir. Mobil uygulamada bunlara ek olarak bildirim belirteci (push token), uygulama ve işletim sistemi sürümü, hata kayıtları ve uygulama mağazası abonelik işlem referansları işlenir. Kart bilgileri PuhuKoç tarafından saklanmaz; web ödemeleri iyzico, mobil uygulama içi satın almalar Apple App Store veya Google Play tarafından işlenir. Doğum tarihi toplanmaz; kayıt sırasında yalnızca 13 yaş ve üzeri olunduğuna dair öz beyan alınır.

## İşleme Amaçları ve Hukuki Sebepler

Veriler; hesabın kurulması ve güvenli işletilmesi, sözleşmenin ifası, çalışma ve koçluk özelliklerinin sunulması, abonelik ve destek süreçleri, kötüye kullanımın önlenmesi, yasal yükümlülüklerin yerine getirilmesi ve bir hakkın tesisi, kullanılması veya korunması amaçlarıyla KVKK m.5/2 kapsamındaki uygun sebeplere dayanılarak işlenir. Zorunlu olmayan analitik, AI hafızası veya özel bir özellik açık rıza gerektiriyorsa rıza ayrıca alınır; aydınlatma metni açık rıza yerine geçmez.

## Aktarım ve Yurt Dışı Hizmet Sağlayıcıları

Hizmetin çalışması için veriler, amaçla sınırlı ve gerekli olduğu ölçüde Render (uygulama barındırma), Neon (veritabanı), Cloudflare (güvenlik, Turnstile ve R2 depolama), Resend (işlemsel e-posta), iyzico (web ödemeleri), Apple ve Google (uygulama mağazaları, uygulama içi satın alma, Apple ile giriş ve Google ile giriş), RevenueCat (mağaza aboneliklerinin doğrulanması ve yönetimi), Expo (mobil bildirimlerin iletilmesi ve uygulama güncellemeleri), Sentry (hata izleme; mobil uygulamada yalnız hesap kimliğiyle), Google (OAuth, web'de sınırlı reklamlar, mobil uygulamada AdMob reklamları ve yalnız izin verilirse Analytics), OpenAI (metin ve görsel tabanlı yapay zekâ işlemleri) gibi hizmet sağlayıcılarla paylaşılabilir. AI sağlayıcılarına mümkün olduğunca kişisel veriden arındırılmış özet gönderilir; ödeme, kimlik ve iletişim bilgileri AI istemlerine kasıtlı olarak dahil edilmez.

## Yurt Dışına Aktarım (KVKK m.9)

iyzico dışındaki hizmet sağlayıcıların sunucuları veya altyapıları başta Amerika Birleşik Devletleri ve Avrupa Birliği ülkeleri olmak üzere yurt dışında bulunabilir. Bu nedenle yukarıdaki veriler, hizmetin sunulması için zorunlu olduğu ölçüde yurt dışına aktarılır. Aktarımlar KVKK m.9 uyarınca, Kişisel Verileri Koruma Kurulu'nca hakkında yeterlilik kararı verilmiş ülkelere ya da yeterlilik kararı bulunmayan durumlarda Kurul'ca ilan edilen standart sözleşmeler gibi uygun güvencelerden biri sağlanarak yapılır. Aktarılan veriler, ilgili sağlayıcının hizmeti için gerekli olanla sınırlıdır.

## Saklama ve Güvenlik

Türkiye'deki uygun anonim ve Free ziyaretçilere blog yazısı sonunda tek, kişiselleştirilmemiş Google reklamı otomatik gösterilebilir. Premium ve STAFF reklamsızdır. Analitik tercihi reklam gösterimini değiştirmez; Google Analytics yalnız ayrı kabul sonrasında yüklenir. Kişiselleştirilmiş reklam ve davranışsal hedefleme kapalıdır. Google, reklamı iletmek için IP adresini; programatik sınırlı reklam açıkken sahte trafik ve kötüye kullanım tespiti için çerez ve yerel depolamayı kullanabilir ve yurt dışında veri işleyebilir. Google'ın [veri kullanımı açıklaması](https://policies.google.com/technologies/partner-sites) bu işlemeyi açıklar. Profilde veya içerikte daha sıkı çocuk/genç reklam koruması uygulanır; profil, sınav sonucu ve AI görüşmeleri reklam sağlayıcısına gönderilmez. Analitik tercihi [çerez tercihleri](/cerez-tercihleri) ekranında değiştirilebilir; analitiği reddetmek reklamları kaldırmaz.

Mobil uygulamada Free kullanıcılara Google AdMob aracılığıyla kişiselleştirilmemiş banner reklamlar ve kullanıcının kendi isteğiyle izlediği ödüllü reklamlar gösterilebilir; Premium kullanıcılar reklam görmez. Reklam istekleri kişiselleştirme kapalı ve yaşa uygun içerik derecelendirmesiyle yapılır; reklam kimliğiyle uygulamalar arası takip yapılmaz ve bunun için izin istenmez. Ödüllü reklamın tamamlandığını doğrulamak için Google, hesap kimliğini ve reklam oturum kimliğini PuhuKoç sunucusuna iletir. Google, reklamı iletmek ve kötüye kullanımı önlemek için cihaz ve ağ bilgilerini yurt dışında işleyebilir.

Veriler yalnız işleme amacı, sözleşme ilişkisi, güvenlik ihtiyacı ve uygulanabilir yasal yükümlülükler için gerekli süre boyunca tutulur. Hesap silme talebinde profil ve davranışsal serbest metin silinir veya anonimleştirilir; ödeme, güvenlik, uyuşmazlık ve append-only defter kayıtları mevzuat ya da hakların korunması için gerekli olduğu ölçüde anonim veya sınırlı biçimde korunabilir. Erişim kontrolü, RLS, şifreleme, kısa ömürlü oturumlar, kayıt ve izleme tedbirleri uygulanır.

## İlgili Kişinin Hakları ve Başvuru

KVKK m.11 uyarınca verilerinizin işlenip işlenmediğini öğrenme, bilgi isteme, amacı ve amaca uygun kullanımı öğrenme, aktarılan kişileri bilme, düzeltme, silme veya yok etme isteme, bu işlemlerin alıcılara bildirilmesini isteme, yalnız otomatik analiz sonucu aleyhe bir sonuca itiraz etme ve zararın giderilmesini talep etme haklarına sahipsiniz. Kimliğinizi doğrulamaya elverişli talebinizi **destek@puhukoc.com** adresine veya yukarıdaki posta adresine iletebilirsiniz.

## Bekleme Listesi

Bekleme listesine yazdığın e-posta adresini yalnızca PuhuKoç açıldığında ve davetin hazır olduğunda sana haber vermek için işleriz. Kayıt olduğunda bu kayıt silinir. Kayıt olmazsan listeye katıldığın, davet edildiysen davet edildiğin tarihten 6 ay sonra otomatik olarak silinir.`,
    en: `## Data Controller

The data controller under Turkish Law No. 6698 is Yunus Emre Erkesikbaş at ${CONTROLLER_EN}. This notice explains personal-data processing on the PuhuKoç website and its iOS and Android mobile apps. The Turkish version is binding.

## Data We Process

PuhuKoç may process account and contact data, membership and security records, exam goals, study plans and sessions, mock-exam results, mood check-ins, uploaded media, notebook and vision-board content, AI-coach conversations, community activity, human-coaching links and progress signals, subscription and payment references, and device or technical logs. The mobile apps also process a push-notification token, app and OS version, error reports, and app-store subscription references. Card details are not stored by PuhuKoç: web payments are processed by iyzico and in-app purchases by the Apple App Store or Google Play. No date of birth is collected; signup records only a self-declaration that the user is at least 13.

## Purposes and Legal Grounds

Data is used to create and secure accounts, perform the service contract, provide study and coaching features, process subscriptions and support, prevent abuse, comply with legal duties, and establish or defend rights. Optional analytics, AI memory, or another consent-based feature uses a separate choice; this notice is not consent.

## Providers and International Transfers

Necessary data may be shared, in a purpose-limited way, with Render (application hosting), Neon, Cloudflare, Resend, iyzico (web payments), Apple and Google (app stores, in-app purchases, Sign in with Apple and Google sign-in), RevenueCat (app-store subscription validation), Expo (mobile push delivery and app updates), Sentry (error monitoring; in the mobile apps with the account ID only), Google (also AdMob ads in the mobile apps), and OpenAI (text and image AI processing). AI requests use data-minimised summaries where possible and intentionally exclude payment and direct identity details.

## International Transfers (Article 9)

Except for iyzico, providers' servers or infrastructure may be located abroad, mainly in the United States and the European Union, so the data above is transferred abroad to the extent needed to provide the service. Transfers follow Article 9 of Law No. 6698: to countries with an adequacy decision of the Personal Data Protection Board or, where there is none, under an appropriate safeguard such as the standard contracts announced by the Board. Transferred data is limited to what each provider's service needs.

## Retention, Security and Your Rights

Eligible anonymous and Free visitors in Turkey may automatically see one non-personalized Google ad at the end of a blog article. Premium and STAFF stay ad-free. Analytics choices do not change ad delivery; Google Analytics loads only after separate acceptance. Personalized ads and behavioral targeting are disabled. Google may use IP addresses for delivery and, when programmatic limited ads are enabled, cookies and local storage for invalid traffic and abuse detection, with processing abroad. See [Google's data-use explanation](https://policies.google.com/technologies/partner-sites). The stricter child/teen protection of the profile and article is applied; profiles, exam results and AI conversations are not sent to the ad provider. Analytics choices can be changed in [cookie preferences](/en/cookie-preferences); rejecting analytics does not remove ads.

In the mobile apps, Free users may see non-personalized Google AdMob banners and rewarded ads they choose to watch; Premium users see no ads. Ad requests are non-personalized with an age-appropriate content rating; the advertising ID is not used for cross-app tracking and no tracking permission is requested. To confirm a completed rewarded ad, Google sends the account ID and the ad-session ID to the PuhuKoç server. Google may process device and network data abroad to deliver ads and prevent abuse.

Data is retained only for the service, security, legal duty, or dispute period that requires it. Account deletion removes or anonymises profile data and behavioural free text, while limited payment, security, dispute, and append-only ledger records may remain where legally necessary. You may exercise the rights listed in Article 11 of Law No. 6698 by writing to **destek@puhukoc.com** or the postal address above.

## Waitlist

We use the email address you enter on the waitlist only to let you know when PuhuKoç opens and your invitation is ready. This record is deleted when you sign up. If you do not sign up, it is deleted automatically 6 months after the date you joined the list, or 6 months after the date you were invited if you were invited.`,
  },
  privacy: {
    tr: `## Kapsam

Bu politika PuhuKoç'un web sitesi ve iOS/Android mobil uygulamalarında hesap, AI koç, çalışma araçları, topluluk, insan koçluğu, abonelik ve destek özelliklerinde bilgilerin nasıl kullanıldığını sade dille açıklar. KVKK kapsamındaki ayrıntılı hukuki bilgilendirme için KVKK Aydınlatma Metni geçerlidir.

## Topladığımız ve Ürettiğimiz Bilgiler

Hesap bilgileri, sınav ve çalışma tercihleri, planlar, seanslar, deneme sonuçları, kullanıcının gönüllü yazdığı metinler ve yüklediği görseller, topluluk içerikleri, koçluk ilişkisi sinyalleri, abonelik durumu ve güvenlik günlükleri işlenebilir. PuhuKoç, fotoğraftan soru çözmez; görsel yalnız konu sınıflandırması için kullanılır. Ham AI itirafları insan koça aktarılmaz; yalnız ürünün tanımladığı özet sinyaller paylaşılır.

## Bilgileri Nasıl Kullanırız

Bilgiler hesabı çalıştırmak, kişisel çalışma deneyimi sunmak, ilerlemeyi göstermek, AI ve insan koçluğu özelliklerini sağlamak, ödeme ve bildirimleri yürütmek, güvenliği korumak ve destek taleplerini yanıtlamak için kullanılır. Resmî sınav tarihleri ve süreç bilgileri AI tarafından serbestçe üretilmez; doğrulanmış editoryal içerikten sunulur.

## Sağlayıcılar, Analitik ve AI

Altyapıda Render, Neon, Cloudflare, Resend, iyzico ve Sentry; giriş, sınırlı reklamlar, mobil uygulamadaki AdMob reklamları ve izinli analitikte Google; uygulama içi satın almada Apple ve Google mağazaları ile abonelik doğrulamada RevenueCat; mobil bildirimler ve uygulama güncellemelerinde Expo; yapay zekâ metin ve görsel işlemlerinde OpenAI kullanılabilir. Bu sağlayıcıların bir kısmı yurt dışındadır; aktarımlar KVKK Aydınlatma Metni'ndeki yurt dışı aktarım bölümüne göre yapılır. Google Analytics yalnız açık tercih sonrasında yüklenir. AI sağlayıcılarına gönderilen içerik veri minimizasyonu ve maskeleme kurallarına tabidir; yine de kullanıcıların e-posta, telefon, kimlik veya ödeme bilgilerini sohbetlere yazmaması gerekir.

## Tercihleriniz ve Güvenlik

### Ücretsiz kullanımda reklamlar

Türkiye'deki uygun anonim ve Free ziyaretçilere blog yazısı sonunda tek, kişiselleştirilmemiş Google reklamı otomatik gösterilebilir. Premium ve STAFF reklamsızdır. Analitik tercihi reklam gösterimini değiştirmez; Google Analytics yalnız ayrı kabul sonrasında yüklenir. Kişiselleştirilmiş reklam ve davranışsal hedefleme kapalıdır. Google, reklamı iletmek için IP adresini; programatik sınırlı reklam açıkken sahte trafik ve kötüye kullanım tespiti için çerez ve yerel depolamayı kullanabilir ve yurt dışında veri işleyebilir. Google'ın [veri kullanımı açıklaması](https://policies.google.com/technologies/partner-sites) bu işlemeyi açıklar. Profilde veya içerikte daha sıkı çocuk/genç reklam koruması uygulanır; profil, sınav sonucu ve AI görüşmeleri reklam sağlayıcısına gönderilmez. Analitik tercihi [çerez tercihleri](/cerez-tercihleri) ekranında değiştirilebilir; analitiği reddetmek reklamları kaldırmaz.

Mobil uygulamada Free kullanıcılara AdMob aracılığıyla kişiselleştirilmemiş reklamlar ve isteğe bağlı ödüllü reklamlar gösterilebilir; reklam kimliğiyle uygulamalar arası takip yapılmaz. Premium kullanıcılar reklam görmez.

Analitik tercihi çerez tercihleri ekranından değiştirilebilir. Mobil bildirim izni cihazın ayarlarından kapatılabilir. AI hafızası ve insan koçluğu paylaşımı kendi ekranlarından yönetilir. Hesap ayarlarından verilerinize erişebilir, düzeltme isteyebilir veya hesap silme sürecini başlatabilirsiniz. Sorular ve hak talepleri **destek@puhukoc.com** adresine gönderilebilir.`,
    en: `## Scope

This policy explains in plain language how PuhuKoç uses information on its website and iOS/Android apps across accounts, AI coaching, study tools, community, human coaching, subscriptions, and support. The Turkish KVKK Notice contains the binding legal detail.

## Information and Uses

PuhuKoç may process account details, exam and study preferences, plans, sessions, mock results, voluntarily submitted text and media, community content, coaching signals, subscription status, and security logs. Photos are used only to classify a topic, never to solve a question. Raw AI confessions are not disclosed to a human coach; only defined signals may be shared.

Information is used to operate accounts, personalise study tools, show progress, provide AI and human coaching, run payments and notifications, protect security, and answer support requests. Official exam facts come from verified editorial content rather than free-generated AI output.

## Providers, Analytics and AI

PuhuKoç may use Render, Neon, Cloudflare, Resend, iyzico, Sentry, Google (including AdMob in the mobile apps), Apple and Google app stores, RevenueCat, Expo, and OpenAI. Some of these providers are abroad; transfers follow the international-transfer section of the KVKK Notice. Google Analytics loads only after an affirmative choice. AI payloads are minimised and masked, but users should not type identity, contact, or payment details into chats.

## Controls

### Ads in free access

Eligible anonymous and Free visitors in Turkey may automatically see one non-personalized Google ad at the end of a blog article. Premium and STAFF stay ad-free. Analytics choices do not change ad delivery; Google Analytics loads only after separate acceptance. Personalized ads and behavioral targeting are disabled. Google may use IP addresses for delivery and, when programmatic limited ads are enabled, cookies and local storage for invalid traffic and abuse detection, with processing abroad. See [Google's data-use explanation](https://policies.google.com/technologies/partner-sites). The stricter child/teen protection of the profile and article is applied; profiles, exam results and AI conversations are not sent to the ad provider. Analytics choices can be changed in [cookie preferences](/en/cookie-preferences); rejecting analytics does not remove ads.

In the mobile apps, Free users may see non-personalized AdMob ads and optional rewarded ads; the advertising ID is not used for cross-app tracking. Premium users see no ads.

Analytics choices can be changed on the cookie-preferences page. Mobile push notifications can be turned off in the device settings. AI memory and human-coaching sharing have their own controls. Account settings provide access, correction, and deletion paths. Questions may be sent to **destek@puhukoc.com**.`,
  },
  terms: {
    tr: `## Taraflar ve Kabul

Bu Kullanım Koşulları, hizmet sağlayıcı Yunus Emre Erkesikbaş ile PuhuKoç hesabı oluşturan kullanıcı arasındadır. Hesap açan kişi koşulları kabul ettiğini ve en az 13 yaşında olduğunu beyan eder. 13 yaş altındaki kişiler hesap açamaz; yanlış yaş beyanı tespit edilirse hesap güvenlik ve yasal yükümlülükler gözetilerek askıya alınabilir veya kapatılabilir.

## Hesap ve Güvenlik

Kullanıcı doğru bilgi vermek, giriş bilgilerini korumak ve hesabındaki faaliyetlerden sorumludur. Hesap devredilemez. Şüpheli kullanım derhal **destek@puhukoc.com** adresine bildirilmelidir. PuhuKoç, güvenliği korumak için oturumları sonlandırabilir veya doğrulama isteyebilir.

## Hizmetin Kullanımı

PuhuKoç bir sınava hazırlık yoldaşlığı ve çalışma organizasyonu hizmetidir; başarı, yerleşme veya belirli bir sonuç garanti etmez. Kullanıcı hukuka aykırı, yanıltıcı, taciz edici, başkasının hakkını ihlal eden içerik paylaşamaz; hizmeti otomatik kötüye kullanamaz, güvenliğini aşamaz veya başka kullanıcıların verilerine erişmeye çalışamaz. Topluluk ve koçluk alanlarında saygılı iletişim esastır. Uygunsuz içeriğe ve taciz eden, tehdit eden veya zorbalık yapan kullanıcılara hiçbir hoşgörü gösterilmez: bu içerik kaldırılır, paylaşan hesap askıya alınabilir veya kapatılabilir.

Ücretsiz kullanım reklamlarla desteklenir. Bu aşamada Türkiye'deki uygun anonim ve Free ziyaretçilere blog yazısı sonunda tek bir kişiselleştirilmemiş reklam otomatik gösterilebilir. Premium ve STAFF reklamsızdır. Analitik tercihi reklam gösterimini değiştirmez; veri işleme ayrıntıları Gizlilik Politikası ve KVKK Aydınlatma Metni'nde açıklanır.

## AI ve Resmî Bilgi Sınırları

AI çıktıları eğitim ve organizasyon desteğidir; hukuk, sağlık veya psikolojik tedavi hizmeti değildir. Acil risk halinde yetkili acil yardım kanallarına başvurulmalıdır. Fotoğraf özelliği yalnız konu sınıflandırır, soru çözmez. Sınav tarihleri, başvuru ve yerleştirme gibi kritik bilgiler doğrulanmış veri kartlarından sunulur; kullanıcı resmî kurum kaynağını ayrıca kontrol etmelidir.

## Fikri Mülkiyet ve Kullanıcı İçeriği

PuhuKoç yazılımı, tasarımı ve editoryal içerikleri üzerindeki haklar saklıdır. Kullanıcı kendi içeriğinin haklarını korur ve içeriği yalnız hizmetin sunulması, saklanması, görüntülenmesi ve seçtiği paylaşım alanlarında iletilmesi için gerekli sınırlı kullanım iznini verir. Hukuka aykırı veya hak ihlali oluşturan içerik kaldırılabilir.

## Ücretli Hizmetler, Değişiklik ve Sona Erme

Ücretli özelliklerde fiyat, dönem, deneme ve otomatik yenileme bilgisi satın alma öncesinde gösterilir. Kullanıcı aboneliğini ilgili ekrandan yönetebilir. PuhuKoç hizmeti güvenlik, mevzuat veya ürün gereksinimleri için değiştirebilir; esaslı değişiklikler uygun kanaldan duyurulur. Kullanıcı hesabını ayarlardan silebilir. İhlal, dolandırıcılık veya güvenlik riski halinde erişim sınırlandırılabilir.

## Sorumluluk ve Uyuşmazlık

PuhuKoç hizmeti makul özenle sunar ancak internet, üçüncü taraf sağlayıcı veya kullanıcı kaynaklı kesintilerden mevzuatın izin verdiği ölçüde sorumlu değildir. Emredici tüketici hakları saklıdır. Türk hukuku uygulanır; tüketici hakem heyeti ve tüketici mahkemeleri dahil kanunen yetkili mercilere başvuru hakkı korunur.`,
    en: `## Parties and Acceptance

These Terms are between service provider Yunus Emre Erkesikbaş and the PuhuKoç account holder. A person creating an account accepts the Terms and declares that they are at least 13. Accounts are not available to children under 13; a false age declaration may lead to suspension or closure subject to safety and legal duties.

## Account and Acceptable Use

Users must provide accurate information, protect credentials, and remain responsible for account activity. Accounts are not transferable. Users may not submit unlawful, deceptive, harassing, or rights-infringing content; automate abuse; bypass security; or access another person's data. There is no tolerance for objectionable content or abusive users: such content is removed, and the account behind it may be suspended or closed.

Free access is supported by advertising. At this stage, eligible anonymous and Free visitors in Turkey may automatically see one non-personalized ad at the end of a blog article. Premium and STAFF stay ad-free. Analytics choices do not change ad delivery; processing details are explained in the Privacy Policy and KVKK Notice.

## Nature of the Service and AI

PuhuKoç supports exam preparation and study organisation but does not guarantee success or placement. AI output is educational support, not legal, medical, or psychological treatment. Photo features classify topics and do not solve questions. Critical exam facts are supplied through verified data cards and should also be checked against the relevant authority.

## Content, Paid Services and Termination

PuhuKoç retains rights in its software, design, and editorial content. Users retain their content and grant the limited permission needed to store, display, and deliver it through selected features. Price, billing period, trial, and renewal terms are shown before purchase. Users may manage subscriptions and delete their account in settings. Access may be restricted for breach, fraud, or security risk.

## Liability and Law

PuhuKoç uses reasonable care but, to the extent permitted by law, is not liable for outages caused by networks, providers, or users. Mandatory consumer rights remain unaffected. Turkish law applies and statutory consumer authorities and courts remain available.`,
  },
  distance: {
    tr: `## Taraflar ve Konu

Sağlayıcı: ${CONTROLLER_TR}. Alıcı, elektronik ortamda PuhuKoç aboneliğini satın alan kullanıcıdır. Bu sözleşme, sipariş özetinde gösterilen dijital abonelik hizmetinin uzaktan satışına ilişkindir.

## Hizmet, Bedel ve Ödeme

Paketin adı, kapsamı, vergiler dahil toplam bedeli, faturalama dönemi, varsa deneme süresi ve indirim satın alma ekranında siparişe özgü olarak gösterilir ve bu sözleşmenin ayrılmaz parçasıdır. Ödeme iyzico altyapısıyla alınır; PuhuKoç kart numarası veya güvenlik kodu saklamaz. Abonelik ekranında aksi belirtilmedikçe plan seçilen dönem sonunda otomatik yenilenir ve kullanıcı yenilemeden önce iptal edebilir.

## İfa ve Dijital İçeriğe Erişim

Ödeme veya deneme başlangıcı doğrulandıktan sonra dijital hizmet kullanıcı hesabında erişime açılır. Kullanıcı, satın alma sırasında açıkça talep ederek hizmetin cayma süresi dolmadan başlamasını isterse dijital hizmetin niteliğine göre cayma hakkı istisnası doğabilir; bu husus ödeme onayından önce ayrıca gösterilir.

## Cayma, İptal ve İade

Emredici tüketici mevzuatındaki cayma hakları saklıdır. Cayma hakkının mevcut olduğu durumlarda kullanıcı on dört gün içinde açık bir bildirimle **destek@puhukoc.com** adresine başvurabilir. Hizmetin derhal başlamasına ilişkin onay, tüketilmiş dönem, kampanya koşulları ve mevzuattaki dijital içerik/hizmet istisnaları iade değerlendirmesinde dikkate alınır. Teknik hata veya mükerrer tahsilat talepleri ayrıca incelenir.

## Başvuru ve Uyuşmazlık

Destek, iptal ve cayma bildirimleri **destek@puhukoc.com** adresine iletilir. Kullanıcının tüketici hakem heyeti, tüketici mahkemesi ve diğer kanuni mercilere başvuru hakkı saklıdır.`,
    en: `## Parties and Subject

Provider: ${CONTROLLER_EN}. The customer is the user purchasing a PuhuKoç subscription online. This agreement governs the distance sale of the digital subscription shown in the order summary. The Turkish version is binding.

## Service, Price and Payment

The plan, scope, tax-inclusive total, billing period, trial, and discount are displayed before purchase and form part of this agreement. Payments use iyzico; PuhuKoç does not store card numbers or security codes. Unless stated otherwise at checkout, a plan renews at the end of its period and can be cancelled before renewal.

## Performance, Withdrawal and Refunds

Access begins after payment or trial confirmation. If the user expressly asks for immediate digital performance before the withdrawal period expires, a statutory digital-service exception may apply; the checkout must show that consequence before confirmation. Where withdrawal remains available, notice may be sent within fourteen days to **destek@puhukoc.com**. Immediate-performance consent, consumed periods, campaign terms, duplicate charges, technical failure, and mandatory law are considered in a refund review.

## Disputes

Support and cancellation notices may be sent to **destek@puhukoc.com**. Mandatory consumer authority and court rights remain unaffected.`,
  },
  preInfo: {
    tr: `## Sağlayıcı Bilgileri

Sağlayıcı ${CONTROLLER_TR}. Destek, şikâyet, iptal ve cayma talepleri aynı e-posta ve posta adresinden iletilebilir.

## Hizmetin Temel Nitelikleri

PuhuKoç; seçilen pakete göre çalışma planı, analiz, AI koç, içerik, topluluk veya diğer dijital özelliklere süreli erişim sağlar. Satın alınan paketin güncel özellikleri, sınırları ve dönem bilgisi ödeme öncesindeki paket ve sipariş özetinde gösterilir.

## Bedel, Ödeme ve Yenileme

Vergiler dahil toplam bedel, ödeme yöntemi, deneme süresi, indirimli dönem ve sonraki yenileme bedeli sipariş ekranında açıklanır. Tahsilat iyzico üzerinden yapılır. Otomatik yenilenen planlar, kullanıcı iptal edene kadar belirtilen dönemlerde yenilenir; iptal geçmiş dönem kullanımını geriye dönük olarak kaldırmaz.

## İfa, Cayma ve Şikâyet

Dijital hizmet ödeme veya deneme onayından sonra hesapta açılır. On dört günlük cayma hakkı ve dijital hizmetin derhal başlamasına ilişkin kanuni istisnalar satın alma onayında ayrıca belirtilir. Cayma veya destek talebi **destek@puhukoc.com** adresine gönderilebilir. Kullanıcının tüketici hakem heyeti ve tüketici mahkemesine başvuru hakkı saklıdır.

## Kayıt ve Onay

Kullanıcı siparişi tamamlamadan önce paket özetini, bu formu ve Mesafeli Satış Sözleşmesi'ni erişilebilir biçimde görür. Elektronik onay ve işlem zamanı uyuşmazlık halinde işlem kaydı olarak saklanabilir.`,
    en: `## Provider

The provider is ${CONTROLLER_EN}. Support, complaints, cancellation, and withdrawal notices may use the same contact details. The Turkish version is binding.

## Main Characteristics

Depending on the selected plan, PuhuKoç provides time-limited access to study planning, analysis, AI coaching, content, community, or other digital features. Current features, limits, period, tax-inclusive total, payment method, trial, discount, and renewal price appear in the plan and order summary before purchase.

## Performance, Renewal and Withdrawal

Access begins after payment or trial confirmation. Recurring plans renew for the displayed period until cancelled. The fourteen-day withdrawal framework and any exception for immediate digital performance are shown before confirmation. Notices may be sent to **destek@puhukoc.com** and mandatory consumer remedies remain available.

## Records

Before ordering, the user can access the order summary, this information form, and the Distance Sales Agreement. Electronic confirmation and transaction time may be retained as evidence of the transaction.`,
  },
  refund: {
    tr: `## Cayma Süresi ve Bildirim

Tüketici mevzuatının cayma hakkı tanıdığı durumlarda kullanıcı, sözleşmenin kurulduğu tarihten itibaren on dört gün içinde gerekçe göstermeden **destek@puhukoc.com** adresine açık bir bildirim gönderebilir. Bildirimde hesap e-postası ve işlemi bulmaya yarayan ödeme referansı yer almalıdır; kart bilgisinin tamamı gönderilmemelidir.

## Dijital Hizmet İstisnası

Kullanıcının açık talebi ve bilgilendirilmiş onayıyla dijital hizmetin cayma süresi dolmadan başlaması halinde, mevzuattaki koşullar gerçekleşmişse cayma hakkı sona erebilir. Bu onay satın alma işlemi sırasında, ödeme onayından ayrı ve görünür biçimde alınır. Emredici tüketici hakları sözleşmeyle kaldırılamaz.

## İptal ve Bedel İadesi

Aboneliğin iptali sonraki yenilemeyi durdurur; aksi emredici mevzuattan doğmadıkça başlamış veya kullanılmış dönemi otomatik olarak geriye dönük iade etmez. Geçerli cayma, mükerrer tahsilat veya hizmetin sağlayıcı kaynaklı sunulamaması halinde iade, kullanılan ödeme aracına ve yasal süreler içinde yapılır. Banka veya ödeme kuruluşunun hesaba yansıtma süresi PuhuKoç'un kontrolü dışında olabilir.

## İnceleme ve Başvuru

Talep alındığında abonelik, erişim başlangıcı, ayrı onaylar, kullanım ve tahsilat kaydı incelenir; sonuç kullanıcıya e-posta ile bildirilir. Kullanıcının tüketici hakem heyeti, tüketici mahkemesi ve diğer kanuni mercilere başvuru hakkı saklıdır.`,
    en: `## Withdrawal Notice

Where mandatory consumer law provides a right of withdrawal, the user may send an unambiguous notice within fourteen days of contracting to **destek@puhukoc.com**. The notice should include the account email and payment reference, but never the full card details. The Turkish version is binding.

## Digital-Service Exception

If digital performance starts before the withdrawal period expires following the user's express request and informed acknowledgement, the statutory digital-service exception may end the withdrawal right when its legal conditions are met. Checkout presents this separately from payment confirmation. Mandatory consumer rights cannot be waived by contract.

## Cancellation and Refund

Cancellation stops the next renewal; it does not automatically refund a started or consumed period unless mandatory law requires it. Valid withdrawal, duplicate charges, or provider-caused non-delivery are refunded to the original payment method within applicable legal timeframes. Bank processing time may be outside PuhuKoç's control.

## Review

PuhuKoç reviews subscription, access, acknowledgement, usage, and payment records and communicates the result by email. Statutory consumer authorities and courts remain available.`,
  },
} as const;

export const LEGAL_DOCUMENTS: Record<LegalSlug, LegalDoc> = {
  "kvkk-aydinlatma": {
    slug: "kvkk-aydinlatma",
    status: "FINAL",
    updatedAt: "2026-12-09",
    tr: {
      title: "KVKK Aydınlatma Metni",
      description:
        "PuhuKoç 6698 sayılı KVKK aydınlatma metni: işlenen kişisel veriler, işleme amaçları, yurt dışı hizmet sağlayıcı aktarımları, saklama süreleri ve ilgili kişi hakları.",
      body: LEGAL_COPY.kvkk.tr,
    },
    en: {
      title: "Personal Data Protection Notice",
      description:
        "PuhuKoç Personal Data Protection Notice under Turkish Law No. 6698 (KVKK): categories of personal data processed, purposes, service provider transfers, retention and data subject rights.",
      body: LEGAL_COPY.kvkk.en,
    },
  },

  "gizlilik-politikasi": {
    slug: "gizlilik-politikasi",
    status: "FINAL",
    updatedAt: "2026-12-09",
    tr: {
      title: "Gizlilik Politikası",
      description:
        "PuhuKoç gizlilik politikası: hesap, çalışma verisi, çerez tercihleri, yapay zekâ koç özetleri ve veri güvenliği uygulamaları.",
      body: LEGAL_COPY.privacy.tr,
    },
    en: {
      title: "Privacy Policy",
      description:
        "PuhuKoç privacy policy: account and study data handling, cookie preferences, AI coach summary safeguards and security practices.",
      body: LEGAL_COPY.privacy.en,
    },
  },

  "kullanim-kosullari": {
    slug: "kullanim-kosullari",
    status: "FINAL",
    updatedAt: "2027-01-01",
    tr: {
      title: "Kullanım Koşulları",
      description:
        "PuhuKoç kullanım koşulları: üyelik, topluluk kuralları, yapay zekâ koç sınırları ve fikri mülkiyet hükümleri.",
      body: LEGAL_COPY.terms.tr,
    },
    en: {
      title: "Terms of Use",
      description:
        "PuhuKoç terms of use: account eligibility, community standards, AI coach boundaries and intellectual property.",
      body: LEGAL_COPY.terms.en,
    },
  },

  "mesafeli-satis-sozlesmesi": {
    slug: "mesafeli-satis-sozlesmesi",
    status: "FINAL",
    updatedAt: "2026-10-28",
    tr: {
      title: "Mesafeli Satış Sözleşmesi",
      description:
        "PuhuKoç dijital abonelik hizmetlerine ilişkin mesafeli satış sözleşmesi, taraflar, ifa ve yenileme hükümleri.",
      body: LEGAL_COPY.distance.tr,
    },
    en: {
      title: "Distance Sales Agreement",
      description:
        "PuhuKoç distance sales agreement for digital subscription services, parties, performance and renewal terms.",
      body: LEGAL_COPY.distance.en,
    },
  },

  "on-bilgilendirme-formu": {
    slug: "on-bilgilendirme-formu",
    status: "FINAL",
    updatedAt: "2026-10-28",
    tr: {
      title: "Ön Bilgilendirme Formu",
      description:
        "PuhuKoç abonelik ve dijital hizmet satın alımı öncesi temel nitelikler, bedel, yenileme ve cayma hakkı ön bilgilendirme formu.",
      body: LEGAL_COPY.preInfo.tr,
    },
    en: {
      title: "Pre-Sale Information Form",
      description:
        "PuhuKoç pre-sale information form covering digital subscription features, pricing, renewal and withdrawal terms.",
      body: LEGAL_COPY.preInfo.en,
    },
  },

  "iade-ve-cayma-hakki": {
    slug: "iade-ve-cayma-hakki",
    status: "FINAL",
    updatedAt: "2026-10-28",
    tr: {
      title: "İade ve Cayma Hakkı",
      description:
        "PuhuKoç abonelik iptali, 14 günlük cayma süresi, dijital hizmet istisnası ve bedel iadesi koşulları.",
      body: LEGAL_COPY.refund.tr,
    },
    en: {
      title: "Refunds and Right of Withdrawal",
      description:
        "PuhuKoç subscription cancellation, 14-day withdrawal notice, digital-service exception and refund rules.",
      body: LEGAL_COPY.refund.en,
    },
  },
};

export const isLegalSlug = (value: string): value is LegalSlug =>
  (LEGAL_SLUGS as readonly string[]).includes(value);

export function getLegalDoc(slug: string): LegalDoc | null {
  return isLegalSlug(slug) ? LEGAL_DOCUMENTS[slug] : null;
}

/**
 * Fails the build when a document claims to be FINAL but still carries pending markers.
 * Called by sitemap publication at build time and by legal pages at request time.
 */
export function assertPublishable(doc: LegalDoc): void {
  if (doc.status !== "FINAL") return;
  for (const locale of ["tr", "en"] as const) {
    if (doc[locale].body.includes(PLACEHOLDER_MARKER)) {
      throw new Error(
        `Legal document "${doc.slug}" (${locale}) is marked FINAL but still contains ` +
          `${PLACEHOLDER_MARKER} placeholders. Paste the approved text or set status back to DRAFT.`,
      );
    }
  }
}

/** Documents safe to advertise (sitemap). DRAFT ones are noindex, so they stay out. */
export const publishedLegalDocs = (): LegalDoc[] =>
  LEGAL_SLUGS.map((s) => LEGAL_DOCUMENTS[s]).filter((doc) => {
    assertPublishable(doc);
    return doc.status === "FINAL";
  });
