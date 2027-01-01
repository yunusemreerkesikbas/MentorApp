import type { PieceId } from "./pieces";

export type Caption = { text: string; alt: string | string[]; tags?: string; ad?: { headline: string; button: string } };

export const HASHTAGS = "#kpss #yks #lgs #ales #dgs #sınavahazırlık #dersçalış #puhukoç";
// Feature ads are YKS-heavy (owner, 2026-11-10).
export const SERIES_TAGS = "#yks #tyt #ayt #sınavahazırlık #dersçalış #puhukoç";
// The skits: five tags at most, YKS first (spec 2026-12-24).
export const SKIT_TAGS = "#yks #tyt #dersçalışma #sınavahazırlık #puhukoç";
// "Puhu mezuna kaldı". Never #mezuntayfa or #mezuniyet: those are high-school graduation parties.
export const MZ_TAGS = "#yks #yks27 #yksmezun #mezunsenesi #puhukoç";
// Meta's limit for the headline under an ad creative.
export const AD_HEADLINE_MAX = 40;
const AD_BUTTON = "Daha Fazla Bilgi";

export const CAPTIONS: Partial<Record<PieceId, Caption>> = {
  F1: {
    text: "Puhu düdüğü çaldı: yalnız çalışmak artık yasak. 📣\nMasada yerin hazır, çok yakında puhukoc.com'da.",
    alt: "Mavi zeminde kocaman \"YALNIZ ÇALIŞMAK YASAK!\" yazısı. Hakem Puhu düdük çalıp yanındaki telefonu gösteriyor. Telefonun ekranından dört Puhu'nun birlikte ders çalıştığı masa taşıyor.",
  },
  F2: {
    text: "Sınava çalışmak zor, biliyoruz. 🤯\nO yüzden birlikte çalışıyoruz ve evet, sen de dahilsin. Masada yerin hazır: puhukoc.com",
    alt: "Krem renkli noktalı defter sayfasında \"sınava çalışmak zor. o yüzden birlikte çalışıyoruz.\" yazısı. \"Zor\" kelimesinin önünde şaşkın, uykulu ve elini yüzüne kapatmış üç Puhu çıkartması var. El yazısıyla \"evet, sen de dahilsin.\" notu düşülmüş, alt köşeden bir Puhu göz kırpıyor.",
  },
  F3: {
    text: "Yerini şimdiden ayıralım! 🔦\nPuhuKoç'u senin için hazırlıyoruz. E-postanı bırak, açıldığında ilk sana haber verelim: puhukoc.com",
    alt: "Gece mavisi zeminde, elinde fenerle pencerede sevinçle zıplayan Puhu. Bantlı bir notta el yazısıyla \"Tüm sınavlara tek puhu yeter\" ve altında KPSS, YKS, LGS, ALES, DGS yazıyor. Altta \"Yerini şimdiden ayıralım!\" başlığı.",
  },
  S1: {
    text: "POV: \"son bir video\" dedin, saat 01:47. 🙃\nTelefon zaten elinde, yerini kap: puhukoc.com",
    alt: "Mavi zeminde \"POV: Son bir video dedin.\" yazısı. Puhu bir telefonun üstünden, gözlüğünün üzerinden şüpheyle bakıyor; yanındaki konuşma balonunda \"Kanka, bu 7. son.\" yazıyor. Telefon ekranında \"Yerini kap!\" yazısı ve dört Puhu'nun birlikte çalıştığı masa var.",
  },
  S2: {
    text: "Gece çalışan tek kişi sen değilsin. 🌙\nMasaya otur, birlikte çalışalım: puhukoc.com",
    alt: "Gece şehri, her pencerede masasında çalışan bir Puhu. Üstte \"Gece çalışan tek kişi sen değilsin.\" yazısı, altta bantlı bir notta el yazısıyla \"Masaya otur, birlikte çalışalım!\"",
  },
  S3: {
    text: "Bugünün listesi: üçü tamam, sonuncusu 10 saniye sürüyor. ✅\nYerini ayır: puhukoc.com",
    alt: "Krem renkli noktalı zeminde bantlı bir yapılacaklar listesi. \"2 seans çalış\", \"40 paragraf çöz\" ve \"Puhu'ya haftanı kurdur\" işaretlenip üstü çizilmiş. Son madde \"Yerini ayır\" sarıyla vurgulu ve henüz boş. Altında el yazısıyla \"sonuncusu 10 saniye sürüyor.\" notu ve kitap okuyan bir Puhu var.",
  },
  F4: {
    text: "Puhu'yla bir gün nasıl geçer? Kaydır, gör. 👉\nSabah plan hazır, öğlen masa dolu, akşam haftalık özetin seni bekliyor. Çok yakında puhukoc.com'da.",
    alt: [
      "Mavi zeminde \"Puhu'yla bir gün\" etiketi ve kocaman \"Sabah\" yazısı. \"Puhu günün planını hazırlar. Sen sadece başla.\" Yanında eğik duran telefonda uygulamanın ana ekranı: \"Bugün 3 adım var\" yazısı, biri bitmiş üç adımlık yol ve \"40 paragraf çöz\" düğmesi; köşede gülen bir Puhu.",
      "Kocaman \"Öğlen\" yazısı. \"Masada 4 kişi. Kimse yalnız çalışmıyor.\" Telefonda \"YKS masası\": ahşap masanın çevresinde dört öğrenci, her birinin dersi ve süresi yazıyor.",
      "Kocaman \"Akşam\" yazısı. \"Haftalık özetin hazır. Bu haftaki lakabın: Gizli Kahraman.\" Yanında eğik duran altın çerçeveli lakap kartı: uzay temalı Puhu, altında \"Bu haftaki lakabın: Gizli Kahraman\" ve \"Sessiz çalıştın ama her adımın sayıldı!\"; köşede şaşkınlıkla gözlerini açmış bir Puhu.",
      "Kocaman \"İstersen\" yazısı. \"Gerçek bir koç da masana katılır.\" Telefonda \"Koçum\" ekranı: koç Ayşe Demir'in \"Bu hafta harika gidiyorsun.\" notu ve öğrencinin koçuna yazdığı not; alt köşeden göz kırpan bir Puhu.",
      "Kocaman sarı \"Yerini kap!\" yazısı, altında puhukoc.com ve @puhukoc. Hakem Puhu yandan fırlayıp düdük çalarak adresi gösteriyor. Köşede \"ÇOK YAKINDA\" etiketi.",
    ],
  },
  F5: {
    text: "Hangi sınava hazırlanıyorsun? Yorumlara yaz, Puhu tek tek sayıyor. 📝\nKPSS, YKS, LGS, ALES, DGS: hepsi aynı masada.",
    alt: "Krem renkli noktalı zeminde \"Hangi sınava hazırlanıyorsun?\" sorusu. Altında KPSS, YKS, LGS, ALES ve DGS yazan beş yuvarlak damga. Papyonlu bir Puhu kanadıyla damgaları gösteriyor, el yazısıyla \"yorumlara yaz, Puhu sayıyor.\" notu var.",
  },
  F6: {
    text: "Tek başına çalışırken ben vs. masada Puhu'larla ben. 😂\nSen hangisisin? Masada yerin hazır: puhukoc.com",
    alt: "İki bantlı kâğıt panel. Solda \"Tek başına çalışırken ben:\" yazısı ve gece takkeli, elinde kahveyle bitkin Puhu. Sağda \"Masada Puhu'larla ben:\" yazısı ve gülmekten gözleri yaşaran Puhu.",
  },
  S4: {
    text: "Gece kuşu musun, sabahçı mı? 🦉☀️\nAnkete bas, masada iki tipe de yer var: puhukoc.com",
    alt: "Çapraz ikiye bölünmüş Story. Üstte gece mavisi yarıda \"Sen hangi çalışma tipisin?\" sorusu ve gece takkeli, elinde kahve kupasıyla gözlerini kocaman açmış Puhu, etiketi \"Gece kuşu\". Altta mavi yarıda heyecandan gözlüğü havaya uçan Puhu, etiketi \"Sabahçı\".",
  },
  X1: {
    text: "Yalnız çalışmak yasak. 📣\nKPSS, YKS, LGS, ALES, DGS: masada yerin hazır, çok yakında puhukoc.com",
    alt: "Mavi zeminde \"YALNIZ ÇALIŞMAK YASAK!\" yazısı. Sağda hakem Puhu düdük çalıp eğik duran telefonu gösteriyor; telefonun ekranından dört Puhu'nun birlikte çalıştığı masa taşıyor.",
  },
  L1: {
    text: "Sınava birlikte hazırlanmak daha kolay.\nPuhuKoç; KPSS, YKS, LGS, ALES ve DGS'ye hazırlananlar için günlük plan, birlikte çalışma masası ve haftalık özet sunar. Çok yakında: puhukoc.com",
    alt: "Gece mavisi zeminde solda \"Sınava birlikte hazırlanmak daha kolay.\" başlığı ve kısa bir açıklama. Sağda elinde fenerle pencerede sevinçle zıplayan Puhu.",
  },
  R1: {
    text: "POV: \"son bir video\" dedin. Kanka, bu 7. son. 🙃\nTelefon zaten elinde, yerini kap: puhukoc.com",
    alt: "Mavi zeminde \"POV: Son bir video dedin.\" yazısı beliriyor. Alttan bir telefon fırlıyor, arkasından Puhu gözlüğünün üzerinden bakıyor ve \"Kanka, bu 7. son.\" balonu sallanarak çıkıyor. Telefondaki video ekranı PuhuKoç ekranına dönüyor ve \"Yerini kap!\" yazısının altı sarıyla çiziliyor. Sonda PuhuKoç logosu, puhukoc.com ve \"ÇOK YAKINDA\" etiketi.",
  },
  R2: {
    text: "Masaya biri geldi, sonra biri daha. 🪑\nYalnız çalışmak yasak, sana da yer var: puhukoc.com",
    alt: "Mavi zeminde \"Masada 0 kişi\" etiketi. Dört Puhu tek tek beliriyor, sayaç her gelişte bir artıp 4'e çıkıyor. Ardından dört Puhu'nun birlikte çalıştığı masa ekrana oturuyor ve \"YALNIZ ÇALIŞMAK YASAK!\" yazısı damgalanıyor. Sonda PuhuKoç logosu, puhukoc.com ve \"ÇOK YAKINDA\" etiketi.",
  },
  R3: {
    text: "KPSS, YKS, LGS, ALES, DGS. Hangisi senin? 📝\nYorumlara yaz, Puhu tek tek sayıyor. Hepsi aynı masada: puhukoc.com",
    alt: "Krem renkli noktalı zeminde KPSS, YKS, LGS, ALES ve DGS yazan beş yuvarlak damga ritimle basılıyor. Altlarında şaşkın, uykulu ve elini yüzüne kapatmış üç Puhu çıkartması beliriyor. Ardından \"Hangisi senin?\" sorusu ve el yazısıyla \"Yorumlara yaz.\" notu geliyor. Sonda PuhuKoç logosu, puhukoc.com ve \"ÇOK YAKINDA\" etiketi.",
  },
  // Premium: the post says no date, the caption does (captions can be edited after launch).
  PF1: {
    text: "Kahraman modu: açık. 🦸\nPuhu artık yapay zekâ koçun: takıldığın an yaz, cevap hemen gelsin. Premium çok yakında: puhukoc.com",
    alt: "Krem zeminde kocaman \"KAHRAMAN MODU\" yazısı; \"O\" harfi altın renginde ve ondan aşağı bir ışık iniyor. Işığın içinde maskeli, pelerinli kahraman Puhu elleri belinde duruyor, yanında \"AÇIK\" yazan sarı bir düğme var. Altta \"Süper gücü yapay zekâ: AÇIK.\" yazısı ve puhukoc.com.",
  },
  PF2: {
    text: "Puhu’ya pelerin geldi! ✨\nYapay zekâ koçun Puhu Premium’la geliyor: takıldığın an yaz, cevap hemen gelsin. Çok yakında: puhukoc.com",
    alt: "Gece mavisi zeminde \"Puhu’ya pelerin geldi!\" başlığı. Maskeli ve pelerinli Puhu yumruğu önde uçuyor, arkasında altın kenarlı mavi bir kuyruk ve parıltılar var. Köşede PREMIUM etiketi ve puhukoc.com.",
  },
  PS1: {
    text: "Kahraman modu: açık. 🦸\nPremium çok yakında: puhukoc.com",
    alt: "Krem zeminde kocaman \"KAHRAMAN MODU\" yazısı ve altın renkli \"O\" harfinden inen ışık. Işığın içinde maskeli, pelerinli kahraman Puhu elleri belinde duruyor; yanında \"AÇIK\" düğmesi ve \"ÇOK YAKINDA\" etiketi var. Altta \"Süper gücü yapay zekâ: AÇIK.\" yazısı.",
  },
  PS2: {
    text: "Puhu’ya pelerin geldi! ✨\nPremium çok yakında: puhukoc.com",
    alt: "Gece mavisi zeminde \"Puhu’ya pelerin geldi!\" başlığı. Maskeli ve pelerinli Puhu altın kenarlı mavi bir kuyrukla uçuyor. Altta \"ÇOK YAKINDA\" etiketi.",
  },
  PR1: {
    text: "Kahraman modu: açık. 🦸\nSüper gücü yapay zekâ: zor soruda çağır, Puhu saniyesinde yanında. Premium çok yakında: puhukoc.com",
    alt: "Krem zeminde bir ışık huzmesi. Maskeli, pelerinli Puhu çömeliyor, tavana fırlıyor ve \"KAHRAMAN MODU\" yazısı damgalanırken ışığın içine kahraman gibi iniyor. Yanında \"AÇIK\" düğmesi beliriyor, altta \"Süper gücü yapay zekâ: AÇIK.\" yazısı. Sonda kahraman Puhu, PuhuKoç logosu, puhukoc.com ve PREMIUM etiketi.",
  },
  PR2: {
    text: "Puhu’ya pelerin geldi! 🦸\nSorunu Puhu’ya sor, her gün ondan bir not al, haftanı ona kurdur. Premium çok yakında: puhukoc.com",
    alt: "Gece mavisi zeminde \"Puhu’ya pelerin geldi!\" yazısı damgalanıyor. Maskeli, pelerinli Puhu sol alttan altın kenarlı mavi bir kuyrukla uçarak giriyor. Sırayla \"Sorunu Puhu’ya sor\", \"Her güne Puhu’dan not\" ve \"Haftanı Puhu kursun\" etiketleri beliriyor. Sonda kahraman Puhu, PuhuKoç logosu, puhukoc.com ve PREMIUM etiketi.",
  },
  T1: {
    text: "“Son bir video” dedin, Puhu seni içeri çekti. 📱\nPlanla, odaklan, Puhu ile çalış: puhukoc.com",
    alt: "Gece, telefonda bir video oynuyor ve \"“Son bir video” dedin.\" yazısı damgalanıyor. Puhu'dan \"Kanka, bu 7. son.\" bildirimi düşüyor. Papyonlu Puhu ekrandan çıkıp el ediyor ve ekrana dalıyor; kamera onu izliyor. Mavi dünyada sınav etiketleri, meslek Puhu'larıyla dolan bir çıkartma albümü ve Kodcu Puhu'nun yapıştığı bir hedef panosu. \"PLANLA\": gece şehrin üstünde Puhu sihirli değneğiyle haftalık plan kartları çıkarıyor, kartlar telefondaki gerçek plan ekranına uçuyor. \"ODAKLAN\": çalışma odaları sırayla geçiyor, Puhu kitabını bitirip seviniyor, yanlış soru defterinin sayfaları dönüyor. \"BİRLİKTE\": dört Puhu aynı masada çak yapıyor, toplulukta soru ve cevaplar beliriyor. Gece bir haftalık sandık açılıyor, içinden \"Odak Makinesi\" lakap kartı çıkıyor ve ışığı bir apartmanın karanlık penceresini yakıyor. İçeride Puhu izleyiciyi gösteriyor. Sonda \"PLANLA. ODAKLAN. PUHU İLE.\", PuhuKoç logosu, puhukoc.com ve beş sınav.",
  },
  // Feature ads, wave 1. `ad` is for paid use: the headline under the creative and the button.
  IF1: {
    text: "Bildirimler sıraya girsin, şimdi olmaz. ✋\nSeansı başlat, 25 dakika kapıda Puhu var: puhukoc.com",
    alt: "Mavi zeminde kocaman \"ŞİMDİ OLMAZ, ÇALIŞIYOR!\" yazısı. Takım elbiseli, kulaklıklı koruma Puhu kanadını dur işareti gibi uzatmış; üç bildirim simgesi kanadına çarpıp sekiyor. Yanında 25:00'ı gösteren odak seansı sayacı.",
    tags: SERIES_TAGS,
    ad: { headline: "25 dakika kapıda Puhu var", button: AD_BUTTON },
  },
  IF2: {
    text: "Rotan hazır, yola çık! 🧭\nHaftanı Puhu kursun, sen sadece ilk durağa git: puhukoc.com",
    alt: "Mavi zeminde \"ROTAN HAZIR, YOLA ÇIK!\" yazısı. Kaptan şapkalı Puhu bir kanadında harita tutuyor, diğeriyle ileriyi gösteriyor. Yanındaki kartta haftanın üç durağı: pazartesi Paragraf, salı Problemler, çarşamba Geometri.",
    tags: SERIES_TAGS,
    ad: { headline: "Haftanı Puhu kursun", button: AD_BUTTON },
  },
  IF3: {
    text: "Yanlışların kaçamaz! 🔍\nYanlış yaptığın soru deftere düşer, tekrar günü gelince karşına çıkar: puhukoc.com",
    alt: "Mavi zeminde \"YANLIŞLARIN KAÇAMAZ!\" yazısı. Dedektif şapkalı Puhu büyüteçle bakıyor, bir gözü mercekte kocaman görünüyor. Yanında bantlı bir \"ARANIYOR: işlem hatası\" kâğıdı ve bir denklem.",
    tags: SERIES_TAGS,
    ad: { headline: "Yanlış soruların tek defterde", button: AD_BUTTON },
  },
  IF4: {
    text: "Haftanın net durumu: Paragraf yerinde, sıradaki Geometri. ⛅\nDenemeni gir, sıradaki konunu tek bakışta gör: puhukoc.com",
    alt: "Mavi zeminde \"HAFTANIN NET DURUMU!\" yazısı. Lacivert ceketli hava durumu spikeri Puhu çubuğuyla yanındaki tabloyu gösteriyor. Tabloda Geometri sıradaki, Problemler tekrar ister, Paragraf yerinde.",
    tags: SERIES_TAGS,
    ad: { headline: "Denemeni gir, sıradaki konunu gör", button: AD_BUTTON },
  },
  IF5: {
    text: "Puhu iş başında: bugün hakem. 📣\nYalnız çalışmak yasak, masada yerin hazır: puhukoc.com",
    alt: "Mavi zeminde kocaman \"YALNIZ ÇALIŞMAK YASAK!\" yazısı ve \"PUHU İŞ BAŞINDA\" etiketi. Hakem Puhu düdük çalıp yanındaki telefonu gösteriyor. Telefonun ekranından dört Puhu'nun birlikte ders çalıştığı masa taşıyor.",
    tags: SERIES_TAGS,
    ad: { headline: "Masada yerin hazır", button: AD_BUTTON },
  },
  IF6: {
    text: "Ve bu haftaki lakabın… 🥁\nHafta bitince Puhu sana bir lakap takar. Seninki ne olur, yorumlara yaz.",
    alt: "Mavi zeminde \"VE BU HAFTAKİ LAKABIN…\" yazısı. Papyonlu sunucu Puhu kanatlarını açmış; yanındaki altın çerçeveli kartta ateş kanatlı bir Puhu ve \"Korkusuz Denemeci\" lakabı var.",
    tags: SERIES_TAGS,
    ad: { headline: "Bu haftaki lakabın ne olacak?", button: AD_BUTTON },
  },
  IS1: {
    text: "POV: \"bir bildirime bakıp çıkacağım\" dedin. 🙃\nSeansı başlat, kapıda Puhu var: puhukoc.com",
    alt: "Mavi zeminde \"POV: Bir bildirime bakıp çıkacağım dedin.\" yazısı. Elini yüzüne kapatmış Puhu'nun konuşma balonunda \"Kanka, 40 dakika oldu.\" yazıyor. Altta uygulamanın seans masası sarı zamanlayıcı halkasının içinde, halka 25:00'a kurulu.",
    tags: SERIES_TAGS,
    ad: { headline: "Seansı başlat, kapıda Puhu var", button: AD_BUTTON },
  },
  IS2: {
    text: "POV: \"pazartesi başlıyorum\" dedin, bugün pazartesi. 😌\nHaftan hazır, Puhu kurdu bile: puhukoc.com",
    alt: "Mavi zeminde \"POV: Pazartesi başlıyorum dedin.\" yazısı. Puhu telefonun arkasından, gözlüğünün üzerinden şüpheyle bakıyor; konuşma balonunda \"Kanka, bugün pazartesi.\" yazıyor. Telefonda uygulamanın plan ekranı: pazartesi seçili, görevlerde Paragraf soruları 25 dk.",
    tags: SERIES_TAGS,
    ad: { headline: "Haftan hazır, Puhu kurdu bile", button: AD_BUTTON },
  },
  IS3: {
    text: "POV: \"bu soruya sonra bakarım\" dedin. 🔍\nPuhu deftere yazdı, tekrar günü karşına çıkacak: puhukoc.com",
    alt: "Mavi zeminde \"POV: Bu soruya sonra bakarım dedin.\" yazısı. Dedektif Puhu büyüteciyle bakıyor; konuşma balonunda \"Kanka, deftere yazdım.\" yazıyor. Önünde çizgili bir defter sayfası: bantla yapıştırılmış \"3x − 5 = 2x + 4 ise x kaçtır?\" sorusu ve altında kırmızı kalemle \"işlem hatası!\" notu, onun da altında yeşil \"ÇÖZDÜM\" damgası.",
    tags: SERIES_TAGS,
    ad: { headline: "Yanlış soruların artık kaybolmaz", button: AD_BUTTON },
  },
  IS4: {
    text: "POV: \"hangi konudan başlasam?\" dedin. 🤔\nDenemeni gir, sıradaki konun hazır: puhukoc.com",
    alt: "Mavi zeminde \"POV: Hangi konudan başlasam? dedin.\" yazısı. Hava durumu spikeri Puhu çubuğuyla telefonu gösteriyor; konuşma balonunda \"Kanka, sıradaki Geometri.\" yazıyor. Telefonda uygulamanın deneme sonucu: 48 net, +6, Yeni rekor; yanında \"Sıradaki: Geometri\" çıkartması.",
    tags: SERIES_TAGS,
    ad: { headline: "Sıradaki konun hazır", button: AD_BUTTON },
  },
  IS5: {
    text: "POV: \"kütüphaneye gidince çalışırım\" dedin. 📚\nKütüphane cebinde, masada 4 kişi var: puhukoc.com",
    alt: "Mavi zeminde \"POV: Kütüphaneye gidince çalışırım dedin.\" yazısı. Hakem Puhu düdük çalıyor; konuşma balonunda \"Kanka, kütüphane cebinde.\" yazıyor. Altta lamba ışığında dört Puhu'nun birlikte çalıştığı büyük bir masa.",
    tags: SERIES_TAGS,
    ad: { headline: "Kütüphane cebinde, masan hazır", button: AD_BUTTON },
  },
  IS6: {
    text: "POV: \"bu hafta hiçbir şey yapmadım\" sandın. 🏆\n5 gün masadaydın, lakabın hazır: puhukoc.com",
    alt: "Mavi zeminde \"POV: Bu hafta hiçbir şey yapmadım sandın.\" yazısı. Papyonlu Puhu kanatlarını açmış seviniyor; konuşma balonunda \"Kanka, 5 gün masadaydın.\" yazıyor. Önünde altın çerçeveli lakap kartı: ışıklı saat halkaları içinde pelerinli Puhu, \"Seri Canavarı\" ve \"5 gün üst üste! Seriyi hiç bırakmadın.\"",
    tags: SERIES_TAGS,
    ad: { headline: "5 gün masadaydın, lakabın hazır", button: AD_BUTTON },
  },
  IR1: {
    text: "Tam çalışacaktın, bildirimler üşüştü. Puhu: DUR! ✋\nSeansı başlat, 25 dakika kapıda Puhu var: puhukoc.com",
    alt: "Mavi zeminde \"Tam çalışacaktın…\" yazısı ve 25:00 sayacının çevresine üşüşen bildirim simgeleri. Koruma Puhu kanadını kameraya uzatıp kadraja giriyor, \"DUR!\" yazısı damgalanıyor ve simgeler savruluyor. Ardından \"ŞİMDİ OLMAZ, ÇALIŞIYOR!\" ve işleyen sayaç. Sonda koruma Puhu, PuhuKoç logosu, puhukoc.com ve \"Kapıda Puhu var!\".",
    tags: SERIES_TAGS,
    ad: { headline: "25 dakika kapıda Puhu var", button: AD_BUTTON },
  },
  // Feature ads, wave 2 reels. The music is in the file, so the same reel runs as a launch ad: headlines from the wave 2 paid twins.
  DRP: {
    text: "Hedefini duvara as! 📌\nPanonu kur, kilit ekranın yap. Telefonu her açışında hedefin karşında: puhukoc.com",
    alt: "Krem duvarda \"HEDEFİNİ DUVARA AS!\" yazısı ve boş bir mantar pano. Kampüs, kod, Konya ve mezuniyet fotoğrafları vuruşla panoya iğneleniyor, ortaya \"HEDEFİM: Bilgisayar Mühendisi, Konya\" kartı düşüyor. Kamera telefona giriyor: pano kilit ekranı olmuş, saat 07:30. Sonda PuhuKoç logosu ve puhukoc.com.",
    tags: SERIES_TAGS,
    ad: { headline: "Hedefini kilit ekranına taşı", button: "Şimdi Yükle" },
  },
  DRK: {
    text: "Sen hangi Puhu'sun? 🦉\nAlanını seç, Puhu o kıyafete bürünsün. Seninki hangisi, yorumlara yaz! puhukoc.com",
    alt: "Sarı zeminde \"SEN HANGİ PUHU’SUN?\" yazısı. Ortadaki Puhu her vuruşta kıyafet değiştiriyor: Sağlık, Mühendislik, Yazılım, Hukuk, Eğitim, İşletme, İletişim, Sanat, Fen ve Mimarlık. Sonunda kesik çizgili boş yuva: \"SENİNKİ? yorumlara yaz!\" Sonda PuhuKoç logosu ve puhukoc.com.",
    tags: SERIES_TAGS,
    ad: { headline: "Puhu'n senin alanını giysin", button: "Şimdi Yükle" },
  },
  DRH: {
    text: "Hafta bitti, hikâyen hazır! ✨\nKaç gün buradaydın, kaç dakika odaklandın, en çok hangi ders parladı? Sonunda bir de lakap: puhukoc.com",
    alt: "Uygulamadaki haftalık hikâye gibi dokunarak geçen slaytlar. Mercan zeminde sunucu Puhu: \"Haftan hazır, hadi bir bakalım!\" Sonra \"312 dakika tam odak\". Lavanta zeminde \"Bu hafta 5 gün buradaydın!\" Ardından \"HAFTANIN YILDIZI: Matematik\" ve kozmik girdapta dalgıç Puhu ile \"Bu haftaki lakabın: Odak Makinesi\". Sonda siyah zeminde PuhuKoç logosu ve puhukoc.com.",
    tags: SERIES_TAGS,
    ad: { headline: "Haftanın hikâyesi hazır", button: "Şimdi Yükle" },
  },
  DRY: {
    text: "Yanlış mı yaptın? Deftere yapıştır! 📒\nSoruyu fotoğrafla, deftere koy. Tekrar günü gelince karşına çıkar: puhukoc.com",
    alt: "Krem zeminde \"YANLIŞ MI YAPTIN?\" yazısı. Matematik defter sayfasına \"3x − 5 = 2x + 4 ise x kaçtır?\" sorusu bantlanıyor, kırmızı kalemle \"işlem hatası!\" yazılıyor. \"TEKRAR GÜNÜ GELDİ!\" yazısıyla mavi tekrar günü etiketi dönüyor. Sonra yeşil \"ÇÖZDÜM\" damgası çarpıyor, \"DEFTERE YAPIŞTIR!\" yazısı geliyor. Sonda PuhuKoç logosu ve puhukoc.com.",
    tags: SERIES_TAGS,
    ad: { headline: "Yanlış soruların tek defterde", button: "Şimdi Yükle" },
  },
  K1: {
    text: "Deneme bitti, asıl iş şimdi başlıyor. 📝\nBu dört adımı kaydet, sıradaki denemeden sonra aç.",
    alt: [
      "Krem renkli noktalı defter sayfasında \"Denemeden sonraki 20 dakika.\" başlığı ve \"Neti asıl burada artırırsın.\" cümlesi. El yazısıyla \"kaydet, lazım olacak.\" notu, alt köşeden göz kırpan bir Puhu.",
      "1. adım: \"Yanlışları üçe ayır.\" Altında \"Bilmiyordum. İşlem hatası yaptım. Süre yetmedi.\" yazıyor, köşede elini yüzüne kapatmış Puhu çıkartması.",
      "2. adım: \"Her yanlışa tek cümle yaz.\" Altında \"Neden yanlış yaptım? Cevap bir cümleyi geçmesin.\" yazıyor, köşede şaşkın Puhu çıkartması.",
      "3. adım: \"Bilmediklerini haftana koy.\" Altında \"En çok yanlış çıkan iki konu, haftanın ilk işi.\" yazıyor, köşede gece takkeli Puhu çıkartması.",
      "4. adım: \"Bir hafta sonra tekrar çöz.\" Altında \"Aynı sorular, kitap kapalı. Çözüyorsan konu senin.\" yazıyor. El yazısıyla \"Puhu’da bunun adı Yanlış Defterim.\" notu, el sallayan Puhu, PuhuKoç logosu ve puhukoc.com.",
    ],
    tags: SERIES_TAGS,
  },
  K2: {
    text: "Pazar akşamı 10 dakika ayır, hafta kendini toplasın. 🗓️\nKaydet, pazar günü lazım olacak.",
    alt: [
      "Krem renkli noktalı defter sayfasında \"Tutan bir haftalık plan.\" başlığı ve \"4 adım, 10 dakika.\" cümlesi. El yazısıyla \"pazar akşamı yap.\" notu, alt köşeden göz kırpan bir Puhu.",
      "1. adım: \"Önce sabitleri yaz.\" Altında \"Okul, kurs, yemek, uyku. Kalanı senin çalışma alanın.\" yazıyor, köşede elini yüzüne kapatmış Puhu çıkartması.",
      "2. adım: \"Güne en çok 3 ana iş.\" Altında \"Dördüncüyü yazarsan üçü de yarım kalır.\" yazıyor, köşede şaşkın Puhu çıkartması.",
      "3. adım: \"Her güne 20 dakika tekrar.\" Altında \"Dünün yanlışları, bugünün ilk işi.\" yazıyor, köşede gece takkeli Puhu çıkartması.",
      "4. adım: \"Bir günü boş bırak.\" Altında \"Aksayan işler oraya kayar, plan bozulmaz.\" yazıyor. El yazısıyla \"üşenirsen Puhu kursun.\" notu, el sallayan Puhu, PuhuKoç logosu ve puhukoc.com.",
    ],
    tags: SERIES_TAGS,
  },
  WS1: {
    text: "Işık yandı, Puhu bekliyor. 🔦\nYerini kap: puhukoc.com",
    alt: "Gece vakti aydınlık bir pencerede, elinde fenerle sevinçle zıplayan Puhu. Altında \"Işık yandı. Yerin hazır!\" yazısı.",
  },
  WS2: {
    text: "Açılınca ilk işin ne olacak? Ankete bas. 👀",
    alt: "Mavi zeminde \"Açılınca ilk işin ne?\" sorusu. Papyonlu Puhu kanatlarını açmış bekliyor, el yazısıyla \"ankete bas, Puhu sayıyor.\" notu var.",
  },
  WS3: {
    text: "KPSS, YKS, LGS, ALES, DGS: hepsi aynı masada. 🪑\nBir sandalye de sana: puhukoc.com",
    alt: "Krem renkli noktalı zeminde \"Hepsi aynı masada. Bir sandalye de sana.\" yazısı ve üstünde KPSS, YKS, LGS, ALES, DGS satırı. Altında dört Puhu'nun birlikte çalıştığı masa.",
  },
  WR1: {
    text: "Bir pencere hâlâ karanlık: seninki. 🌙\nIşığı yak, yerin hazır: puhukoc.com",
    alt: "Karanlık bir pencere ve \"Bir pencere hâlâ karanlık.\" yazısı. Işık yanıyor: pencerede elinde fenerle zıplayan Puhu görünüyor, \"Işığı yak. Yerin hazır!\" yazısı damgalanıyor. Sonda el sallayan Puhu, PuhuKoç logosu ve puhukoc.com.",
  },
  TP1: {
    text: "Bu odada yalnızca ders çalışılıyor. 📖\nSen yakalanınca ne yapıyorsun?",
    alt: "\"Annem kapıyı açınca ben\" yazısı. Puhu çalışma masasında telefona bakıp kahkaha atıyor. Kapı kolu dönünce telefonu fırlatıp kitabın arkasına geçiyor. Kapıda elinde meyve tabağıyla annesi: \"Meyve getirdim.\" Sonra: \"Kitabın ters.\" Puhu gözünü kırpıp kitabı düzeltiyor.",
    tags: SKIT_TAGS,
  },
  MA1: {
    text: "Bir tuş daha bastı, saydım. 🧮\nEli hesap makinesine giden arkadaşını etiketle.",
    alt: "\"Sen çözerken ben\" yazısı. Gerçek bir masada bir el hesap makinesine basıyor. Masanın üstünde duran Puhu: \"Şey… Sınavda hesap makinesi yok.\" El bir tuşa daha basıyor, sonra kâğıda dönüp elle yazmaya başlıyor.",
    tags: SKIT_TAGS,
  },
  KA1: {
    text: "4 numara şu an uyanık. 🌙\nGrubunu etiketle, herkes numarasını yazsın.",
    alt: [
      "Mavi zeminde \"Her çalışma grubunda bu 5 kişi var\" yazısı. Altında dedektif, koruma, kaptan, uykusuz ve kahkaha atan beş Puhu.",
      "1. Dedektif: \"Yanlışın hangi satırda başladığını bulur.\" Büyüteçli Puhu ve mesajı: \"3. satırda eksi kaybolmuş.\"",
      "2. Koruma: \"Telefonları toplar, kendi telefonu cebinde.\" Takım elbiseli Puhu elini kaldırmış, mesajı: \"Telefonlar masaya!\" Altında \"telefondan gönderildi\" yazıyor.",
      "3. Kaptan: \"Programı yapar, ilk gün kendisi geç kalır.\" Haritalı Puhu ve iki mesajı: dün 21.40'ta \"9’da herkes masada!\", bugün 09.35'te \"5 dakikaya oradayım.\"",
      "4. Gece vardiyası: \"Grup uyurken soru atar.\" Takkeli, kahveli Puhu ve 02.14'te attığı mesaj: \"Şu soruya bakan var mı?\"",
      "5. Neşe kaynağı: \"Molayı uzatır, kimse kızamaz.\" Kahkaha atan Puhu ve mesajı: \"Son bir video izletiyorum.\" Altında \"4. kez\" yazıyor.",
      "Sarı zeminde \"Sen hangisisin?\" sorusu ve beş kişinin numaralı listesi. Altta \"Numaranı yaz, 4 numarayı etiketle.\" ve PuhuKoç logosu.",
    ],
    tags: SKIT_TAGS,
  },
  TP2: {
    text: "Liste hazır, çerçeveletiyorum. 🖼️\nSenin listende tek madde kalsa hangisi kalırdı?",
    alt: "\"1 Ocak'ta ben\" yazısı. Kaptan şapkalı Puhu uzayıp giden listesini gösteriyor: 05.00 uyanış, 400 soru, 3 deneme, telefon yok. \"2 Ocak'ta ben\": uykulu Puhu elinde kahveyle duruyor, liste altın çerçevede: \"Liste çok güzel olmuştu.\" \"3 Ocak'ta ben\": küçük bir kâğıtta tek satır, \"25 dakika\". Yanına tik geliyor, Puhu zıplıyor: \"Bu oldu!\"",
    tags: SKIT_TAGS,
  },
  TP3: {
    text: "Saat bana bakıyor, ben ona bakmıyorum. 🙈\nSenin en uzun 5 dakikan kaç dakikaydı?",
    alt: "\"Molam 5 dakikaydı\" yazısı. Puhu loş odada masadaki kırmızı rakamlı mola saatine bakıyor. Saat 5 dakikadan hızla ilerliyor. Puhu gözlerini kapatıyor: \"Bakmazsam geçmez.\" Tek gözünü açtığı an saat 47 dakika oluyor. Puhu gözünü hemen geri kapatıyor.",
    tags: SKIT_TAGS,
  },
  KA2: {
    text: "Altıncı sebebi arıyorum. 🔍\nSeninkini yorumlara yaz.",
    alt: [
      "Sarı zeminde \"Bugün başlamamak için 5 sebep\" yazısı. Lacivert ceketli Puhu elindeki çubukla yazıyı gösteriyor.",
      "1. sebep: \"Saat 14.07. Tam saat değil.\" Puhu gözlüğünün üstünden bakıyor, yanında 14.07'yi gösteren kırmızı rakamlı bir saat var.",
      "2. sebep: \"Masamı topladım. Bozmaya kıyamadım.\" Takım elbiseli Puhu tertemiz masanın arkasında elini kaldırmış, kimseyi yaklaştırmıyor.",
      "3. sebep: \"Kalemleri renk sırasına dizdim. Yoruldum.\" Gökkuşağı sırasında dizilmiş kalemlerin arkasında Puhu yorgun yorgun yüzünü tutuyor.",
      "4. sebep: \"Önce bir motivasyon videosu. Sonra bir tane daha.\" Gözleri parlayan Puhu'nun arkasında üst üste açılmış video pencereleri.",
      "5. sebep: \"Yarın pazartesi.\" Puhu, üstünde PAZARTESİ yazan takvim yaprağının arkasından göz kırpıyor.",
      "Mavi zeminde \"Sebep kalmadı. 25 dakikaya var mısın?\" yazısı. Düdüklü Puhu seni gösteriyor. Altta PuhuKoç logosu.",
    ],
    tags: SKIT_TAGS,
  },
  TP5: {
    text: "Kafamı salladım, artık geri dönüş yok. 🫡\nYanında oturan arkadaşını etiketle.",
    alt: "\"Anlaşıldı mı?\" yazısı. Formüllerle dolu bir tahtanın önünde Puhu ve sıra arkadaşı kendinden emin kafa sallıyor: \"Anlaşıldı!\" Bir saniye sessizlik oluyor, gözleri birbirine kayıyor. Puhu soruyor: \"Ne anladık?\"",
    tags: SKIT_TAGS,
  },
  MA2: {
    text: "Defterin 1 sayfası kullanıldı, tertemiz. 📓\nKaç yarım defterin var?",
    alt: "\"Yeni defterin ilk sayfası\" yazısı. Gerçek bir el spiralli deftere özenle yazıyor. Defterin üstünde duran Puhu nefesini tutuyor: \"Nefes alma.\" Kalem kâğıttan kalkıyor. Puhu: \"Bir harf kaydı. Yeni defter alıyoruz.\"",
    tags: SKIT_TAGS,
  },
  KA3: {
    text: "Sözlüğün ilk baskısı. 📚\nBir kelime de sen ekle.",
    alt: [
      "Mavi zeminde \"Öğrenci dili sözlüğü\" yazısı. Papyonlu Puhu kollarını açmış, sözlüğü tanıtıyor.",
      "\"Hiç çalışmadım.\" Anlamı: Konuyu iki kere bitirdim. Puhu üst üste duran kitapların arkasından göz kırpıyor.",
      "\"Beş dakikaya başlıyorum.\" Anlamı: Önce duş, sonra çay, sonra bakarız. Takkeli Puhu elinde kupasıyla duruyor.",
      "\"Not var mı?\" Anlamı: Defterim var, içi boş. Dedektif Puhu büyütecini kaldırmış, önünde bomboş bir defter duruyor.",
      "\"Kolaydı.\" Anlamı: Son soruyu hâlâ düşünüyorum. Puhu'nun gözlüğü başından fırlamış, gözleri kocaman açık.",
      "\"Yarın erken kalkıyoruz.\" Anlamı: Alarm kurmak bedava. Kaptan şapkalı Puhu'nun yanında 05.00'i gösteren kırmızı rakamlı bir saat var.",
      "Sarı zeminde \"Bir kelime de sen ekle.\" yazısı ve boş bırakılmış bir sözlük satırı. Puhu elindeki çubukla boş satırı gösteriyor. Altta PuhuKoç logosu.",
    ],
    tags: SKIT_TAGS,
  },
  TP6: {
    text: "Paket hâlâ açılıyor. 🤫\nKütüphaneye birlikte gittiğin arkadaşını etiketle.",
    alt: "\"Kütüphanede cips açan ben\" yazısı. Puhu karanlık kütüphanede cips paketini açıyor, ekranda kocaman \"HIŞIRRR\" yazıyor. Sessizlikte raflardan çift çift gözler açılıyor, hepsi ona bakıyor. Puhu cipsi gagasına koyuyor: \"Ağzımda eriyene kadar bekleyeceğim.\"",
    tags: SKIT_TAGS,
  },
  MA3: {
    text: "Sormasam olmazdı. 👀\nDoğru cevabı değiştirdiğin oldu mu?",
    alt: "\"Cevabından eminken\" yazısı. Gerçek bir el kâğıda cevabını yazıyor. Masanın üstünde duran Puhu soruyor: \"Emin misin?\" El kalemi kaldırıp geri çekiliyor. Puhu: \"Ben de değilim, sadece sordum.\"",
    tags: SKIT_TAGS,
  },
  TP4: {
    text: "Çay demlendi, hâlâ bakmadım. 🫖\nSonuca ilk kim bakıyor: sen mi, arkadaşın mı?",
    alt: "\"Deneme sonucu açılırken ben\" yazısı. Puhu'nun gözleri sıkıca kapalı: \"Söyleme.\" Yanındaki ekranda \"Sonuç hazır\" yazınca tek gözünü açıyor: \"Dur, söyle.\" Sonra yine kapatıyor: \"Yok, önce çay.\" Son karede Puhu elinde kupasıyla duruyor, sonuç hâlâ açılmamış.",
    tags: SKIT_TAGS,
  },
  MZ1: {
    text: "Bugün üç meslek yaptım, paragraf hâlâ duruyor. 🧰\n\"Evdesin ya\" diye başlayan en son cümleyi yaz.",
    alt: "\"Puhu mezuna kaldı · 1\" etiketi ve \"Evde çalışan mezunun günü\" yazısı. Puhu masasında boş bir soru kâğıdına başlamak üzere. Evden bir ses geliyor: \"Evdesin ya, kardeşine ders anlat.\" Puhu bir anda tahtalı öğretmen oluyor. \"Şu rafı da tak.\": baretli tamirci, raf başının üstünde sallanıyor. \"Tansiyonumu da ölç.\": beyaz önlüklü doktor. Akşam masasına dönüyor, kâğıt hâlâ boş: \"Nerede kalmıştım?\" Ses yine geliyor: \"Evdesin ya…\" Puhu kameraya bakakalıyor, arkasında taktığı raf düşüyor.",
    tags: MZ_TAGS,
  },
};
CAPTIONS.T1P = CAPTIONS.T1; // the post cut of the same film


// caption.txt: post text, hashtags, the alt text for Instagram's accessibility field, then the paid fields.
export function formatCaption(c: Caption): string {
  const alt = Array.isArray(c.alt) ? c.alt.map((a, i) => `${i + 1}. ${a}`).join("\n") : c.alt;
  const ad = c.ad ? `\nReklam başlığı: ${c.ad.headline}\nButon: ${c.ad.button}\n` : "";
  return `${c.text}\n\n${c.tags ?? HASHTAGS}\n\nAlt metin:\n${alt}\n${ad}`;
}
